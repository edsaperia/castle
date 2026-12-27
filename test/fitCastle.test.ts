import { beforeAll, describe, expect, it } from 'vitest';
import { withShutWays } from '../src/castle/shutWays';
import { FIT } from '../src/minigames/fit/measures';
import { fitIn } from '../src/minigames/fit/onPage';
import { leafAt, lockedDoors, lockPlace, type LockedDoor } from '../src/minigames/fit/place';
import { fits, moveBody } from '../src/play/body';
import { metres } from '../src/scale';
import type { Standing } from './helpers/grandChecks';
import { standInHooks } from './helpers/castleInHooks';

describe.each([1, 6, 23])('the doors of castle %i that Mouse can pick', (seed) => {
  let castle: Standing;
  let doors: LockedDoor[];
  standInHooks({}, seed, (made) => { castle = made; });
  beforeAll(() => { doors = lockedDoors(castle.dressed, castle.level); });

  it('are several, between two different rooms', () => {
    expect(doors.length).toBeGreaterThanOrEqual(3);
    for (const { into, before } of doors) expect(into).not.toBe(before);
  });

  it('swing to just where the castle has them standing open', () => {
    for (const locked of doors) {
      const { at: [x, y], facing } = castle.dressed.doors.pieces[locked.piece];
      const { hinge, facing: own } = leafAt(locked, 1);
      // The middle of the leaf is half its width from its hinges, square to the way it faces.
      const side = locked.door.hand === 'left' ? 1 : -1;
      expect(hinge[0] - side * Math.sin(own) * (locked.width / 2)).toBeCloseTo(x, 6);
      expect(hinge[1] + side * Math.cos(own) * (locked.width / 2)).toBeCloseTo(y, 6);
      expect(Math.cos(own - facing)).toBeCloseTo(1, 6);
      // Inward, through a right angle at least, and never all the way round.
      expect(Math.abs(locked.swing)).toBeGreaterThan(Math.PI / 2 - 0.01);
      expect(Math.abs(locked.swing)).toBeLessThanOrEqual(Math.PI + 0.01);
    }
  });

  it('are shut across their way, with Mouse on the floor before the lock and looking at it', () => {
    for (const locked of doors) {
      const { stand } = locked;
      const lock = lockPlace(locked);
      expect(fits(castle.level, stand)).toBe(true);
      const far = Math.hypot(lock.x - stand.x, lock.z - stand.z);
      expect(far).toBeGreaterThan(metres(0.7));
      expect(far).toBeLessThan(metres(1.1));
      // The way out of the lock is the way to Mouse, whose own way is back at it.
      expect(((stand.x - lock.x) * lock.out[0] + (stand.z - lock.z) * lock.out[1]) / far).toBeGreaterThan(0.99);
      expect((-Math.sin(stand.yaw) * lock.out[0] - Math.cos(stand.yaw) * lock.out[1])).toBeLessThan(-0.99);
      const { storeys } = castle.dressed;
      const roomAt = (out: number) => { const room = storeys.at(Math.round(locked.base / 2) + 1, storeys.cellAt(lock.x + lock.out[0] * out, -(lock.z + lock.out[1] * out))); return typeof room === 'object' && room !== null && 'id' in room ? room.id : undefined; };
      expect(roomAt(0.35)).toBe(locked.before);
      expect(roomAt(-0.35)).toBe(locked.into);
    }
  });

  it('stop whoever walks at them for as long as they are shut, and nobody after that', () => {
    for (const locked of doors) {
      const shut = new Set([locked.way]);
      const level = withShutWays(castle.level, shut);
      const { stand } = locked;
      const lock = lockPlace(locked);
      // A step at a time from where Mouse stands, straight at the door, for 1.6 m.
      const walked = () => {
        let at = { x: stand.x, y: stand.y, z: stand.z };
        for (let i = 0; i < 40; i++) at = { ...at, ...moveBody(level, at, { x: -lock.out[0] * metres(0.04), y: 0, z: -lock.out[1] * metres(0.04) }).at };
        return -((at.x - stand.x) * lock.out[0] + (at.z - stand.z) * lock.out[1]);
      };
      // The body's side, 0.25 m from its middle, is then at the door's face, 0.95 m less half the door's 7 cm from where it began.
      expect(walked()).toBeCloseTo(metres(0.95 - 0.035 - 0.25), 1);
      const hit = level.cast!(stand.x, stand.y + metres(1), stand.z, -lock.out[0], 0, -lock.out[1], metres(3));
      expect(hit!.distance).toBeCloseTo(metres(0.95 - 0.035), 3);
      expect(hit!.nx * lock.out[0] + hit!.nz * lock.out[1]).toBeCloseTo(1, 6);
      shut.delete(locked.way);
      expect(walked()).toBeCloseTo(metres(1.6), 1);
    }
  });

  it('are found by room, and the same for the same seed', () => {
    const [{ into }] = doors;
    const found = fitIn(castle, 2, 9, into)!;
    expect([found.locked.into, found.locked.before]).toContain(into);
    expect(fitIn(castle, 2, 9, into)).toEqual(found);
    expect(found.puzzle.pieces).toHaveLength(FIT[2].pieces);
    expect(fitIn(castle, 2, 9, 'no such room')).toBeUndefined();
  });
});
