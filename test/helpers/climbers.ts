// Players for the climb, played by a script: each sees what a person sees (where the holds are, what the button would do
// now, the guard) and is as quick and as sure of the thumb as its kind. An instrument for tuning, and for the tests.
import { createRng } from '../../src/rng';
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { startClimb, type ClimbRun } from '../../src/minigames/climb/climb';
import { effort, type Climb } from '../../src/minigames/climb/holds';
import { GUARD, LEAP, REACH, SPRING } from '../../src/minigames/climb/measures';

export type Player = (run: ClimbRun) => Asked;
export const TICK = 1 / 60;

interface Skill {
  /** Seconds from the paws' landing to the next press; below 0, it is pressed before they land. And how unsteady that is. */
  delay: number;
  jitter: number;
  /** How far off the thumb points, in radians. */
  wobble: number;
  /** Whether it plans on clean springs. */
  springs: boolean;
  /** How often it waits for the guard, from 0 to 1, and takes a moment on the rope to let go. */
  care: number;
  letsGo: number;
}

const SKILLS = {
  /** Knows the wall and leaps in time. */
  master: { delay: 0.02, jitter: 0.03, wobble: 0.08, springs: true, care: 1, letsGo: 0.03 },
  /** Has played a few times. */
  practised: { delay: 0.16, jitter: 0.09, wobble: 0.16, springs: false, care: 0.8, letsGo: 0.12 },
  /** Looks first at each hold, and is unsure of the thumb. */
  careful: { delay: 0.65, jitter: 0.25, wobble: 0.22, springs: false, care: 0.8, letsGo: 0.2 },
  /** Slow, wobbly, and hardly minds the guard. */
  poor: { delay: 0.9, jitter: 0.4, wobble: 0.5, springs: false, care: 0.3, letsGo: 0.35 },
} satisfies Record<string, Skill>;

const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** The next hold towards the top, by the fewest leaps, from each hold. */
function wayUp({ holds }: Climb, springs: boolean): (number | undefined)[] {
  const steps = holds.map(() => Infinity);
  const next: (number | undefined)[] = holds.map(() => undefined);
  const top = holds.findIndex(({ kind }) => kind === 'top');
  steps[top] = 0;
  for (let round = 0; round < holds.length; round++) {
    holds.forEach((from, i) => holds.forEach((to, j) => {
      if (i === j) return;
      let cost: number | undefined;
      if (from.kind === 'beam') cost = j === i + 1 ? 1 : undefined;
      else if (to.kind === 'beam') cost = Math.hypot(to.u - from.u, to.v - from.v) < LEAP * 1.6 && to.v > from.v ? 2.5 : undefined;
      else {
        const far = effort(to.u - from.u, to.v - from.v) / LEAP;
        cost = far <= 1 ? 1 : springs && far <= SPRING.further * 0.97 && i > 0 ? 1.05 : undefined;
        if (cost !== undefined && to.kind === 'ivy') cost += 0.3;
      }
      if (cost !== undefined && steps[j] + cost < steps[i] - 1e-9) [steps[i], next[i]] = [steps[j] + cost, j];
    }));
  }
  return next;
}

export function player(name: keyof typeof SKILLS, climb: Climb, seed: number): Player {
  const skill = SKILLS[name];
  const rng = createRng(seed * 977 + 5);
  const next = wayUp(climb, skill.springs);
  const { holds } = climb;
  let [planned, was] = [0, ''];
  let off = 0;
  let minds = true;
  let seenAim = 0;
  let isGuardKnown = false;
  /** Where a flight off the rope is going. */
  let flownTo: number | undefined;
  return (run) => {
    const { doing, spot, guard } = run;
    if (!guard) isGuardKnown = false;
    else if (!isGuardKnown) [isGuardKnown, minds] = [true, rng() < skill.care];
    const onto = doing.kind === 'holds' || doing.kind === 'lies' ? doing.hold : doing.kind === 'leaps' || doing.kind === 'reaches' ? doing.to : doing.kind === 'flies' ? flownTo : undefined;
    if (doing.kind === 'swings') {
      flownTo = run.aim?.hold;
      seenAim = run.aim && run.climb.holds[run.aim.hold].v > holds[doing.beam].v - LEAP * 1.3 && run.aim.hold === next[doing.beam] ? seenAim + TICK : 0;
      if (seenAim <= skill.letsGo) return NOTHING_ASKED;
      seenAim = 0;
      return { ...NOTHING_ASKED, press: true };
    }
    if (onto === undefined) return NOTHING_ASKED;
    const key = `${onto}`;
    if (key !== was) {
      was = key;
      planned = skill.delay + normal(rng) * skill.jitter;
      off = normal(rng) * skill.wobble;
    }
    const to = holds[next[onto] ?? onto];
    const from = doing.kind === 'holds' ? spot : holds[onto];
    const way = Math.atan2(to.v - from.v, to.u - from.u) + off;
    const point = { right: Math.cos(way), up: Math.sin(way) };
    // Keeps still while the guard is near below.
    const isWatched = guard && minds && Math.abs(guard.u - spot.u) < GUARD.hears * 1.5 && (guard.u - spot.u) * guard.way < GUARD.hears;
    if (isWatched) return NOTHING_ASKED;
    const sinceLanding = doing.kind === 'holds' ? run.time - doing.since : doing.kind === 'leaps' ? run.time - doing.began - doing.takes : -1;
    if (doing.kind === 'lies' || doing.kind === 'flies' || sinceLanding < planned) return { ...NOTHING_ASKED, ...point };
    // The ring is on another hold than the one meant: the thumb moves a little, and tries again.
    if (doing.kind === 'holds' && run.aim && run.aim.hold !== next[onto] && next[onto] !== undefined && sinceLanding < 1.2) {
      off = (rng() - 0.5) * 1.2;
      planned = sinceLanding + (skill.delay > 0.3 ? 0.15 : 0.03);
      return { ...NOTHING_ASKED, ...point };
    }
    // A hold too far without a clean spring is gone to another way: whatever the button offers.
    planned = Infinity;
    if (doing.kind === 'holds') planned = sinceLanding + 0.5;
    return { ...point, press: true, isHeld: true };
  };
}

/** Presses as fast as a thumb can, with the stick straight up. */
export const masher = (): Player => {
  let t = 0;
  return () => ({ right: 0, up: 1, press: t++ % 9 === 0, isHeld: true });
};
/** The same with no stick at all, and only the ring to say where. */
export const hammerer = (): Player => {
  let t = 0;
  return () => ({ ...NOTHING_ASKED, press: t++ % 9 === 0, isHeld: true });
};
/** The stick anyhow, a new way each half second, and a press now and then. */
export const random = (seed: number): Player => {
  const rng = createRng(seed + 99);
  let [t, angle] = [0, 0];
  return () => {
    if (t++ % 30 === 0) angle = rng() * 2 * Math.PI;
    return { right: Math.cos(angle), up: Math.sin(angle), press: rng() < 1 / 40, isHeld: false };
  };
};
/** The stick alone, towards the next hold, and the button only where nothing is near enough to reach. */
export function reacher(climb: Climb, seed: number): Player {
  const slow = player('careful', climb, seed);
  const next = wayUp(climb, false);
  return (run) => {
    const { doing } = run;
    if (doing.kind !== 'holds') return doing.kind === 'reaches' ? NOTHING_ASKED : slow(run);
    const [here, to] = [run.spot, climb.holds[next[doing.hold] ?? doing.hold]];
    if (effort(to.u - here.u, to.v - here.v) > REACH || to.kind === 'beam') return slow(run);
    const way = Math.atan2(to.v - here.v, to.u - here.u);
    return { right: Math.cos(way), up: Math.sin(way), press: false, isHeld: false };
  };
}

export const NAMES = ['master', 'practised', 'careful', 'poor', 'reacher', 'masher', 'hammerer', 'random'] as const;
export const playerNamed = (name: (typeof NAMES)[number], climb: Climb, seed: number): Player =>
  name === 'masher' ? masher() : name === 'hammerer' ? hammerer() : name === 'random' ? random(seed) : name === 'reacher' ? reacher(climb, seed) : player(name, climb, seed);

/** Plays a climb to its end, or gives up after five minutes. */
export function play(climb: Climb, who: Player): ClimbRun {
  const run = startClimb(climb);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
