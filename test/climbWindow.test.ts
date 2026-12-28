// The open window that a heist opens with (docs/MINIGAMES.md, *The climb*): the wall it is over, what is seen through it,
// and the climb to it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { isBeforeClimb } from '../src/castle/climbWindow';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { piersUnder } from '../src/castle/piersUnder';
import { standingUp } from '../src/castle/buttresses';
import { Sightlines } from '../src/castle/sight';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { startClimb } from '../src/minigames/climb/climb';
import type { Climb } from '../src/minigames/climb/holds';
import { IN_AT_WINDOW } from '../src/minigames/climb/measures';
import { climbing, climbStart, climbToWindow } from '../src/minigames/climb/onPage';
import { cameraAt, placeOn } from '../src/minigames/climb/wall';
import type { OpenCastle } from '../src/castle/createCastle';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { createFollowCamera } from '../src/player/followCamera';
import { EYE_HEIGHT } from '../src/player/measures';
import { metres } from '../src/scale';
import { play, playerNamed } from './helpers/climbers';

const SEED = 5;
/** Out from the wall at the middle of the window, in plan. */
function before({ storeys, climbTo }: DressedCastle, out: number): readonly [number, number] {
  const { from, to } = storeys.cells.get(climbTo!.cell)!.sides[climbTo!.side];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [(from[0] + to[0]) / 2 + ((to[1] - from[1]) / length) * out, (from[1] + to[1]) / 2 - ((to[0] - from[0]) / length) * out];
}

describe('the open window of a heist’s castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  let climb: Climb;
  let plan: FloorPlan;
  // Each step in a hook of its own, for CI's machines are slow.
  beforeAll(() => { plan = planFor(settle({}, SEED), SEED, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
  beforeAll(() => { climb = climbToWindow({ dressed, level }, 1, SEED)!; });

  it('is one, high up, over two storeys or more of wall with open air before them', () => {
    const open = dressed.windows.filter(({ isOpen }) => isOpen === 'climb');
    const { room, cell, side, floor, wall } = dressed.climbTo!;
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ room, cell, side, floor });
    // 12 m over the ground.
    expect(open[0].foot).toBeGreaterThan(6);
    for (let one = floor; one > wall.low / 2 + 0.5; one--) {
      for (const out of [0.4, 1.2, 2, 2.4]) expect(dressed.storeys.at(one, dressed.storeys.cellAt(...before(dressed, out))), `floor ${one}, ${out} out`).toBeUndefined();
    }
    expect(wall.high - wall.low).toBeGreaterThanOrEqual(6);
  });

  it('is seen through both ways, where another window is not', () => {
    const { climbTo, storeys, windows } = dressed;
    const open = windows.filter(({ isOpen }) => isOpen === 'climb');
    const outside = [...before(dressed, 2), open[0].foot, open[0].foot + 0.5] as const;
    const [x, y] = storeys.cells.get(climbTo!.cell)!.centre;
    const inside = [x, y, (climbTo!.floor - 1) * 2] as const;
    expect(new Sightlines(storeys, open).from(...outside).rooms).toContain(climbTo!.room);
    expect(new Sightlines(storeys).from(...outside).rooms).not.toContain(climbTo!.room);
    expect(new Sightlines(storeys, open).from(...inside).outside).toBe(true);
  });

  it('lets nobody who walks in its room fall out of it', () => {
    const [x, y] = before(dressed, -0.6);
    const [ox, oy] = before(dressed, 0.4);
    const { foot } = dressed.windows.find(({ isOpen }) => isOpen === 'climb')!;
    expect(level.cast!(x, foot + 0.4, -y, ox - x, 0, y - oy, 1)).toBeDefined();
  });

  it('is climbed to from part of the way up, with a paw out for the next hold, and not from a ledge on the ground', () => {
    const run = startClimb(climb);
    expect(run.doing).toMatchObject({ kind: 'reaches', to: climb.starts });
    const { x, z, yaw } = placeOn(climb.wall, run.spot.u, 0, 0.5);
    const ground = level.surfaceBelow(x, z, run.spot.v, -60)!;
    expect(run.spot.v - ground).toBeGreaterThan(1.5);
    expect(climbStart(climb).body.y).toBeCloseTo(run.spot.v - 0.85);
    expect(climbStart(climb).body.yaw).toBeCloseTo(yaw);
  });

  it('has the camera before it well out, and nothing between them', () => {
    const { wall, top } = climb;
    for (let v = climb.holds[0].v; v < top.v; v += 0.5) {
      const from = placeOn(wall, top.u, v, 0.4);
      const camera = cameraAt({ ...wall, seenFrom: wall.seenFrom! }, top.u, v);
      const far = Math.hypot(camera.x - from.x, camera.z - from.z);
      expect(far).toBeGreaterThan(1.6);
      expect(level.cast!(from.x, v, from.z, (camera.x - from.x) / far, 0, (camera.z - from.z) / far, far), `at ${v}`).toBeUndefined();
    }
  });

  it.each(['master', 'practised', 'careful', 'poor'] as const)('is come in at by a %s player, on to the floor of its room', (name) => {
    const run = play(climb, playerNamed(name, climb, 1));
    expect(run.result).toBeDefined();
    const { x, y, z } = climb.top.arrival;
    expect(y).toBeCloseTo((dressed.climbTo!.floor - 1) * 2, 1);
    expect(dressed.storeys.under(x, y, z)).toMatchObject({ id: dressed.climbTo!.room });
    // So far in that the camera has room behind them, and the first picture inside has them in it.
    const { yaw } = climb.top.arrival;
    const seen = createFollowCamera(level).follow({ x, y: y + EYE_HEIGHT, z, yaw, pitch: 0 }, 0);
    expect(seen.distance).toBeGreaterThan(metres(2.4));
    expect(seen.body).toBe(1);
  });

  it('is come to sooner with care than by hammering the button, whether the stick is pushed or not', () => {
    const secondsOf = (name: 'careful' | 'masher' | 'hammerer') => [1, 2, 3].reduce((sum, seed) => sum + play(climb, playerNamed(name, climb, seed)).time, 0) / 3;
    const careful = secondsOf('careful');
    expect(secondsOf('masher')).toBeGreaterThan(careful);
    expect(secondsOf('hammerer')).toBeGreaterThan(careful * 1.3);
  });

  it('is never said to be late, for nothing hangs on how long it takes', () => {
    expect(climbing({ dressed, level } as OpenCastle, climb).isUnhurried).toBe(true);
  });

  it('is gone in at over its sill: up on to it, and then down', () => {
    const playing = climbing({ dressed, level } as OpenCastle, climb) as ReturnType<typeof climbing> & { run: ReturnType<typeof startClimb> };
    const next = playerNamed('practised', climb, 1);
    let highest = -Infinity;
    let began = Infinity;
    for (let i = 0; i < 60 * 240 && !playing.result; i++) {
      playing.tick(1 / 60, next(playing.run));
      if (playing.run.doing.kind !== 'goes over') continue;
      began = Math.min(began, playing.run.time);
      highest = Math.max(highest, playing.body.y);
    }
    const { arrival, v } = climb.top;
    expect(highest).toBeGreaterThan(v);
    expect(playing.run.time - began).toBeCloseTo(IN_AT_WINDOW, 1);
    expect(playing.body).toMatchObject({ x: arrival.x, y: arrival.y, z: arrival.z, standing: true });
  });
});

describe('the wall under the open window', () => {
  // This castle would have three buttresses, three banners and two windows there.
  let dressed: DressedCastle;
  let plan: FloorPlan;
  beforeAll(() => { plan = planFor(settle({}, 4), 4, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });

  it('has nothing on the wall below it or in the air before it: no other window right under it, no buttress and no banner', () => {
    const { climbTo, windows, storeys, buttresses, cloths } = dressed;
    const middle = before(dressed, 0);
    const middleOf = ({ cell, side }: { cell: string; side: number }) => { const { from, to } = storeys.cells.get(cell)!.sides[side]; return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]; };
    expect(windows.filter((one) => !one.isOpen && one.top > climbTo!.wall.low && one.foot < climbTo!.wall.high && Math.hypot(middleOf(one)[0] - middle[0], middleOf(one)[1] - middle[1]) < 0.3)).toEqual([]);
    expect(standingUp(buttresses).filter(({ from, to, low, high }) => isBeforeClimb(climbTo!, from, to, low, high))).toEqual([]);
    expect(cloths.hung.filter(({ room, at: [x, y, z], height }) => room === null && isBeforeClimb(climbTo!, [x, y], [x, y], z - height, z))).toEqual([]);
  });
});

// These had a bridge's piers right before the wall under their window. In Foxhall's 16 it could not be climbed
// at all, and Fox went in over the outer wall, 286 m from his first stop.
describe.each([['foxhall', 10], ['foxhall', 15], ['foxhall', 16]] as const)('the open window of %s %i, which has bridges high up', (id, seed) => {
  let [planned, dressed] = [] as unknown as [ReturnType<typeof planFor>, DressedCastle];
  beforeAll(() => { planned = planFor(settle({ ...castleNamed(id)!.recipe, crossings: 0 }, seed), seed, true); });
  beforeAll(() => { dressed = dressCastle(planned.plan); });

  it('has none of their piers within 3.6 m of its wall, and can be climbed to', () => {
    const { from, to, low } = dressed.climbTo!.wall;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [ax, ay] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const piers = [...piersUnder(dressed.storeys, dressed.storeys.plan.rooms.filter(({ kind }) => kind === 'bridge'))].map(({ at: [x, y], floor }) => ({ floor, along: (x - from[0]) * ax + (y - from[1]) * ay, out: (x - from[0]) * ay - (y - from[1]) * ax }));
    expect(piers.length).toBeGreaterThan(0);
    expect(piers.filter(({ floor, along, out }) => floor * 2 > low && along > 0 && along < long && out > 0 && out < 1.8)).toEqual([]);
    const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    expect(climbToWindow({ dressed, level }, 1, planned.plan.seed)).toBeDefined();
  });
});

// The roof of a lower room stands up against the end of its wall.
describe('the open window of Foxhall 16 as the campaign has it, with its crossing', () => {
  let [planned, dressed, level] = [] as unknown as [ReturnType<typeof planFor>, DressedCastle, Level];
  beforeAll(() => { planned = planFor(settle(castleNamed('foxhall')!.recipe, 16), 16, true); });
  beforeAll(() => { dressed = dressCastle(planned.plan); });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });

  it('can be climbed to, from over that roof', () => {
    expect(climbToWindow({ dressed, level }, 1, planned.plan.seed)).toBeDefined();
  });
});

describe('a castle with no heist', () => {
  let plan: FloorPlan;
  beforeAll(() => { plan = planFor(settle({}, SEED), SEED).plan; });
  let dressed: DressedCastle;
  beforeAll(() => { dressed = dressCastle(plan); });
  it('has no open window', () => {
    const { climbTo, windows } = dressed;
    expect(climbTo).toBeUndefined();
    expect(windows.some(({ isOpen }) => isOpen === 'climb')).toBe(false);
  });
});
