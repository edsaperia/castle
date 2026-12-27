// Pick up a thing in a room: a goblet from a long table, a book from a reading table, the crown from its stand. Done once
// it is in the player's hands.
import type { BeatKind } from './kind';

const NAMES: Record<string, string> = { Goblet: 'goblet', Book: 'book', Candlestick: 'candlestick', 'Chess king': 'chess king', 'Chess pawn': 'chess pawn', Crown: 'crown' };
export const thingName = (kind: string): string => NAMES[kind] ?? kind.toLowerCase();

export const pickUp: BeatKind = {
  kind: 'pick up',
  fits: ({ source }) => (source ? { item: { kind: source.kind, at: source.at, on: source.on } } : undefined),
  act: (_, item) => `take the ${thingName(item!.kind)} from ${item!.on}`,
  isDone: (_, { hasItem }) => hasItem,
};
