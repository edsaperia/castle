import { describe, expect, it } from 'vitest';
import type { Level } from '../src/player/level';
import { beamsOn, bootsBeside, ducksAt, forksFrom, guardAt, lightLeft, LOST, lostAt } from '../src/minigames/walls/inside';
import type { Maze } from '../src/minigames/walls/maze';
import { BEAM, BOOTS, BORE } from '../src/minigames/walls/measures';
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

  it('walk to the end, stand, and come back, facing the way they go', () => {
    const boots = { from: [0, 0], to: [0, 4], between: [0, 1] } as const;
    const walks = 4 / BOOTS.pace;
    const at = (time: number) => guardAt(boots, 0, time);
    expect([at(0).z, at(walks / 2).z]).toEqual([expect.closeTo(0, 9), expect.closeTo(-2, 9)]);
    expect(at(1).yaw).toBeCloseTo(0, 9);
    expect(at(walks + 0.5)).toMatchObject({ z: -4, speed: 0 });
    const back = at(walks + BOOTS.stands + walks / 2);
    expect(back.z).toBeCloseTo(-2, 9);
    expect(Math.abs(back.yaw)).toBeCloseTo(Math.PI, 9);
    expect(back.stride).toBeGreaterThan(at(walks).stride);
  });
});
