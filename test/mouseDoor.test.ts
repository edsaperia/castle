import { describe, expect, it } from 'vitest';
import { archedWay, fitLeaves, fitMouseDoor, MOUSE_DOOR } from '../src/doorFitting';
import type { DoorInPlay } from '../src/heist/live';
import { throughMouseDoor } from '../src/heist/mouseDoor';
import type { LinkDoor } from '../src/heist/plan';
import { NOTHING_ASKED } from '../src/minigames/frame';

describe('a mouse door', () => {
  it('is 46 by 62 cm, in the middle of a leaf, and in none that is too narrow', () => {
    // A doorway 0.86 units wide has one leaf of 0.85: 0.23 of it for the mouse door leaves 0.31 to each side.
    const fit = fitLeaves({ width: 0.86, springing: 0.82, top: 1.56 })!;
    expect([MOUSE_DOOR.width * 2, MOUSE_DOOR.height * 2]).toEqual([0.46, 0.62]);
    expect(fitMouseDoor(fit)!.from).toBeCloseTo(0.31, 6);
    // Half a doorway of 0.56 is 0.2725: it would have 2 cm to each side.
    expect(fitMouseDoor(fitLeaves(archedWay({ width: 0.56, height: 1.3 }), 2)!)).toBeUndefined();
  });
});

describe('Mouse at her own door', () => {
  // Its barred side is north, up the plan: that is towards -z in the drawing.
  const door: LinkDoor = { at: [0, 0, 0], out: [0, 1], half: 0.43, high: 1.56, thick: 0.12, room: 'in', other: 'out', isMouses: true, by: 0, for: 1 };
  const begin = () => { const one: DoorInPlay = { door, share: 0 }; return { one, playing: throughMouseDoor(one, {}, { x: 0, y: 0, z: 0.8 }, 'dachshund') }; };
  const tick = (playing: ReturnType<typeof throughMouseDoor>, seconds: number, isHeld = false) => { for (let i = 0; i < Math.round(seconds * 60); i++) playing.tick(1 / 60, { ...NOTHING_ASKED, isHeld }); };

  it('goes from the one side to the other, and only then has anything to press', () => {
    const { one, playing } = begin();
    expect([playing.body.z, playing.button]).toEqual([0.8, '']);
    // Whoever it is for waits on the outside, clear of her way.
    expect(playing.friends).toHaveLength(1);
    expect(playing.friends![0]).toMatchObject({ who: 'dachshund' });
    expect(playing.friends![0].at.z).toBeCloseTo(0.625, 6);
    expect(Math.abs(playing.friends![0].at.x)).toBeCloseTo(0.375, 6);
    expect(playing.says.task).toBe('In by the mouse door, to let our dog in.');
    tick(playing, 1.25);
    expect(one.flap).toBeGreaterThan(0.5);
    tick(playing, 1.05);
    // Two thirds of a metre in, with her own door shut again behind her.
    expect(playing.body.z).toBeCloseTo(-0.33, 6);
    expect([one.flap, playing.button, one.share]).toEqual([0, 'Lift', 0]);
  });

  it('has the bar up for as long as it is held, and it sinks when it is let go', () => {
    const { one, playing } = begin();
    tick(playing, 2.3);
    tick(playing, 0.45, true);
    const half = one.share;
    expect(half).toBeCloseTo(1 / 6, 1);
    tick(playing, 0.5);
    expect(one.share).toBeLessThan(half);
    expect(one.isHeld).toBe(true);
    tick(playing, 0.9, true);
    // Off: nobody has hold of it, and the big door swings by itself.
    expect([one.isHeld, one.share]).toEqual([false, 1 / 3]);
    tick(playing, 0.8);
    expect(playing.result).toMatchObject({ mistakes: 0, noises: 0 });
    // Clear of the door's swing, 0.86 units, and facing it.
    expect(playing.ends.z).toBeLessThan(-0.86);
  });

  it('leaves no door shut behind her if it is stopped once she is through', () => {
    const { one, playing } = begin();
    playing.dispose();
    expect([one.share, one.isHeld]).toEqual([0, false]);
    const other = begin();
    tick(other.playing, 2.3);
    other.playing.dispose();
    expect(other.one.share).toBeGreaterThan(0);
    expect(other.one.isHeld).toBe(false);
  });
});
