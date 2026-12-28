import { describe, expect, it } from 'vitest';
import type { Level } from '../src/player/level';
import { beamsOn, bootsBeside, ducksAt, forksFrom, guardAt, lightLeft, LOST, lostAt, nosesBy, placeOf, whoIsOutside } from '../src/minigames/walls/inside';
import type { Maze } from '../src/minigames/walls/maze';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { startWalls, type WallsRun } from '../src/minigames/walls/walls';
import { saysNow, wayIn } from '../src/minigames/walls/words';
import { BEAM, BOOTS, BORE, HEARS, NOSE, STICK, TAKES } from '../src/minigames/walls/measures';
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
    const [boots, ...others] = bootsBeside(maze, open, 3);
    expect(others).toEqual([]);
    expect(boots.between).toEqual([0, 1]);
    for (const [x, y] of [boots.from, boots.to]) { expect(x).toBeCloseTo(BOOTS.outs[0], 9); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(5); }
    // Towards whoever comes along inside.
    expect(boots.from[1]).toBeGreaterThan(boots.to[1]);
    // A cupboard in the middle: only the longer part, beyond it.
    const [part] = bootsBeside(maze, { ...open, nearest: (_, z) => (Math.abs(-z - 2) < 0.4 ? { distance: 0, dx: 0, dz: 0 } : undefined) });
    expect(part.to[1]).toBeGreaterThan(2.4);
    // Nor where she could not see him, for a cupboard between the wall and his way.
    const hidden = { ...open, cast: (_x: number, _y: number, z: number) => (Math.abs(-z - 2) < 0.4 ? { distance: 0.1 } as never : undefined) };
    expect(bootsBeside(maze, hidden)[0].to[1]).toBeGreaterThan(2.4);
    expect(bootsBeside(maze, { ...open, nearest: () => ({ distance: 0, dx: 0, dz: 0 }) })).toEqual([]);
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
    expect(bootsBeside({ ...maze, rooms: ['hall', 'b'] }, open)).toEqual([]);
    expect(bootsBeside({ ...maze, rooms: ['a', 'hall'] }, open)).toEqual([]);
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
  const begin = () => { const run = startWalls(maze, true, [boots]); go(run, TAKES.in + 0.1, 1); return run; };
  const toHim = (run: WallsRun) => { for (let i = 0; i < 300 && !run.beside; i++) run.tick(TICK, { ...NOTHING_ASKED, up: 1 }); };

  it('stops level with her and turns to the wall, though she keeps still, and goes on: nothing is heard', () => {
    const run = begin();
    expect(kinds(run)).toContain('boots');
    // On until she is told of him, and then not a step.
    toHim(run);
    expect(saysNow(run)).toBe('Boots! Keep still till he is past.');
    for (let i = 0; i < 600 && !kinds(run).includes('stops'); i++) run.tick(TICK, NOTHING_ASKED);
    const { outside } = run.beside!;
    expect(outside.isListening).toBe(true);
    // As far along the wall as she is.
    expect(placeOf(boots, outside.share)[1]).toBeCloseTo(run.at[1], 1);
    expect(saysNow(run)).toBe('He has stopped. Not a whisker!');
    go(run, HEARS.stops + 0.1, 0);
    expect(run.passers[0].outside.isListening).toBe(false);
    go(run, 12, 0);
    expect([kinds(run).includes('heard'), kinds(run).includes('past'), run.beside, run.passers[0].outside.share]).toEqual([false, true, undefined, 1]);
    // He has stopped once, and no more.
    expect(kinds(run).filter((kind) => kind === 'stops')).toHaveLength(1);
  });

  it('hears one who goes on, and bangs on the wall: she cowers till he goes on, whatever is pushed', () => {
    const run = begin();
    expect(run.sinceBang).toBe(Infinity);
    for (let i = 0; i < 600 && !run.beside?.isBanging; i++) run.tick(TICK, { ...NOTHING_ASKED, up: 1 });
    expect(saysNow(run)).toBe('Bang! He heard her.');
    // From then the wall jumps and crumbles, as it is drawn.
    expect(run.sinceBang).toBeCloseTo(0, 6);
    const at = run.at;
    go(run, HEARS.listens * 0.8, 1);
    expect(run.sinceBang).toBeCloseTo(HEARS.listens * 0.8, 1);
    expect(run.at).toEqual(at);
    // And with the stick held on she goes on, and he hears no more.
    go(run, HEARS.listens + 2, 1);
    expect(run.at[1]).toBeGreaterThan(at[1]);
    expect([run.passers[0].isBanging, run.beside]).toEqual([false, undefined]);
    expect(run.passers[0].outside.share).toBeGreaterThan(0);
    expect(kinds(run).filter((kind) => kind === 'heard')).toHaveLength(1);
  });

  it('is not there where he has no space, and she is never told to be still', () => {
    const run = startWalls(maze, true);
    go(run, 6, 1);
    expect([run.passers, run.beside, kinds(run).includes('boots')]).toEqual([[], undefined, false]);
  });

  it('lets a stick held on go straight on soon, and says to let go only where there is no such way', () => {
    // Here one way on is straight.
    const run = startWalls(maze, false);
    const toFork = (own: WallsRun) => { for (let i = 0; i < 900 && own.doing !== 'chooses'; i++) own.tick(TICK, { ...NOTHING_ASKED, up: 1 }); };
    toFork(run);
    expect(run.isHeldOn).toBe(false);
    // Half way there it can be seen coming, and nothing is chosen yet.
    go(run, STICK.held / 2, 1);
    expect(run.heldOn).toBeCloseTo(0.5, 1);
    expect(run.doing).toBe('chooses');
    go(run, STICK.held / 2 + 0.1, 1);
    expect(run.doing).toBe('goes');
    // And at the next, left or right.
    toFork(run);
    expect(saysNow(run)).toBe('Let go, then point the way.');
    go(run, 2, 1);
    expect(run.doing).toBe('chooses');
    go(run, 0.1, 0);
    expect(saysNow(run)).not.toBe('Let go, then point the way.');
  });

  it('goes on round a sharp turn while the stick is still held back to it', () => {
    // From 2 to 1 the way to 6 is sharp left: down and to the left.
    const sharp: Maze = { ...maze, way: [0, 1, 2, 3], nodes: [{ at: [0, 0], kind: 'door', links: [1] }, { at: [0, 5], kind: 'corner', links: [0, 2, 4] }, { at: [-3, 2], kind: 'corner', links: [1, 3] }, { at: [-4, 2], kind: 'door', links: [2] }, { at: [2, 5], kind: 'blocked', links: [1] }], beside: [] };
    const run = startWalls(sharp, false);
    for (let i = 0; i < 900 && run.doing !== 'chooses'; i++) run.tick(TICK, { ...NOTHING_ASKED, up: 1 });
    expect(run.options.map(({ name }) => name)).toContain('sharp left');
    go(run, 0.1, 0);
    for (let i = 0; i < 60; i++) run.tick(TICK, { ...NOTHING_ASKED, right: -0.72, up: -0.7 });
    expect([run.doing, run.from, run.to]).toEqual(['goes', 1, 2]);
    expect(run.s).toBeGreaterThan(0.1);
  });
});

describe('Dog’s nose', () => {
  const noseBy = (own: Maze, level: Level) => [...nosesBy(own, level)][0];
  const open: Level = { surfaceBelow: () => 0, nearest: () => undefined };
  // The way goes on from 1 straight up to 2, with the hall on its right side there, and from 2 to the right, to 3, with rooms on both sides.
  const withDog: Maze = { ...maze, hasDog: true, beside: [{ from: 1, to: 2, rooms: [{ room: 'hall', cell: '0,0', out: [1, 0] }] }] };

  it('is in at a crack of the right way on from a fork, and she stands outside it, facing the wall', () => {
    const nose = noseBy(withDog, open)!;
    expect([nose.fork, nose.next, nose.room, nose.into[0]]).toEqual([1, 2, 'hall', -1]);
    // On the side of the way, and beyond the fork.
    expect(nose.at[0]).toBeCloseTo(BORE.half, 9);
    expect(nose.at[1] - 5).toBeCloseTo(NOSE.along[0], 9);
    expect(nose.stands).toEqual([expect.closeTo(NOSE.outs[0], 9), nose.at[1]]);
  });

  it('is nowhere without her, nor where she has no space, nor behind a corner', () => {
    expect(noseBy({ ...withDog, hasDog: false }, open)).toBeUndefined();
    expect(noseBy(withDog, { ...open, nearest: () => ({ distance: 0, dx: 0, dz: 0 }) })).toBeUndefined();
    // At 2 the way turns right: a room on the near side of it is behind the corner, and one on the far side is not.
    const turned = (out: readonly [number, number]): Maze => ({ ...withDog, nodes: maze.nodes.map((node, i) => (i === 3 ? { ...node, at: [2, 8] } : node)), beside: [{ from: 2, to: 3, rooms: [{ room: 'hall', cell: '0,0', out }] }] });
    expect(noseBy(turned([0, -1]), open)).toBeUndefined();
    const far = noseBy(turned([0, 1]), open)!;
    expect(far.fork).toBe(2);
    // So near the corner that it is seen past it.
    expect(far.at[0]).toBeLessThan(NOSE.along[0]);
  });

  it('is told in place of a turn, from the way there; and back from a wrong way the turn is told', () => {
    const lost = lostAt(withDog, { fork: 1 });
    expect(lost.get(1)).toBe('nose');
    expect(wayIn(forksFrom(withDog, lost, 0, 1))).toBe(`Where the dog’s nose is, then right at the ${lost.get(2)}.`);
    expect(forksFrom(withDog, lost, 5, 1)[0]).toEqual({ turn: 'left' });
  });

  it('is there only where that leaves a room for whoever goes by, if there is one for either', () => {
    // The hall beside both: Dog would take the only room there is.
    const both: Maze = { ...withDog, beside: [...maze.beside, ...withDog.beside] };
    expect(whoIsOutside(both, open, 2)).toMatchObject({ boots: [{ between: [0, 1] }, { between: [1, 2] }] });
    expect(whoIsOutside(both, open, 2).nose).toBeUndefined();
    // With another room beside the way before, each has a room.
    const apart = whoIsOutside({ ...both, beside: [{ from: 0, to: 1, rooms: [{ room: 'study', cell: '0,0', out: [1, 0] }] }, ...withDog.beside] }, open, 2);
    expect([apart.nose?.room, apart.boots.map(({ between }) => between)]).toEqual(['hall', [[0, 1]]]);
    // And where nobody could go by at all, she is there.
    const narrow: Level = { ...open, surfaceBelow: (x) => (Math.abs(x - NOSE.outs[0]) < 1e-6 ? 0 : undefined) };
    expect(whoIsOutside(withDog, narrow, 2)).toMatchObject({ boots: [], nose: { fork: 1 } });
  });

  it('has Dog told she is a good girl, once Mouse has gone by it the right way', () => {
    const nose = noseBy(withDog, open)!;
    const tick = (run: WallsRun, seconds: number, asked: object) => { for (let i = 0; i < Math.round(seconds * 60); i++) run.tick(1 / 60, { ...NOTHING_ASKED, ...asked }); };
    for (const [asked, says] of [[{ up: 1 }, 'Good girl.'], [{ right: -1 }, undefined]] as const) {
      const run = startWalls(withDog, false, [], nose);
      for (let i = 0; i < 900 && run.doing !== 'chooses'; i++) run.tick(1 / 60, { ...NOTHING_ASKED, up: 1 });
      tick(run, 0.1, {});
      // Past the fork, and on along the way she chose.
      tick(run, 0.8, asked);
      expect(run.from).toBe(1);
      expect(saysNow(run)).toBe(says);
    }
  });
});
