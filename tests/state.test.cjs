/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness for the TypeScript reducer. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { Module } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

// Compile the reducer with the project's existing TypeScript; no test dependency needed.
function load(entry) {
	const loaded = new Map();
	function loadSource(filename) {
		if (loaded.has(filename)) return loaded.get(filename).exports;
		const compiled = new Module(filename, module);
		loaded.set(filename, compiled);
		compiled.require = (id) => {
			if (!id.startsWith("@/")) return require(id);
			const target = path.resolve("src", id.slice(2));
			return target.endsWith(".json") ? require(target) : loadSource(`${target}.ts`);
		};
		compiled._compile(
			ts.transpileModule(readFileSync(filename, "utf8"), {
				compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true },
			}).outputText,
			filename,
		);
		return compiled.exports;
	}
	return loadSource(path.resolve(entry));
}
const loadState = () => load("src/game/state.ts");
const EXTRAS_KEY = "manic-minute:extras";
const PENDING_KEY = "manic-minute:pending";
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
const cards = require("../src/data/cards.json");
const order = cards.map((_, i) => i);
const stableOrder = cards.map(({ id }) => id);
const newTopics = require("../src/data/mixed-topics.json");
const DECK_SIZE = cards.length + newTopics.length / 2;
const isMixed = (id) => id.startsWith("mix:");
const classicOnly = (order) => order.filter((id) => !isMixed(id));
const mixedIds = (order) => order.filter(isMixed).flatMap((id) => id.split(":").slice(1));
const legacy = { players: [{ id: "a", name: "Alex", score: 3 }], order, pos: 7, seenRules: true };

function activeDeck(state) {
	const { order, pos } = activeGroup(state);
	return { order, pos };
}

function hydrate(value, key = STORAGE_KEY) {
	const storage = new Map([[key, JSON.stringify(value)]]);
	global.localStorage = {
		getItem: (key) => storage.get(key) ?? null,
		setItem: (key, text) => storage.set(key, text),
		removeItem: (key) => storage.delete(key),
	};
	return reducer(initialState, { type: "hydrate" });
}

test("migrates the legacy scoreboard to a separate key and round-trips new records", async () => {
	let state = hydrate(legacy, "manic-minute:v1");
	assert.equal(state.screen, "home");
	assert.equal(activeGroup(state).name, "My group");
	assert.deepEqual(activeGroup(state).players, legacy.players);
	assert.deepEqual(classicOnly(activeDeck(state).order), stableOrder);
	assert.equal(activeDeck(state).pos, 7);
	state = reducer(state, { type: "renameGroup", name: "Migrated friends" });
	const legacyText = localStorage.getItem("manic-minute:v1");
	assert.equal(await save(state), "saved");
	assert.equal(JSON.parse(localStorage.getItem("manic-minute:v2")).groups[0].name, "Migrated friends");
	assert.equal(localStorage.getItem("manic-minute:v1"), legacyText);
	assert.deepEqual(reducer(initialState, { type: "hydrate" }).groups, state.groups);
});

test("groups isolate players, scores and deck positions across switches and reloads", async () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "addGroup", name: "Family", id: "family" });
	state = reducer(state, { type: "addPlayer", name: "Sam" });
	const playerId = activeGroup(state).players[0].id;
	state = reducer(state, { type: "award", playerId });
	assert.equal(activeGroup(state).players[0].score, 1);
	assert.equal(activeDeck(state).pos, 1);
	state = reducer(state, { type: "selectGroup", id: "default" });
	assert.equal(activeGroup(state).players[0].name, "Alex");
	assert.equal(activeGroup(state).players[0].score, 3);
	assert.equal(activeDeck(state).pos, 7);
	state = hydrate(state);
	state = reducer(state, { type: "selectGroup", id: "family" });
	assert.equal(activeGroup(state).players[0].score, 1);
	assert.equal(activeDeck(state).pos, 1);
});

test("finishing saves an independent dated result and keeps roster and deck", async () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00.000Z" });
	assert.equal(activeGroup(state).players[0].score, 0);
	assert.equal(activeDeck(state).pos, 7);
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

test("invalid numeric orders reset the deck but preserve scores and history", async () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "finishGame", id: "game1", finishedAt: "2026-12-06T12:00:00Z" });
	state.groups[0].order = [0];
	const restored = hydrate(state);
	assert.equal(activeDeck(restored).order.length, DECK_SIZE);
	assert.equal(activeDeck(restored).pos, 0);
	assert.deepEqual(activeGroup(restored).games, activeGroup(state).games);
	assert.equal(importBackup(exportBackup(state))[0].order.length, DECK_SIZE);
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

test("v2 numeric saves and v1 backup copies preserve the same current Classic card and relative order", async () => {
	const group = {
		id: "old",
		name: "Friends",
		players: legacy.players,
		games: [],
		order: [...order].reverse(),
		pos: 26,
	};
	const state = hydrate({ groups: [group], seenRules: true }, "manic-minute:v2");
	const deck = activeDeck(state);
	assert.deepEqual(currentCard(state), cards[group.order[group.pos]].topics);
	assert.equal(deck.pos, group.pos);
	assert.deepEqual(deck.order.slice(0, group.pos + 1), [...stableOrder].reverse().slice(0, group.pos + 1));
	assert.deepEqual(classicOnly(deck.order), [...stableOrder].reverse());
	assert.equal(deck.order.length, DECK_SIZE);
	assert.equal(await save(state), "saved");
	assert.deepEqual(activeDeck(reducer(initialState, { type: "hydrate" })), deck);
	const backup = JSON.stringify({ format: "manic-minute-backup", version: 1, groups: [group] });
	const copy = importBackup(backup)[0];
	assert.equal(copy.pos, group.pos);
	assert.deepEqual(classicOnly(copy.order), classicOnly(deck.order));
	assert.deepEqual(copy.players, group.players);
});

test("a malformed group save falls back to the original scoreboard without altering it", async () => {
	for (const badV2 of ["{", "{}", '{"groups":[{}]}']) {
		const legacyText = JSON.stringify(legacy);
		const storage = new Map([
			["manic-minute:v2", badV2],
			["manic-minute:v1", legacyText],
		]);
		global.localStorage = {
			getItem: (key) => storage.get(key) ?? null,
			setItem: (key, text) => storage.set(key, text),
			removeItem: (key) => storage.delete(key),
		};
		const state = reducer(initialState, { type: "hydrate" });
		assert.deepEqual(activeGroup(state).players, legacy.players);
		assert.deepEqual(currentCard(state), cards[legacy.pos].topics);
		assert.equal(await save(state), "saved");
		assert.equal(storage.get("manic-minute:v1"), legacyText);
		assert.deepEqual(reducer(initialState, { type: "hydrate" }).groups, state.groups);
	}
});

test("recovery from a corrupt current save refuses to overwrite a changed legacy snapshot", async () => {
	const storage = new Map([
		[STORAGE_KEY, "{"],
		["manic-minute:v1", JSON.stringify(legacy)],
	]);
	global.localStorage = {
		getItem: (key) => storage.get(key) ?? null,
		setItem: (key, text) => storage.set(key, text),
		removeItem: (key) => storage.delete(key),
	};
	const state = reducer(initialState, { type: "hydrate" });
	assert.deepEqual(activeGroup(state).players, legacy.players);
	storage.set("manic-minute:v1", JSON.stringify({ ...legacy, pos: 8 }));
	assert.equal(await save(state), "conflict");
	assert.equal(storage.get(STORAGE_KEY), "{");
	const recovered = reducer(initialState, { type: "hydrate" });
	assert.deepEqual(currentCard(recovered), cards[8].topics);
	assert.equal(await save(recovered), "saved");
});

test("new fixed cards append without changing the current card or existing order", () => {
	const state = hydrate(legacy);
	const expected = activeDeck(state).order;
	state.groups[0].order = expected.filter((id) => id !== stableOrder.at(-1));
	const restored = hydrate(state);
	assert.deepEqual(activeDeck(restored).order, [...activeDeck(state).order, stableOrder.at(-1)]);
	assert.deepEqual(currentCard(restored), currentCard(state));
});

test("new groups bury the last 20 cards and favor fresh mixed topics without reshuffling established groups", async () => {
	let state = hydrate(legacy);
	state = reducer(state, { type: "play", mode: "cards" });
	for (let i = 0; i < 23; i++) state = reducer(state, { type: "skip" });
	const deckA = activeDeck(state);
	assert.deepEqual(state.recentCards, deckA.order.slice(deckA.pos - 19, deckA.pos + 1).reverse());
	assert.equal(await save(state), "saved");
	state = reducer(initialState, { type: "hydrate" });
	const recent = state.recentCards;
	const recentlySeen = new Set(mixedIds(recent));
	const recentlySeenCard = (id) => recent.includes(id) || mixedIds([id]).some((topic) => recentlySeen.has(topic));
	state = reducer(state, { type: "addGroup", id: "b", name: "New table" });
	const deckB = activeDeck(state);
	assert.equal(deckB.pos, 0);
	const repeatStart = deckB.order.findIndex(recentlySeenCard);
	assert.ok(repeatStart > 0);
	const expectedRepeats = deckB.order.filter(recentlySeenCard);
	assert.ok(expectedRepeats.length > 1);
	assert.deepEqual(new Set(deckB.order.slice(repeatStart)), new Set(expectedRepeats));
	for (const id of recent.filter((id) => !isMixed(id))) assert.ok(deckB.order.indexOf(id) >= repeatStart);
	assert.deepEqual(new Set(classicOnly(deckB.order)), new Set(stableOrder));
	state = reducer(state, { type: "selectGroup", id: "default" });
	assert.deepEqual(activeDeck(state), deckA);
	state = reducer(state, { type: "play", mode: "cards" });
	assert.deepEqual(state.recentCards, recent);
});

test("every cycle has all 135 fixed pairs and uses each of the new topics once", () => {
	const numCycles = 12;
	const observedPairs = new Set();
	let state = hydrate({});
	for (let cycle = 0; cycle < numCycles; cycle++) {
		const { order, pos } = activeDeck(state);
		assert.equal(pos, 0);
		assert.equal(order.length, DECK_SIZE);
		assert.equal(new Set(order).size, DECK_SIZE);
		assert.deepEqual(new Set(classicOnly(order)), new Set(stableOrder));
		assert.deepEqual(mixedIds(order).sort(), newTopics.map(({ id }) => id).sort());
		for (const id of order) {
			if (isMixed(id)) observedPairs.add(id);
			const group = activeGroup(state);
			assert.equal(group.order[group.pos], id);
			state = reducer(state, { type: "skip" });
		}
		const nextOrder = activeDeck(state).order;
		const priorCards = order.slice(-20);
		const priorTopics = new Set(mixedIds(priorCards));
		const repeated = (id) => priorCards.includes(id) || mixedIds([id]).some((topic) => priorTopics.has(topic));
		assert.ok(!repeated(nextOrder[0]));
		assert.notEqual(nextOrder[0], order.at(-1));
		const repeatStart = nextOrder.findIndex(repeated);
		assert.ok(repeatStart > 0);
		assert.ok(nextOrder.slice(repeatStart).every(repeated));
	}
	assert.ok(observedPairs.size > newTopics.length / 2);
});

test("a mixed card keeps the same topics when reloading and importing a backup", async () => {
	let state = hydrate(legacy);
	for (let i = 0; i < DECK_SIZE && !isMixed(activeGroup(state).order[activeGroup(state).pos]); i++) {
		state = reducer(state, { type: "skip" });
	}
	const deck = activeDeck(state);
	const expected = mixedIds([deck.order[deck.pos]]).map((id) => newTopics.find((topic) => topic.id === id).topic);
	assert.deepEqual(currentCard(state), expected);
	assert.equal(await save(state), "saved");
	const restored = reducer(initialState, { type: "hydrate" });
	assert.deepEqual(activeDeck(restored), deck);
	assert.deepEqual(currentCard(restored), expected);
	const copy = importBackup(exportBackup(state))[0];
	assert.deepEqual(copy.order, deck.order);
	assert.equal(copy.pos, deck.pos);
});

test("sound settings persist locally; invalid settings recover to Classic", async () => {
	const initial = hydrate(legacy);
	assert.equal(await save(initial), "saved");
	const extras = JSON.parse(localStorage.getItem(EXTRAS_KEY));
	for (const [soundPreset, expected] of [
		["quiet", "quiet"],
		["bogus", "classic"],
		[7, "classic"],
	]) {
		localStorage.setItem(EXTRAS_KEY, JSON.stringify({ ...extras, soundPreset }));
		assert.equal(reducer(initialState, { type: "hydrate" }).soundPreset, expected);
	}
	localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras));
	for (const preset of ["game-show", "off"]) {
		assert.equal(
			await save(reducer(reducer(initialState, { type: "hydrate" }), { type: "setSoundPreset", preset })),
			"saved",
		);
		assert.equal(reducer(initialState, { type: "hydrate" }).soundPreset, preset);
	}
});

test("a tab that loaded before another tab saved conflicts instead of losing edits", async () => {
	const group = { id: "old", name: "Friends", players: legacy.players, games: [], order, pos: 7 };
	hydrate({ groups: [group], activeGroupId: "old", seenRules: true });
	const oldTab = loadState();
	const oldState = oldTab.reducer(oldTab.initialState, { type: "hydrate" });
	const upgraded = reducer(reducer(initialState, { type: "hydrate" }), { type: "renameGroup", name: "Team" });
	assert.equal(await save(upgraded), "saved");
	assert.equal(await oldTab.save(oldTab.reducer(oldState, { type: "adjust", id: "a", delta: 1 })), "conflict");
	assert.deepEqual(reducer(initialState, { type: "hydrate" }).groups, upgraded.groups);
});

test("damaged local entries keep valid players, games and position, and save the original first", async () => {
	const good = Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: `P${i}`, score: i }));
	const players = [null, { id: "bad", name: "Bad", score: -1 }, good[0], ...good];
	const game = { id: "game", finishedAt: "2026-12-06T12:00:00Z", players: legacy.players };
	const damagedGame = { ...game, id: "damaged", players: [{ id: "x" }, ...legacy.players] };
	const group = { id: "g", name: "Friends", players, games: [game, {}, game, damagedGame], order, pos: 7 };
	const original = activeGroup(hydrate({ ...legacy, players }, "manic-minute:v1"));
	const writes = [];
	const state = hydrate({ groups: [group], seenRules: true });
	const damagedText = localStorage.getItem(STORAGE_KEY);
	for (const restored of [original, activeGroup(state)]) {
		assert.deepEqual(restored.players, good.slice(0, 10));
		assert.equal(restored.pos, 7);
	}
	assert.deepEqual(activeGroup(state).games, [game, { ...damagedGame, players: legacy.players }]);
	const write = localStorage.setItem;
	localStorage.setItem = () => {
		throw new Error("full");
	};
	assert.equal(await save(state), "unavailable");
	assert.equal(localStorage.getItem(STORAGE_KEY), damagedText);
	localStorage.setItem = (key, text) => {
		writes.push([key, text]);
		write(key, text);
	};
	assert.equal(await save(state), "saved");
	assert.match(writes[0][0], /^manic-minute:damaged:/);
	assert.equal(writes[0][1], damagedText);
	// The repaired save is intact, so later saves make no more copies.
	assert.equal(await save(reducer(reducer(initialState, { type: "hydrate" }), { type: "skip" })), "saved");
	assert.equal(writes.filter(([key]) => key.startsWith("manic-minute:damaged:")).length, 1);
	for (const part of [{ players }, { players: legacy.players, games: [damagedGame] }]) {
		const backup = JSON.stringify({
			format: "manic-minute-backup",
			version: 1,
			groups: [{ ...group, games: [], ...part }],
		});
		assert.throws(() => importBackup(backup));
	}
});

test("the first release can open and change a new save, and the new version picks up from there", async () => {
	let state = reducer(hydrate(legacy), { type: "setSoundPreset", preset: "quiet" });
	for (let step = 0; step < DECK_SIZE - 8; step++) {
		assert.equal(await save(state), "saved");
		const text = localStorage.getItem(STORAGE_KEY);
		// Opening and closing the first release changes nothing.
		assert.deepEqual(reducer(initialState, { type: "hydrate" }).groups, state.groups);
		const old = JSON.parse(text);
		const [group] = old.groups;
		assert.deepEqual(Object.keys(old), ["groups", "activeGroupId", "seenRules"]);
		assert.deepEqual(Object.keys(group), ["id", "name", "players", "games", "order", "pos"]);
		assert.deepEqual(group.order, order);
		if (group.pos + 1 < order.length) {
			// The first release awards a point and moves to its next card.
			group.pos++;
			group.players[0].score++;
			localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
			assert.equal(await save(reducer(state, { type: "skip" })), "conflict");
			const back = reducer(initialState, { type: "hydrate" });
			assert.equal(activeGroup(back).players[0].score, activeGroup(state).players[0].score + 1);
			assert.deepEqual(currentCard(back), cards[group.order[group.pos]].topics);
			assert.deepEqual(activeGroup(back).order, activeGroup(state).order);
			assert.deepEqual(back.recentCards, state.recentCards);
			assert.equal(back.soundPreset, "quiet");
			localStorage.setItem(STORAGE_KEY, text);
		}
		state = reducer(reducer(initialState, { type: "hydrate" }), { type: "skip" });
	}
});

test("tabs conflict even when only the new-version extras changed", async () => {
	const first = hydrate(legacy);
	assert.equal(await save(first), "saved");
	const other = loadState();
	const second = other.reducer(other.initialState, { type: "hydrate" });
	assert.equal(await save(reducer(first, { type: "setSoundPreset", preset: "off" })), "saved");
	assert.equal(await other.save(other.reducer(second, { type: "skip" })), "conflict");
	assert.equal(reducer(initialState, { type: "hydrate" }).soundPreset, "off");
});

test("audible presets play through the iPhone silent switch, and Off never touches audio", () => {
	const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
	let contexts = 0;
	let tones = 0;
	const created = [];
	const node = { connect: (next) => next };
	class FakeAudioContext {
		state = "suspended";
		currentTime = 0;
		constructor() {
			contexts++;
			created.push(this);
		}
		resume() {
			this.state = "running";
			return Promise.resolve();
		}
		createGain() {
			return { ...node, gain: param };
		}
		createOscillator() {
			return { ...node, frequency: {}, start: () => tones++, stop() {} };
		}
	}
	const audioSession = { type: "auto" };
	Object.assign(globalThis, { window: globalThis, AudioContext: FakeAudioContext });
	navigator.audioSession = audioSession;
	try {
		for (const preset of ["classic", "game-show", "quiet"]) {
			audioSession.type = "auto";
			contexts = tones = 0;
			const { unlockAudio, playCue } = load("src/game/sound.ts");
			unlockAudio("off");
			playCue("off", "bell");
			assert.deepEqual([audioSession.type, contexts, tones], ["auto", 0, 0]);
			unlockAudio(preset);
			assert.deepEqual([audioSession.type, contexts], ["playback", 1]);
			playCue(preset, "bell");
			assert.ok(tones > 0);
			// The buzzer revives audio that a call interrupted.
			created.at(-1).state = "interrupted";
			playCue(preset, "finish");
			assert.equal(created.at(-1).state, "running");
			// Turning sounds off later also silences audio that is already unlocked.
			tones = 0;
			for (const cue of ["start", "bell", "tick", "urgent-tick", "finish"]) playCue("off", cue);
			assert.equal(tones, 0);
		}
	} finally {
		delete globalThis.window;
		delete globalThis.AudioContext;
		delete navigator.audioSession;
	}
});

/** Save a game on a mixed card with recent cards and a sound, then return everything stored. */
async function savedMixedGame() {
	let state = reducer(hydrate(legacy), { type: "setSoundPreset", preset: "quiet" });
	do state = reducer(state, { type: "skip" });
	while (!isMixed(activeGroup(state).order[activeGroup(state).pos]));
	assert.equal(await save(state), "saved");
	return state;
}

/** Real storage semantics, where `fail(key, writeNumber)` can throw before a write or removal lands. */
function openStorage(entries, fail = () => false) {
	const storage = new Map(entries);
	let writes = 0;
	const change = (key, apply) => {
		if (fail(key, ++writes)) throw new Error("interrupted");
		apply();
	};
	global.localStorage = {
		getItem: (key) => storage.get(key) ?? null,
		setItem: (key, text) => change(key, () => storage.set(key, text)),
		removeItem: (key) => change(key, () => storage.delete(key)),
	};
	return storage;
}

function readSaved() {
	const { groups, recentCards, soundPreset } = reducer(initialState, { type: "hydrate" });
	return { groups, recentCards, soundPreset };
}

const damagedCopies = (storage) => [...storage].filter(([key]) => key.startsWith("manic-minute:damaged:"));

test("damaged extras keep what is valid and are copied once before being replaced", async () => {
	const good = await savedMixedGame();
	const v2 = localStorage.getItem(STORAGE_KEY);
	const extras = JSON.parse(localStorage.getItem(EXTRAS_KEY));
	const [deck] = extras.decks;
	const same = { deck: activeDeck(good), recent: good.recentCards, sound: "quiet" };
	const cases = [
		["{broken", { recent: [], sound: "classic" }],
		["[]", { recent: [], sound: "classic" }],
		['"text"', { recent: [], sound: "classic" }],
		[
			{ ...extras, soundPreset: "bogus" },
			{ ...same, sound: "classic" },
		],
		[{ ...extras, recentCards: [null, ...extras.recentCards, "gone"] }, same],
		[
			{ ...extras, recentCards: "none" },
			{ ...same, recent: [] },
		],
		[
			{ ...extras, decks: {} },
			{ ...same, deck: undefined },
		],
		[{ ...extras, decks: [null, deck] }, same],
		[{ ...extras, decks: [{ ...deck, order: [...deck.order, 5, deck.order[0]] }] }, same],
		[
			{ decks: extras.decks, recentCards: extras.recentCards },
			{ ...same, sound: "classic" },
		],
	];
	for (const [value, expected] of cases) {
		const text = typeof value === "string" ? value : JSON.stringify(value);
		const entries = [
			[STORAGE_KEY, v2],
			[EXTRAS_KEY, text],
		];
		// If the copy can't be written, nothing else is touched.
		let storage = openStorage(entries, (key) => key.startsWith("manic-minute:damaged:"));
		assert.equal(await save(reducer(initialState, { type: "hydrate" })), "unavailable", text);
		assert.deepEqual([...storage], entries);

		storage = openStorage(entries);
		let state = reducer(initialState, { type: "hydrate" });
		if (expected.deck) assert.deepEqual(activeDeck(state), expected.deck);
		assert.deepEqual(activeGroup(state).players, legacy.players);
		assert.deepEqual(classicOnly(activeDeck(state).order), stableOrder);
		assert.deepEqual(state.recentCards, expected.recent);
		assert.equal(state.soundPreset, expected.sound);
		for (let i = 0; i < 3; i++) {
			assert.equal(await save(state), "saved");
			state = reducer(reducer(initialState, { type: "hydrate" }), { type: "skip" });
		}
		const copies = damagedCopies(storage);
		assert.deepEqual(
			copies.map(([, copy]) => copy),
			[text],
		);
		assert.match(copies[0][0], /^manic-minute:damaged:extras:/);
	}
	// A lost position is found again from the groups save: the same card, or the original card right after it.
	openStorage([
		[STORAGE_KEY, v2],
		[EXTRAS_KEY, JSON.stringify({ ...extras, decks: [{ ...deck, pos: "x" }] })],
	]);
	const found = activeDeck(reducer(initialState, { type: "hydrate" }));
	assert.deepEqual(found.order, deck.order);
	assert.equal(found.order[found.pos], stableOrder[JSON.parse(v2).groups[0].pos]);
	// Healthy saves make no copies.
	const storage = openStorage([
		[STORAGE_KEY, v2],
		[EXTRAS_KEY, JSON.stringify(extras)],
	]);
	assert.equal(await save(reducer(reducer(initialState, { type: "hydrate" }), { type: "skip" })), "saved");
	assert.equal(damagedCopies(storage).length, 0);
});

test("a damaged position keeps the card order, scores and a copy of the original", async () => {
	const good = await savedMixedGame();
	const v2 = JSON.parse(localStorage.getItem(STORAGE_KEY));
	const extras = localStorage.getItem(EXTRAS_KEY);
	// A shuffled order, so falling back to a new shuffle or the default order can't pass.
	const shuffled = [...order].reverse();
	for (const pos of [undefined, null, -1, 1.5, order.length, 1e9, "7", "x", true, {}, [], [7]]) {
		const damage = (group) => JSON.stringify({ ...v2, groups: [{ ...group, pos }] });
		const withExtras = damage(v2.groups[0]);
		const withoutExtras = damage({ ...v2.groups[0], order: shuffled });
		for (const text of [withExtras, withoutExtras]) {
			const entries = [[STORAGE_KEY, text]];
			if (text === withExtras) entries.push([EXTRAS_KEY, extras]);
			const storage = openStorage(entries);
			const state = reducer(initialState, { type: "hydrate" });
			assert.deepEqual(activeGroup(state).players, good.groups[0].players);
			if (text === withExtras) {
				assert.deepEqual(activeDeck(state), activeDeck(good));
				assert.ok(isMixed(activeDeck(state).order[activeDeck(state).pos]));
				assert.deepEqual(state.recentCards, good.recentCards);
			} else {
				assert.equal(activeDeck(state).pos, 0);
				assert.deepEqual(
					classicOnly(activeDeck(state).order),
					shuffled.map((i) => stableOrder[i]),
				);
				assert.deepEqual(currentCard(state), cards[shuffled[0]].topics);
			}
			assert.equal(await save(state), "saved");
			assert.ok(
				damagedCopies(storage).some(([key, copy]) => key.startsWith("manic-minute:damaged:v2:") && copy === text),
			);
			assert.deepEqual(readSaved().groups, state.groups);
		}
	}
});

test("extras are kept along with the damaged groups they belong to", async () => {
	await savedMixedGame();
	const extras = localStorage.getItem(EXTRAS_KEY);
	const storage = openStorage([
		[STORAGE_KEY, "{broken"],
		[EXTRAS_KEY, extras],
	]);
	assert.equal(await save(reducer(initialState, { type: "hydrate" })), "saved");
	assert.deepEqual(new Set(damagedCopies(storage).map(([, text]) => text)), new Set(["{broken", extras]));
});

test("a save stopped at any write reloads as entirely old or entirely new, and a retry finishes it", async () => {
	const before = await savedMixedGame();
	const entries = [
		[STORAGE_KEY, localStorage.getItem(STORAGE_KEY)],
		[EXTRAS_KEY, localStorage.getItem(EXTRAS_KEY)],
	];
	const pick = ({ groups, recentCards, soundPreset }) => ({ groups, recentCards, soundPreset });
	// Change scores, position, recent cards, sound and the deck's whole order in one save.
	const { order: oldOrder } = activeDeck(before);
	let after = reducer(before, { type: "setSoundPreset", preset: "off" });
	after = { ...after, groups: [{ ...activeGroup(after), pos: oldOrder.length - 1 }] };
	after = reducer(after, { type: "award", playerId: "a" });
	assert.notDeepEqual(classicOnly(activeDeck(after).order), classicOnly(oldOrder));
	const outcomes = [];
	for (let stop = 1; stop <= 5; stop++) {
		// A crash stops every later write too; a full disk may stop only one.
		for (const crash of [true, false]) {
			let armed = true;
			const storage = openStorage(entries, (_key, n) => armed && (crash ? n >= stop : n === stop));
			reducer(initialState, { type: "hydrate" });
			const status = await save(after);
			armed = false;
			const reloaded = readSaved();
			const landed = storage.get(STORAGE_KEY) !== entries[0][1];
			assert.deepEqual(reloaded, landed ? pick(after) : pick(before), `stopped at write ${stop}`);
			outcomes.push([stop, status, landed]);
			// Reloading twice changes nothing, and saving again cleans up and completes.
			assert.deepEqual(readSaved(), reloaded);
			assert.equal(await save(after), "saved");
			assert.deepEqual(readSaved(), pick(after));
			assert.equal(storage.has(PENDING_KEY), false);
			assert.deepEqual([...storage.keys()].sort(), [EXTRAS_KEY, STORAGE_KEY].sort());
		}
	}
	// Record, extras, groups, clear: stopping at the first three keeps the old save.
	assert.deepEqual(
		outcomes.filter((_, i) => i % 2 === 0).map(([, , landed]) => landed),
		[false, false, false, true, true],
	);
	assert.equal(outcomes.at(-1)[1], "saved");
});

test("the same tab can retry after a failed save without a false conflict", async () => {
	const before = await savedMixedGame();
	const entries = [STORAGE_KEY, EXTRAS_KEY].map((key) => [key, localStorage.getItem(key)]);
	for (const failing of [PENDING_KEY, EXTRAS_KEY, STORAGE_KEY]) {
		let full = true;
		const storage = openStorage(entries, (key) => full && key === failing);
		reducer(initialState, { type: "hydrate" });
		const next = reducer(before, { type: "award", playerId: "a" });
		assert.equal(await save(next), "unavailable");
		// A second open tab still sees the old save and doesn't mistake the failure for a change.
		const other = loadState();
		const seen = other.reducer(other.initialState, { type: "hydrate" });
		assert.deepEqual(seen.groups, before.groups);
		full = false;
		assert.equal(await other.save(seen), "saved");
		assert.equal(await save(next), "saved");
		assert.equal(await other.save(other.reducer(seen, { type: "skip" })), "conflict");
		assert.deepEqual(readSaved().groups, next.groups);
		assert.equal(storage.has(PENDING_KEY), false);
	}
});

test("the first release can edit after an interrupted save without picking up its extras", async () => {
	const before = await savedMixedGame();
	const entries = [STORAGE_KEY, EXTRAS_KEY].map((key) => [key, localStorage.getItem(key)]);
	const after = reducer(reducer(before, { type: "setSoundPreset", preset: "off" }), { type: "award", playerId: "a" });
	for (const failing of [STORAGE_KEY, "clear"]) {
		let armed = true;
		const storage = openStorage(entries, (key, n) => armed && (failing === "clear" ? n === 4 : key === failing));
		reducer(initialState, { type: "hydrate" });
		await save(after);
		armed = false;
		assert.ok(storage.has(PENDING_KEY));
		const old = JSON.parse(storage.get(STORAGE_KEY));
		old.groups[0].pos++;
		old.groups[0].players[0].score++;
		storage.set(STORAGE_KEY, JSON.stringify(old));
		const back = reducer(initialState, { type: "hydrate" });
		// Scores and position always follow the first release. Extras fall back to the last save known to be whole.
		assert.equal(activeGroup(back).players[0].score, old.groups[0].players[0].score);
		assert.deepEqual(currentCard(back), cards[old.groups[0].order[old.groups[0].pos]].topics);
		assert.deepEqual(activeDeck(back).order, activeDeck(before).order);
		assert.equal(back.soundPreset, "quiet");
		assert.deepEqual(back.recentCards, before.recentCards);
		assert.equal(await save(back), "saved");
		assert.equal(storage.has(PENDING_KEY), false);
		assert.deepEqual(readSaved().groups, back.groups);
	}
});
