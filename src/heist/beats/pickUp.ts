// Pick up a thing in a room: a goblet from a long table, a book from a reading table, the great prize from its stand. Done once
// it is in the player's hands.
import type { ThingKind } from '../../play/carry';
import { LOOT } from '../loot';
import type { BeatKind } from './kind';

export const thingName = (kind: string): string => LOOT[kind as ThingKind]?.name ?? kind.toLowerCase();

export const pickUp: BeatKind = {
  kind: 'pick up',
  fits: ({ source }) => (source ? { item: { kind: source.kind, at: source.at, on: source.on, ...(source.turn === undefined ? {} : { turn: source.turn }) } } : undefined),
  act: (_, item) => `we take the ${thingName(item!.kind)} from ${item!.on}`,
  isDone: (_, { hasItem }) => hasItem,
};
