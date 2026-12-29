// Balancing (docs/minigames/balance.md), tick by tick, as plain numbers, so that a script can play it: along a beam or a ledge, high
// up. Holding the button is to go, upright, and every step rocks Fox: the stick, to the left and right, is what keeps the
// lean from growing. Let go, and Fox is down on all fours, and nothing moves it: that is for the gusts, which are seen coming.
import { createRng } from '../../rng';
import { length, sub, type Vec } from '../../play/vec';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { BALANCE, BEGINS, CALM_FIRST, CROSSES, GRIPS, GUST, LEANS, LINGERS, ON_ROPE, PACE, ROPE, SLIP, SOON, WALL, WHISKER } from './measures';
import type { Course, Stretch } from './place';

export type BalanceKind = 'up' | 'down' | 'gust comes' | 'gust' | 'whisker' | 'stood it' | 'slipped' | 'over' | 'across';
export interface BalanceRun {
  readonly course: Course;
  readonly time: number;
  readonly took: number;
  /** Which stretch it is on, and how far along it, from 0 to its length. */
  readonly on: number;
  readonly far: number;
  readonly long: number;
  readonly at: Vec;
  readonly lean: number;
  readonly pace: number;
  readonly isUp: boolean;
  /** Seconds that Fox has hung from it, having slipped, if so. */
  readonly hangs: number | undefined;
  /** The rope that it is on is swinging: to be waited for. */
  readonly isSwinging: boolean;
  /** Hanging, how far up again: from 0 to 1. */
  readonly climbs: number;
  /** It can climb up now, for the asking. */
  readonly canClimb: boolean;
  /** The side it slipped to last: -1 left, 1 right. */
  readonly fellTo: number;
  /** Which way the next gust or this one blows, how near it is, 0 to 1, and how hard it blows now, 0 to 1. */
  readonly gust: { readonly way: number; readonly nears: number; readonly blows: number };
  /** Seconds until it is blowing, or 0 while it is. */
  readonly until: number;
  /** From 1 as the picture goes over from one stretch to the next, down to 0. */
  readonly crosses: number;
  readonly slowed: number;
  readonly whiskers: number;
  readonly slips: number;
  readonly isAcross: boolean;
  readonly happenings: readonly Happening<BalanceKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const beginsOn = ({ kind }: Stretch): number => (kind === 'beam' ? BEGINS : kind === 'rope' ? ON_ROPE : 0);
const longOf = ({ from, to }: Stretch) => length(sub(to, from));
/** The seconds that it takes to go all along it. */
const goesFor = ({ stretches }: Pick<Course, 'stretches'>): number => stretches.reduce((sum, one) => sum + (longOf(one) - beginsOn(one)) / PACE.goes, 0);
/** What share of the calms a short way has: a rope the whole, for it has to hang still again between two gusts. */
const calmsOf = (course: Course): number => (course.stretches.some(({ kind }) => kind === 'rope') ? 1 : clamp(goesFor(course) / SOON.long, SOON.least, 1));
/** At an easy pace, with a gust let by now and then. */
export const parOf = (course: Course): number => {
  const { calm } = BALANCE[course.round];
  const goes = goesFor(course);
  return Math.round(3 + goes + (goes / (((calm[0] + calm[1]) / 2) * calmsOf(course) + GUST.warns)) * (GUST.blows + (course.stretches.some(({ kind }) => kind === 'rope') ? ROPE.beats : 0.5)));
};
const LONGEST = 4;

export function startBalance(course: Course): BalanceRun {
  const own = BALANCE[course.round];
  const rng = createRng(course.seed * 71 + course.round);
  const par = parOf(course);
  const happenings: Happening<BalanceKind>[] = [];
  let [time, clock, given, slow] = [0, 0, 0, 0];
  let [on, far, lean, moves, pace] = [0, beginsOn(course.stretches[0]), 0, 0, 0];
  let isUp = false;
  let downAt = -9;
  let hangs: number | undefined;
  /** Hanging, the button has been let go since the slip; and since when Fox climbs up. */
  let isLoose = false;
  /** How often it has touched the wall lately. */
  let touched = 0;
  let climbs: number | undefined;
  let fellTo = 1;
  let crosses = 0;
  /** How far a rope has swung aside, in shares of the most, and how fast it goes. */
  let [swung, swings] = [0, 0];
  let [whiskers, slips, steady] = [0, 0, 1];
  const calms = calmsOf(course);
  const calm = () => (own.calm[0] + (own.calm[1] - own.calm[0]) * rng()) * calms;
  /** The gust to come, or that blows: its way, and when it begins to blow. */
  let gust = { way: rng() < 0.5 ? -1 : 1, at: (course.round === 1 ? SOON.learns : 0) + SOON.first[0] + (SOON.first[1] - SOON.first[0]) * rng() + GUST.warns, isTold: false, isBlowing: false };
  /** Up all through this gust so far. */
  let isStood = false;
  /** And did something about it. */
  let isMet = false;
  let overAt: number | undefined;
  let isAcross = false;
  let result: MinigameResult | undefined;
  const stretch = () => course.stretches[on];

  const tell = (kind: BalanceKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > 24) happenings.shift();
  };
  /** Outside, the wind comes along the wall and off it: it always pushes away from the stone, and is worst so. */
  const outward = (): number => {
    const { from, to, out } = stretch();
    // To the right of the way from one end to the other.
    return out ? Math.sign(out.x * -(to.z - from.z) + out.z * (to.x - from.x)) : 0;
  };
  const nextGust = (least = 0) => {
    gust = { way: outward() || (rng() < 0.5 ? -1 : 1), at: clock + Math.max(least, calm()) + GUST.warns, isTold: false, isBlowing: false };
  };
  gust.way = outward() || gust.way;
  const blows = () => (clock < gust.at || clock > gust.at + GUST.blows ? 0 : Math.sin((Math.PI * (clock - gust.at)) / GUST.blows) ** 0.5);

  function step(seconds: number, asked: Asked) {
    slow = Math.max(0, slow - seconds);
    if (slow > 0) seconds *= WHISKER.pace;
    time += seconds;
    if (overAt !== undefined) {
      if (time - overAt >= LINGERS) result = judge({ seconds: Math.max(1, clock - given), par, noises: 0, mistakes: slips, clean: whiskers }, !isAcross);
      return;
    }
    clock += seconds;
    crosses = Math.max(0, crosses - seconds / CROSSES);
    if (!gust.isTold && clock > gust.at - GUST.warns) {
      gust.isTold = true;
      tell('gust comes');
    }
    if (!gust.isBlowing && clock >= gust.at) {
      gust.isBlowing = true;
      isStood = isUp;
      isMet = false;
      tell('gust');
      if (!isUp && hangs === undefined && clock - downAt < WHISKER.within) {
        whiskers++;
        given += WHISKER.gives;
        slow = WHISKER.lasts;
        tell('whisker');
      }
    }
    isStood &&= isUp;
    if (gust.isBlowing && asked.right * gust.way < -0.2) isMet = true;
    if (clock > gust.at + GUST.blows) {
      // Bolder than getting down, and worth as much.
      if (isStood && isMet) {
        whiskers++;
        given += WHISKER.gives;
        tell('stood it');
      }
      isStood = false;
      nextGust();
    }

    if (crosses > 0) {
      isUp = false;
      downAt = -9;
      return;
    }
    if (stretch().kind === 'rope') {
      const steps = isUp ? ROPE.stepped * own.rocks * Math.sin(clock * 3.1 + course.seed) : 0;
      swings += (gust.way * blows() * ROPE.blown + steps - (2 * Math.PI / ROPE.beats) ** 2 * swung - 2 * ROPE.rests * swings) * seconds;
      swung += swings * seconds;
    } else [swung, swings] = [0, 0];
    if (hangs !== undefined) {
      hangs += seconds;
      [lean, moves, pace, isUp] = [0, 0, 0, false];
      if (!asked.isHeld) isLoose = true;
      if (climbs === undefined && ((hangs >= SLIP.takes && isLoose && asked.isHeld) || hangs >= SLIP.most)) climbs = 0;
      if (climbs === undefined || (climbs += seconds) < SLIP.climbs) return;
      [hangs, climbs] = [undefined, undefined];
      // Up again is not getting down for a gust.
      downAt = -9;
    }
    if (asked.isHeld && !isUp) {
      isUp = true;
      tell('up');
    } else if (!asked.isHeld && isUp) {
      isUp = false;
      downAt = clock;
      tell('down');
    }

    if (isUp) {
      const hurry = clamp(asked.up, 0, 1);
      const wants = PACE.goes + (PACE.hurries - PACE.goes) * hurry;
      pace += (wants - pace) * Math.min(1, 6 * seconds);
      // Each step rocks it, a little otherwise each time.
      const rocks = own.rocks * steady * (1 + (LEANS.hurried - 1) * hurry) * (0.6 * Math.sin(clock * 2.9 + course.seed) + 0.4 * Math.sin(clock * 4.7 + on * 3));
      const grows = own.grows * steady * (1 + (LEANS.hurried - 1) * hurry);
      moves += (grows * lean + rocks + asked.right * LEANS.pushes + gust.way * blows() * own.gust - ROPE.tips * swung - LEANS.damps * moves) * seconds;
      lean += moves * seconds;
      far += pace * seconds;
    } else {
      pace = 0;
      moves = gust.way * blows() * own.gust * GRIPS.share;
      lean = lean * Math.exp(-seconds / GRIPS.rights) + moves * seconds;
    }
    // Along a ledge the wall is there, but not to lean on.
    const side = outward();
    touched = Math.max(0, touched - seconds / WALL.forgets);
    if (side && lean * side < -WALL.at) {
      [lean, moves] = [-WALL.at * side, isUp ? WALL.off * (1 + WALL.more * touched) * side : 0];
      if (isUp) touched++;
    }

    if (Math.abs(lean) >= 1) {
      slips++;
      steady *= SLIP.steadier;
      hangs = 0;
      isLoose = false;
      far = Math.max(beginsOn(stretch()), far - SLIP.back);
      fellTo = Math.sign(lean);
      isUp = false;
      tell('slipped');
    } else if (far >= longOf(stretch())) {
      if (on === course.stretches.length - 1) {
        far = longOf(stretch());
        isAcross = true;
        isUp = false;
        overAt = time;
        tell('across');
      } else {
        on++;
        [far, lean, moves, crosses] = [beginsOn(stretch()), 0, 0, 1];
        nextGust(CALM_FIRST);
        tell('over');
      }
    }
    if (clock > par * LONGEST) overAt = time;
  }

  return {
    course, par, happenings,
    get time() { return time; },
    get took() { return Math.max(0, clock - given); },
    get on() { return on; },
    get far() { return far; },
    get long() { return longOf(stretch()); },
    get at() {
      const { from, to } = stretch();
      const k = clamp(far / longOf(stretch()), 0, 1);
      const [x, z] = [from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k];
      if (stretch().kind !== 'rope') return { x, y: from.y, z };
      const [middle, long] = [4 * k * (1 - k), longOf(stretch())];
      const aside = swung * middle * ROPE.aside;
      return { x: x - ((to.z - from.z) / long) * aside, y: from.y + (to.y - from.y) * k - middle * ROPE.gives, z: z + ((to.x - from.x) / long) * aside };
    },
    get isSwinging() { return Math.hypot(swung, swings / (2 * Math.PI / ROPE.beats)) > ROPE.swings; },
    get lean() { return lean; },
    get pace() { return pace; },
    get isUp() { return isUp; },
    get hangs() { return hangs; },
    get climbs() { return (climbs ?? 0) / SLIP.climbs; },
    get canClimb() { return hangs !== undefined && hangs >= SLIP.takes && climbs === undefined; },
    get fellTo() { return fellTo; },
    get gust() { return { way: gust.way, nears: clock >= gust.at ? 1 : clamp(1 - (gust.at - clock) / GUST.warns, 0, 1), blows: blows() }; },
    get until() { return Math.max(0, gust.at - clock); },
    get crosses() { return crosses; },
    get slowed() { return slow / WHISKER.lasts; },
    get whiskers() { return whiskers; },
    get slips() { return slips; },
    get isAcross() { return isAcross; },
    get result() { return result; },
    tick(seconds, asked) { if (!result) step(seconds, asked); },
  };
}
