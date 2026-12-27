import { beforeAll, describe, expect, it } from 'vitest';
import { buildStone, planFor, type Planned, type Stone } from '../src/castle/createCastle';
import { openDungeon, withDungeonWays, type Dungeon } from '../src/castle/dungeon';
import { settle } from '../src/castle/wish';
import { openMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { layPuzzle } from '../src/minigames/fit/cut';
import { withShutWays } from '../src/castle/shutWays';
import { FIT } from '../src/minigames/fit/measures';
import { eyeBehind, fitIn, fitting } from '../src/minigames/fit/onPage';
import { leafAt, lockedCells, lockedDoors, lockPlace, type LockedDoor } from '../src/minigames/fit/place';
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
      const { at: [x, y], facing } = castle.dressed.doors.pieces[locked.piece!];
      const { hinge, facing: own } = leafAt(locked, 1);
      // The middle of the leaf is half its width from its hinges, square to the way it faces.
      const side = locked.isLeft ? 1 : -1;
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
      const shut = new Set([locked.way!]);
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
      shut.delete(locked.way!);
      expect(walked()).toBeCloseTo(metres(1.6), 1);
    }
  });

  it('are looked at from the open, in sight of Mouse’s head and of the lock over it', () => {
    for (const locked of doors) {
      const eye = eyeBehind(locked, castle.level);
      const { stand } = locked;
      const lock = lockPlace(locked);
      // No stone nearer than a hand's breadth, and it is not in the wall: nothing is between it and the place over Mouse's head.
      expect(castle.level.nearest(eye.x, eye.z, eye.y - metres(0.1), eye.y + metres(0.1), metres(0.1))).toBeUndefined();
      const [dx, dz] = [stand.x - eye.x, stand.z - eye.z];
      const long = Math.hypot(dx, dz);
      if (long > 0.01) expect(castle.level.cast!(eye.x, eye.y, eye.z, dx / long, 0, dz / long, long)).toBeUndefined();
      expect((eye.x - lock.x) * lock.out[0] + (eye.z - lock.z) * lock.out[1]).toBeGreaterThan(metres(0.7));
    }
  });

  it('have Mouse at work an arm’s length from the lock, and back where it stands, clear of the door, once the lock is full', () => {
    const [locked] = doors;
    const lock = lockPlace(locked);
    const playing = fitting(locked, layPuzzle(1, 3), castle.level);
    const away = () => Math.hypot(playing.body.x - lock.x, playing.body.z - lock.z);
    expect(away()).toBeCloseTo(metres(0.39), 6);
    expect(playing.body.doing.play).toBe('at a lock');
    while (!playing.result) playing.tick(1 / 60, NOTHING_ASKED);
    expect(playing.body).toMatchObject({ x: locked.stand.x, z: locked.stand.z, doing: { play: 'it gives' } });
    expect(playing.ends).toEqual(locked.stand);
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

describe('the cells of a dungeon, each with its lock', () => {
  let [planned, stone]: [Planned?, Stone?] = [];
  let [dungeon, level, cells] = [] as unknown as [Dungeon, Level, LockedDoor[]];
  beforeAll(() => { planned = planFor(settle({}, 7), 7, true); });
  beforeAll(() => { stone = buildStone(settle({}, 7), 7, planned); });
  beforeAll(() => {
    const { places } = stone!.dressed.dungeon!;
    dungeon = openDungeon(places)!;
    level = withDungeonWays(openMeshLevel(stone!.level), places, dungeon);
    cells = lockedCells(dungeon, level);
  });

  it('can each be stood before, out of reach of the door, with the lock in the middle of its way', () => {
    expect(cells).toHaveLength(dungeon.cells.length);
    cells.forEach((locked, i) => {
      const { door, room } = dungeon.cells[i];
      expect([locked.into, locked.before]).toEqual([room, dungeon.room]);
      const lock = lockPlace(locked);
      // 8 cm out from the bars, and nowhere to the side.
      expect(Math.hypot(lock.x - door.x, lock.z - door.z)).toBeCloseTo(metres(0.08), 6);
      expect(-Math.sin(door.yaw) * lock.out[0] - Math.cos(door.yaw) * lock.out[1]).toBeCloseTo(1, 6);
      expect(fits(level, locked.stand)).toBe(true);
      expect(Math.hypot(locked.stand.x - door.x, locked.stand.z - door.z)).toBeGreaterThan(metres(0.92 + 0.25));
      // It swings out, to the left as Mouse sees it: the leaf's middle comes nearer to Mouse.
      const half = (k: number) => { const { hinge, facing } = leafAt(locked, k); return [hinge[0] - Math.sin(facing) * locked.lockAt, hinge[1] + Math.cos(facing) * locked.lockAt]; };
      const from = (k: number) => { const [x, y] = half(k); return Math.hypot(x - locked.stand.x, -y - locked.stand.z); };
      expect(from(0.5)).toBeLessThan(from(0));
    });
  });

  it('are chosen before other doors, for they are the best place for it', () => {
    const castle = { dressed: stone!.dressed, dungeon, level };
    expect(fitIn(castle, 1, 5)!.locked.cell).toBeDefined();
    expect(fitIn(castle, 1, 5, dungeon.cells[0].room)!.locked.into).toBe(dungeon.cells[0].room);
  });

  it('are shut until the lock is full, and wide open once it is over', () => {
    const [locked] = cells;
    const { door } = dungeon.cells[0];
    door.open(1);
    const playing = fitting(locked, layPuzzle(1, 3), level);
    expect(playing.shuts).toBeUndefined();
    const through = () => { let at = { x: locked.stand.x, y: locked.stand.y, z: locked.stand.z }; for (let i = 0; i < 50; i++) at = moveBody(level, at, { x: Math.sin(door.yaw) * 0.02, y: 0, z: Math.cos(door.yaw) * 0.02 }).at; return (door.x - at.x) * Math.sin(-door.yaw) + (door.z - at.z) * -Math.cos(door.yaw); };
    while (!playing.result) {
      if (playing.run.took === playing.run.time) expect(door.share).toBe(0);
      playing.tick(1 / 60, NOTHING_ASKED);
    }
    expect(door.share).toBe(1);
    expect(through()).toBeGreaterThan(0);
    door.open(0);
    expect(through()).toBeLessThan(0);
  });
});
