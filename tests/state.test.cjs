/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness for the TypeScript reducer. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { Module } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

// Compile the reducer with the project's existing TypeScript; no test dependency needed.
const filename = path.resolve("src/game/state.ts");
const compiled = new Module(filename, module);
compiled.require = (id) => (id === "@/data/cards.json" ? require("../src/data/cards.json") : require(id));
compiled._compile(
	ts.transpileModule(readFileSync(filename, "utf8"), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
	}).outputText,
	filename,
);
const { initialState, reducer, activeGroup, save, exportBackup, importBackup, currentCard } = compiled.exports;
const order = require("../src/data/cards.json").map((_, i) => i);
const legacy = { players: [{ id: "a", name: "Alex", score: 3 }], order, pos: 7, seenRules: true };

function hydrate(value) {
	global.localStorage = {
		getItem: () => JSON.stringify(value),
		setItem: (_key, text) => {
			value = JSON.parse(text);
		},
	};
	return reducer(initialState, { type: "hydrate" });
}

test("migrates the original scoreboard, deck and rules preference under the same key", () => {
	const state = hydrate(legacy);
	assert.equal(state.screen, "home");
	assert.equal(activeGroup(state).name, "My group");
	assert.deepEqual(activeGroup(state).players, legacy.players);
	assert.deepEqual(activeGroup(state).order, order);
	assert.equal(activeGroup(state).pos, 7);
	let stored;
	global.localStorage.setItem = (key, text) => {
		stored = { key, data: JSON.parse(text) };
	};
	assert.equal(save(state), "saved");
	assert.equal(stored.key, "manic-minute:v1");
	assert.deepEqual(hydrate(stored.data).groups, state.groups);
});

test("groups isolate players, scores and deck positions across switches and reloads", () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "addGroup", name: "Family", id: "family" });
	state = reducer(state, { type: "addPlayer", name: "Sam" });
	const playerId = activeGroup(state).players[0].id;
	state = reducer(state, { type: "award", playerId });
	assert.equal(activeGroup(state).players[0].score, 1);
	assert.equal(activeGroup(state).pos, 1);
	state = reducer(state, { type: "selectGroup", id: "default" });
	assert.equal(activeGroup(state).players[0].name, "Alex");
	assert.equal(activeGroup(state).players[0].score, 3);
	assert.equal(activeGroup(state).pos, 7);
	state = hydrate(state);
	state = reducer(state, { type: "selectGroup", id: "family" });
	assert.equal(activeGroup(state).players[0].score, 1);
	assert.equal(activeGroup(state).pos, 1);
});

test("finishing saves an independent dated result and keeps roster and deck", () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00.000Z" });
	assert.equal(activeGroup(state).players[0].score, 0);
	assert.equal(activeGroup(state).pos, 7);
	state = reducer(state, { type: "adjust", id: "a", delta: 2 });
	state = reducer(state, { type: "removePlayer", id: "a" });
	assert.equal(activeGroup(state).games[0].players[0].score, 3);
	assert.equal(activeGroup(state).games[0].finishedAt, "2026-12-06T12:00:00.000Z");
	assert.equal(reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06" }), state);
});

test("backup round trip preserves history and imports copies without replacing local groups", () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00Z" });
	const backup = exportBackup(state);
	const groups = importBackup(backup);
	assert.notEqual(groups[0].id, activeGroup(state).id);
	assert.deepEqual(groups[0].games, activeGroup(state).games);
	const imported = reducer(state, { type: "importGroups", groups });
	assert.equal(imported.groups.length, 2);
	assert.deepEqual(imported.groups[0], state.groups[0]);
	assert.equal(imported.activeGroupId, groups[0].id);
	assert.notEqual(importBackup(backup)[0].id, groups[0].id);
});

test("rejects malformed backups atomically and recovers from corrupt local data", () => {
	const state = hydrate(legacy);
	const backup = JSON.parse(exportBackup(state));
	for (const value of [
		null,
		[],
		{},
		{ ...backup, version: 99 },
		{ ...backup, groups: [backup.groups[0], null] },
		{ ...backup, groups: [{ ...backup.groups[0], players: [{ id: "a", name: "A", score: -1 }] }] },
		{ ...backup, groups: [{ ...backup.groups[0], games: [{ id: "bad", finishedAt: "invalid", players: [] }] }] },
	]) {
		assert.throws(() => importBackup(JSON.stringify(value)));
	}
	for (const value of [null, [], 5, "text", { groups: [null, {}], activeGroupId: "missing" }]) {
		const recovered = hydrate(value);
		assert.ok(currentCard(recovered));
		assert.equal(recovered.groups.length, 1);
	}
	global.localStorage.getItem = () => "{broken";
	assert.doesNotThrow(() => reducer(initialState, { type: "hydrate" }));
});

test("changed card count resets decks but preserves scores and history", () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00Z" });
	state.groups[0].order = [0];
	const restored = hydrate(state);
	assert.equal(activeGroup(restored).order.length, order.length);
	assert.equal(activeGroup(restored).pos, 0);
	assert.deepEqual(activeGroup(restored).games, activeGroup(state).games);
	assert.equal(importBackup(exportBackup(state))[0].order.length, order.length);
});

test("group changes abandon the pending round and deleting keeps another group", () => {
	let state = hydrate(legacy);
	assert.equal(reducer(state, { type: "deleteGroup" }), state);
	state = reducer(state, { type: "addGroup", name: "Family", id: "family" });
	state = { ...state, screen: "players", back: "award", pick: 0 };
	state = reducer(state, { type: "selectGroup", id: "default" });
	assert.equal(state.pick, null);
	assert.equal(reducer(state, { type: "closePlayers" }).screen, "home");
	state = reducer(state, { type: "renameGroup", name: "Friends" });
	assert.equal(activeGroup(state).name, "Friends");
	state = reducer(state, { type: "deleteGroup" });
	assert.equal(state.groups.length, 1);
	assert.equal(activeGroup(state).id, "family");
});

test("storage failures are reported without crashing and hydration never saves early", () => {
	global.localStorage = {
		getItem: () => {
			throw new Error("blocked");
		},
		setItem: () => {
			throw new Error("full");
		},
	};
	assert.equal(save(initialState), "saved");
	const state = reducer(initialState, { type: "hydrate" });
	assert.equal(save(state), "unavailable");
	assert.ok(currentCard(state));
});

test("stale tabs refuse to overwrite newer saves and navigation does not rewrite storage", () => {
	let state = hydrate(legacy);
	assert.equal(save(state), "saved");
	let writes = 0;
	const write = global.localStorage.setItem;
	global.localStorage.setItem = (...args) => {
		writes++;
		write(...args);
	};
	assert.equal(save(reducer(state, { type: "players" })), "saved");
	assert.equal(writes, 0);
	global.localStorage.getItem = () => JSON.stringify({ ...state, activeGroupId: "newer-tab" });
	state = reducer(state, { type: "adjust", id: "a", delta: 1 });
	assert.equal(save(state), "conflict");
	assert.equal(writes, 0);
});

test("finish cannot archive an unsettled round and closes the old game on success", () => {
	const state = { ...hydrate(legacy), screen: "players", back: "award", pick: 0 };
	const action = { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00Z" };
	assert.equal(reducer(state, action), state);
	const finished = reducer({ ...state, back: "card" }, action);
	assert.equal(finished.back, "home");
	assert.equal(finished.pick, null);
});

test("large exported histories are restorable without an arbitrary import cap", () => {
	const state = hydrate(legacy);
	const players = Array.from({ length: 10 }, (_, index) => ({ id: String(index), name: "A".repeat(20), score: 100 }));
	state.groups[0].games = Array.from({ length: 10000 }, (_, index) => ({
		id: String(index),
		finishedAt: "2026-12-06T12:00:00Z",
		players,
	}));
	const backup = exportBackup(state);
	assert.ok(Buffer.byteLength(backup) > 5_000_000);
	assert.equal(importBackup(backup)[0].games.length, 10000);
});
