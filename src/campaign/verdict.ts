// What a heist in the campaign came to: won or not, and how many stars (#161). All of it is `verdictOn`, so that a change of
// the rules is a change of one function.
import type { CrewName } from '../heist/ask';
import type { Plan } from '../heist/plan';
import type { HeistEnd } from '../heist/rounds';
import type { ThingKind } from '../play/carry';

export type Stars = 0 | 1 | 2 | 3;

/** What a heist set out for, before anybody left or was caught: a plan loses the beats that are left out. */
export interface SetOut {
  readonly crew: readonly CrewName[];
  readonly loot: readonly { readonly kind: ThingKind; readonly round: number }[];
}
export const setOutOf = ({ crew, beats, set }: Pick<Plan, 'crew' | 'beats' | 'set'>): SetOut => ({
  crew, loot: [...beats.flatMap(({ item, round = 1 }) => (item ? [{ kind: item.kind, round }] : [])), ...(set?.pieces.map(() => ({ kind: set.kind, round: set.round })) ?? [])],
});

export interface Verdict {
  /** It opens the next castle. */
  readonly isWon: boolean;
  readonly stars: Stars;
  /** Why it was not won. */
  readonly why?: string;
}

/** What the next star would take, by how many a castle has. The stars are the map's, and nobody in the story knows of them (Ed, 2026-12-28: "the stars aren't diegetic; just UI on the map"). */
export const NEXT_STAR: Readonly<Record<Stars, string>> = {
  0: 'Bring everybody home: one star.',
  1: 'Bring something out from deeper in: two stars.',
  2: 'Bring everything out: three stars.',
  3: 'Everybody is home, and everything is out.',
};

/**
 * **Won**, and one star: everybody is home, however early they left (Ed, 2026-12-27: "Winning a castle is the lowest level of
 * not pushing your luck"). Nobody is while the plan is blown, or with one of them left behind. **Two**: with something from
 * deeper than the first round. **Three**: with everything there was to take, each piece of a set. `freed` is whether the friend who is locked up
 * there was sprung, where the heist can tell: without them it is not won.
 */
export function verdictOn({ crew, loot }: SetOut, { kind, escapes }: HeistEnd, freed?: boolean): Verdict {
  if (kind === 'blown') return { isWon: false, stars: 0, why: 'Not this time. Get out before the time runs out, with anything at all, and it’s ours.' };
  if (crew.some((who) => !escapes.some((one) => one.who === who))) return { isWon: false, stars: 0, why: 'Somebody was left behind. Everybody home, and it is won.' };
  if (freed === false) return { isWon: false, stars: 0, why: 'Your friend is still behind bars. Bring them home, and it is won.' };
  const out = escapes.flatMap(({ carrying }) => carrying);
  // A thing for a thing: of a set, as many as came out.
  const carried = loot.filter(({ kind: one }, i) => out.filter((had) => had === one).length > loot.slice(0, i).filter((before) => before.kind === one).length);
  if (!carried.some(({ round }) => round > 1)) return { isWon: true, stars: 1 };
  return { isWon: true, stars: carried.length === loot.length ? 3 : 2 };
}
