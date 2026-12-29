// Players for the climb, played by a script: each sees what a person sees (which holds have a button, the ring that closes,
// the guard) and is as quick and as sure of the thumb as its kind. An instrument for tuning, and for the tests.
import { NOTHING_DONE } from '../../src/deeds/deed';
import { createRng } from '../../src/rng';
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { idOf } from '../../src/minigames/climb/buttons';
import { startClimb, type ClimbRun } from '../../src/minigames/climb/climb';
import { effort, type Climb } from '../../src/minigames/climb/holds';
import { GUARD, LEAP, SPRING } from '../../src/minigames/climb/measures';

/** The hold that is pressed in this tick, if any is. */
export type Player = (run: ClimbRun) => number | undefined;
/** The same as the page tells of it. */
export const askedOf = (pressed: number | undefined): Asked => ({ ...NOTHING_ASKED, deeds: new Map(pressed === undefined ? [] : [[idOf(pressed), { ...NOTHING_DONE, isShown: true, isPressed: true, isDone: true }]]) });
export const TICK = 1 / 60;

interface Skill {
  /** Seconds from the paws' landing to the next press; below 0, it is pressed before they land. And how unsteady that is. */
  delay: number;
  jitter: number;
  /** How often the thumb comes down on another button than the one meant, or, where there is only one, beside it. */
  misses: number;
  /** Whether it plans on clean springs. */
  springs: boolean;
  /** How often it waits for the guard, from 0 to 1, and how long after the ring has closed it lets go of the rope. */
  care: number;
  letsGo: number;
}

const SKILLS = {
  /** Knows the wall and leaps in time. */
  master: { delay: 0.02, jitter: 0.03, misses: 0.01, springs: true, care: 1, letsGo: 0.03 },
  /** Has played a few times. */
  practised: { delay: 0.16, jitter: 0.09, misses: 0.03, springs: false, care: 0.8, letsGo: 0.12 },
  /** Looks first at each hold, and is unsure of the thumb. */
  careful: { delay: 0.65, jitter: 0.25, misses: 0.06, springs: false, care: 0.8, letsGo: 0.2 },
  /** Slow, wobbly, and hardly minds the guard. */
  poor: { delay: 0.9, jitter: 0.4, misses: 0.2, springs: false, care: 0.3, letsGo: 0.35 },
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
  let [planned, was, isMissing] = [0, '', false];
  let minds = true;
  /** Since when it would be time to let go of the rope, and how long after that this one does. */
  let lit: number | undefined;
  let letsGo = 0;
  let isGuardKnown = false;
  return (run) => {
    const { doing, spot, guard, offers } = run;
    if (!guard) isGuardKnown = false;
    else if (!isGuardKnown) [isGuardKnown, minds] = [true, rng() < skill.care];
    if (doing.kind === 'swings') {
      if (run.moment?.isNow && lit === undefined) [lit, letsGo] = [run.time, Math.max(0, skill.letsGo + (normal(rng) * skill.letsGo) / 3)];
      if (lit === undefined || run.time - lit < letsGo) return undefined;
      lit = undefined;
      return offers[0]?.hold;
    }
    const onto = doing.kind === 'holds' || doing.kind === 'lies' ? doing.hold : doing.kind === 'leaps' || doing.kind === 'reaches' ? doing.to : undefined;
    if (onto === undefined || !offers.length) return undefined;
    if (`${onto}` !== was) [was, planned, isMissing] = [`${onto}`, skill.delay + normal(rng) * skill.jitter, rng() < skill.misses];
    // Keeps still while the guard is near below.
    if (guard && minds && Math.abs(guard.u - spot.u) < GUARD.hears * 1.5 && (guard.u - spot.u) * guard.way < GUARD.hears) return undefined;
    const sinceLanding = doing.kind === 'holds' ? run.time - doing.since : doing.kind === 'leaps' ? run.time - doing.began - doing.takes : -1;
    if (doing.kind === 'lies' || sinceLanding < planned) return undefined;
    // Pressed once; and again after a moment, if nothing has come of it.
    planned = doing.kind === 'holds' ? sinceLanding + 0.5 : 0.5;
    const meant = offers.find(({ hold }) => hold === next[onto]) ?? offers[0];
    if (!isMissing) return meant.hold;
    isMissing = false;
    return offers.find((one) => one !== meant)?.hold;
  };
}

/** Presses as fast as two thumbs can, whatever there is. */
export const masher = (): Player => {
  let t = 0;
  return ({ offers }) => (t++ % 9 === 0 && offers.length ? offers[Math.floor(t / 9) % offers.length].hold : undefined);
};
/** The same on the button that leads on best. */
export const hammerer = (): Player => {
  let t = 0;
  return ({ offers }) => (t++ % 9 === 0 ? offers[0]?.hold : undefined);
};
/** Any of them, now and then. */
export const random = (seed: number): Player => {
  const rng = createRng(seed + 99);
  return ({ offers }) => (rng() < 1 / 40 && offers.length ? offers[Math.floor(rng() * offers.length)].hold : undefined);
};

export const NAMES = ['master', 'practised', 'careful', 'poor', 'masher', 'hammerer', 'random'] as const;
export const playerNamed = (name: (typeof NAMES)[number], climb: Climb, seed: number): Player =>
  name === 'masher' ? masher() : name === 'hammerer' ? hammerer() : name === 'random' ? random(seed) : player(name, climb, seed);

/** Plays a climb to its end, or gives up after five minutes. */
export function play(climb: Climb, who: Player): ClimbRun {
  const run = startClimb(climb);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
