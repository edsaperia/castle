// The shot itself (docs/minigames/shot.md), tick by tick, as plain numbers, so that a script can play it. The stick, a swipe or
// the mouse turns the bow, which sways. Holding the button holds the breath and steadies it for a moment; letting go looses
// the bolt. It falls as it flies, and what hangs swings, so far shots are aimed over and ahead.
import { castIn, createQuarrels, flyBolts, loose, type Quarrels } from '../../play/bolts';
import { sphereHit } from '../../play/hits';
import { BOLT_SPEED, GRAVITY } from '../../play/measures';
import { add, dot, length, lookWay, scale, sub, unit, vec, type Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { createTargets } from '../../prototypes/hits';
import { metres } from '../../scale';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import {
  BREATHES_IN, CENTRE, GASPING, GRACE, HASTE, LINGERS, ROPE, SETTLES, SHOT, SHOULDER, SIGHT, SIZES, STEADIES_IN, STILLEST, SWINGS_IN, SWIPE_SHARE, TURN_RATE, WIDEST, WIND,
} from './measures';
import { cameraAt, middleOf, type Range } from './place';
import { clamp } from '../../sums';

export type ShotKind = 'loosed' | 'hit' | 'centre' | 'missed' | 'wound' | 'gasps' | 'empty';

export interface ShotRun {
  readonly range: Range;
  readonly time: number;
  /** How long it has taken: it stands still once all is done, though the last bell still swings. */
  readonly took: number;
  /** The way the bow points now, sway and all; and as it was first turned. */
  readonly yaw: number;
  readonly pitch: number;
  /** Where the camera is over the shoulder, looking the way the bow points: what is in the middle of its picture is aimed at. */
  readonly camera: Vec;
  /** The eye as it is drawn, from the shoulder to the sight as the button is held, and looking at what is aimed at. */
  readonly seen: Vec & { readonly yaw: number; readonly pitch: number };
  readonly quarrels: Quarrels;
  readonly bolts: number;
  /** Seconds until the bow is wound. */
  readonly winding: number;
  /** From 0 to 1: the breath that is left; and how steady the bow is held. */
  readonly breath: number;
  /** How far the eye has come from the shoulder to the sight, 0 to 1: let go before 0.7, nothing is loosed. */
  readonly sight: number;
  readonly steady: number;
  /** Whether a bolt loosed now would hit, in the rounds that show it. */
  readonly isOn: boolean;
  /** Whether it would only fall short of its mark, in the same rounds. */
  readonly isShort: boolean;
  /** When each mark was hit, if it has been. */
  readonly hitAt: readonly (number | undefined)[];
  /** Where a mark is now. */
  middle(mark: number): Vec;
  readonly misses: number;
  /** How far the last miss was from the nearest mark, as the shooter sees it: to the right and up, in radians. */
  readonly lastMiss: { right: number; up: number } | undefined;
  readonly happenings: readonly Happening<ShotKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const MOST_KEPT = 24;
/** Where the balls of a rope are, as shares of its length from its middle. */
const ALONG = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45];
/** Within so much of the line of sight, 6°, a mark is looked at. */
const LOOKED_AT = 0.105;

/** How long it is meant to take: to look about, and for each to be aimed at and wound for. */
export const parOf = ({ marks }: Range): number => 4 + marks.length * 3;

export function startShot(range: Range, level: Level): ShotRun {
  const { marks, round, feet, seed } = range;
  const own = SHOT[round];
  const cast = castIn(level);
  const eye = vec(feet.x, feet.y + SHOULDER, feet.z);
  const par = parOf(range);
  const quarrels = createQuarrels();
  const targets = createTargets();
  const happenings: Happening<ShotKind>[] = [];
  const hitAt: (number | undefined)[] = marks.map(() => undefined);

  let time = 0;
  /** The way it is turned, apart from its sway. */
  let [yaw, pitch] = [range.yaw, range.pitch];
  let [swayYaw, swayPitch] = [0, 0];
  let [breath, steady, winding, sight] = [1, 0, 0, 0];
  /** The way it was last pointed while the ring was gold, and when. */
  let gold: { way: Vec; at: number } | undefined;
  let bolts = marks.length + own.spare;
  let [misses, clean] = [0, 0];
  let wasHeld = false;
  /** How long the stick has been pushed all the way. */
  let pushed = 0;
  let isGasping = false;
  let [isOn, isShort] = [false, false];
  let lastMiss: ShotRun['lastMiss'];
  let overAt: number | undefined;
  let result: MinigameResult | undefined;

  const tell = (kind: ShotKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  const middle = (i: number) => middleOf(marks[i], hitAt[i] ?? time, SWINGS_IN);
  /** The balls that a mark is hit as: a rope is a string of them. */
  const balls = (i: number, at: Vec) => (marks[i].kind === 'rope' ? ALONG.map((k) => vec(at.x, at.y + k * ROPE, at.z)) : [at]);

  marks.forEach(({ kind }, i) => targets.add({
    hitAlong(ray, far) {
      if (hitAt[i] !== undefined) return undefined;
      let best: number | undefined;
      for (const ball of balls(i, middle(i))) {
        const along = sphereHit(ray.from.x - ball.x, ray.from.y - ball.y, ray.from.z - ball.z, ray.way, SIZES[kind]);
        if (along !== undefined && along <= (best ?? far)) best = along;
      }
      return best;
    },
    strike(ray) {
      const at = middle(i);
      const to = sub(at, ray.from);
      const off = length(sub(to, scale(ray.way, dot(to, ray.way))));
      const isCentre = kind !== 'rope' && off < SIZES[kind] * CENTRE;
      hitAt[i] = time;
      if (isCentre) clean++;
      tell(isCentre ? 'centre' : 'hit');
    },
  }));
  const hits = {
    targets,
    tell(struck: string, point: Vec) {
      if (struck !== 'stone') return;
      misses++;
      const seen = (at: Vec) => {
        const to = sub(at, eye);
        return { side: Math.atan2(-to.x, -to.z), up: Math.atan2(to.y, Math.hypot(to.x, to.z)) };
      };
      const own = seen(point);
      const offs = marks.flatMap((_, i) => {
        if (hitAt[i] !== undefined) return [];
        // From the nearest part of it, for a rope can only be missed to the side, or beyond its ends.
        return balls(i, middle(i)).map(seen).map((at) => ({ right: -Math.atan2(Math.sin(own.side - at.side), Math.cos(own.side - at.side)), up: own.up - at.up }));
      });
      lastMiss = offs.sort((a, b) => Math.hypot(a.right, a.up) - Math.hypot(b.right, b.up))[0];
      tell('missed');
    },
  };

  const pointing = () => ({ yaw: yaw + swayYaw, pitch: pitch + swayPitch });
  /** Where the middle of the picture lies: whatever it is pointed at, a mark looked at nearly enough, or the wall beyond. */
  function target(): Vec {
    const now = pointing();
    const camera = cameraAt(eye, now.yaw, now.pitch);
    const way = lookWay(now.yaw, now.pitch);
    let far = cast(camera, way, metres(60))?.distance ?? metres(60);
    // Looked at nearly enough, a mark is what is aimed at, though the bow is held over it: the bolt crosses the line of
    // sight there, and not at the wall behind.
    let nearest = LOOKED_AT;
    marks.forEach((_, i) => {
      const to = sub(middle(i), camera);
      const along = dot(to, way);
      const off = Math.atan2(length(sub(to, scale(way, along))), along);
      if (hitAt[i] === undefined && along > 0 && off < nearest) [nearest, far] = [off, along];
    });
    return add(camera, way, far);
  }
  /**
   * The eye as it is drawn: over the shoulder, and as the button is held, coming to the sight over the bow, turned all
   * the while to what is aimed at, so that coming to the sight moves nothing in the middle of the picture.
   */
  function seen(): Vec & { yaw: number; pitch: number } {
    const now = pointing();
    const shoulder = cameraAt(eye, now.yaw, now.pitch);
    const k = sight * sight * (3 - 2 * sight);
    const at = add(shoulder, sub(add(eye, lookWay(now.yaw, now.pitch), SIGHT.ahead), shoulder), k);
    if (k === 0) return { ...at, ...now };
    const to = sub(target(), at);
    return { ...at, yaw: Math.atan2(-to.x, -to.z), pitch: Math.atan2(to.y, Math.hypot(to.x, to.z)) };
  }
  /** The way a bolt leaves the bow: for whatever is in the middle of the picture. */
  const aimed = (): Vec => unit(sub(target(), eye));
  /** How far off the nearest mark is that is still there, as it is pointed. */
  function nearestOff(): number {
    const now = pointing();
    const camera = cameraAt(eye, now.yaw, now.pitch);
    const way = lookWay(now.yaw, now.pitch);
    return Math.min(...marks.flatMap((_, i) => (hitAt[i] === undefined ? balls(i, middle(i)) : [])).map((ball) => {
      const to = sub(ball, camera);
      return Math.acos(clamp(dot(to, way) / length(to), -1, 1));
    }));
  }
  /** What a bolt loosed now would do: flown ahead in thought, with what swings where it will be by then. It may hit, or only fall short of what it is pointed at. */
  function wouldDo(): 'hit' | 'fall short' | 'miss' {
    const way = aimed();
    const does = marks.map(({ kind }, i) => {
      if (hitAt[i] !== undefined) return 'miss';
      const far = length(sub(middle(i), eye));
      const flight = far / BOLT_SPEED;
      const at = middleOf(marks[i], time + flight, SWINGS_IN);
      const [level2d, up] = [Math.hypot(way.x, way.z), way.y];
      const bolt = vec(eye.x + way.x * far, eye.y + up * far - (GRAVITY * flight * flight) / 2, eye.z + way.z * far);
      if (level2d > 0 && balls(i, at).some((ball) => length(sub(ball, bolt)) < SIZES[kind] * 0.85)) return 'hit';
      const under = at.y - bolt.y;
      return Math.hypot(at.x - bolt.x, at.z - bolt.z) < SIZES[kind] && under > 0 && under < SIZES[kind] + metres(0.4) ? 'fall short' : 'miss';
    });
    return does.find((one) => one === 'hit') ?? does.find((one) => one === 'fall short') ?? 'miss';
  }

  function step(seconds: number, asked: Asked) {
    time += seconds;
    // Turned by the stick, gently near a mark, and by a swipe or the mouse.
    const push = Math.hypot(asked.right, asked.up);
    pushed = push > 0.9 && steady < 0.5 ? pushed + seconds : 0;
    const haste = 1 + HASTE.more * clamp((pushed - HASTE.after) / HASTE.over);
    const isNear = nearestOff() < SETTLES.within;
    // Near a mark a hard push is slowed, and a gentle one is not.
    const pace = steady > 0.5 ? 0.45 : isNear ? Math.min(1, SETTLES.share / (push || 1)) : haste;
    // At the sight, finely: a thumb that holds the button and drifts a little does not throw the aim.
    const fine = 1 + (SIGHT.fine - 1) * sight;
    const rate = TURN_RATE * push * pace * fine * seconds;
    yaw += -asked.right * rate + (asked.turnLeft ?? 0) * SWIPE_SHARE * fine;
    pitch += asked.up * rate + (asked.turnUp ?? 0) * SWIPE_SHARE * fine;
    const side = Math.atan2(Math.sin(yaw - range.yaw), Math.cos(yaw - range.yaw));
    yaw = range.yaw + clamp(side, -WIDEST.side, WIDEST.side);
    pitch = clamp(pitch, -WIDEST.down, WIDEST.up);

    if (winding > 0) {
      winding = Math.max(0, winding - seconds);
      if (winding === 0 && bolts > 0) tell('wound');
    }
    const isHolding = asked.isHeld && !isGasping;
    if (isHolding) breath -= seconds / own.breath;
    else breath = Math.min(1, breath + seconds / BREATHES_IN);
    if (breath <= 0 && !isGasping) {
      breath = 0;
      isGasping = true;
      tell('gasps');
    }
    if (isGasping && breath > 0.5) isGasping = false;
    steady = clamp(steady + (isHolding ? seconds : -seconds * 1.5) / STEADIES_IN);
    const size = own.sway * (isGasping ? GASPING : 1 - (1 - STILLEST) * steady * steady * (3 - 2 * steady));
    const at = time + seed;
    swayYaw = size * (0.7 * Math.sin(at * 1.7) + 0.3 * Math.sin(at * 4.1 + 1));
    swayPitch = size * 0.8 * (0.7 * Math.sin(at * 2.3 + 2) + 0.3 * Math.sin(at * 5.3));

    // Let go with the eye at the sight: the bolt is loosed, where the ring was gold if it was a moment ago. Before the eye
    // has come there, it was a tap, or a swipe to look round.
    // A finger that began to swipe is looking round, and its letting go is no letting go (`Playing.swipeLooks`).
    if (wasHeld && !asked.isHeld && !asked.isLook && winding === 0 && bolts > 0 && overAt === undefined && sight >= SIGHT.ready) {
      loose(quarrels, eye, !isOn && gold && time - gold.at <= GRACE ? gold.way : aimed());
      bolts--;
      winding = WIND;
      tell('loosed');
    }
    wasHeld = asked.isHeld;
    sight = clamp(sight + (isHolding ? seconds : -seconds * 2) / SIGHT.takes);
    flyBolts(quarrels, seconds, cast, hits);
    const does = own.shows && winding === 0 && bolts > 0 ? wouldDo() : 'miss';
    [isOn, isShort] = [does === 'hit', does === 'fall short'];
    if (isOn) gold = { way: aimed(), at: time };

    const isFlying = quarrels.bolts.some(({ state }) => state === 'flying');
    if (overAt === undefined && (hitAt.every((one) => one !== undefined) || (bolts === 0 && !isFlying) || time > par * 3)) {
      overAt = time;
      if (hitAt.includes(undefined)) tell('empty');
    }
    if (overAt !== undefined && time - overAt >= LINGERS) {
      result = judge({ seconds: overAt, par, noises: misses, mistakes: misses, clean }, hitAt.includes(undefined));
    }
  }

  return {
    range, par, quarrels, happenings, hitAt, middle,
    get time() { return time; },
    get took() { return overAt ?? time; },
    get yaw() { return pointing().yaw; },
    get pitch() { return pointing().pitch; },
    get camera() { const now = pointing(); return cameraAt(eye, now.yaw, now.pitch); },
    get seen() { return seen(); },
    get bolts() { return bolts; },
    get winding() { return winding; },
    get breath() { return breath; },
    get steady() { return steady; },
    get sight() { return sight; },
    get isOn() { return isOn; },
    get isShort() { return isShort; },
    get misses() { return misses; },
    get lastMiss() { return lastMiss; },
    get result() { return result; },
    tick(seconds, asked) { if (!result) step(seconds, asked); },
  };
}
