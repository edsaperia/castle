// Down a rope that slopes (src/ropes/sliding.ts), for any of the crew, and one after another. In grid units (2 m each);
// up is y. The figures are worked by hand in metres, and turned to grid units by `metres`.
import { describe, expect, it } from 'vitest';
import { pawsAt, rideDown, SLIDE, slide, startSliding, type Sliding } from '../src/ropes/sliding';
import type { CastleRope, RopeEnd } from '../src/ropes/ropes';
import { BODY_HEIGHT } from '../src/player/measures';
import { metres } from '../src/scale';

const at = (x: number, y: number, z: number) => ({ x, y, z });
const end = (x: number, y: number, z: number, by: RopeEnd['by'] = 'hook'): RopeEnd => ({ at: at(x, y, z), by });
/** From 30 m up to the ground 90 m off: one in three, 94.87 m from end to end. Stood at 0.5 m back from each end. */
const steep = (across = 90, high = 30): CastleRope => ({
  id: 1, ends: [end(0, metres(high), 0), end(metres(across), 0, 0)],
  stands: { top: at(-metres(0.5), metres(high - 0.3), 0), foot: at(metres(across + 0.5), 0, 0) },
});
const TICK = 1 / 120;
const goes = (on: Sliding, seconds: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) on = slide(on, TICK); return on; };
const until = (on: Sliding, phase: Sliding['phase']) => { let t = 0; while (on.phase !== phase && t < 60) [on, t] = [slide(on, TICK), t + TICK]; return { on, t }; };

describe('sliding down a rope', () => {
  it('is only for one that slopes, and has somewhere to stand', () => {
    expect(startSliding({ id: 1, ends: [end(0, 4.3, 0), end(5, 4, 0)], stands: { top: at(0, 4, 0), foot: at(5, 4, 0) } }, 'fox')).toBeUndefined();
    expect(startSliding({ id: 1, ends: [end(0, 8, 0, 'nothing'), end(0, 0, 0)], stands: { top: at(0, 8, 0), foot: at(0, 0, 0) } }, 'fox')).toBeUndefined();
    expect(startSliding({ ...steep(), stands: undefined }, 'fox')).toBeUndefined();
    expect(startSliding(steep(), 'mouse')?.phase).toBe('gets on');
  });

  it('gives under the paws by 0.4 m in its middle, by 0.3 m a quarter of the way down, and not at all at its ends', () => {
    const rope = steep();
    // Half way: 15 m up and 45 m along, less 0.4 m; a quarter: 22.5 m up, less 4 × ¼ × ¾ × 0.4 = 0.3 m.
    const long = Math.hypot(metres(90), metres(30));
    expect(pawsAt(rope, long / 2).y).toBeCloseTo(metres(15 - 0.4), 6);
    expect(pawsAt(rope, long / 4).y).toBeCloseTo(metres(22.5 - 0.3), 6);
    expect(pawsAt(rope, 0).y).toBeCloseTo(metres(30), 6);
    expect(pawsAt(rope, long).y).toBeCloseTo(0, 6);
  });

  it('gets on from where one stands to hanging from it, the whole body under the paws, 0.9 m down from its top', () => {
    const { on, t } = until(startSliding(steep(), 'fox')!, 'slides');
    expect(t).toBeCloseTo(SLIDE.on, 1);
    // 0.9 m along a slope of 3 in √10: 0.285 m down; the feet 1.75 m under that.
    // It gives by 4 × share × (1 - share) × 0.4 m there, where the share is 0.9 m of its 94.87 m.
    const share = 0.9 / Math.hypot(90, 30);
    expect(on.paws.y).toBeCloseTo(metres(30 - 0.9 / Math.sqrt(10) - 0.4 * 4 * share * (1 - share)), 6);
    expect(on.paws.y - on.feet.y).toBeCloseTo(BODY_HEIGHT, 6);
    expect(on.down.x).toBeCloseTo(1, 6);
  });

  it('is pulled down by its slope, and held back by the air: 1.6 m a second after half a second, 14.3 at the most', () => {
    const { on } = until(startSliding(steep(400, 400 / 3), 'dachshund')!, 'slides');
    // g × slope: 9.81 × 1/√10 = 3.10 m a second squared, so 1.55 m a second after half a second, less the little the air
    // takes at that speed (0.016 × 1.55² = 0.04).
    expect(goes(on, 0.5).speed).toBeCloseTo(metres(1.55), 2);
    // At most, where the air takes as much as the slope gives: √(3.10 / 0.016) = 13.9 m a second, some 50 km/h.
    const most = Math.sqrt((9.81 / Math.sqrt(10)) / 0.016);
    expect(goes(on, 25).speed).toBeGreaterThan(metres(most * 0.99));
    expect(goes(on, 25).speed).toBeLessThanOrEqual(metres(most) + 1e-9);
  });

  it('slows with the paws at the end, so as to come to it at 2.5 m a second, and gets off onto where one stands at its foot', () => {
    let on = until(startSliding(steep(), 'bat')!, 'slides').on;
    let fastest = 0;
    let last = on;
    while (on.phase === 'slides') [last, on] = [on, slide(on, TICK)], fastest = Math.max(fastest, on.speed);
    // Fast on the way, and slow as it comes to the end: 2.5 m a second, give or take one tick of the paws.
    expect(fastest).toBeGreaterThan(metres(10));
    expect(last.speed).toBeGreaterThanOrEqual(SLIDE.lands - 1e-9);
    expect(last.speed).toBeLessThan(SLIDE.lands + SLIDE.brakes * TICK * 2);
    expect(on.phase).toBe('gets off');
    expect(on.along).toBeCloseTo(on.long - SLIDE.ends, 6);
    const { on: down, t } = until(on, 'down');
    expect(t).toBeCloseTo(SLIDE.off, 1);
    expect(down.feet).toEqual(steep().stands!.foot);
  });

  it('takes the four down one after another, each well behind the one before, till all are down at its foot, out of each other’s way', () => {
    const rope = steep();
    const ride = rideDown(rope, ['fox', 'mouse', 'bat', 'dachshund'])!;
    let [seconds, nearest] = [0, Infinity];
    const setsOff: number[] = [];
    while (!ride.isDone && seconds < 60) {
      ride.tick(TICK);
      seconds += TICK;
      ride.riders.forEach(({ phase }, i) => { if (phase !== 'gets on' || ride.riders[i].since > 0) setsOff[i] ??= seconds; });
      const on = ride.riders.filter(({ phase }) => phase === 'slides');
      for (let i = 1; i < on.length; i++) nearest = Math.min(nearest, on[i - 1].along - on[i].along);
    }
    expect(ride.isDone).toBe(true);
    expect(ride.riders.map(({ who }) => who)).toEqual(['fox', 'mouse', 'bat', 'dachshund']);
    // Down, each but the last steps aside out of the way of the next, by turns to its left and right, the third a little
    // further on: down the rope is +x here, so its left is +z. The last stays at the foot.
    const { foot } = rope.stands!;
    const asides = [[0.5, 1.1], [0.5, -1.1], [1, 1.1], [0, 0]].map(([on, left]) => ({ x: foot.x + metres(on), y: foot.y, z: foot.z + metres(left) }));
    ride.riders.forEach(({ feet }, i) => { expect(feet.x).toBeCloseTo(asides[i].x, 6); expect(feet.y).toBeCloseTo(asides[i].y, 6); expect(feet.z).toBeCloseTo(asides[i].z, 6); });
    // Each sets off once the one before is 6 m down it: 0.7 s to get on and √(2 × 6 / 3.10) = 1.97 s to slide 6 m, as
    // the air takes little so slowly; so some 2.7 s apart.
    for (let i = 1; i < 4; i++) expect(setsOff[i] - setsOff[i - 1]).toBeCloseTo(0.7 + Math.sqrt((2 * 6) / (9.81 / Math.sqrt(10))), 0);
    // Nobody is ever on top of anybody: each comes the same way as the one before, later.
    expect(nearest).toBeGreaterThan(metres(5));
  });
});
