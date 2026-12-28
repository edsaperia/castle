// What a heist in the campaign came to: won or not, and how many stars (#161). All of it is `verdictOn`, so that a change of
// the rules is a change of one function.
import type { CrewName } from '../heist/ask';
import { LOOT } from '../heist/loot';
import type { Plan } from '../heist/plan';
import type { HeistEnd } from '../heist/rounds';
import { isGreatPrize, type ThingKind } from '../play/carry';

export type Stars = 0 | 1 | 2 | 3;

/** What a heist set out for, before anybody left or was caught: a plan loses the beats that are left out. */
export interface SetOut {
  readonly crew: readonly CrewName[];
  readonly loot: readonly { readonly kind: ThingKind; readonly round: number }[];
}
export const setOutOf = ({ crew, beats }: Pick<Plan, 'crew' | 'beats'>): SetOut => ({
  crew, loot: beats.flatMap(({ item, round = 1 }) => (item ? [{ kind: item.kind, round }] : [])),
});

export interface Verdict {
  /** It opens the next castle. */
  readonly isWon: boolean;
  readonly stars: Stars;
  /** What the next star would take, or why it was not won. */
  readonly next?: string;
}

/** The shares of the loot, by its worth and the great prize aside, that the second and the third star ask for. */
export const SHARES = { second: 0.25, third: 0.75 } as const;

const worthOf = (loot: SetOut['loot']) => loot.reduce((sum, { kind }) => sum + (LOOT[kind]?.worth ?? 0), 0);

/**
 * **Won**, and one star: everybody is home, however early they left (Ed, 2026-12-27: "Winning a castle is the lowest level of
 * not pushing your luck"). Nobody is while the plan is blown, or with one of them left behind. **Two**: deeper than the
 * first round, with the great prize or a quarter of the rest. **Three**: the great prize, and three quarters of the rest. `freed` is
 * whether the friend who is locked up there was sprung, where the heist can tell: without them it is not won.
 */
export function verdictOn({ crew, loot }: SetOut, { kind, escapes }: HeistEnd, freed?: boolean): Verdict {
  if (kind === 'blown') return { isWon: false, stars: 0, next: 'Leave while there is time, and the castle is won.' };
  if (crew.some((who) => !escapes.some((one) => one.who === who))) return { isWon: false, stars: 0, next: 'Somebody was left behind. Everybody home, and it is won.' };
  if (freed === false) return { isWon: false, stars: 0, next: 'Your friend is still behind bars. Bring them home, and it is won.' };
  const out = new Set(escapes.flatMap(({ carrying }) => carrying));
  const carried = loot.filter((one) => out.has(one.kind));
  const [all, own] = [loot, carried].map((some) => worthOf(some.filter((one) => !isGreatPrize(one.kind))));
  const prize = loot.find((one) => isGreatPrize(one.kind));
  const its = LOOT[prize?.kind ?? 'Crown']!.name;
  if (prize && out.has(prize.kind)) return own >= all * SHARES.third ? { isWon: true, stars: 3 } : { isWon: true, stars: 2, next: `The ${its} and nearly all the rest: three stars.` };
  const isDeeper = carried.some(({ round }) => round > 1);
  return isDeeper && own >= all * SHARES.second
    ? { isWon: true, stars: 2, next: `With the ${its} and nearly all the rest: three stars.` }
    : { isWon: true, stars: 1, next: 'Go deeper, and bring more: two stars.' };
}
