import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { MOUSE as STANDS, puttingTogether } from '../src/minigames/fit/crossbow/onPage';
import { TRAY } from '../src/minigames/fit/measures';
import { CROSSBOW_PIECES } from '../src/minigames/fit/crossbow/puzzle';
import { findLongShotRoof, type LongShotRoof } from '../src/minigames/fit/crossbow/roof';
import { luteInPicture, metresPerHand } from '../src/minigames/fit/crossbow/view';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { BODY_HEIGHT } from '../src/player/measures';
import { CROUCH_DROP } from '../src/player/measures';
import { metres } from '../src/scale';
import { castleInHooks } from './helpers/castleInHooks';

type Made = Parameters<Parameters<typeof castleInHooks>[2]>[0];
type V = { x: number; y: number; z: number };
const run = <T>(search: Generator<void, T>): T => { for (;;) { const next = search.next(); if (next.done) return next.value; } };
const TICK = 1 / 60;

/**
 * Mouse as the eye sees her: an upright capsule round her feet, as high as she is crouched (1.75 m less 0.3 m) and 0.35 m
 * round, which is wider than her hood and shoulders.
 */
const MOUSE = { high: BODY_HEIGHT - CROUCH_DROP, round: metres(0.35) };

/** The least distance between two segments. */
function between(p1: V, q1: V, p2: V, q2: V): number {
  const d1 = { x: q1.x - p1.x, y: q1.y - p1.y, z: q1.z - p1.z };
  const d2 = { x: q2.x - p2.x, y: q2.y - p2.y, z: q2.z - p2.z };
  const r = { x: p1.x - p2.x, y: p1.y - p2.y, z: p1.z - p2.z };
  const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
  const [a, e, f, c, b] = [dot(d1, d1), dot(d2, d2), dot(d2, r), dot(d1, r), dot(d1, d2)];
  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  const denom = a * e - b * b;
  let s = denom > 1e-12 ? clamp((b * f - c * e) / denom) : 0;
  let t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
  const at1 = { x: p1.x + d1.x * s, y: p1.y + d1.y * s, z: p1.z + d1.z * s };
  const at2 = { x: p2.x + d2.x * t, y: p2.y + d2.y * t, z: p2.z + d2.z * t };
  return Math.hypot(at1.x - at2.x, at1.y - at2.y, at1.z - at2.z);
}
/** Whether Mouse stands between the eye and a place. */
const isHidden = (eye: V, place: V, feet: V) => between(eye, place, { ...feet, y: feet.y + MOUSE.round }, { ...feet, y: feet.y + MOUSE.high - MOUSE.round }) < MOUSE.round;

describe.each([1, 2, 3, 4, 5, 6])('Mouse at the long shot on Bearbridge %i, as the eye sees her', (seed) => {
  let castle: Made;
  let roof: LongShotRoof;
  let together: ReturnType<typeof puttingTogether>;
  castleInHooks(settle(CASTLES.find(({ id }) => id === 'bearbridge')!.recipe, seed), seed, (made) => { castle = made; });
  beforeAll(() => { roof = run(findLongShotRoof(castle, 1))!; });
  beforeAll(() => {
    together = puttingTogether(roof.place, 3, 5);
    for (let i = 0; i < 150; i++) together.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
  });

  /** A place in the picture's hands on the cloth, so high over it, in the drawing's coordinates. */
  const onCloth = (x: number, y: number, high = 0): V => {
    const { at, right, away } = roof.place;
    const perHand = metres(metresPerHand(together.run));
    return { x: at.x + (right.x * x + away.x * y) * perHand, y: at.y + high, z: at.z + (right.z * x + away.z * y) * perHand };
  };
  /** Points along the lute, from the front of its belly to its pegbox, and across its belly. */
  const lutePoints = () => {
    const lute = luteInPicture(together.run);
    const perMetre = 1 / metresPerHand(together.run);
    return [[0, -0.2], [0, 0], [0, 0.2], [0, 0.4], [0, 0.6], [0, 0.75], [-0.15, 0], [0.15, 0]].map(([x, behind]) => onCloth(lute.x + x * perMetre, lute.y - behind * perMetre, metres(0.15)));
  };

  it('hides none of the pieces on the cloth at the start: no more than a quarter of any of them', () => {
    const eye = together.camera(0);
    const feet = together.body;
    together.run.pieces.forEach(({ at, turn }, i) => {
      const { wide, high } = together.run.puzzle.pieces[i].turned[turn];
      // Along its length as it lies, every fifth of it, a little over the cloth.
      const long = wide > high ? { x: wide * together.run.square, y: 0 } : { x: 0, y: high * together.run.square };
      const points = [-0.5, -0.25, 0, 0.25, 0.5].map((k) => onCloth(at.x + long.x * k, at.y + long.y * k, metres(0.05)));
      const hidden = points.filter((place) => isHidden(eye, place, feet)).length;
      expect(hidden, CROSSBOW_PIECES[i]).toBeLessThanOrEqual(1);
    });
  });

  it('hides nothing a piece can lie on, wherever she goes along the foot of the cloth (#382)', () => {
    const eye = together.camera(0);
    const { at, right, away } = roof.place;
    const feetAt = (aside: number): V => ({ x: at.x - away.x * STANDS.back + right.x * aside, y: at.y, z: at.z - away.z * STANDS.back + right.z * aside });
    // Where she stands at rest is where these are worked from.
    expect(Math.hypot(feetAt(0).x - together.body.x, feetAt(0).z - together.body.z)).toBeLessThan(1e-9);
    // The cloth from side to side, from the foot of the tray to its top, every tenth of a hand, a little over it.
    const places: V[] = [];
    for (let x = -TRAY.to; x <= TRAY.to + 1e-9; x += 0.1) for (let y = TRAY.low; y <= TRAY.high + 1e-9; y += 0.1) places.push(onCloth(x, y, metres(0.05)));
    for (const aside of [-STANDS.most, 0, STANDS.most]) expect(places.filter((place) => isHidden(eye, place, feetAt(aside))).length, `${aside}`).toBe(0);
  });

  it('hides no more than a quarter of the lute, at the start and while Dog winds it', () => {
    const share = () => lutePoints().filter((place) => isHidden(together.camera(0), place, together.body)).length / 8;
    expect(share()).toBeLessThanOrEqual(0.25);
    while (together.after !== 'winds') together.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
    expect(share()).toBeLessThanOrEqual(0.25);
  });
});
