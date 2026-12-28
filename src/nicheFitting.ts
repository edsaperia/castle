// What stands in a spiral stair's niche (#213), as plain data: what it can be, how it is chosen, and where a flame is.
// The things are made in `src/props/nicheThings.ts` and put in the niches by `src/castle/furnish.ts`.
import { metres } from './scale';

export type NicheThing = 'Niche candle' | 'Oil lamp' | 'Carved head' | 'Jug';

/** How far out from the niche's back each stands, and how high its flame is over its foot, if it has one. */
/**
 * How far a niche's back is from the middle of its wall: a little short of it, so that what the room behind has in its
 * own half of the wall, such as the foot of a vault, never shows in the niche.
 */
export const NICHE_BACK = 0.055;

export const NICHE_THING = { out: metres(0.085), candleFlame: metres(0.2), lampFlame: metres(0.075) } as const;

/** How wide and how high each is as `src/props/nicheThings.ts` makes it, flames aside (checked in test/castleFurnishings.test.ts). */
export const NICHE_SIZES: Readonly<Record<NicheThing, { width: number; height: number }>> = {
  'Niche candle': { width: 0.072, height: 0.1 },
  'Oil lamp': { width: 0.054, height: 0.05 },
  'Carved head': { width: 0.084, height: 0.174 },
  'Jug': { width: 0.066, height: 0.108 },
};

/** So many niches of a stair at most have a light in them: half of the six a room is lit by. */
export const MOST_NICHE_LIGHTS = 3;

export const isLight = (kind: NicheKind): boolean => kind === 'Niche candle' || kind === 'Oil lamp';

export type NicheKind = NicheThing | 'Stone beast' | 'Shield';
/** How often each is in a niche, as against the others: the lights most, for the steps need them. */
const NICHE_KINDS: readonly (readonly [NicheKind, number])[] = [['Niche candle', 3], ['Oil lamp', 2], ['Stone beast', 1.5], ['Carved head', 1], ['Jug', 1], ['Shield', 1]];

/**
 * What is in the next niche up a stair, from a chance in [0, 1) and what is in those below it: never what is in the one
 * just below, never the shield if it is in one of the three below, never the beast where the castle's house has none in stone (`isInStone`), no
 * more lights once a stair has `MOST_NICHE_LIGHTS`, for a room is lit by six lamps at most, and no shield where it would
 * hang too high. But a light, whatever the stair has, where `mustLight` (the last niche of a turn with none yet) or where
 * neither of the two below has one, so that one in three at least has.
 */
export function nicheKind(roll: number, below: readonly NicheKind[], hasHouse: boolean, fitsShield = true, mustLight = false): NicheKind {
  const lights = below.filter(isLight).length;
  const isDark = mustLight || (below.length >= 2 && !below.slice(-2).some(isLight));
  const allowed = NICHE_KINDS.filter(([kind]) => kind !== below.at(-1) && (isDark
    ? isLight(kind)
    : !(kind === 'Shield' && below.slice(-3).includes('Shield')) && (hasHouse || kind !== 'Stone beast') && (fitsShield || kind !== 'Shield') && !(isLight(kind) && lights >= MOST_NICHE_LIGHTS)));
  let left = roll * allowed.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [kind, weight] of allowed) if ((left -= weight) < 0) return kind;
  return allowed.at(-1)![0];
}
