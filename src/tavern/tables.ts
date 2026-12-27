// Whose table it is: the tavern near a castle, who sits there, and what they wear. A campaign's castles are named here by their
// fixed names; every other castle has the smoky corner, with all four (docs/TAVERN.md, *A tavern for each castle*).
import type { Outfit } from '../crew/storybook/outfits';
import { SITTERS, type Sitter } from './crewAtTable';
import { TAVERNS, type TavernName } from './taverns';

export interface Table {
  readonly at: TavernName;
  /** Who is seated, drawn, looked at and spoken to. The other places stand empty. */
  readonly crew: readonly Sitter[];
  /** A friend whom the heist sets free: they sit down with the others at home, after a win. */
  readonly freed?: Sitter;
  readonly outfit: Outfit;
}

export const ANY_TABLE: Table = { at: 'corner', crew: SITTERS, outfit: 2 };

const AT_CASTLES: Readonly<Record<string, Table>> = {
  mousehold: { at: 'barn', crew: ['fox'], freed: 'mouse', outfit: 1 },
  'belfry-crag': { at: 'corner', crew: ['fox', 'mouse'], freed: 'bat', outfit: 2 },
  houndsmoor: { at: 'shepherds', crew: ['fox', 'mouse', 'bat'], freed: 'dachshund', outfit: 3 },
};

/** The table for a castle of that name, or the one for any other. */
export const tableAt = (castle: string | null | undefined): Table => (castle && Object.hasOwn(AT_CASTLES, castle) ? AT_CASTLES[castle] : ANY_TABLE);

/** Those who sit there at home, after a win or without one. */
export const homeAt = ({ crew, freed }: Table, isWon: boolean): readonly Sitter[] => SITTERS.filter((who) => crew.includes(who) || (isWon && who === freed));

/** What is to be seen there, in words. */
export function wordsFor({ at, crew }: Pick<Table, 'at' | 'crew'>): string {
  const names = crew.map((who) => `a ${who}`);
  const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'nobody';
  return `${TAVERNS[at].words}. ${all[0].toUpperCase()}${all.slice(1)} ${names.length > 1 ? 'sit round' : 'sits at'} a table with a castle’s plan on it, by the light of a candle.`;
}
