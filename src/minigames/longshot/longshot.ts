// The long shot itself (docs/LONG_SHOT.md), tick by tick, as plain numbers, so that a script can play it. One bolt, far off:
// the stick points it; holding the button puts the eye to the spyglass and holds the breath; letting go looses it. The wind
// takes it aside, and comes and goes, as the ribbons show. The picture rides with it.
import { add, dot, length, lookWay, scale, sub, unit, vec, type Vec } from '../../play/vec';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { AT_FIRST, BREATH, CAMERA, FLIES, LONG, LOOKS, POST, RIDES, SHOULDER, SPYGLASS, SWIPE, TURNS, WHISKER, WIDEST, WIND_PULLS } from './measures';
import type { Range } from './place';

export type LongKind = 'at the glass' | 'loosed' | 'hit' | 'whisker' | 'missed' | 'gasps';
export interface Flown { readonly from: Vec; readonly way: Vec; /** The pull of the wind on it, as it was when it was loosed. */ readonly pull: Vec; /** Seconds of its own flight, and of all of it. */ readonly gone: number; readonly takes: number; readonly isHit: boolean; /** Seconds since its end. */ readonly since: number | undefined }
export interface Seeing { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly pitch: number }
export interface LongRun {
  readonly range: Range;
  readonly time: number;
  readonly took: number;
  readonly yaw: number;
  readonly pitch: number;
  /** How far the eye has come to the glass, 0 to 1; and the breath that is left. */
  readonly glass: number;
  readonly breath: number;
  /** The wind across the way: from -1, hard to the left, to 1. */
  readonly wind: number;
  readonly camera: Seeing;
  /** Places along the way it would fly now, for the dots. */
  readonly dots: readonly Vec[];
  readonly flown: Flown | undefined;
  /** How far beside the middle of the board it went by, to the right and up, once it has. */
  readonly off: { readonly right: number; readonly up: number } | undefined;
  readonly slowed: number;
  readonly happenings: readonly Happening<LongKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Two lulls of the wind to choose from, about. */
export const parOf = ({ round }: Pick<Range, 'round'>): number => Math.round(8 + LONG[round].every * 1.3);
/** It is over by itself after so many times that. */
const LONGEST = 5;
const DOTS = 40;

/** Where it is, some seconds into its flight. */
export const placeOf = ({ from, way, pull }: Pick<Flown, 'from' | 'way' | 'pull'>, t: number): Vec => add(add(from, way, FLIES * t), pull, 0.5 * t * t);

export function startLongShot(range: Range): LongRun {
  const { round, feet, mark, seed } = range;
  // Nearer than it should be, it blows harder and the board is smaller, by the same share.
  const harder = range.harder ?? 1;
  const own = { ...LONG[round], board: LONG[round].board / harder };
  const eye: Vec = vec(feet.x, feet.y + SHOULDER, feet.z);
  const par = parOf(range);
  const to = sub(mark, eye);
  const straight = { yaw: Math.atan2(-to.x, -to.z), pitch: Math.atan2(to.y, Math.hypot(to.x, to.z)) };
  const far = length(to);
  const happenings: Happening<LongKind>[] = [];
  let [time, clock, given, slow] = [0, 0, 0, 0];
  // It begins a little to one side of its mark, near enough that the lantern is in the glass for one who holds at once
  // (#342: two fresh players held at once, and found nothing in it at 0.16 rad off).
  let [yaw, pitch] = [straight.yaw + (seed % 2 ? AT_FIRST.yaw : -AT_FIRST.yaw), straight.pitch + AT_FIRST.pitch];
  let [swayYaw, swayPitch] = [0, 0];
  let [glass, steady, breath] = [0, 0, 1];
  let isGasping = false;
  let wasHeld = false;
  let flown: { from: Vec; way: Vec; pull: Vec; gone: number; takes: number; isHit: boolean; since: number | undefined } | undefined;
  let off: LongRun['off'];
  let overAt: number | undefined;
  let result: MinigameResult | undefined;

  const tell = (kind: LongKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > 20) happenings.shift();
  };
  /** It swells and falls, now from one side and now from the other, and between the two there is a lull. */
  const windAt = (t: number) => {
    const swell = Math.sin((t / own.every) * Math.PI + seed);
    return own.wind * clamp(swell * 1.25 + 0.18 * Math.sin(t * 1.9 + seed * 2), -1, 1);
  };
  const pointing = () => ({ yaw: yaw + swayYaw, pitch: pitch + swayPitch });
  const wayNow = () => { const now = pointing(); return lookWay(now.yaw, now.pitch); };
  /** To the right of the way to the post, on the level. */
  const right = unit(vec(-to.z, 0, to.x));
  const pullNow = () => scale(right, windAt(clock) * WIND_PULLS * harder);

  function turn(seconds: number, { right: aside, up, turnLeft = 0, turnUp = 0 }: Asked) {
    const push = Math.hypot(aside, up);
    const fine = 1 + (TURNS.fine - 1) * glass;
    const rate = TURNS.rate * (0.4 + 0.6 * push) * fine * seconds;
    const swipe = SWIPE.share * (1 + (SWIPE.fine - 1) * glass);
    yaw = straight.yaw + clamp(turnTo(straight.yaw, yaw - aside * rate + turnLeft * swipe), -WIDEST.side, WIDEST.side);
    pitch = clamp(pitch + up * rate + turnUp * swipe, straight.pitch - WIDEST.down, straight.pitch + WIDEST.up);
  }

  function loose() {
    const way = wayNow();
    const pull = pullNow();
    // Where it goes through the board's own upright plane.
    const flat = unit(vec(to.x, 0, to.z));
    const takes = dot(sub(mark, eye), flat) / (dot(way, flat) * FLIES);
    const there = placeOf({ from: eye, way, pull }, takes);
    off = { right: dot(sub(there, mark), right), up: there.y - mark.y };
    const from = Math.hypot(off.right, off.up);
    const isHit = from <= own.board;
    // Past the post it goes on, and down to the ground.
    const falls = isHit ? takes : takes + clamp((there.y - range.ground) / Math.max(1, -way.y * FLIES), 0.15, 0.6);
    flown = { from: eye, way, pull, gone: 0, takes: falls, isHit, since: undefined };
    tell('loosed');
  }

  function fly(seconds: number) {
    const now = flown!;
    if (now.since !== undefined) {
      now.since += seconds;
      if (now.since >= LOOKS && overAt === undefined) overAt = time;
      return;
    }
    slow = Math.max(0, slow - seconds);
    const isLate = now.gone > now.takes * 0.86;
    const from = Math.hypot(off!.right, off!.up);
    if (isLate && now.isHit && from > own.board - POST.whisker && !happenings.some(({ kind }) => kind === 'whisker')) {
      slow = WHISKER.lasts;
      given += WHISKER.gives;
      tell('whisker');
    }
    now.gone = Math.min(now.takes, now.gone + seconds * RIDES.pace * (slow > 0 ? WHISKER.pace : 1));
    if (now.gone < now.takes) return;
    now.since = 0;
    tell(now.isHit ? 'hit' : 'missed');
  }

  function step(seconds: number, asked: Asked) {
    time += seconds;
    if (overAt !== undefined) {
      const isHit = flown?.isHit ?? false;
      result = judge({ seconds: Math.max(1, clock - given), par, noises: 0, mistakes: isHit ? 0 : 1, clean: happenings.some(({ kind }) => kind === 'whisker') ? 1 : 0 }, !isHit);
      return;
    }
    if (flown) return fly(seconds);
    clock += seconds;
    const isHolding = asked.isHeld && !isGasping;
    if (isHolding) breath -= seconds / own.breath;
    else breath = Math.min(1, breath + seconds / BREATH.back);
    if (breath <= 0) {
      [breath, isGasping] = [0, true];
      tell('gasps');
    }
    if (isGasping && breath > 0.5) isGasping = false;
    if (asked.isHeld && !wasHeld) tell('at the glass');
    // Out of breath the eye comes away by itself, for there is only one bolt, and letting go is to shoot.
    glass = clamp(glass + (isHolding ? seconds : -seconds) / SPYGLASS.takes);
    steady = clamp(steady + (isHolding ? seconds : -seconds * 1.5) / BREATH.steadies);
    const sway = own.sway * (isGasping ? BREATH.gasping : 1 - (1 - BREATH.stillest) * steady * steady * (3 - 2 * steady));
    const at = clock + seed;
    swayYaw = sway * (0.7 * Math.sin(at * 1.3) + 0.3 * Math.sin(at * 3.1 + 1));
    swayPitch = sway * 0.7 * (0.7 * Math.sin(at * 1.8 + 2) + 0.3 * Math.sin(at * 4.3));
    turn(seconds, asked);
    // Let go with the eye at the glass. Before it has come there, it was only a tap.
    if (wasHeld && !asked.isHeld && !isGasping && glass > 0.7) loose();
    wasHeld = asked.isHeld;
    if (!flown && clock > par * LONGEST) overAt = time;
  }

  function look(): Seeing {
    if (flown) {
      const { gone, takes, since, isHit } = flown;
      const at = placeOf(flown, gone);
      const before = placeOf(flown, Math.max(0, gone - 0.02));
      const goes = gone > 0.02 ? unit(sub(at, before)) : flown.way;
      const long = length(sub(at, flown.from));
      const end = length(sub(placeOf(flown, takes), flown.from));
      // It stays a little way off where the bolt ends.
      const behind = Math.max(RIDES.behind, RIDES.stops - (end - long)) * Math.min(1, 0.25 + long / 2);
      const { x, y, z } = add(at, goes, -behind);
      const flat = Math.hypot(goes.x, goes.z);
      const over = RIDES.over * Math.min(1, long / 3) + (since === undefined || isHit ? 0 : Math.min(1, since) * 0.6);
      return { x, y: y + over, z, yaw: Math.atan2(-goes.x, -goes.z), pitch: Math.atan2(goes.y, flat) - Math.atan2(over, behind + 1.2) };
    }
    const now = pointing();
    const way = lookWay(now.yaw, now.pitch);
    const shoulder = { x: eye.x - way.x * CAMERA.behind + Math.cos(now.yaw) * CAMERA.right, y: eye.y - way.y * CAMERA.behind + CAMERA.above, z: eye.z - way.z * CAMERA.behind - Math.sin(now.yaw) * CAMERA.right };
    const through = add(eye, way, far * SPYGLASS.share);
    const k = glass * glass * (3 - 2 * glass);
    // Quickly by what is near, as an eye goes to a glass.
    const at = add(shoulder, sub(through, shoulder), k);
    return { ...at, yaw: now.yaw, pitch: now.pitch };
  }

  return {
    range, par, happenings,
    get time() { return time; },
    get took() { return Math.max(0, clock - given); },
    get yaw() { return pointing().yaw; },
    get pitch() { return pointing().pitch; },
    get glass() { return glass; },
    get breath() { return breath; },
    get wind() { return windAt(clock); },
    get camera() { return look(); },
    get dots() {
      if (flown) return [];
      const [way, pull] = [wayNow(), pullNow()];
      const whole = far / FLIES;
      return Array.from({ length: DOTS }, (_, i) => placeOf({ from: eye, way, pull }, whole * own.dots * ((i + 1) / DOTS)));
    },
    get flown() { return flown; },
    get off() { return off; },
    get slowed() { return slow / WHISKER.lasts; },
    get result() { return result; },
    tick(seconds, asked) { if (!result) step(seconds, asked); },
  };
}
