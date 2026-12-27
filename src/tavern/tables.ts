// Whose table it is: the tavern near a castle, who sits there, and what they wear. Who goes to a castle of the campaign, and
// whom it frees, is said with the castles themselves; its tavern and the outfit are said here, by its id. Every other castle
// has the smoky corner, with all four (docs/TAVERN.md, *A tavern for each castle*).
import { castleNamed, crewOf } from '../campaign/castles';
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

/**
 * One that is not here has the corner, in what they have always worn. From the third castle they wear that too, until the leather
 * is made (Ed, 2026-12-27: "start as rags and end as fine leather armour"): outfits 3 to 5 are still the finery.
 */
const NEAR: Readonly<Record<string, Pick<Table, 'at' | 'outfit'>>> = {
  mousehold: { at: 'barn', outfit: 1 },
  'belfry-crag': { at: 'corner', outfit: 2 },
  houndsmoor: { at: 'shepherds', outfit: 2 },
  goosemere: { at: 'harbour', outfit: 2 },
  'peacock-bridge': { at: 'inn', outfit: 2 },
  owlscar: { at: 'lodge', outfit: 2 },
  foxhall: { at: 'hotel', outfit: 2 },
};

/** The table for the campaign's castle of that id, or the one for any other. */
export function tableAt(id: string | null | undefined): Table {
  const castle = castleNamed(id ?? null);
  return castle ? { ...ANY_TABLE, ...NEAR[castle.id], crew: crewOf(castle), ...(castle.frees && { freed: castle.frees }) } : ANY_TABLE;
}

/** Those who sit there at home, after a win or without one. */
export const homeAt = ({ crew, freed }: Table, isWon: boolean): readonly Sitter[] => SITTERS.filter((who) => crew.includes(who) || (isWon && who === freed));

/** What is to be seen there, in words. */
export function wordsFor({ at, crew }: Pick<Table, 'at' | 'crew'>): string {
  const names = crew.map((who) => `a ${who}`);
  const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'nobody';
  return `${TAVERNS[at].words}. ${all[0].toUpperCase()}${all.slice(1)} ${names.length > 1 ? 'sit round' : 'sits at'} a table with a castle’s plan on it, by the light of a candle.`;
}
