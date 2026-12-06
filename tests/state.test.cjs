/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness for the TypeScript reducer. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { Module } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

// Compile the reducer with the project's existing TypeScript; no test dependency needed.
const filename = path.resolve("src/game/state.ts");
function loadState() {
	const compiled = new Module(filename, module);
	compiled.require = (id) => (id === "@/data/cards.json" ? require("../src/data/cards.json") : require(id));
	compiled._compile(
		ts.transpileModule(readFileSync(filename, "utf8"), {
			compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
		}).outputText,
		filename,
	);
	return compiled.exports;
}
const { initialState, reducer, activeGroup, save, exportBackup, importBackup, currentCard, STORAGE_KEY } = loadState();
let lockTail = Promise.resolve();
Object.defineProperty(globalThis, "navigator", {
	configurable: true,
	value: {
		locks: {
			request: (_name, callback) => {
				const result = lockTail.then(callback);
				lockTail = result.catch(() => {});
				return result;
			},
		},
	},
});
const order = require("../src/data/cards.json").map((_, i) => i);
const legacy = { players: [{ id: "a", name: "Alex", score: 3 }], order, pos: 7, seenRules: true };

function hydrate(value, key = STORAGE_KEY) {
	const storage = new Map([[key, JSON.stringify(value)]]);
	global.localStorage = {
		getItem: (key) => storage.get(key) ?? null,
		setItem: (key, text) => storage.set(key, text),
	};
	return reducer(initialState, { type: "hydrate" });
}

test("migrates the legacy scoreboard to a separate key and round-trips new records", async () => {
	let state = hydrate(legacy, "manic-minute:v1");
	assert.equal(state.screen, "home");
	assert.equal(activeGroup(state).name, "My group");
	assert.deepEqual(activeGroup(state).players, legacy.players);
	assert.deepEqual(activeGroup(state).order, order);
	assert.equal(activeGroup(state).pos, 7);
	state = reducer(state, { type: "renameGroup", name: "Migrated friends" });
	const legacyText = localStorage.getItem("manic-minute:v1");
	let stored;
	global.localStorage.setItem = (key, text) => {
		stored = { key, data: JSON.parse(text) };
	};
	assert.equal(await save(state), "saved");
	assert.equal(stored.key, "manic-minute:v2");
	assert.equal(localStorage.getItem("manic-minute:v1"), legacyText);
	assert.deepEqual(hydrate(stored.data).groups, state.groups);
});

test("groups isolate players, scores and deck positions across switches and reloads", async () => {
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

test("finishing saves an independent dated result and keeps roster and deck", async () => {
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

test("backup round trip preserves history and imports copies without replacing local groups", async () => {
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

test("rejects malformed backups atomically and recovers from corrupt local data", async () => {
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

test("changed card count resets decks but preserves scores and history", async () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00Z" });
	state.groups[0].order = [0];
	const restored = hydrate(state);
	assert.equal(activeGroup(restored).order.length, order.length);
	assert.equal(activeGroup(restored).pos, 0);
	assert.deepEqual(activeGroup(restored).games, activeGroup(state).games);
	assert.equal(importBackup(exportBackup(state))[0].order.length, order.length);
});

test("group changes abandon the pending round and deleting keeps another group", async () => {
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

test("storage failures are reported without crashing and hydration never saves early", async () => {
	global.localStorage = {
		getItem: () => {
			throw new Error("blocked");
		},
		setItem: () => {
			throw new Error("full");
		},
	};
	assert.equal(await save(initialState), "saved");
	const state = reducer(initialState, { type: "hydrate" });
	assert.equal(await save(state), "unavailable");
	assert.ok(currentCard(state));
});

test("stale tabs refuse to overwrite newer saves and navigation does not rewrite storage", async () => {
	let state = hydrate(legacy);
	assert.equal(await save(state), "saved");
	let writes = 0;
	const write = global.localStorage.setItem;
	global.localStorage.setItem = (...args) => {
		writes++;
		write(...args);
	};
	assert.equal(await save(reducer(state, { type: "players" })), "saved");
	assert.equal(writes, 0);
	global.localStorage.getItem = () => JSON.stringify({ ...state, activeGroupId: "newer-tab" });
	state = reducer(state, { type: "adjust", id: "a", delta: 1 });
	assert.equal(await save(state), "conflict");
	assert.equal(writes, 0);
});

test("finish cannot archive an unsettled round and closes the old game on success", async () => {
	const state = { ...hydrate(legacy), screen: "players", back: "award", pick: 0 };
	const action = { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00Z" };
	assert.equal(reducer(state, action), state);
	const finished = reducer({ ...state, back: "card" }, action);
	assert.equal(finished.back, "home");
	assert.equal(finished.pick, null);
});

test("large exported histories are restorable without an arbitrary import cap", async () => {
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

test("legacy tabs cannot overwrite migrated groups", async () => {
	const state = hydrate(legacy, "manic-minute:v1");
	const changed = reducer(state, { type: "addGroup", id: "family", name: "Family" });
	assert.equal(await save(changed), "saved");
	localStorage.setItem("manic-minute:v1", JSON.stringify({ ...legacy, players: [] }));
	const restored = reducer(initialState, { type: "hydrate" });
	assert.equal(restored.groups.length, 2);
	assert.equal(restored.groups[0].players[0].score, 3);
});

test("concurrent tabs lock the snapshot check and write so only one stale base can save", async () => {
	hydrate(legacy);
	const tabA = loadState(),
		tabB = loadState();
	const a = tabA.reducer(tabA.initialState, { type: "hydrate" });
	const b = tabB.reducer(tabB.initialState, { type: "hydrate" });
	const results = await Promise.all([
		tabA.save(tabA.reducer(a, { type: "addGroup", id: "a", name: "A" })),
		tabB.save(tabB.reducer(b, { type: "addGroup", id: "b", name: "B" })),
	]);
	assert.deepEqual(results.sort(), ["conflict", "saved"]);
	assert.equal(JSON.parse(localStorage.getItem(STORAGE_KEY)).groups.length, 2);
});

test("without cross-tab locks, refuse unsafe automatic saves and keep backups available", async () => {
	const state = hydrate(legacy);
	const locks = navigator.locks;
	navigator.locks = undefined;
	try {
		assert.equal(await save(state), "unavailable");
		assert.equal(importBackup(exportBackup(state))[0].players[0].score, 3);
	} finally {
		navigator.locks = locks;
	}
});

test("maximum imported scores remain valid after awards and adjustments", async () => {
	let state = hydrate({ ...legacy, players: [{ id: "a", name: "Alex", score: Number.MAX_SAFE_INTEGER }] });
	state = reducer(state, { type: "award", playerId: "a" });
	state = reducer(state, { type: "adjust", id: "a", delta: 1 });
	assert.equal(activeGroup(state).players[0].score, Number.MAX_SAFE_INTEGER);
	assert.equal(hydrate(state).groups[0].players[0].score, Number.MAX_SAFE_INTEGER);
});

test("create, rename and import distinguish duplicate group names", async () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "addGroup", id: "second", name: "My group" });
	assert.equal(activeGroup(state).name, "My group (2)");
	state = reducer(state, { type: "renameGroup", name: "My group" });
	assert.equal(activeGroup(state).name, "My group (2)");
	const groups = importBackup(exportBackup(state));
	state = reducer(state, { type: "importGroups", groups });
	assert.equal(new Set(state.groups.map((group) => group.name.toLowerCase())).size, 4);
	assert.ok(state.groups.every((group) => group.name.length <= 40));
});

test("first visits land at home and first Play opens rules without losing the group", () => {
	let state = hydrate({});
	assert.equal(state.screen, "home");
	state = reducer(state, { type: "addGroup", id: "friends", name: "Friends" });
	state = reducer(state, { type: "play", mode: "cards" });
	assert.equal(state.screen, "rules");
	assert.equal(state.back, "card");
	assert.equal(activeGroup(state).id, "friends");
	state = reducer(state, { type: "closeRules" });
	assert.equal(state.screen, "card");
	assert.equal(state.mode, "cards");
	assert.equal(state.seenRules, true);
	state = reducer(reducer(state, { type: "home" }), { type: "play", mode: "timer" });
	assert.equal(state.screen, "card");
});

test("migration refuses a stale legacy snapshot and reload reads the last legacy update", async () => {
	const state = hydrate(legacy, "manic-minute:v1");
	localStorage.setItem(
		"manic-minute:v1",
		JSON.stringify({ ...legacy, players: [{ id: "a", name: "Alex", score: 4 }] }),
	);
	assert.equal(await save(state), "conflict");
	assert.equal(localStorage.getItem(STORAGE_KEY), null);
	const refreshed = reducer(initialState, { type: "hydrate" });
	assert.equal(activeGroup(refreshed).players[0].score, 4);
	assert.equal(await save(refreshed), "saved");
	assert.equal(JSON.parse(localStorage.getItem(STORAGE_KEY)).groups[0].players[0].score, 4);
});

test("whitespace in backup names cannot bypass duplicate-name numbering", () => {
	let state = hydrate(legacy);
	const raw = JSON.parse(exportBackup(state));
	raw.groups[0].name = " My group ";
	state = reducer(state, { type: "importGroups", groups: importBackup(JSON.stringify(raw)) });
	assert.equal(activeGroup(state).name, "My group (2)");
	const saved = { ...state, groups: [{ ...state.groups[0], name: " My group " }] };
	assert.equal(activeGroup(hydrate(saved)).name, "My group");
});

test("loading legacy and current saves distinguishes normalized names without losing group records", async () => {
	const template = activeGroup(hydrate(legacy));
	const groups = ["My group", " My group ", "MY GROUP", "My group (2)"].map((name, index) => ({
		...template,
		id: String(index),
		name,
		pos: index,
		players: [{ id: "a", name: "Alex", score: index }],
		games: [{ id: "game", finishedAt: "2026-12-06T12:00:00Z", players: legacy.players }],
	}));
	for (const key of ["manic-minute:v1", STORAGE_KEY]) {
		const state = hydrate({ groups: [...groups, groups[0]], activeGroupId: "1", seenRules: true }, key);
		assert.equal(state.groups.length, 4);
		assert.equal(new Set(state.groups.map((group) => group.name.toLowerCase())).size, 4);
		assert.equal(activeGroup(state).id, "1");
		assert.equal(activeGroup(state).name, "My group (2)");
		for (const [index, group] of state.groups.entries()) {
			assert.equal(group.id, groups[index].id);
			assert.equal(group.pos, index);
			assert.deepEqual(group.players, groups[index].players);
			assert.deepEqual(group.games, groups[index].games);
			assert.deepEqual(group.order, groups[index].order);
		}
		assert.equal(await save(state), "saved");
		assert.deepEqual(reducer(initialState, { type: "hydrate" }).groups, state.groups);
	}
});
