import { describe, expect, it } from 'vitest';
import type { Level } from '../src/player/level';
import { beamsOn, bootsBeside, ducksAt, forksFrom, guardAt, lightLeft, LOST, lostAt } from '../src/minigames/walls/inside';
import type { Maze } from '../src/minigames/walls/maze';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { startWalls, type WallsRun } from '../src/minigames/walls/walls';
import { saysNow } from '../src/minigames/walls/words';
import { BEAM, BOOTS, BORE, HEARS, TAKES } from '../src/minigames/walls/measures';
import { metres } from '../src/scale';

//   4 x--2--3 out      In at 0, up a long wall to 1, on to 2, where there is a wrong way to 4, and out at 3.
//        1             And at 1 one to 5.
//   5 x--+
//        0 in
const spot = { x: 0, y: 0, z: 0, yaw: 0 };
const maze: Maze = {
  floor: 1, base: 0, round: 1, seed: 1, rooms: ['a', 'b'], begins: spot, ends: spot, long: 9, way: [0, 1, 2, 3],
  beside: [{ from: 0, to: 1, rooms: [{ room: 'hall', cell: '0,0', out: [1, 0] }] }],
  nodes: [
    { at: [0, 0], kind: 'door', links: [1] }, { at: [0, 5], kind: 'corner', links: [0, 2, 5] }, { at: [0, 8], kind: 'corner', links: [1, 3, 4] },
    { at: [1, 8], kind: 'door', links: [2] }, { at: [-1, 8], kind: 'blocked', links: [2] }, { at: [-1, 5], kind: 'blocked', links: [1] },
  ],
};

describe('the lost things inside the walls', () => {
  it('lie one at each fork of the way, no two alike, and are told in the order they come', () => {
    const lost = lostAt(maze);
    expect([...lost.keys()]).toEqual([1, 2]);
    expect(new Set(lost.values()).size).toBe(2);
    expect(forksFrom(maze, lost, 0, 1)).toEqual([{ turn: 'straight on', thing: lost.get(1) }, { turn: 'right', thing: lost.get(2) }]);
    // Past the first, only the other is still to come.
    expect(forksFrom(maze, lost, 1, 2)).toEqual([{ turn: 'right', thing: lost.get(2) }]);
    // And back from the wrong way it is the same thing, and another turn.
    expect(forksFrom(maze, lost, 5, 1)).toEqual([{ turn: 'left', thing: lost.get(1) }, { turn: 'right', thing: lost.get(2) }]);
  });

  it('are as many as the longest way has forks, at least, and change with the seed', () => {
    expect(new Set(LOST).size).toBeGreaterThanOrEqual(6);
    expect(new Set(Array.from({ length: 20 }, (_, seed) => lostAt({ ...maze, seed }).get(1))).size).toBeGreaterThan(3);
  });
});

describe('the beams', () => {
  it('are the same from both ends, clear of the corners, and she has ducked under each', () => {
    const [there, back] = [beamsOn(maze, 0, 1), beamsOn(maze, 1, 0)];
    expect(there.length).toBeGreaterThan(1);
    back.reverse().forEach((s, i) => expect(5 - s).toBeCloseTo(there[i], 9));
    for (const s of there) {
      expect(s).toBeGreaterThanOrEqual(BEAM.end);
      expect(s).toBeLessThanOrEqual(5 - BEAM.end);
      expect(ducksAt(maze, 0, 1, s)).toBe(1);
      expect(ducksAt(maze, 0, 1, s - BEAM.ducks)).toBeCloseTo(0, 9);
    }
    // Her eye goes under by a hand's breadth.
    expect(BEAM.under - (BORE.eye - BEAM.low)).toBeGreaterThan(metres(0.1));
  });
});

describe('the boots outside', () => {
  const open: Level = { surfaceBelow: () => 0, nearest: () => undefined };
  it('go beside the way where there is a room with nothing in the way, and stay on that stretch', () => {
    const boots = bootsBeside(maze, open)!;
    expect(boots.between).toEqual([0, 1]);
    for (const [x, y] of [boots.from, boots.to]) { expect(x).toBeCloseTo(BOOTS.outs[0], 9); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(5); }
    // Towards whoever comes along inside.
    expect(boots.from[1]).toBeGreaterThan(boots.to[1]);
    // A cupboard in the middle: only the longer part, beyond it.
    const part = bootsBeside(maze, { ...open, nearest: (_, z) => (Math.abs(-z - 2) < 0.4 ? { distance: 0, dx: 0, dz: 0 } : undefined) })!;
    expect(part.to[1]).toBeGreaterThan(2.4);
    expect(bootsBeside(maze, { ...open, nearest: () => ({ distance: 0, dx: 0, dz: 0 }) })).toBeUndefined();
  });

  it('take the light of the crack they are before, and of no other', () => {
    // The wall lies along y, and into it from the crack is -x: he is outside, at +x.
    expect(lightLeft([0.4, 0], [-1, 0])).toBeCloseTo(0.06, 9);
    expect(lightLeft([0.4, BOOTS.shades * 1.5], [-1, 0])).toBeCloseTo(0.5, 9);
    expect(lightLeft([0.4, BOOTS.shades * 2.1], [-1, 0])).toBe(1);
    // Beyond the other side, or across the room.
    expect([lightLeft([-0.4, 0], [-1, 0]), lightLeft([3, 0], [-1, 0])]).toEqual([1, 1]);
  });

  it('go nowhere in the rooms that she leaves and comes to', () => {
    expect(bootsBeside({ ...maze, rooms: ['hall', 'b'] }, open)).toBeUndefined();
    expect(bootsBeside({ ...maze, rooms: ['a', 'hall'] }, open)).toBeUndefined();
  });

  it('are drawn going the way he goes, and turned to the wall when he listens', () => {
    const boots = { from: [0, 4], to: [0, 0], into: [-1, 0], between: [0, 1] } as const;
    expect(guardAt(boots, 0, { share: 0.25, isListening: false }, true)).toMatchObject({ x: 0, z: -3, speed: BOOTS.pace, state: 'patrolling' });
    // Down along y is +z in the drawing: half a turn from 0.
    expect(Math.abs(guardAt(boots, 0, { share: 0.25, isListening: false }, true).yaw)).toBeCloseTo(Math.PI, 9);
    // And -x is a quarter to the left.
    expect(guardAt(boots, 0, { share: 0.5, isListening: true }, true)).toMatchObject({ speed: 0, yaw: expect.closeTo(Math.PI / 2, 9) });
    expect([guardAt(boots, 0, { share: 0, isListening: false }, false).speed, guardAt(boots, 0, { share: 1, isListening: false }, true).speed]).toEqual([0, 0]);
  });
});

describe('somebody going by', () => {
  // Along the long wall from 1 back to 0, at half a unit out: 4.6 long.
  const boots = { from: [0.5, 4.8], to: [0.5, 0.2], into: [-1, 0], between: [0, 1] } as const;
  const TICK = 1 / 60;
  const go = (run: WallsRun, seconds: number, up: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, { ...NOTHING_ASKED, up }); };
  const kinds = (run: WallsRun) => run.happenings.map(({ kind }) => kind);
  const begin = () => { const run = startWalls(maze, true, boots); go(run, TAKES.in + 0.1, 1); return run; };

  it('sets out as she comes to where he goes, and does not hear one who keeps still as he passes', () => {
    const run = begin();
    expect(kinds(run)).toContain('boots');
    // On until she is told of him, and then not a step.
    for (let i = 0; i < 300 && !run.isToBeStill; i++) run.tick(TICK, { ...NOTHING_ASKED, up: 1 });
    expect(saysNow(run)).toBe('Boots! Keep still till he is past.');
    go(run, 12, 0);
    expect([kinds(run).includes('heard'), kinds(run).includes('past'), run.isToBeStill]).toEqual([false, true, false]);
    expect(run.outside!.share).toBe(1);
  });

  it('hears one who goes on, stops and listens, and goes on himself once she is still: which is a noise', () => {
    const run = begin();
    for (let i = 0; i < 600 && !run.outside!.isListening; i++) run.tick(TICK, { ...NOTHING_ASKED, up: 1 });
    expect(run.outside!.isListening).toBe(true);
    expect(saysNow(run)).toBe('He heard something. Not a whisker!');
    const at = run.outside!.share;
    go(run, HEARS.listens * 0.8, 0);
    expect(run.outside!.share).toBe(at);
    go(run, HEARS.listens, 0);
    expect(run.outside!.isListening).toBe(false);
    expect(run.outside!.share).toBeGreaterThan(at);
    expect(kinds(run).filter((kind) => kind === 'heard')).toHaveLength(1);
  });

  it('is not there where he has no space, and she is never told to be still', () => {
    const run = startWalls(maze, true);
    go(run, 6, 1);
    expect([run.outside, run.isToBeStill, kinds(run).includes('boots')]).toEqual([undefined, false, false]);
  });

  it('tells one who holds the stick at a fork to let it go', () => {
    const run = startWalls(maze, false);
    for (let i = 0; i < 900 && run.doing !== 'chooses'; i++) run.tick(TICK, { ...NOTHING_ASKED, up: 1 });
    run.tick(TICK, { ...NOTHING_ASKED, up: 1 });
    expect(saysNow(run)).toBe('Let go, then point the way.');
    go(run, 0.1, 0);
    expect(saysNow(run)).not.toBe('Let go, then point the way.');
  });
});
