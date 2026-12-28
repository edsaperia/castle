// What stands in a spiral stair's niche (#213), as plain data: what it can be, how it is chosen, and where a flame is.
// The things are made in `src/props/nicheThings.ts` and put in the niches by `src/castle/furnish.ts`.
import { metres } from './scale';

export type NicheThing = 'Niche candle' | 'Oil lamp' | 'Carved head' | 'Jug';

/** How far out from the niche's back each stands, and how high its flame is over its foot, if it has one. */
export const NICHE_THING = { out: metres(0.13), candleFlame: metres(0.2), lampFlame: metres(0.075) } as const;

export type NicheKind = NicheThing | 'Stone beast' | 'Shield';
/** How often each is in a niche, as against the others: the lights most, for the steps need them. */
const NICHE_KINDS: readonly (readonly [NicheKind, number])[] = [['Niche candle', 3], ['Oil lamp', 2], ['Stone beast', 1.5], ['Carved head', 1], ['Jug', 1], ['Shield', 1]];

/**
 * What is in the next niche up a stair, from a chance in [0, 1) and what is in those below it: never what is in the one
 * just below, never the shield if it is in one of the three below, and never the beast for a castle that is nobody's.
 */
export function nicheKind(roll: number, below: readonly NicheKind[], hasHouse: boolean): NicheKind {
  const allowed = NICHE_KINDS.filter(([kind]) => kind !== below.at(-1) && !(kind === 'Shield' && below.slice(-3).includes('Shield')) && (hasHouse || kind !== 'Stone beast'));
  let left = roll * allowed.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [kind, weight] of allowed) if ((left -= weight) < 0) return kind;
  return allowed.at(-1)![0];
}
