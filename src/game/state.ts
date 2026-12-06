import cards from "@/data/cards.json";

export type Card = readonly [string, string];
const CARDS: readonly Card[] = cards as unknown as Card[];

type Mode = "timer" | "cards";
type Screen = "home" | "rules" | "players" | "card" | "timer" | "award";
type Player = { id: string; name: string; score: number };
export type TopicPick = 0 | 1 | null;

type FinishedGame = { id: string; finishedAt: string; players: Player[] };
export type Group = {
	id: string;
	name: string;
	players: Player[];
	order: number[];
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
};

type Saved = Pick<State, "groups" | "activeGroupId" | "seenRules">;

export type Action =
	| { type: "hydrate" }
	| { type: "home" }
	| { type: "play"; mode: Mode }
	| { type: "players" }
	| { type: "closePlayers" }
	| { type: "rules" }
	| { type: "closeRules" }
	| { type: "pick"; topic: 0 | 1 }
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

export const STORAGE_KEY = "manic-minute:v2";
const LEGACY_STORAGE_KEY = "manic-minute:v1";

// The last value this tab read or wrote. Refuse to overwrite changes made by another tab.
let lastSnapshot: string | null = null;
let legacySnapshot: string | null = null;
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
	groups: [{ id: "default", name: "My group", players: [], order: [], pos: 0, games: [] }],
	activeGroupId: "default",
	seenRules: false,
};

function shuffle(n: number): number[] {
	const a = Array.from({ length: n }, (_, i) => i);
	for (let i = n - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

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

/** A valid deck is a permutation of every card index. */
function isDeck(order: unknown): order is number[] {
	if (!Array.isArray(order) || order.length !== CARDS.length) return false;
	return new Set(order).size === CARDS.length && order.every((i) => Number.isInteger(i) && i >= 0 && i < CARDS.length);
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

/** Card-count changes reset only the deck, keeping players and results. */
function readGroup(value: unknown): Group | null {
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
	const validDeck = isDeck(value.order);
	const order = validDeck ? (value.order as number[]) : shuffle(CARDS.length);
	const pos =
		validDeck && Number.isInteger(value.pos) && (value.pos as number) >= 0 && (value.pos as number) < CARDS.length
			? (value.pos as number)
			: 0;
	return { id: value.id, name: value.name.trim(), players: value.players, games: value.games, order, pos };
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

/** Read legacy data only until this version has its own save; older tabs cannot overwrite it. */
function load(): Saved {
	let raw: Record<string, unknown> = {};
	try {
		lastSnapshot = localStorage.getItem(STORAGE_KEY);
		legacySnapshot = lastSnapshot === null ? localStorage.getItem(LEGACY_STORAGE_KEY) : null;
		const parsed: unknown = JSON.parse(lastSnapshot ?? legacySnapshot ?? "{}");
		if (isRecord(parsed)) raw = parsed;
	} catch {
		// Corrupt JSON or blocked storage: start fresh.
	}
	let groups = Array.isArray(raw.groups) ? raw.groups.map(readGroup).filter((group) => group !== null) : [];
	const normalized: Group[] = [];
	for (const group of groups) {
		if (!normalized.some((existing) => existing.id === group.id)) {
			normalized.push({ ...group, name: uniqueGroupName(group.name, normalized) });
		}
	}
	groups = normalized;
	if (!groups.length) {
		const players = Array.isArray(raw.players) ? raw.players.filter(isPlayer).slice(0, 10) : [];
		const legacy = readGroup({ ...initialState.groups[0], players, order: raw.order, pos: raw.pos });
		groups = [legacy ?? { ...initialState.groups[0], order: shuffle(CARDS.length) }];
	}
	const activeGroupId = groups.some((group) => group.id === raw.activeGroupId)
		? (raw.activeGroupId as string)
		: groups[0].id;
	return { groups, activeGroupId, seenRules: raw.seenRules === true };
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
		const saved: Saved = { groups: state.groups, activeGroupId: state.activeGroupId, seenRules: state.seenRules };
		const text = JSON.stringify(saved);
		if (localStorage.getItem(STORAGE_KEY) !== lastSnapshot) return "conflict";
		if (lastSnapshot === null && localStorage.getItem(LEGACY_STORAGE_KEY) !== legacySnapshot) return "conflict";
		if (text !== lastSnapshot) {
			localStorage.setItem(STORAGE_KEY, text);
			lastSnapshot = text;
		}
		return "saved";
	} catch {
		return "unavailable";
	}
}

export function exportBackup(state: State): string {
	return JSON.stringify({ format: "manic-minute-backup", version: 1, groups: state.groups });
}

/** Imports are copies: existing local groups are never overwritten. Reject malformed backups as a whole. */
export function importBackup(text: string): Group[] {
	const raw: unknown = JSON.parse(text);
	if (
		!isRecord(raw) ||
		raw.format !== "manic-minute-backup" ||
		raw.version !== 1 ||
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
	const group = activeGroup(state);
	return CARDS[group.order[group.pos] ?? 0];
}

function nextCard(state: State): State {
	const group = activeGroup(state);
	const pos = group.pos + 1;
	if (pos < group.order.length) return { ...updateGroup(state, { pos }), pick: null };
	// Deck finished: never deal the card that was just played first.
	const order = shuffle(CARDS.length);
	if (order.length > 1 && order[0] === group.order[group.pos]) {
		const j = 1 + Math.floor(Math.random() * (order.length - 1));
		[order[0], order[j]] = [order[j], order[0]];
	}
	return { ...updateGroup(state, { order, pos: 0 }), pick: null };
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
			return { ...state, screen: "card", mode: action.mode, pick: null };
		case "players":
			return { ...state, screen: "players", back: state.screen === "players" ? "home" : state.screen };
		case "closePlayers":
			return { ...state, screen: state.back };
		case "rules":
			return { ...state, screen: "rules", back: state.screen === "rules" ? "home" : state.screen };
		case "closeRules":
			return { ...state, screen: state.back, seenRules: true };
		case "pick":
			return { ...state, pick: action.topic };
		case "start":
			return state.pick === null ? state : { ...state, screen: "timer" };
		case "finish":
			return { ...state, screen: "award" };
		case "skip":
			return { ...nextCard(state), screen: "card" };
		case "award": {
			const players = group.players.map((p) =>
				p.id === action.playerId ? { ...p, score: Math.min(Number.MAX_SAFE_INTEGER, p.score + 1) } : p,
			);
			return { ...nextCard(updateGroup(state, { players })), screen: "card" };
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
						order: shuffle(CARDS.length),
						pos: 0,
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
