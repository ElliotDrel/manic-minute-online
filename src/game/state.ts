import cards from "@/data/cards.json";

export type Card = readonly [string, string];
export const CARDS: readonly Card[] = cards as unknown as Card[];

export type Mode = "timer" | "cards";
export type Screen = "home" | "rules" | "players" | "card" | "timer" | "award";
export type Player = { id: string; name: string; score: number };
export type TopicPick = 0 | 1 | null;

export type State = {
  ready: boolean;
  screen: Screen;
  /** Where the players and rules screens return to. */
  back: Screen;
  mode: Mode;
  /** Shuffled card indexes; `pos` walks through them so nothing repeats until the deck runs out. */
  order: number[];
  pos: number;
  pick: TopicPick;
  players: Player[];
  /** First-timers get the How to play walkthrough once, automatically. */
  seenRules: boolean;
};

type Saved = Pick<State, "order" | "pos" | "players" | "seenRules">;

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
  | { type: "resetScores" };

const STORAGE_KEY = "manic-minute:v1";

export const initialState: State = {
  ready: false,
  screen: "home",
  back: "home",
  mode: "timer",
  order: [],
  pos: 0,
  pick: null,
  players: [],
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

function isPlayer(p: unknown): p is Player {
  const v = p as Player;
  return typeof v?.id === "string" && typeof v.name === "string" && Number.isInteger(v.score) && v.score >= 0;
}

/** A valid deck is a permutation of every card index (so a changed cards.json resets it). */
function isDeck(order: unknown): order is number[] {
  if (!Array.isArray(order) || order.length !== CARDS.length) return false;
  const seen = new Set(order);
  return seen.size === CARDS.length && order.every((i) => Number.isInteger(i) && i >= 0 && i < CARDS.length);
}

/** Reads saved progress, keeping whatever parts are valid; bad data must never crash the app. */
function load(): Saved {
  let raw: Partial<Saved> = {};
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    // Corrupt JSON or blocked storage: start fresh.
  }
  const players = Array.isArray(raw.players) ? raw.players.filter(isPlayer) : [];
  const seenRules = raw.seenRules === true;
  if (!isDeck(raw.order)) return { order: shuffle(CARDS.length), pos: 0, players, seenRules };
  const pos = Number.isInteger(raw.pos) && raw.pos! >= 0 && raw.pos! < CARDS.length ? raw.pos! : 0;
  return { order: raw.order, pos, players, seenRules };
}

export function save(state: State) {
  if (!state.ready) return;
  try {
    const saved: Saved = { order: state.order, pos: state.pos, players: state.players, seenRules: state.seenRules };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Private mode or blocked storage: the game still works, it just forgets on reload.
  }
}

export function currentCard(state: State): Card {
  return CARDS[state.order[state.pos] ?? 0];
}

function nextCard(state: State): State {
  const pos = state.pos + 1;
  if (pos < state.order.length) return { ...state, pos, pick: null };
  // Deck finished: reshuffle, but never deal the card that was just played first.
  const order = shuffle(CARDS.length);
  if (order.length > 1 && order[0] === state.order[state.pos]) {
    const j = 1 + Math.floor(Math.random() * (order.length - 1));
    [order[0], order[j]] = [order[j], order[0]];
  }
  return { ...state, order, pos: 0, pick: null };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate": {
      const saved = load();
      return { ...state, ...saved, ready: true, screen: saved.seenRules ? "home" : "rules", back: "home" };
    }
    case "home":
      return { ...state, screen: "home", pick: null };
    case "play":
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
      const players = state.players.map((p) =>
        p.id === action.playerId ? { ...p, score: p.score + 1 } : p,
      );
      return { ...nextCard({ ...state, players }), screen: "card" };
    }
    case "addPlayer": {
      const name = action.name.trim().slice(0, 20);
      if (!name) return state;
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      return { ...state, players: [...state.players, { id, name, score: 0 }] };
    }
    case "removePlayer":
      return { ...state, players: state.players.filter((p) => p.id !== action.id) };
    case "adjust":
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === action.id ? { ...p, score: Math.max(0, p.score + action.delta) } : p,
        ),
      };
    case "resetScores":
      return { ...state, players: state.players.map((p) => ({ ...p, score: 0 })) };
  }
}
