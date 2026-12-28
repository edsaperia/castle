// Down a rope that slopes, for any of the crew: from where one stands at its top, hanging from it by the paws, down it as
// fast as the slope and the air allow, slowing with the paws at the end, and off onto where one stands at its foot. The
// long shot's rope is ridden so, one after another (#276, docs/ROPES.md, *Sliding down*). Plain data.
import type { Level } from '../player/level';
import { BODY_HEIGHT, GRAVITY } from '../player/measures';
import { add, length, sub, unit, vec, type Vec } from '../play/vec';
import { metres } from '../scale';
import { lieOf, type CastleRope } from './ropes';

export const SLIDE = {
  /** The feet are so far under the paws: the whole body hangs under the rope, as the rope was checked for. */
  hangs: BODY_HEIGHT,
  /** The paws take it, and let go of it, so far in from each end. */
  ends: metres(0.9),
  /** The air holds one back by so much for each metre a second squared: about 50 km/h at most down a slope of one in three. */
  drag: 0.016,
  /** The paws slow one so hard, and no faster than this does one come to the end. */
  brakes: metres(5), lands: metres(2.5),
  /** It gives under one by so much at its middle, less nearer the ends. */
  gives: metres(0.4),
  /** Seconds to get on, from where one stands to hanging from it, and to get off. */
  on: 0.7, off: 0.6,
  /** Seconds after the one before that the next sets off, and so far down it that one is, at the least, before the next does. */
  gap: 1.4, apart: metres(6),
  /** Down, each but the last steps aside from the foot, by turns to its left and right, a little further on for each, in so long. */
  aside: metres(1.1), onwards: metres(0.5), steps: 0.8,
  /** No higher or lower than this from the foot, where one stands aside: no step off a bank. */
  level: metres(0.3),
} as const;

export type SlidePhase = 'gets on' | 'slides' | 'gets off' | 'down';
export interface Sliding {
  readonly rope: CastleRope;
  readonly who: string;
  readonly phase: SlidePhase;
  /** How far down it the paws are, from the top end, along it; and how far it is from end to end. */
  readonly along: number;
  readonly long: number;
  /** Along it, a second. */
  readonly speed: number;
  readonly paws: Vec;
  readonly feet: Vec;
  /** The way down it, level, which one faces. */
  readonly down: Vec;
  /** Seconds in this phase. */
  readonly since: number;
}

/** Where the paws are when they are so far down it: on the straight line, less what it gives under them. */
export function pawsAt({ ends: [{ at: top }, { at: foot }] }: CastleRope, along: number): Vec {
  const long = length(sub(foot, top));
  const share = Math.min(1, Math.max(0, along / long));
  return add(add(top, sub(foot, top), share), vec(0, -SLIDE.gives * 4 * share * (1 - share), 0));
}

const hanging = (rope: CastleRope, along: number) => { const paws = pawsAt(rope, along); return { paws, feet: vec(paws.x, paws.y - SLIDE.hangs, paws.z) }; };
const between = (a: Vec, b: Vec, share: number) => add(a, sub(b, a), Math.min(1, Math.max(0, share)));

/** Whoever stands at its top, about to go: undefined for a rope that does not slope, or that nobody can stand at. */
export function startSliding(rope: CastleRope, who: string): Sliding | undefined {
  if (lieOf(rope) !== 'slopes' || !rope.stands) return undefined;
  const [top, foot] = rope.ends.map(({ at }) => at);
  const long = length(sub(foot, top));
  const down = unit(vec(foot.x - top.x, 0, foot.z - top.z));
  const { top: stands } = rope.stands;
  return { rope, who, phase: 'gets on', along: SLIDE.ends, long, speed: 0, paws: hanging(rope, SLIDE.ends).paws, feet: stands, down, since: 0 };
}

/** One tick of it. */
export function slide(on: Sliding, seconds: number): Sliding {
  const { rope, phase, along, long, speed, since } = on;
  const own = since + seconds;
  if (phase === 'down') return { ...on, since: own };
  if (phase === 'gets on') {
    const { paws, feet } = hanging(rope, SLIDE.ends);
    if (own < SLIDE.on) return { ...on, paws, feet: between(rope.stands!.top, feet, own / SLIDE.on), since: own };
    return { ...on, phase: 'slides', paws, feet, since: 0 };
  }
  const last = long - SLIDE.ends;
  if (phase === 'gets off') {
    const foot = rope.stands!.foot;
    if (own >= SLIDE.off) return { ...on, phase: 'down', feet: foot, speed: 0, since: 0 };
    const { feet: from } = hanging(rope, last);
    // A little drop and a step on: the feet come down the last of the way first.
    const share = own / SLIDE.off;
    const at = between(from, foot, share);
    return { ...on, feet: vec(at.x, from.y + (foot.y - from.y) * Math.sqrt(share), at.z), since: own };
  }
  // Sliding: the slope on, the air back, and the paws at the end, as soon as they must be to come to it slowly enough.
  const [top, foot] = rope.ends.map(({ at }) => at);
  const slope = (top.y - foot.y) / long;
  const left = last - along;
  const brakes = speed * speed > SLIDE.lands * SLIDE.lands + 2 * SLIDE.brakes * left;
  const pull = brakes ? -SLIDE.brakes : GRAVITY * slope - (SLIDE.drag / metres(1)) * speed * speed;
  const next = Math.max(brakes ? SLIDE.lands : 0, speed + pull * seconds);
  const further = Math.min(last, along + ((speed + next) / 2) * seconds);
  const { paws, feet } = hanging(rope, further);
  if (further >= last) return { ...on, phase: 'gets off', along: last, speed: 0, paws, feet, since: 0 };
  return { ...on, along: further, speed: next, paws, feet, since: own };
}

export interface RideDown {
  /** Each of them, in order, as far as they have got: whoever has not set off yet stands at the top. */
  readonly riders: readonly Sliding[];
  /** Everybody is down. */
  readonly isDone: boolean;
  tick(seconds: number): void;
}

/** Where the `i`th of `many` stands once down, out of the way of the next: the last at the foot itself. */
export function standsAside({ stands, ends: [{ at: top }, { at: foot }] }: CastleRope, i: number, many: number, level?: Pick<Level, 'surfaceBelow'>): Vec {
  const at = stands!.foot;
  if (i >= many - 1) return at;
  const down = unit(vec(foot.x - top.x, 0, foot.z - top.z));
  const side = i % 2 === 0 ? 1 : -1;
  const on = SLIDE.onwards * (1 + Math.floor(i / 2));
  const [aside, ahead] = [SLIDE.aside * side, on];
  const far = Math.hypot(aside, ahead);
  const first = Math.atan2(aside, ahead);
  // Where the ground is as level as the foot: the place it would be, else turned round the foot a little at a time, on
  // its own side first, but never back towards the rope; and else the foot itself.
  for (const turn of [0, 0.5, 1, -0.5, 1.5, 2]) {
    const angle = first + turn * side;
    if (Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) > 2.2) continue;
    const [k, s] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const [x, z] = [at.x + down.x * k - down.z * s, at.z + down.z * k + down.x * s];
    if (!level) return vec(x, at.y, z);
    const y = level.surfaceBelow(x, z, at.y + SLIDE.level, at.y - SLIDE.level);
    if (y !== undefined) return vec(x, y, z);
  }
  return at;
}

/** One after another down the same rope: each sets off a little after the one before, once that one is well down it, and steps aside once down. */
export function rideDown(rope: CastleRope, who: readonly string[], asides: readonly Vec[] = who.map((_, i) => standsAside(rope, i, who.length))): RideDown | undefined {
  const first = who.map((one) => startSliding(rope, one));
  if (first.some((one) => !one)) return undefined;
  let riders = first as Sliding[];
  /** Seconds since the one before set off, for each. */
  let waited = 0;
  let going = 1;
  const steppedAside = (one: Sliding, i: number): Sliding => (one.phase === 'down' ? { ...one, feet: between(one.feet, asides[i], one.since / SLIDE.steps) } : one);
  return {
    get riders() { return riders.map(steppedAside); },
    get isDone() { return riders.every(({ phase, since }) => phase === 'down' && since >= SLIDE.steps); },
    tick(seconds) {
      waited += seconds;
      const before = riders[going - 1];
      if (going < riders.length && waited >= SLIDE.gap && (before.phase === 'gets off' || before.phase === 'down' || (before.phase === 'slides' && before.along >= SLIDE.ends + SLIDE.apart))) [going, waited] = [going + 1, 0];
      riders = riders.map((one, i) => (i < going ? slide(one, seconds) : one));
    },
  };
}
