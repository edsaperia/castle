// What Mouse sees by a crack inside the walls: one of the heist's things, where it stands (docs/WALLS.md).
import { describe, expect, it } from 'vitest';
import { waysPast, type HollowWall } from '../src/castle/insideWalls';
import { pointKey } from '../src/castle/storeys';
import type { Point } from '../src/grid/grid';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { glimpseOf, type Thing } from '../src/minigames/walls/glimpse';
import { beamsOn, type Boots } from '../src/minigames/walls/inside';
import { parFor, type Maze } from '../src/minigames/walls/maze';
import { GLIMPSE, PAR, TAKES } from '../src/minigames/walls/measures';
import { startWalls, type WallsRun } from '../src/minigames/walls/walls';
import { saysNow } from '../src/minigames/walls/words';
import type { Hit } from '../src/player/level';

//  in 0 ---- 1 ---- 2 out     Five units along x from 0 to 1, with a hall on the left of the way, towards +y.
const spot = { x: 0, y: 0, z: 0, yaw: 0 };
const maze: Maze = {
  floor: 1, base: 0, round: 1, seed: 1, rooms: ['a', 'b'], begins: spot, ends: spot, long: 7, way: [0, 1, 2],
  beside: [{ from: 0, to: 1, rooms: [{ room: 'hall', cell: '0,0', out: [0, 1] }] }],
  nodes: [{ at: [0, 0], kind: 'door', links: [1] }, { at: [5, 0], kind: 'corner', links: [0, 2] }, { at: [7, 0], kind: 'door', links: [1] }],
};
const free = { cast: () => undefined };
/** In plan at (2, 3), on a table: in the drawing its z is -3. */
const bell: Thing = { name: 'jewelled bell', room: 'hall', at: { x: 2, y: 0.4, z: -3 } };

describe('the crack that a thing is seen by', () => {
  it('is on the side of its room, about square before it, and under no beam', () => {
    const seen = glimpseOf(maze, [bell], free)!;
    expect(seen.thing).toBe(bell);
    expect(seen.between).toEqual([0, 1]);
    // Tried every 10 cm from 20 cm on: within one of those of 2, unless a beam is there.
    const isUnder = (s: number) => beamsOn(maze, 0, 1).some((beam) => Math.abs(beam - s) < GLIMPSE.each);
    expect(isUnder(seen.s)).toBe(false);
    if (!isUnder(2)) expect(Math.abs(seen.s - 2)).toBeLessThanOrEqual(GLIMPSE.each + 1e-9);
    expect(seen.at[0]).toBeCloseTo(seen.s, 9);
    expect(seen.at[1]).toBeCloseTo(0.1, 9);
    expect(seen.into.map((n) => n + 0)).toEqual([0, -1]);
  });

  it('is none for a thing of another room, too near, too far, too far round, or with something between', () => {
    expect(glimpseOf(maze, [{ ...bell, room: 'a' }], free)).toBeUndefined();
    expect(glimpseOf(maze, [{ ...bell, at: { x: 2, y: 0.4, z: -0.9 } }], free)).toBeUndefined();
    expect(glimpseOf(maze, [{ ...bell, at: { x: 2, y: 0.4, z: -6 } }], free)).toBeUndefined();
    // Ten along and three out: 73° round from the near end, and more from every other.
    expect(glimpseOf(maze, [{ ...bell, at: { x: 15, y: 0.4, z: -3 } }], free)).toBeUndefined();
    const at = (distance: number) => ({ cast: (...[, , , , , , far]: number[]): Hit | undefined => (distance < far ? { distance } as Hit : undefined) });
    expect(glimpseOf(maze, [bell], at(1))).toBeUndefined();
    // The edge of its own table is no more than 45 cm before it.
    expect(glimpseOf(maze, [bell], at(2.8))).toBeDefined();
  });

  it('is for what the whole heist is about, before anything nearer', () => {
    const crown: Thing = { name: 'crown', room: 'hall', at: { x: 3, y: 0.5, z: -5 }, isGreat: true };
    expect(glimpseOf(maze, [bell, crown], free)!.thing).toBe(crown);
    expect(glimpseOf(maze, [bell, { ...crown, isGreat: undefined }], free)!.thing).toBe(bell);
  });
});

const DT = 1 / 60;
const glimpse = { thing: bell, between: [0, 1] as const, s: 2.5, at: [2.5, 0.1] as const, into: [0, -1] as const };
const withBell: Maze = { ...maze, glimpse };
const go = (run: WallsRun, seconds: number, up: number) => { for (let t = 0; t < seconds; t += DT) run.tick(DT, { ...NOTHING_ASKED, up }); };
const kinds = (run: WallsRun) => run.happenings.map(({ kind }) => kind);
function toTheCrack(run: WallsRun, s = 2.3) {
  if (run.doing === 'goes in') go(run, TAKES.in + 0.1, 1);
  for (let i = 0; i < 1000 && run.s < s; i++) run.tick(DT, { ...NOTHING_ASKED, up: 1 });
}

describe('a look at it', () => {
  it('is told of as she comes near, and is hers once she has stood there for most of a second', () => {
    const run = startWalls(withBell, true);
    toTheCrack(run, 1.6);
    expect(run.glimpse).toBeUndefined();
    expect(kinds(run)).not.toContain('gold');
    toTheCrack(run);
    expect(kinds(run).filter((kind) => kind === 'gold')).toHaveLength(1);
    expect(saysNow(run)).toBe('Gold light, at a crack. Stop and look.');
    go(run, 0.5, 0);
    expect([run.isLooking, run.hasLooked]).toEqual([true, false]);
    go(run, 1, 0);
    expect(run.hasLooked).toBe(true);
    expect(kinds(run).filter((kind) => kind === 'seen')).toHaveLength(1);
    expect(saysNow(run)).toBe('The jewelled bell. Lovely. Not yet, Mouse.');
  });

  it('is not hers if she goes by, and costs nothing', () => {
    const run = startWalls(withBell, true);
    go(run, 12, 1);
    expect(kinds(run)).toContain('gold');
    expect(kinds(run)).not.toContain('seen');
    expect(run.result).toMatchObject({ mistakes: 0, noises: 0 });
  });

  it('is slowed down for, until she has had it', () => {
    const pace = (one: Maze) => { const run = startWalls(one, true); toTheCrack(run, 2.5); return run.pace; };
    expect(pace(withBell)).toBeLessThan(0.65 * pace(maze));
  });

  it('waits for whoever goes by outside', () => {
    const boots: Boots = { from: [4.5, 0.4], to: [0.5, 0.4], into: [0, -1], between: [0, 1] };
    const run = startWalls(withBell, true, [boots]);
    toTheCrack(run);
    for (let i = 0; i < 600 && !run.beside; i++) run.tick(DT, NOTHING_ASKED);
    go(run, 0.5, 0);
    // Stood still and before the crack, but for him.
    expect(run.pace).toBe(0);
    expect(Math.abs(run.s - glimpse.s)).toBeLessThan(GLIMPSE.near);
    expect(run.beside).toBeDefined();
    expect(run.isLooking).toBe(false);
    for (let i = 0; i < 2000 && run.beside; i++) run.tick(DT, NOTHING_ASKED);
    go(run, 1, 0);
    expect(run.isLooking).toBe(true);
  });

  it('is told by what it is to her, and has its seconds in the par', () => {
    const told = (more: Partial<Thing>) => { const run = startWalls({ ...withBell, glimpse: { ...glimpse, thing: { ...bell, ...more } } }, true); toTheCrack(run); go(run, 1.5, 0); return saysNow(run); };
    expect(told({ isGreat: true })).toBe('The jewelled bell. Look at it. That is for last.');
    expect(told({ isNext: true, isGreat: true })).toBe('The jewelled bell. There it is, Mouse. Nearly.');
    expect(parFor(withBell) - parFor(maze)).toBe(PAR.look);
  });
});

describe('a way that has to go by one wall', () => {
  // A square of four walls, two units each, with a tail at each of two corners next to each other:
  //   D---C
  //   |   |
  // p-A---B-q     and one down from A, to r. From p to q the short way is by AB; by DC it is AD, DC, CB.
  const [p, a, b, q, c, d, r]: Point[] = [[-2, 0], [0, 0], [2, 0], [4, 0], [2, 2], [0, 2], [0, -2]];
  const all = Object.fromEntries(([['pa', p, a], ['ab', a, b], ['bq', b, q], ['bc', b, c], ['cd', c, d], ['da', d, a], ['ar', a, r]] as const).map(([key, from, to]) => [key, { key, from, to, long: 2, rooms: [] } as HollowWall]));
  const at = new Map<string, HollowWall[]>();
  for (const wall of Object.values(all)) for (const end of [wall.from, wall.to]) at.set(pointKey(end), [...(at.get(pointKey(end)) ?? []), wall]);
  const walls = { walls: new Map(Object.entries(all)), at };
  const [here, there] = [{ at: [-1, 0] as Point, wall: 'pa' }, { at: [3, 0] as Point, wall: 'bq' }];

  it('goes round by it, over no corner twice, and no further than it may', () => {
    const [way, ...others] = [...waysPast(walls, here, all.cd, [there], 20)];
    expect(others).toEqual([]);
    expect(way.along.map(({ key }) => key)).toEqual(['pa', 'da', 'cd', 'bc', 'bq']);
    expect(way.corners).toEqual([a, d, c, b]);
    // One to A, two round each of three walls, and one on from B.
    expect(way.long).toBeCloseTo(8, 9);
    expect([...waysPast(walls, here, all.cd, [there], 7.9)]).toEqual([]);
    // To r she would have to come by A again.
    expect([...waysPast(walls, here, all.cd, [{ at: [0, -1] as Point, wall: 'ar' }], 20)]).toEqual([]);
  });
});
