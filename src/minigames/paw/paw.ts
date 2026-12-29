// The steady paw itself (docs/minigames/paw.md), tick by tick, as plain numbers, so that a script can play it: a ring of keys
// to be brought off a bent hook, past every bend and off its end, without touching it. Holding the button lifts the ring
// off the wire, and the stick moves it; let go, it hangs on the wire again, and slides back to a dip if it is on a slope.
// The hook heaves with each of the sleeper's breaths: a ring that hangs on it goes with it, and one held up does not.
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { BREATH, CLINKS, HELPS, HOLDS, LIFTS, LINGERS, PAW, PAW_SPEED, ROUSES, SLIDES, STIRS, WHISKER } from './measures';
import { bentWire, nearestOn, onWire, type Flat, type Wire } from './wire';

export type PawKind = 'lifted' | 'set down' | 'new dip' | 'whisker' | 'clinked' | 'stirred' | 'breathes' | 'free';
export interface PawRun {
  readonly wire: Wire;
  readonly round: Round;
  readonly time: number;
  readonly took: number;
  /** How far his breath has heaved the hook, from 0 to 1; how near the next is, from 0 to 1 as it comes; and seconds until it does. */
  readonly heave: number;
  readonly nears: number;
  readonly until: number;
  /** How far through a breath and the stillness after it he is, from 0 to 1. */
  readonly phase: number;
  /** Where a place on the wire is now, heaved. */
  placed(at: Flat): Flat;
  /** The middle of the ring, and how far along the wire it is. */
  readonly ring: Flat;
  readonly far: number;
  readonly gap: number;
  readonly isHeld: boolean;
  readonly isTouching: boolean;
  /** How nearly the ring touches the wire as it is held, from 0 in its middle to 1. */
  readonly tight: number;
  /** The furthest dip it has been left on. */
  readonly dip: number;
  readonly roused: number;
  /** Seconds that he has been stirring, if he is. */
  readonly stirring: number | undefined;
  readonly isFree: boolean;
  readonly slowed: number;
  readonly whiskers: number;
  readonly clinks: number;
  readonly stirs: number;
  readonly happenings: readonly Happening<PawKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** How long ago the ring came off the hook, if it has. */
export const sinceFree = ({ isFree, happenings, time }: Pick<PawRun, 'isFree' | 'happenings' | 'time'>): number | undefined => (isFree ? time - happenings.filter(({ kind }) => kind === 'free').at(-1)!.at : undefined);

/** From dip to dip in a breath, and a breath to see how it is done. */
export const parOf = (round: Round): number => {
  const { dips, still } = PAW[round];
  return Math.round((dips + 1.2) * (still + BREATH.in + BREATH.holds + BREATH.out));
};
const LONGEST = 4;
/** It is off once it is this near the wire's end. */
const OFF = 0.012;
const REACH = 0.05;

/** `lingers`: how long it goes on once the ring is free, off the clock. */
export function startPaw(round: Round, seed: number, lingers: number = LINGERS): PawRun {
  const own = PAW[round];
  const wire = bentWire(round, seed);
  const par = parOf(round);
  const cycle = own.still + BREATH.in + BREATH.holds + BREATH.out;
  const happenings: Happening<PawKind>[] = [];
  let [time, clock, given, breath] = [0, 0, 0, 0];
  let far = wire.dips[0];
  let gap = own.gap;
  let ring: Flat = { x: 0, y: 0 };
  let lifting = 0;
  let speed = 0;
  let [isHeld, isTouching, isFree] = [false, false, false];
  let [dip, roused, slow, clinkedAt] = [0, 0, 0, -9];
  let [whiskers, clinks, stirs] = [0, 0, 0];
  let stirring: number | undefined;
  let tight = 0;
  let overAt: number | undefined;
  let result: MinigameResult | undefined;
  /** The button has to be let go before it lifts again, after a stirring. */
  let isSpent = false;
  let hasLifted = false;

  const tell = (kind: PawKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > 24) happenings.shift();
  };
  const heave = () => {
    const t = breath - own.still;
    const ease = (k: number) => k * k * (3 - 2 * k);
    if (t <= 0) return 0;
    if (t < BREATH.in) return ease(t / BREATH.in);
    if (t < BREATH.in + BREATH.holds) return 1;
    return 1 - ease(Math.min(1, (t - BREATH.in - BREATH.holds) / BREATH.out));
  };
  const until = () => (breath < own.still ? own.still - breath : own.still + cycle - breath);
  const placed = ({ x, y }: Flat): Flat => {
    // It hangs from his belt, on the left: its free end goes the furthest.
    const by = heave() * own.heaves;
    return { x: x - by * 0.25, y: y + by * (0.85 + 0.35 * x) };
  };
  const unplaced = ({ x, y }: Flat): Flat => {
    const by = heave() * own.heaves;
    const back = x + by * 0.25;
    return { x: back, y: y - by * (0.85 + 0.35 * back) };
  };
  const hangs = () => {
    const at = placed(onWire(wire, far));
    return { x: at.x, y: at.y - gap };
  };

  /** Left on a dip further than any before. What counts for a whisker is the moment it is let go, and not when it hangs still. */
  function reaches(within: number, isLetGo: boolean) {
    const on = wire.dips.findIndex((at) => Math.abs(at - far) < within);
    if (on <= dip) return;
    dip = on;
    tell('new dip');
    if (!isLetGo || breath >= own.still || until() > WHISKER.within) return;
    whiskers++;
    given += WHISKER.gives;
    slow = WHISKER.lasts;
    tell('whisker');
  }
  function setDown() {
    isHeld = isTouching = false;
    speed = 0;
    tell('set down');
    if (stirring === undefined) reaches(0.045, true);
  }
  function clink(seconds: number, isNew: boolean) {
    if (isNew && time - clinkedAt > CLINKS) {
      clinkedAt = time;
      clinks++;
      roused += ROUSES.clink;
      tell('clinked');
    } else roused += ROUSES.scrape * seconds;
    if (roused < 1) return;
    stirs++;
    stirring = 0;
    gap = Math.min(own.gap * HELPS.most, gap * HELPS.by);
    if (isHeld) setDown();
    isSpent = true;
    tell('stirred');
  }

  function step(seconds: number, asked: Asked) {
    slow = Math.max(0, slow - seconds);
    if (slow > 0) seconds *= WHISKER.slow;
    time += seconds;
    if (overAt !== undefined) {
      if (time - overAt >= (isFree ? lingers : LINGERS)) result = judge({ seconds: Math.max(1, clock - given), par, noises: stirs, mistakes: clinks, clean: whiskers }, !isFree);
      return;
    }
    clock += seconds;
    const before = breath;
    breath = (breath + seconds) % cycle;
    if (before < own.still && breath >= own.still) tell('breathes');
    roused = Math.max(0, roused - ROUSES.forgets * seconds);
    if (!asked.isHeld) isSpent = false;
    if (stirring !== undefined) {
      stirring += seconds;
      if (stirring >= STIRS) [stirring, roused] = [undefined, ROUSES.after];
    }

    if (asked.isHeld && !isSpent && stirring === undefined) {
      if (!isHeld) {
        isHeld = true;
        lifting = 0;
        ring = hangs();
        // The first time that anybody has the ring up, he has only just breathed out: a stranger was told of the next before they had moved.
        if (round === 1 && !hasLifted && breath < own.still) breath = 0;
        hasLifted = true;
        tell('lifted');
      }
      // Off the wire of itself, to begin with, and then as the stick has it.
      if (lifting < LIFTS) {
        const part = Math.min(seconds, LIFTS - lifting);
        ring = { x: ring.x, y: ring.y + (gap * part) / LIFTS };
        lifting += part;
      }
      const push = Math.min(1, Math.hypot(asked.right, asked.up));
      // A gentle push is gentler than it is small.
      const rate = PAW_SPEED * (0.35 + 0.65 * push) * seconds;
      ring = { x: ring.x + asked.right * rate, y: ring.y + asked.up * rate };
      const near = nearestOn(wire, unplaced(ring), far, REACH);
      far = near.far;
      const was = isTouching;
      isTouching = near.off > gap;
      tight = Math.min(1, near.off / gap);
      if (isTouching) {
        const on = placed(onWire(wire, far));
        const k = gap / Math.hypot(ring.x - on.x, ring.y - on.y);
        ring = { x: on.x + (ring.x - on.x) * k, y: on.y + (ring.y - on.y) * k };
        clink(seconds, !was);
      }
      if (isHeld && far >= wire.long - OFF) {
        isFree = true;
        overAt = time;
        tell('free');
      }
    } else {
      if (isHeld) setDown();
      // It hangs, and slides down where the wire is steep.
      const { way } = onWire(wire, far);
      const slope = way.y / Math.max(1e-6, Math.abs(way.x));
      if (Math.abs(slope) > HOLDS || Math.abs(speed) > 0.02) {
        speed = Math.max(-SLIDES.most, Math.min(SLIDES.most, (speed - way.y * SLIDES.pull * seconds) * (Math.abs(slope) > HOLDS ? 1 : 0.8)));
        // Never off the end by itself, for it would fall.
        far = Math.min(wire.long - 0.06, Math.max(0.02, far + speed * seconds));
      } else {
        speed = 0;
        reaches(0.03, false);
      }
      ring = hangs();
    }
    if (clock > par * LONGEST) overAt = time;
  }
  ring = hangs();

  return {
    wire, round, par, happenings, placed,
    get time() { return time; },
    get took() { return Math.max(0, clock - given); },
    get heave() { return heave(); },
    get nears() { return breath < own.still ? Math.max(0, 1 - (own.still - breath) / BREATH.warns) : 1; },
    get until() { return until(); },
    get phase() { return breath / cycle; },
    get ring() { return ring; },
    get far() { return far; },
    get gap() { return gap; },
    get isHeld() { return isHeld; },
    get isTouching() { return isTouching; },
    get tight() { return isHeld ? tight : 0; },
    get dip() { return dip; },
    get roused() { return Math.min(1, roused); },
    get stirring() { return stirring; },
    get isFree() { return isFree; },
    get slowed() { return slow / WHISKER.lasts; },
    get whiskers() { return whiskers; },
    get clinks() { return clinks; },
    get stirs() { return stirs; },
    get result() { return result; },
    tick(seconds, asked) { if (!result) step(seconds, asked); },
  };
}
