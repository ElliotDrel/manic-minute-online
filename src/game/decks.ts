import classic from "@/data/cards.json";
import mixedTopics from "@/data/mixed-topics.json";

export type Card = readonly [string, string];
export type Deck = { order: string[]; pos: number };

const classicIds = classic.map(({ id }) => id);
const cardById = new Map(classic.map(({ id, topics }) => [id, topics as unknown as Card]));
const topicById = new Map(mixedTopics.map(({ id, topic }) => [id, topic]));
const RECENT_LIMIT = 20;
export const DECK_SIZE = classicIds.length + Math.floor(topicById.size / 2);
// Frozen index-to-ID mapping for the 135 cards in numeric saves and v1 backups.
const legacyIds = Array.from({ length: 135 }, (_, i) => `classic-${String(i + 1).padStart(3, "0")}`);
// The worst possible date and roommate are too similar to be useful choices on the same card.
const EXCLUDED_PAIR = "mix:new-001:new-017";

function pairId(a: string, b: string): string {
	return a < b ? `mix:${a}:${b}` : `mix:${b}:${a}`;
}

function mixedPair(id: string): [string, string] | null {
	const [type, a, b, extra] = id.split(":");
	return type === "mix" && extra === undefined && a < b && id !== EXCLUDED_PAIR && topicById.has(a) && topicById.has(b)
		? [a, b]
		: null;
}

export function cardAt(deck: Deck): Card {
	const id = deck.order[deck.pos];
	const pair = id ? mixedPair(id) : null;
	if (pair) {
		const a = topicById.get(pair[0]);
		const b = topicById.get(pair[1]);
		if (a !== undefined && b !== undefined) return [a, b];
	}
	return cardById.get(id) ?? (classic[0].topics as unknown as Card);
}

function shuffle<T>(array: T[]): T[] {
	for (let i = array.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[array[i], array[j]] = [array[j], array[i]];
	}
	return array;
}

function mixedCards(topicIds: string[], recentTopics: ReadonlySet<string> = new Set()): string[] {
	// Pair fresh topics together as much as possible. This leaves more fresh cards up front.
	const topics = [
		...shuffle(topicIds.filter((id) => !recentTopics.has(id))),
		...shuffle(topicIds.filter((id) => recentTopics.has(id))),
	];
	const blocked = topics.findIndex(
		(topic, i) => i % 2 === 0 && i + 1 < topics.length && pairId(topic, topics[i + 1]) === EXCLUDED_PAIR,
	);
	if (blocked >= 0) {
		if (topics.length < 3) return [];
		const swap = blocked === 0 ? 2 : blocked - 1;
		[topics[blocked + 1], topics[swap]] = [topics[swap], topics[blocked + 1]];
	}
	const order: string[] = [];
	for (let i = 0; i + 1 < topics.length; i += 2) order.push(pairId(topics[i], topics[i + 1]));
	return order;
}

export function freshDeck(recent: string[] = [], last?: string): Deck {
	const seen = new Set(recent);
	const seenTopics = new Set(recent.flatMap((id) => mixedPair(id) ?? []));
	const cards = [...classicIds, ...mixedCards([...topicById.keys()], seenTopics)];
	const wasSeen = (id: string) => seen.has(id) || (mixedPair(id)?.some((topic) => seenTopics.has(topic)) ?? false);
	const fresh = shuffle(cards.filter((id) => !wasSeen(id)));
	const repeated = shuffle(cards.filter(wasSeen));
	const front = fresh.length ? fresh : repeated;
	if (front.length > 1 && front[0] === last) {
		const j = 1 + Math.floor(Math.random() * (front.length - 1));
		[front[0], front[j]] = [front[j], front[0]];
	}
	return { order: [...fresh, ...repeated], pos: 0 };
}

function isLegacyOrder(order: unknown[]): order is number[] {
	return (
		order.length === legacyIds.length &&
		order.every((i) => typeof i === "number" && Number.isInteger(i) && i >= 0 && i < legacyIds.length)
	);
}

/** Preserve saved order/position by ID, adding mixed cards behind the current card. */
export function readDeck(raw: unknown): Deck {
	if (!raw || typeof raw !== "object" || !("order" in raw) || !("pos" in raw)) return freshDeck();
	const { order, pos } = raw;
	if (
		!Array.isArray(order) ||
		new Set(order).size !== order.length ||
		typeof pos !== "number" ||
		!Number.isInteger(pos) ||
		pos < 0 ||
		pos >= order.length
	)
		return freshDeck();
	const ids: string[] = isLegacyOrder(order)
		? order.map((i) => legacyIds[i])
		: order.every((id) => typeof id === "string")
			? order
			: [];
	if (!ids.length) return freshDeck();
	const usedTopics = new Set<string>();
	const kept: string[] = [];
	let newPos = 0;
	for (const [i, id] of ids.entries()) {
		if (!cardById.has(id)) {
			const pair = mixedPair(id);
			if (!pair || pair.some((topic) => usedTopics.has(topic))) continue;
			for (const topic of pair) usedTopics.add(topic);
		}
		kept.push(id);
		if (i < pos) newPos++;
	}
	if (!kept.length) return freshDeck();
	const existing = new Set(kept);
	const missingClassic = shuffle(classicIds.filter((id) => !existing.has(id)));
	const newMixed = mixedCards([...topicById.keys()].filter((id) => !usedTopics.has(id)));
	const upcoming = kept.slice(newPos + 1);
	for (const id of newMixed) upcoming.splice(Math.floor(Math.random() * (upcoming.length + 1)), 0, id);
	const nextOrder = [...kept.slice(0, newPos + 1), ...upcoming, ...missingClassic];
	return newPos < nextOrder.length ? { order: nextOrder, pos: newPos } : freshDeck();
}

export function readRecent(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	const valid = value.filter((id): id is string => typeof id === "string" && (cardById.has(id) || !!mixedPair(id)));
	return [...new Set(valid)].slice(0, RECENT_LIMIT);
}

export function rememberCard(recent: string[], id: string | undefined): string[] {
	if (!id || id === recent[0]) return recent;
	return [id, ...recent.filter((cardId) => cardId !== id)].slice(0, RECENT_LIMIT);
}
