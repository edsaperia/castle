import { describe, expect, it } from 'vitest';
import { archedWay, fitIronGate, fitLeaves, fitPortcullis, fitWicket, heightIn } from '../src/doorFitting';

// Every number here is in grid units (2 m) and worked out by hand from the sizes in docs/DOORS.md.
const near = (value: number) => expect.closeTo(value, 5);
/** The castle's own ways: its gate, its two doorways and its wide arcade. */
const GATE = { width: 1.24, springing: 0.82, top: 1.72 };
const WIDE_DOORWAY = { width: 0.86, springing: 0.82, top: 1.564782 };
const DOORWAY = { width: 0.56, springing: 0.82, top: 1.304974 };
const ARCADE = { width: 1.307, springing: 0.95, top: 1.66 };

describe('the leaves of a door', () => {
  it('fill the way but for 1 cm at each side and between them', () => {
    // 1.12 m − 2 cm = 1.10 m, of planks near 20 cm: 5.5, so 6.
    expect(fitLeaves(DOORWAY)).toEqual({ leaves: 1, width: near(0.55), planks: 6 });
    // 1.72 m − 3 cm = 1.69 m, half each: 0.845 m, of 4.2 planks: 4.
    expect(fitLeaves(WIDE_DOORWAY, 2)).toEqual({ leaves: 2, width: near(0.4225), planks: 4 });
    // 2.48 m − 3 cm = 2.45 m, half each: 1.225 m, of 6.1 planks: 6.
    expect(fitLeaves(GATE)).toEqual({ leaves: 2, width: near(0.6125), planks: 6 });
  });

  it('are two where the way is over 1.9 m wide, and none where it is under 0.6 m', () => {
    expect(fitLeaves(WIDE_DOORWAY)?.leaves).toBe(1);
    expect(fitLeaves({ ...WIDE_DOORWAY, width: 0.96 })?.leaves).toBe(2);
    expect(fitLeaves({ ...DOORWAY, width: 0.29 })).toBeUndefined();
  });
});

describe('a wicket', () => {
  it('is 0.72 m by 1.7 m, near the free side of one of two leaves', () => {
    // 1.225 m − 0.72 m − 0.14 m = 0.365 m from the hinges.
    expect(fitWicket(GATE, fitLeaves(GATE)!)).toEqual({ width: near(0.36), height: near(0.85), step: near(0.06), from: near(0.1825) });
  });

  it('is in the middle of a leaf alone', () => {
    // (1.70 m − 0.72 m) / 2 = 0.49 m.
    expect(fitWicket(WIDE_DOORWAY, fitLeaves(WIDE_DOORWAY, 1)!)?.from).toBeCloseTo(0.245, 5);
  });

  it('is left out where the leaf is too narrow or the arch too low', () => {
    // 0.845 m has only 6 cm to each side of 0.72 m.
    expect(fitWicket(WIDE_DOORWAY, fitLeaves(WIDE_DOORWAY, 2)!)).toBeUndefined();
    const low = { width: 1.24, springing: 0.4, top: 0.96 };
    expect(fitWicket(low, fitLeaves(low)!)).toBeUndefined();
  });
});

describe('bars', () => {
  it('of a gate are about 13 cm apart, between the sides of its frame', () => {
    // 1.10 m / 0.13 m = 8.5, so 8 spaces and 7 bars; 0.845 / 0.13 = 6.5: 7 spaces, 6 bars (6.5 exactly is rounded up); 1.225 / 0.13 = 9.4: 9 and 8.
    expect(fitIronGate(DOORWAY)).toEqual({ leaves: 1, width: near(0.55), bars: 7 });
    expect(fitIronGate(WIDE_DOORWAY, 2)).toEqual({ leaves: 2, width: near(0.4225), bars: 6 });
    expect(fitIronGate(GATE)).toEqual({ leaves: 2, width: near(0.6125), bars: 8 });
  });

  it('of a portcullis are about 34 cm apart, in squares', () => {
    // 2.48 m / 0.34 m = 7.3: 7 uprights, 0.354 m apart; 3.44 m − 0.15 m of spikes is 9.3 of those: 9 crossbars.
    // Its points are drawn up to 0.6 of 3.44 m: 2.064 m.
    expect(fitPortcullis(GATE)).toEqual({ uprights: 7, crossbars: 9, raised: near(1.032) });
    // 2.614 / 0.34 = 7.7: 8, 0.327 m apart; 3.32 − 0.15 = 3.17 is 9.7 of those: 9.
    expect(fitPortcullis(ARCADE)).toEqual({ uprights: 8, crossbars: 9, raised: near(0.996) });
  });

  it('of a raised portcullis leave 1.95 m of head room, and there is none where 0.5 m of it could not show', () => {
    // 0.6 of 3 m is 1.8 m, so it is held up to 1.95 m.
    expect(fitPortcullis({ width: 1, springing: 0.7, top: 1.5 })?.raised).toBeCloseTo(0.975, 5);
    expect(fitPortcullis({ width: 1, springing: 0.7, top: 1.22 })).toBeUndefined();
  });
});

describe('an arched way', () => {
  it('has an equal-sided arch, pressed down in a low wall', () => {
    expect(archedWay({ width: 1, height: 2 })).toEqual({ width: 1, springing: near(1.133975), top: 2 });
    expect(archedWay({ width: 2, height: 2 })).toEqual({ width: 2, springing: near(0.8), top: 2 });
  });

  it('is as high at each side as its springing, and highest in the middle', () => {
    const way = archedWay({ width: 1, height: 2 });
    expect([heightIn(way, 0), heightIn(way, 0.5), heightIn(way, 1)]).toEqual([near(1.133975), near(2), near(1.133975)]);
    // A quarter of the way in: √(1 − 0.75²) = 0.661438 over the springing, on both sides.
    expect([heightIn(way, 0.25), heightIn(way, 0.75)]).toEqual([near(1.795413), near(1.795413)]);
  });
});
