// The glide itself, a tick at a time: the bat in the air by its way, as plain numbers. Going down gives speed and going up
// spends it; the stick points it to a side of the way, up or down; a hoop flown through gives speed, and one missed takes
// some. The air keeps it by the way, so it always gets there.
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { createRng } from '../../rng';
import { SPACING, type Place } from './course';
import { asideAt, beside, wayAt, type Glide } from './hoops';
import { BRUSH, COMES_IN, FLAP, FLYING, GIVEN, LIGHT, MEASURES } from './measures';

/** `middle`, `through` and `missed` are of a hoop; `brush` is against stone, `light` in the lantern's, `gust` the wind; `in` is at the window. */
export type GlideKind = 'middle' | 'through' | 'missed' | 'flap' | 'no flap' | 'flap back' | 'brush' | 'light' | 'gust' | 'dive' | 'in' | 'lands';
export interface GlideHappening extends Happening<GlideKind> { /** Of which hoop. */ readonly hoop?: number; /** Which side a gust comes from. */ readonly from?: 'left' | 'right' }

export interface GlideRun {
  readonly glide: Glide;
  readonly time: number;
  readonly doing: 'flies' | 'comes in' | 'done';
  /** Where it is: the middle of its body, and the way it goes: `yaw` as the player's, `slope` over level. */
  readonly at: Place;
  readonly yaw: number;
  readonly slope: number;
  /** How far it leans into its turn, to the left. */
  readonly lean: number;
  /** Units a second, and as a share of the usual. */
  readonly speed: number;
  readonly pace: number;
  /** How far along the way it is, to the right of it and over it. */
  readonly s: number;
  readonly right: number;
  readonly up: number;
  /** Where it will cross the next ring as it goes now, as far as can be told: to the right of the way there and over it, and whether that is through the ring's middle. */
  readonly aim: { readonly right: number; readonly up: number; readonly isMiddle: boolean } | undefined;
  /** How far through its landing, 0 to 1. */
  readonly landing: number;
  /** The hoop to come, and what became of each before it. */
  readonly next: number;
  readonly passed: readonly ('middle' | 'through' | 'missed')[];
  /** Middles in a row. */
  readonly streak: number;
  readonly flaps: number;
  /** Seconds since the last wingbeat. */
  readonly sinceFlap: number;
  readonly noises: number;
  readonly brushes: number;
  readonly happenings: readonly GlideHappening[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** What the plan gives it. */
export const parOf = ({ course: { round, length } }: Glide): number => Math.round(length / (MEASURES[round].cruise * MEASURES[round].planned) + COMES_IN);

export function startGlide(glide: Glide): GlideRun {
  const { course, hoops, beams, tube } = glide;
  const own = MEASURES[course.round];
  const rng = createRng(course.seed * 17 + 11);
  const par = parOf(glide);
  const start = wayAt(course, 0);
  let [time, s, right, up, speed, lean] = [0, 0, 0, 0, own.cruise, 0];
  /** How it points off the way: to the left, and up. */
  let [offYaw, offSlope] = [0, 0];
  let { yaw, slope } = start;
  let at: Place = start;
  let doing: GlideRun['doing'] = 'flies';
  let began = 0;
  let [next, streak, flaps, sinceFlap, noises, brushes] = [0, 0, own.flaps, 9, 0, 0];
  let [brushAgain, lightAgain, isDiving] = [0, 0, false];
  const passed: ('middle' | 'through' | 'missed')[] = [];
  const happenings: GlideHappening[] = [];
  let result: MinigameResult | undefined;
  /** The wind is three slow waves, and a gust is told as it comes. */
  const waves = [0.23, 0.41, 0.77].map((often) => ({ often, phase: rng() * 7 }));
  const gusts = (of: number) => waves.reduce((sum, { often, phase }) => sum + Math.sin((time * often + phase + of) * 2 * Math.PI), 0) / 3;
  let wasGust = false;

  const tell = (kind: GlideKind, hoop?: number, from?: 'left' | 'right') => { happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time, ...(hoop === undefined ? {} : { hoop }), ...(from && { from }) }); };
  const gain = (share: number) => { speed = clamp(speed + share * own.cruise, FLYING.slowest * own.cruise, FLYING.fastest * own.cruise); };

  function fly(seconds: number, asked: Asked) {
    const way = wayAt(course, s);
    // The window takes it in: the player's own turns count for less and less.
    const given = clamp((course.length - s) / GIVEN, 0, 1);
    const [stickRight, stickUp] = [asked.right, asked.up].map((push) => Math.sign(push) * Math.min(1, Math.abs(push)) ** FLYING.gentle * given);
    const ease = (is: number, to: number, isAsked: boolean) => is + (to - is) * (1 - Math.exp(-(isAsked ? FLYING.answers : FLYING.levels) * seconds));
    offYaw = ease(offYaw, -stickRight * FLYING.turns, Math.abs(stickRight) > 0.08);
    offSlope = ease(offSlope, stickUp * FLYING.dips, true);

    if (asked.press) {
      if (flaps > 0 && sinceFlap > FLAP.takes) {
        flaps--;
        sinceFlap = 0;
        gain(FLAP.speed);
        tell('flap');
      } else if (flaps === 0) tell('no flap');
    }
    sinceFlap += seconds;

    slope = clamp(way.slope + offSlope, -1.1, 0.8);
    speed += (-FLYING.falls * (Math.sin(slope) + FLYING.usual) - FLYING.drag * (speed - own.cruise)) * seconds;
    speed = clamp(speed, FLYING.slowest * own.cruise, FLYING.fastest * own.cruise);
    const wasDiving = isDiving;
    isDiving = slope < -0.55 || (wasDiving && slope < -0.4);
    if (isDiving && !wasDiving) tell('dive');

    // Along the way, and off it. A bend carries it to the outside, but for what it does by itself.
    const ahead = speed * Math.cos(offYaw) * Math.cos(offSlope);
    const later = wayAt(course, s + ahead * seconds);
    const bend = turnBy(way.yaw, later.yaw);
    offYaw = clamp(offYaw - bend * (1 - own.bends), -1.1, 1.1);
    right -= speed * Math.sin(offYaw) * seconds;
    up += speed * Math.sin(offSlope) * seconds;
    if (sinceFlap < FLAP.takes) up += FLAP.lifts * Math.sin((sinceFlap / FLAP.takes) * Math.PI) * seconds;
    const slow = clamp((own.cruise * 0.92 - speed) / (own.cruise * (0.92 - FLYING.slowest)), 0, 1);
    up -= FLYING.sinks * slow * seconds;
    if (own.wind > 0) {
      const push = gusts(0) * own.wind * given;
      right += push * seconds;
      up += gusts(3.3) * own.wind * 0.4 * given * seconds;
      const isGust = Math.abs(push) > own.wind * 0.62;
      if (isGust && !wasGust) tell('gust', undefined, push > 0 ? 'left' : 'right');
      wasGust = isGust;
    }
    const before = s;
    s = Math.min(course.length, s + ahead * seconds);

    keepBy(seconds);
    passHoops();
    seeLights(before);
    at = beside(course, s, right, up);
    const heading = wayAt(course, s);
    const was = yaw;
    yaw = heading.yaw + offYaw;
    slope = clamp(heading.slope + offSlope, -1.1, 0.8);
    // It leans as it turns, in the world and against the way.
    const turning = turnBy(was, yaw) / Math.max(seconds, 1e-6);
    lean += (clamp(turning * 0.55 + offYaw * 0.5, -0.8, 0.8) - lean) * (1 - Math.exp(-5 * seconds));
    if (s >= course.length - 0.35) {
      doing = 'comes in';
      began = time;
      tell('in');
    }
  }

  /** The air by the way: near its edge it turns it back, and it goes no further. With stone there, that is a brush with it. */
  function keepBy(seconds: number) {
    const i = Math.min(tube.length - 1, Math.round(s / SPACING));
    const room = tube[i];
    const off = Math.hypot(right, up);
    brushAgain -= seconds;
    if (off > room * 0.75) {
      const k = 1 - Math.exp(-(3.2 * clamp((off / room - 0.75) / 0.25, 0, 1)) * seconds);
      // To the right is a turn to the left that is less than nothing.
      if (right * -offYaw > 0) offYaw -= offYaw * k * Math.abs(right / off);
      if (up * offSlope > 0) offSlope -= offSlope * k * Math.abs(up / off);
    }
    if (off <= room) return;
    // Only what flies at it touches it: one who goes along by it slides past.
    const towards = (right * -Math.sin(offYaw) + up * Math.sin(offSlope)) / off;
    const isStone = towards > BRUSH.towards && course.air[i] < 3 && course.length - s > GIVEN;
    if (isStone && brushAgain <= 0 && off > room + 0.002) {
      brushAgain = BRUSH.again;
      brushes++;
      streak = 0;
      gain(-BRUSH.takes);
      tell('brush');
    }
    [right, up] = [(right * room) / off, (up * room) / off];
  }

  function passHoops() {
    while (next < hoops.length && hoops[next].s <= s) {
      const hoop = hoops[next];
      const off = Math.hypot(right - asideAt(hoop, time), up - hoop.up);
      if (off < hoop.radius * FLYING.heart) {
        streak++;
        gain(FLYING.middle + FLYING.inARow * Math.min(FLYING.most, streak - 1));
        passed.push('middle');
        tell('middle', next);
        if (streak % FLYING.givesBack === 0 && flaps < own.flaps) {
          flaps++;
          tell('flap back');
        }
      } else if (off < hoop.radius + FLYING.edge) {
        streak = 0;
        gain(FLYING.inside);
        passed.push('through');
        tell('through', next);
      } else {
        streak = 0;
        gain(-FLYING.missed);
        passed.push('missed');
        tell('missed', next);
      }
      next++;
    }
  }

  function seeLights(before: number) {
    lightAgain -= (s - before) / Math.max(speed, 0.1);
    for (const beam of beams) {
      if (Math.abs(beam.s - s) > LIGHT.wide || lightAgain > 0) continue;
      if (Math.abs(right - asideAt({ ...beam, right: 0 }, time)) > LIGHT.wide) continue;
      lightAgain = LIGHT.again;
      noises++;
      tell('light');
    }
  }

  function aimNow(): GlideRun['aim'] {
    const hoop = hoops[next];
    if (!hoop || doing !== 'flies') return undefined;
    // A turn off the way is soon over, unless it is held: it is reckoned on for so far and no further.
    const far = Math.min(FLYING.reckons, hoop.s - s);
    const aim = { right: right - Math.tan(offYaw) * far, up: up + Math.tan(offSlope) * far };
    return { ...aim, isMiddle: Math.hypot(aim.right - asideAt(hoop, time + (hoop.s - s) / speed), aim.up - hoop.up) < hoop.radius * FLYING.heart };
  }

  return {
    glide, par,
    get aim() { return aimNow(); },
    get time() { return time; }, get doing() { return doing; }, get at() { return at; }, get yaw() { return yaw; }, get slope() { return slope; }, get lean() { return lean; },
    get speed() { return speed; }, get pace() { return speed / own.cruise; }, get s() { return s; }, get right() { return right; }, get up() { return up; },
    get landing() { return doing === 'flies' ? 0 : doing === 'done' ? 1 : clamp((time - began) / COMES_IN, 0, 1); },
    get next() { return next; }, passed, get streak() { return streak; }, get flaps() { return flaps; }, get sinceFlap() { return sinceFlap; }, get noises() { return noises; }, get brushes() { return brushes; },
    happenings,
    get result() { return result; },
    tick(seconds, asked) {
      if (doing === 'done') return;
      time += seconds;
      if (doing === 'flies') fly(seconds, asked);
      else if (time - began >= COMES_IN) {
        doing = 'done';
        tell('lands');
        const count = (kind: string) => passed.filter((one) => one === kind).length;
        result = judge({ seconds: time, par, noises: noises + brushes, mistakes: count('missed'), clean: count('middle') });
      }
    },
  };
}
