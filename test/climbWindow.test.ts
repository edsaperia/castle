// The open window that a heist opens with (docs/MINIGAMES.md, *The climb*): the wall it is over, what is seen through it,
// and the climb to it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { isBeforeClimb, type ClimbWindow } from '../src/castle/climbWindow';
import { castleSolids, planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { piersUnder } from '../src/castle/piersUnder';
import { standingUp } from '../src/castle/buttresses';
import { Sightlines } from '../src/castle/sight';
import { settle } from '../src/castle/wish';
import type { Point } from '../src/grid/grid';
import { startClimb } from '../src/minigames/climb/climb';
import type { Climb } from '../src/minigames/climb/holds';
import { IN_AT_WINDOW } from '../src/minigames/climb/measures';
import { climbing, climbStart, climbToWindow } from '../src/minigames/climb/onPage';
import { cameraAt, placeOn } from '../src/minigames/climb/wall';
import type { OpenCastle } from '../src/castle/createCastle';
import { createMeshLevel } from '../src/player/meshLevel';
import { createFollowCamera } from '../src/player/followCamera';
import { EYE_HEIGHT } from '../src/player/measures';
import { metres } from '../src/scale';
import { play, playerNamed } from './helpers/climbers';
import { planInHooks } from './helpers/castleInHooks';
import { firstCastleInHooks, firstInHooks } from './helpers/firstCastle';

const ground = () => new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0);
/** A castle that has such a window, with the climb to it. */
function climbedTo({ plan, dressed: own }: Planned, seed: number) {
  const dressed = own ?? dressCastle(plan);
  if (!dressed.climbTo) return undefined;
  const level = createMeshLevel([ground(), ...castleSolids(dressed)]);
  return { dressed, level, climb: climbToWindow({ dressed, level }, 1, seed)! };
}

/** Out from the wall at the middle of the window, in plan. */
function before({ storeys, climbTo }: Pick<DressedCastle, 'storeys' | 'climbTo'>, out: number): readonly [number, number] {
  const { from, to } = storeys.cells.get(climbTo!.cell)!.sides[climbTo!.side];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [(from[0] + to[0]) / 2 + ((to[1] - from[1]) / length) * out, (from[1] + to[1]) / 2 - ((to[0] - from[0]) / length) * out];
}

describe('the open window of a heist’s castle', () => {
  let { dressed, level, climb } = {} as NonNullable<ReturnType<typeof climbedTo>>;
  let climbs: readonly Climb[];
  firstCastleInHooks({ what: 'a window to climb to', has: climbedTo, least: 6 }, (found, _, all) => {
    ({ dressed, level, climb } = found);
    climbs = all.map((one) => one.climb);
  });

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

  it('is climbed to at all, in every one of them', () => expect(climbs.filter((one) => one === undefined)).toEqual([]));

  // In one castle in five, up a wall whose holds happen to lie so, whoever hammers is the sooner: so it is told of all of them together.
  it.each([['masher', 1.3], ['hammerer', 1.3]] as const)('is come to sooner with care than by a %s of the button, over six castles', (name, times) => {
    const secondsOf = (who: 'careful' | 'masher' | 'hammerer') => climbs.reduce((sum, one) => sum + play(one, playerNamed(who, one, 1)).time, 0);
    expect(secondsOf(name)).toBeGreaterThan(secondsOf('careful') * times);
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

/** What is on the wall under the window or in the air before it. */
function inTheWay({ windows, storeys, buttresses, cloths }: Pick<DressedCastle, 'windows' | 'storeys' | 'buttresses' | 'cloths'>, climbTo: ClimbWindow) {
  const middle = before({ storeys, climbTo }, 0);
  const middleOf = ({ cell, side }: { cell: string; side: number }) => { const { from, to } = storeys.cells.get(cell)!.sides[side]; return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]; };
  // The air that a climb has before it, to the camera: a wall that faces this one further off has its own banners.
  const { from: [ax, ay], to: [bx, by] } = climbTo.wall;
  const isNear = (x: number, y: number) => Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay) < 2.4;
  return {
    windows: windows.filter((one) => !one.isOpen && one.top > climbTo.wall.low && one.foot < climbTo.wall.high && Math.hypot(middleOf(one)[0] - middle[0], middleOf(one)[1] - middle[1]) < 0.3),
    buttresses: standingUp(buttresses).filter(({ from, to, low, high }) => isBeforeClimb(climbTo, from, to, low, high)),
    banners: cloths.hung.filter(({ room, at: [x, y, z], height }) => room === null && isNear(x, y) && isBeforeClimb(climbTo, [x, y], [x, y], z - height, z)),
  };
}

describe('the wall under the open window', () => {
  // Dressed again with nobody to climb it, this castle has buttresses, banners and other windows there.
  let dressed: DressedCastle;
  firstCastleInHooks({ what: 'something on that wall where nobody climbs it', has: ({ plan, dressed: own }) => {
    const { climbTo, ...made } = own ?? dressCastle(plan);
    if (!climbTo) return undefined;
    const { critical: _, ...idle } = plan;
    const { windows, buttresses, cloths } = dressCastle(idle);
    return Object.values(inTheWay({ ...made, windows, buttresses, cloths }, climbTo)).every((there) => there.length > 0) ? { ...made, climbTo } : undefined;
  } }, (found) => { dressed = found; });

  it('has nothing on the wall below it or in the air before it: no other window right under it, no buttress and no banner', () => {
    expect(inTheWay(dressed, dressed.climbTo!)).toEqual({ windows: [], buttresses: [], banners: [] });
  });
});

// A bridge's piers had stood right before the wall under the window of some of Foxhall's castles, and one could not be
// climbed to at all: Fox went in over the outer wall, 286 m from his first stop. (That such a castle is laid out again: `laidAgain.test.ts`.)
describe('the open windows of three castles that have bridges high up', () => {
  let castles: readonly { dressed: DressedCastle; piers: readonly { at: Point; floor: number }[]; climb: Climb | undefined }[];
  firstCastleInHooks({ what: 'a window to climb to, and bridges high up', id: 'foxhall', least: 3, has: ({ plan, dressed: own }) => {
    const dressed = own ?? dressCastle(plan);
    const piers = [...piersUnder(dressed.storeys, plan.rooms.filter(({ kind }) => kind === 'bridge'))];
    if (!dressed.climbTo || !piers.length) return undefined;
    return { dressed, piers, climb: climbToWindow({ dressed, level: createMeshLevel([ground(), ...castleSolids(dressed)]) }, 1, plan.seed) };
  } }, (_, __, all) => { castles = all; });

  it('have none of their piers within 3.6 m of the wall, and can be climbed to', () => {
    for (const { dressed, piers, climb } of castles) {
      const { from, to, low } = dressed.climbTo!.wall;
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const [ax, ay] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      const seen = piers.map(({ at: [x, y], floor }) => ({ floor, along: (x - from[0]) * ax + (y - from[1]) * ay, out: (x - from[0]) * ay - (y - from[1]) * ax }));
      expect(seen.filter(({ floor, along, out }) => floor * 2 > low && along > 0 && along < long && out > 0 && out < 1.8)).toEqual([]);
      expect(climb).toBeDefined();
    }
  });
});

describe('a castle with no heist', () => {
  let dressed: DressedCastle;
  firstInHooks({ what: 'no heist', has: (seed) => dressCastle(planFor(settle({}, seed), seed).plan) }, (found) => { dressed = found; });
  it('has no open window', () => {
    const { climbTo, windows } = dressed;
    expect(climbTo).toBeUndefined();
    expect(windows.some(({ isOpen }) => isOpen === 'climb')).toBe(false);
  });
});

// A stranger's leap there went through a stair tower that stands beside the wall, and the whole castle was black (#436).
describe('the wall of Foxhall 2, with a stair tower beside it', () => {
  let [planned, found] = [] as unknown as [Planned, NonNullable<ReturnType<typeof climbedTo>>];
  planInHooks(settle(castleNamed('foxhall')!.recipe, 2), 2, true, (own) => { planned = own; });
  beforeAll(() => { found = climbedTo(planned, 2)!; });

  it('has nothing between it and the camera, anywhere that the camera goes', () => {
    const { climb: { wall, holds, top }, level } = found;
    const blocked: string[] = [];
    let tried = 0;
    // No nearer to its ends than a metre, and at its highest over the sill.
    for (let u = 0.5; u <= wall.width - 0.5; u += metres(0.25)) for (let v = holds[0].v; v < top.v + metres(1.3); v += metres(0.5)) {
      const from = placeOn(wall, u, v, metres(1));
      const camera = cameraAt({ ...wall, seenFrom: wall.seenFrom! }, u, v);
      const far = Math.hypot(camera.x - from.x, camera.z - from.z);
      tried++;
      if (level.cast!(from.x, v, from.z, (camera.x - from.x) / far, 0, (camera.z - from.z) / far, far)) blocked.push(`${u.toFixed(2)} along, ${v.toFixed(2)} up`);
    }
    expect(tried).toBeGreaterThan(300);
    expect(blocked).toEqual([]);
    expect(wall.seenFrom!.out).toBeGreaterThan(metres(4));
  });
});
