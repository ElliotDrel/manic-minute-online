import {
	type Card,
	cardAt,
	freshDeck,
	isIntactDeck,
	readDeck,
	readRecent,
	rememberCard,
	restoreDeck,
	toLegacyDeck,
} from "@/game/decks";
import { isSoundPreset, type SoundPreset } from "@/game/sound";

export type { Card } from "@/game/decks";

type Mode = "timer" | "cards";
type Screen = "home" | "rules" | "players" | "card" | "timer" | "award";
type Player = { id: string; name: string; score: number };
export type TopicPick = 0 | 1 | null;

type FinishedGame = { id: string; finishedAt: string; players: Player[] };
export type Group = {
	id: string;
	name: string;
	players: Player[];
	order: string[];
	pos: number;
	games: FinishedGame[];
};

export type State = {
	ready: boolean;
	screen: Screen;
	/** Where the players and rules screens return to. */
	back: Screen;
	mode: Mode;
	pick: TopicPick;
	groups: Group[];
	activeGroupId: string;
	/** First-timers get the How to play walkthrough once, on their first Play. */
	seenRules: boolean;
	recentCards: string[];
	soundPreset: SoundPreset;
};

type Saved = Pick<State, "groups" | "activeGroupId" | "seenRules" | "recentCards" | "soundPreset">;
type Snapshot = { raw: Record<string, unknown>; groups: Group[]; intact: boolean };

export type Action =
	| { type: "hydrate" }
	| { type: "home" }
	| { type: "play"; mode: Mode }
	| { type: "players" }
	| { type: "closePlayers" }
	| { type: "rules" }
	| { type: "closeRules" }
	| { type: "pick"; topic: 0 | 1 }
	| { type: "setSoundPreset"; preset: SoundPreset }
	| { type: "start" }
	| { type: "finish" }
	| { type: "skip" }
	| { type: "award"; playerId: string | null }
	| { type: "addPlayer"; name: string }
	| { type: "removePlayer"; id: string }
	| { type: "adjust"; id: string; delta: number }
	| { type: "finishGame"; id: string; finishedAt: string }
	| { type: "addGroup"; id: string; name: string }
	| { type: "selectGroup"; id: string }
	| { type: "renameGroup"; name: string }
	| { type: "deleteGroup" }
	| { type: "importGroups"; groups: Group[] };

// Groups, scores and history, in exactly the format the first release reads and writes. A cached copy
// of that release can open and change this save, so never put anything here that it would discard.
export const STORAGE_KEY = "manic-minute:v2";
// What the first release doesn't know about: full decks with mixed cards, recent cards and sounds.
export const EXTRAS_KEY = "manic-minute:extras";
// Exists only while both keys above are being replaced. See readExtras.
const PENDING_KEY = "manic-minute:pending";
const LEGACY_STORAGE_KEY = "manic-minute:v1";
const DAMAGED_KEY = "manic-minute:damaged";

// The last values this tab read or wrote. Refuse to overwrite changes made by another tab.
let lastSnapshot: string | null = null;
let lastExtras: string | null = null;
// These could not be read in full, so keep the originals before replacing them.
let damagedSnapshot = false;
let damagedExtras = false;
// Set only while the legacy save is in use, so a late write by an old tab is caught before the first save.
let legacySnapshot: string | null | undefined;
export type SaveStatus = "saved" | "unavailable" | "conflict";

export function newId(): string {
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export const initialState: State = {
	ready: false,
	screen: "home",
	back: "home",
	mode: "timer",
	pick: null,
	groups: [
		{
			id: "default",
			name: "My group",
			players: [],
			order: [],
			pos: 0,
			games: [],
		},
	],
	activeGroupId: "default",
	seenRules: false,
	recentCards: [],
	soundPreset: "classic",
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlayer(value: unknown): value is Player {
	return (
		isRecord(value) &&
		typeof value.id === "string" &&
		value.id.length > 0 &&
		typeof value.name === "string" &&
		value.name.trim().length > 0 &&
		value.name.length <= 20 &&
		Number.isSafeInteger(value.score) &&
		(value.score as number) >= 0
	);
}

function isPlayers(value: unknown): value is Player[] {
	return (
		Array.isArray(value) &&
		value.length <= 10 &&
		value.every(isPlayer) &&
		new Set(value.map((p) => p.id)).size === value.length
	);
}

function isGame(value: unknown): value is FinishedGame {
	return (
		isRecord(value) &&
		typeof value.id === "string" &&
		value.id.length > 0 &&
		typeof value.finishedAt === "string" &&
		Number.isFinite(Date.parse(value.finishedAt)) &&
		isPlayers(value.players)
	);
}

function readGroup(value: unknown, fullDeck?: unknown): Group | null {
	if (
		!isRecord(value) ||
		typeof value.id !== "string" ||
		!value.id ||
		typeof value.name !== "string" ||
		!value.name.trim() ||
		value.name.length > 40 ||
		!isPlayers(value.players) ||
		!Array.isArray(value.games) ||
		!value.games.every(isGame) ||
		new Set(value.games.map((game) => game.id)).size !== value.games.length
	)
		return null;
	return {
		id: value.id,
		name: value.name.trim(),
		players: value.players,
		games: value.games,
		...(restoreDeck(value, fullDeck) ?? freshDeck()),
	};
}

export function activeGroup(state: State): Group {
	return state.groups.find((group) => group.id === state.activeGroupId) ?? state.groups[0];
}

function updateGroup(state: State, change: Partial<Group>): State {
	return {
		...state,
		groups: state.groups.map((group) => (group.id === state.activeGroupId ? { ...group, ...change } : group)),
	};
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
	const seen = new Set<string>();
	return items.filter(({ id }) => !seen.has(id) && seen.add(id));
}

function recoverPlayers(value: unknown): Player[] {
	return Array.isArray(value) ? uniqueById(value.filter(isPlayer)).slice(0, 10) : [];
}

/** Local saves keep every valid player and game when an entry is damaged. Backups stay all-or-nothing. */
function recoverGroup(value: unknown, fullDeck?: unknown): Group | null {
	if (!isRecord(value)) return null;
	const games = (Array.isArray(value.games) ? value.games : [])
		.map((game) => (isRecord(game) ? { ...game, players: recoverPlayers(game.players) } : game))
		.filter(isGame);
	return readGroup({ ...value, players: recoverPlayers(value.players), games: uniqueById(games) }, fullDeck);
}

function parseRecord(text: string | null): Record<string, unknown> {
	try {
		const raw: unknown = JSON.parse(text ?? "{}");
		return isRecord(raw) ? raw : {};
	} catch {
		return {};
	}
}

function readSnapshot(text: string | null, extras: Record<string, unknown> = {}): Snapshot | null {
	const raw = parseRecord(text);
	const saved: unknown[] = Array.isArray(raw.groups) ? raw.groups : [];
	const decks = (Array.isArray(extras.decks) ? extras.decks : []).filter(isRecord);
	const groups = saved
		.map((group) => recoverGroup(group, isRecord(group) ? decks.find(({ id }) => id === group.id) : undefined))
		.filter((group) => group !== null);
	if (groups.length) {
		const intact =
			saved.every((group) => readGroup(group) && readDeck(group)) &&
			new Set(groups.map(({ id }) => id)).size === saved.length;
		return { raw, groups, intact };
	}
	if (!Array.isArray(raw.players)) return null;
	const group = recoverGroup({ ...initialState.groups[0], players: raw.players, order: raw.order, pos: raw.pos });
	return group && { raw, groups: [group], intact: false };
}

function isIntactExtras(text: string | null): boolean {
	if (text === null) return true;
	const { decks, recentCards, soundPreset } = parseRecord(text);
	return (
		Array.isArray(decks) &&
		decks.every((deck) => isRecord(deck) && typeof deck.id === "string" && isIntactDeck(deck)) &&
		new Set(decks.map(({ id }) => id)).size === decks.length &&
		Array.isArray(recentCards) &&
		readRecent(recentCards).length === recentCards.length &&
		isSoundPreset(soundPreset)
	);
}

/** A short fingerprint, so a large history is not stored twice just to recognize it. */
function digest(text: string): string {
	let a = 0xdeadbeef;
	let b = 0x41c6ce57;
	for (let i = 0; i < text.length; i++) {
		a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
		b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
	}
	return `${text.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

function readPending(text: string | null): { snapshot: string; extras: string | null } | null {
	const { snapshot, extras } = parseRecord(text);
	return typeof snapshot === "string" && (typeof extras === "string" || extras === null) ? { snapshot, extras } : null;
}

/**
 * The extras that belong with this groups save. Replacing both keys first records the old extras and a
 * fingerprint of the new groups save. If that save never arrived, the new extras don't count.
 */
function readExtras(snapshot: string | null): string | null {
	const extras = localStorage.getItem(EXTRAS_KEY);
	const pending = readPending(localStorage.getItem(PENDING_KEY));
	return !pending || (snapshot !== null && digest(snapshot) === pending.snapshot) ? extras : pending.extras;
}

/** Copy damaged text aside once. The same text always gets the same key, so retries add no copies. */
function keepDamaged(name: string, text: string | null) {
	if (text === null) return;
	const key = `${DAMAGED_KEY}:${name}:${digest(text)}`;
	const existing = localStorage.getItem(key);
	if (existing !== text) localStorage.setItem(existing === null ? key : `${key}:${newId()}`, text);
}

/** Finish cleaning up after an interrupted save. Runs under the save lock. */
function settlePending() {
	const text = localStorage.getItem(PENDING_KEY);
	if (text === null) return;
	if (!readPending(text)) keepDamaged("pending", text);
	if (lastExtras === null) localStorage.removeItem(EXTRAS_KEY);
	else if (localStorage.getItem(EXTRAS_KEY) !== lastExtras) localStorage.setItem(EXTRAS_KEY, lastExtras);
	localStorage.removeItem(PENDING_KEY);
}

/** Read the original scoreboard only when there is no usable current save. */
function load(): Saved {
	let snapshot: Snapshot | null = null;
	let extras: Record<string, unknown> = {};
	lastSnapshot = null;
	lastExtras = null;
	damagedSnapshot = false;
	damagedExtras = false;
	legacySnapshot = undefined;
	try {
		lastSnapshot = localStorage.getItem(STORAGE_KEY);
		lastExtras = readExtras(lastSnapshot);
		extras = parseRecord(lastExtras);
		snapshot = readSnapshot(lastSnapshot, extras);
		damagedSnapshot = lastSnapshot !== null && !snapshot?.intact;
		// Extras only make sense with their groups, so keep both when the groups are damaged.
		damagedExtras = damagedSnapshot || !isIntactExtras(lastExtras);
		if (!snapshot) {
			legacySnapshot = localStorage.getItem(LEGACY_STORAGE_KEY);
			snapshot = readSnapshot(legacySnapshot);
		}
	} catch {
		// Storage may be blocked; continue in memory.
	}
	const raw = snapshot?.raw ?? {};
	let groups = snapshot?.groups ?? [];
	const normalized: Group[] = [];
	for (const group of groups) {
		if (!normalized.some((existing) => existing.id === group.id)) {
			normalized.push({ ...group, name: uniqueGroupName(group.name, normalized) });
		}
	}
	groups = normalized;
	if (!groups.length) groups = [{ ...initialState.groups[0], ...freshDeck() }];
	const activeGroupId = groups.some((group) => group.id === raw.activeGroupId)
		? (raw.activeGroupId as string)
		: groups[0].id;
	return {
		groups,
		activeGroupId,
		seenRules: raw.seenRules === true,
		recentCards: readRecent(extras.recentCards),
		soundPreset: isSoundPreset(extras.soundPreset) ? extras.soundPreset : "classic",
	};
}

/** Lock the read/check/write together. Without locks, keep the game playable and offer a backup. */
export async function save(state: State): Promise<SaveStatus> {
	if (!state.ready) return "saved";
	if (!globalThis.navigator?.locks) return "unavailable";
	try {
		return await navigator.locks.request(STORAGE_KEY, () => saveSnapshot(state));
	} catch {
		return "unavailable";
	}
}

function saveSnapshot(state: State): SaveStatus {
	if (!state.ready) return "saved";
	try {
		const { groups, activeGroupId, seenRules, recentCards, soundPreset } = state;
		const text = JSON.stringify({
			groups: groups.map(({ id, name, players, games, ...deck }) => ({
				id,
				name,
				players,
				games,
				...toLegacyDeck(deck),
			})),
			activeGroupId,
			seenRules,
		});
		const decks = groups.map(({ id, order, pos }) => ({ id, order, pos }));
		const extras = JSON.stringify({ decks, recentCards, soundPreset });
		if (localStorage.getItem(STORAGE_KEY) !== lastSnapshot) return "conflict";
		if (readExtras(lastSnapshot) !== lastExtras) return "conflict";
		if (legacySnapshot !== undefined && localStorage.getItem(LEGACY_STORAGE_KEY) !== legacySnapshot) return "conflict";
		if (damagedSnapshot) keepDamaged("v2", lastSnapshot);
		if (damagedExtras) keepDamaged("extras", lastExtras);
		settlePending();
		const newSnapshot = text !== lastSnapshot;
		const newExtras = extras !== lastExtras;
		if (newSnapshot && newExtras) {
			localStorage.setItem(PENDING_KEY, JSON.stringify({ snapshot: digest(text), extras: lastExtras }));
		}
		if (newExtras) localStorage.setItem(EXTRAS_KEY, extras);
		if (newSnapshot) localStorage.setItem(STORAGE_KEY, text);
		// Both are stored. Until here a failure leaves the last values alone, so a retry starts over.
		lastSnapshot = text;
		lastExtras = extras;
		damagedSnapshot = false;
		damagedExtras = false;
		if (newSnapshot) legacySnapshot = undefined;
		if (newSnapshot && newExtras) localStorage.removeItem(PENDING_KEY);
		return "saved";
	} catch {
		return "unavailable";
	}
}

export function exportBackup(state: State): string {
	return JSON.stringify({ format: "manic-minute-backup", version: 2, groups: state.groups });
}

/** Imports are copies: existing local groups are never overwritten. Reject malformed backups as a whole. */
export function importBackup(text: string): Group[] {
	const raw: unknown = JSON.parse(text);
	if (
		!isRecord(raw) ||
		raw.format !== "manic-minute-backup" ||
		(raw.version !== 1 && raw.version !== 2) ||
		!Array.isArray(raw.groups) ||
		!raw.groups.length
	)
		throw new Error("Invalid backup");
	return raw.groups.map((value) => {
		const group = readGroup(value);
		if (!group) throw new Error("Invalid backup");
		return { ...group, id: newId() };
	});
}

export function currentCard(state: State): Card {
	return cardAt(activeGroup(state));
}

function showCard(state: State): State {
	const { order, pos } = activeGroup(state);
	return { ...state, screen: "card", recentCards: rememberCard(state.recentCards, order[pos]) };
}

function nextCard(state: State): State {
	const { order, pos } = activeGroup(state);
	const deck = pos + 1 < order.length ? { order, pos: pos + 1 } : freshDeck(state.recentCards, order[pos]);
	return showCard({ ...updateGroup(state, deck), pick: null });
}

function uniqueGroupName(name: string, groups: Group[]): string {
	name = name.trim();
	let candidate = name;
	for (let suffix = 2; groups.some((group) => group.name.trim().toLowerCase() === candidate.toLowerCase()); suffix++) {
		const ending = ` (${suffix})`;
		candidate = name.slice(0, 40 - ending.length) + ending;
	}
	return candidate;
}

export function reducer(state: State, action: Action): State {
	const group = activeGroup(state);
	switch (action.type) {
		case "hydrate": {
			return { ...state, ...load(), ready: true };
		}
		case "home":
			return { ...state, screen: "home", pick: null };
		case "play":
			if (!state.seenRules) return { ...state, screen: "rules", back: "card", mode: action.mode, pick: null };
			return showCard({ ...state, mode: action.mode, pick: null });
		case "players":
			return { ...state, screen: "players", back: state.screen === "players" ? "home" : state.screen };
		case "closePlayers":
			return state.back === "card" ? showCard(state) : { ...state, screen: state.back };
		case "rules":
			return { ...state, screen: "rules", back: state.screen === "rules" ? "home" : state.screen };
		case "closeRules":
			return state.back === "card"
				? showCard({ ...state, seenRules: true })
				: { ...state, screen: state.back, seenRules: true };
		case "setSoundPreset":
			return { ...state, soundPreset: action.preset };
		case "pick":
			return { ...state, pick: action.topic };
		case "start":
			return state.pick === null ? state : { ...state, screen: "timer" };
		case "finish":
			return { ...state, screen: "award" };
		case "skip":
			return nextCard(state);
		case "award": {
			const players = group.players.map((p) =>
				p.id === action.playerId ? { ...p, score: Math.min(Number.MAX_SAFE_INTEGER, p.score + 1) } : p,
			);
			return nextCard(updateGroup(state, { players }));
		}
		case "addPlayer": {
			const name = action.name.trim().slice(0, 20);
			if (!name || group.players.length >= 10) return state;
			const id = newId();
			return updateGroup(state, { players: [...group.players, { id, name, score: 0 }] });
		}
		case "removePlayer":
			return updateGroup(state, { players: group.players.filter((p) => p.id !== action.id) });
		case "adjust":
			return updateGroup(state, {
				players: group.players.map((p) =>
					p.id === action.id
						? { ...p, score: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, p.score + action.delta)) }
						: p,
				),
			});
		case "finishGame":
			if (state.back === "award" || !group.players.length || group.games.some((game) => game.id === action.id))
				return state;
			return {
				...updateGroup(state, {
					games: [
						{ id: action.id, finishedAt: action.finishedAt, players: group.players.map((p) => ({ ...p })) },
						...group.games,
					],
					players: group.players.map((p) => ({ ...p, score: 0 })),
				}),
				back: "home",
				pick: null,
			};
		case "addGroup": {
			const name = action.name.trim().slice(0, 40);
			if (!name || state.groups.some((group) => group.id === action.id)) return state;
			return {
				...state,
				groups: [
					...state.groups,
					{
						id: action.id,
						name: uniqueGroupName(name, state.groups),
						players: [],
						...freshDeck(state.recentCards),
						games: [],
					},
				],
				activeGroupId: action.id,
				pick: null,
				back: "home",
			};
		}
		case "selectGroup":
			return state.groups.some((group) => group.id === action.id)
				? { ...state, activeGroupId: action.id, pick: null, back: "home" }
				: state;
		case "deleteGroup": {
			if (state.groups.length <= 1) return state;
			const groups = state.groups.filter((item) => item.id !== state.activeGroupId);
			return { ...state, groups, activeGroupId: groups[0].id, pick: null, back: "home" };
		}
		case "renameGroup": {
			const name = action.name.trim().slice(0, 40);
			return name
				? updateGroup(state, {
						name: uniqueGroupName(
							name,
							state.groups.filter((item) => item.id !== group.id),
						),
					})
				: state;
		}
		case "importGroups": {
			if (!action.groups.length) return state;
			const groups = [...state.groups];
			for (const imported of action.groups) groups.push({ ...imported, name: uniqueGroupName(imported.name, groups) });
			return { ...state, groups, activeGroupId: action.groups[0].id, pick: null, back: "home" };
		}
	}
}
