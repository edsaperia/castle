import { describe, expect, it } from 'vitest';
import { createHoleEyes, HOLE_EYES, type HoleSpot } from '../src/castle/holeEyes';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import type { Level } from '../src/player/level';
import { createPeek, leanTo, PEEK, type PeekNow } from '../src/player/peek';
import type { FollowView } from '../src/player/followCamera';

const OPEN: Level = { surfaceBelow: () => 0, nearest: () => undefined, cast: () => undefined };
/** Walls in the drawing's coordinates: the middle, which way they face, half as wide, and how high. */
const wall = (x: number, z: number, out: [number, number], half: number, high = 3): ShutWay => ({ at: [x, -z, 0], out, half, high, thick: 0.1 });
const STEP = 1 / 60;
const HEAD = { x: 0, y: 0.75, z: 0 };
/** One who faces along -z, at the end of a wall that is before them and to their left: its end is a little to their right. */
const CORNER = withShutWays(OPEN, [wall(-0.8, -0.6, [0, 1], 0.9)]);
const BEHIND = { x: -0.6, y: 0.5, z: -4 };

describe('leaning round a corner', () => {
  it('shows somebody whom one does not see from there', () => {
    const found = leanTo(CORNER, HEAD, 0, [BEHIND])!;
    expect(found.sees).toBe(BEHIND);
    expect(found.eye.x).toBeGreaterThan(0.1);
    expect(Math.hypot(found.eye.x, found.eye.z)).toBeLessThanOrEqual(PEEK.leans[0] + 1e-6);
  });
  it('is nothing where whoever is there is seen anyway, by them or in the picture; nor where nobody is, or too far, or behind them', () => {
    expect(leanTo(OPEN, HEAD, 0, [BEHIND])).toBeUndefined();
    expect(leanTo(CORNER, HEAD, 0, [])).toBeUndefined();
    expect(leanTo(CORNER, HEAD, 0, [{ ...BEHIND, z: -40 }])).toBeUndefined();
    expect(leanTo(CORNER, HEAD, Math.PI, [BEHIND])).toBeUndefined();
    expect(leanTo(CORNER, HEAD, 0, [BEHIND], { x: 1.5, y: 0.8, z: 0.5 })).toBeUndefined();
  });
  it('goes out over a rail, and not through a wall', () => {
    // On a gallery whose floor ends at the rail, with somebody down before its foot.
    const floor = (y: number): Level => ({ ...OPEN, cast: (_x, from, z, _dx, dy, dz, far) => { const t = (y - from) / dy; return t > 0 && t < far && z + dz * t > -0.3 ? { distance: t, nx: 0, ny: 1, nz: 0 } : undefined; } });
    const below = { x: 0, y: -1.5, z: -1 };
    const rail = withShutWays(floor(0), [wall(0, -0.3, [0, 1], 3, 0.5)]);
    expect(leanTo(rail, HEAD, 0, [below])!.eye.z).toBeLessThan(-0.2);
    expect(leanTo(withShutWays(floor(0), [wall(0, -0.3, [0, 1], 3)]), HEAD, 0, [below])).toBeUndefined();
  });
});

describe('the eye, held', () => {
  const own: FollowView = { x: 0.2, y: 1, z: 1.4, yaw: 0, pitch: -0.1, distance: 1.4, isFirstPerson: false };
  // The wall hides him from the picture behind them too.
  const level = withShutWays(OPEN, [wall(-1.6, -0.6, [0, 1], 1.75)]);
  const now: PeekNow = { head: HEAD, yaw: 0, speed: 0, seen: [{ ...BEHIND, x: -0.9 }] };
  const pass = (peek: ReturnType<typeof createPeek>, seconds: number, asked = now) => { let deed; let view = own; for (let t = 0; t < seconds; t += STEP) { deed = peek.look(asked, STEP); view = peek.view(own, STEP); } return { deed, view }; };

  it('comes up for one who stands there, and not as they walk by', () => {
    const peek = createPeek(level);
    expect(pass(peek, 1, { ...now, speed: 0.7 }).deed).toBeUndefined();
    expect(pass(peek, 1).deed).toMatchObject({ shape: { kind: 'eye' }, gesture: { kind: 'hold' } });
  });
  it('takes the picture out to where it sees them, and back when it is let go', () => {
    const peek = createPeek(level);
    pass(peek, 1);
    peek.hold(true);
    const { deed, view } = pass(peek, 1);
    const at = deed!.at as { x: number; y: number; z: number };
    expect(Math.hypot(view.x - at.x, view.y - PEEK.under - at.y, view.z - at.z)).toBeLessThan(1e-6);
    expect(view).toMatchObject({ body: 0, distance: 0 });
    expect(view.yaw).toBeGreaterThan(0);
    peek.hold(false);
    expect(peek.isOut).toBe(true);
    expect(pass(peek, 0.5).view).toEqual(own);
    expect(peek.isOut).toBe(false);
  });
  it('is gone a step away, and holds nothing where there is nothing', () => {
    const peek = createPeek(level);
    peek.hold(true);
    expect(peek.isHeld).toBe(false);
    pass(peek, 1);
    expect(peek.look({ ...now, head: { ...HEAD, x: -1 }, speed: 0.7 }, STEP)).toBeUndefined();
  });
});

describe('Mouse at a mousehole', () => {
  const spot: HoleSpot = { room: 'a', x: 0, y: 0, z: 0, out: [0, 1], isHome: true };
  const before = { x: 0, y: 0, z: HOLE_EYES.stoops * 0.8, vx: 0, vz: 0, yaw: 0 };
  const stands = (isHeld: boolean, own: HoleSpot = spot) => {
    const eyes = createHoleEyes([own]);
    let asked = 0;
    for (let t = 0; t < 1; t += STEP) eyes.advance(STEP, before, 'mouse', undefined, () => { asked++; return isHeld; });
    return { eyes, asked };
  };
  it('looks in where somebody lives only as the player has her do it, and is said to have tried it all the same', () => {
    const { eyes, asked } = stands(false);
    expect(asked).toBeGreaterThan(0);
    expect(eyes.stoopsTo).toBeUndefined();
    expect(eyes.takeTried()).toBe(spot);
    expect(eyes.open).toHaveLength(1);
    expect(stands(true).eyes.stoopsTo).toBe(spot);
  });
  it('looks by herself into one that nobody lives in, as ever', () => {
    const empty = { ...spot, isHome: false };
    const { eyes, asked } = stands(false, empty);
    expect([eyes.stoopsTo, asked]).toEqual([empty, 0]);
  });
});
