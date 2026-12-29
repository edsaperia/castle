// Which holds have a button (docs/minigames/climb.md): of all that are in reach, those that lead on, and one that is a gamble;
// no more than a few, and none so near another that one thumb would be on both. Plain data.
import { metres } from '../../scale';
import { effort, type Climb } from './holds';
import { HOOK, IVY_SLACK, LEAP, OFFERED, PAWS_UP, SPRING } from './measures';

export interface Offer {
  readonly hold: number;
  /** Only a clean spring goes so far: it is gone again with the moment for one. */
  readonly needsSpring: boolean;
}

/** Where a hold is seen on the wall: a ledge is under the feet, and a beam has its loop hanging from it. */
export function seenAt({ kind, u, v }: Climb['holds'][number]): { u: number; v: number } {
  return { u, v: v - (kind === 'ledge' ? PAWS_UP - metres(0.02) : kind === 'beam' ? metres(0.3) : metres(0.08)) };
}

/** How many leaps it still is to the top from each hold, by those that need no clean spring; a beam counts for more, and ivy a little. */
export function leapsLeft({ holds }: Pick<Climb, 'holds'>): readonly number[] {
  const left = holds.map(({ kind }) => (kind === 'top' ? 0 : Infinity));
  for (let isBetter = true; isBetter;) {
    isBetter = false;
    holds.forEach((from, i) => holds.forEach((to, j) => {
      if (i === j || !canGo(holds, i, j)) return;
      const cost = left[j] + (from.kind === 'beam' ? 1 : to.kind === 'beam' ? 1.5 : to.kind === 'ivy' ? 1.3 : 1);
      if (cost < left[i] - 1e-9) [left[i], isBetter] = [cost, true];
    }));
  }
  return left;
}

/** Whether one goes from a hold to another: by a leap, so much `further` than a plain one; by the hook, from the ledge that is laid before its beam; and off the rope to the hold laid beyond it. */
export function canGo(holds: Climb['holds'], from: number, to: number, further = 1, at: { readonly u: number; readonly v: number } = holds[from]): boolean {
  if (from === to) return false;
  if (holds[from].kind === 'beam') return to === from + 1;
  const [du, dv] = [holds[to].u - at.u, holds[to].v - at.v];
  if (holds[to].kind === 'beam') return from === to - 1 && Math.hypot(du, dv) <= HOOK.range;
  return effort(du, dv) <= LEAP * further;
}

/**
 * The holds to be offered to one who hangs on `from`, or is about to: the best first. `isMoment` while a clean spring can
 * still be made of it, and `at` where the paws are, if the hold has slid.
 */
export function offersFrom({ holds, wall }: Pick<Climb, 'holds'> & { readonly wall: Pick<Climb['wall'], 'seenFrom'> }, left: readonly number[], from: number, isMoment: boolean, at?: { readonly u: number; readonly v: number }): Offer[] {
  if (holds[from].kind === 'beam') return [{ hold: from + 1, needsSpring: false }];
  const plain = holds[from].kind === 'ivy' ? IVY_SLACK : 1;
  const all = holds.flatMap((_, hold): Offer[] => {
    if (left[hold] === Infinity) return [];
    if (canGo(holds, from, hold, plain, at)) return [{ hold, needsSpring: false }];
    return isMoment && canGo(holds, from, hold, SPRING.further, at) ? [{ hold, needsSpring: true }] : [];
  }).sort((a, b) => left[a.hold] - left[b.hold] || a.hold - b.hold);
  const best = all.find(({ needsSpring }) => !needsSpring);
  if (!best) return all.slice(0, 1);
  const isOn = ({ hold }: Offer) => left[hold] < left[from] - 1e-9;
  // The gamble: what gives, or takes a clean spring, and is as far on as the best or further.
  const isGamble = ({ hold, needsSpring }: Offer) => (needsSpring || holds[hold].kind === 'loose' || holds[hold].kind === 'ivy') && left[hold] <= left[best.hold] + 0.5;
  const others = all.filter((one) => one !== best && isOn(one));
  const chosen = [best];
  // A wall that is looked along has its holds nearer to each other in the picture.
  const narrowed = Math.cos(wall.seenFrom?.slant ?? 0);
  const isApart = (one: Offer) => chosen.every((other) => {
    const [a, b] = [seenAt(holds[one.hold]), seenAt(holds[other.hold])];
    return Math.hypot((a.u - b.u) * narrowed, a.v - b.v) >= OFFERED.apart;
  });
  for (const one of [...others.filter(isGamble).slice(0, 1), ...others.filter((other) => !isGamble(other))]) if (chosen.length < OFFERED.most && isApart(one)) chosen.push(one);
  // With nothing else to choose, one that leads neither on nor back: a leap for nothing, for whoever does not look.
  const aside = all.find((one) => !one.needsSpring && left[one.hold] <= left[from] + 0.31 && isApart(one));
  if (chosen.length === 1 && aside) chosen.push(aside);
  return chosen;
}
