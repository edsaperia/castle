import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import { placeCloths } from '../src/castle/cloths';
import { isPaved } from '../src/castle/paving';
import { createModelMaker } from '../src/castle/models';
import { placeOn, stairDeck, WALKWAY_REACH } from '../src/floorplan/walkways';
import type { Walkway } from '../src/floorplan/floorPlan';
import { createMaterialLibrary } from '../src/materials/library';
import { placePlayer, tick } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { standInHooks } from './helpers/castleInHooks';
import { looker, lookRound, walkEveryRoute, type Standing } from './helpers/grandChecks';
import { walkWalkway } from './helpers/walkRoutes';

/** The demo's castle and a plainer one, each with every kind of walkway and a cloister; one whose hall's gallery is under a wide vault; one that is mirrored; and three where piers or towers stand close by. */
const CASES: [string, RecipeRequest, number][] = [
  ['the demo’s', DEMO_RECIPE, 21], ['a plainer one', {}, 28], ['one with a gallery round its widest hall', DEMO_RECIPE, 228], ['a mirrored one', { symmetry: 'mirror' }, 49],
  ['one with a bridge high over its walls', DEMO_RECIPE, 41], ['one with towers beside its walls', DEMO_RECIPE, 214],
  ['one with a tower that rises two storeys past a balcony', { ...DEMO_RECIPE, siteKind: 'gorge' }, 910],
];

const lengthOf = ({ sides }: Walkway, i: number) => { const [[px, py], [qx, qy]] = sides[i].edge; return Math.hypot(qx - px, qy - py); };

/** Whether a place in plan is over a walkway, or on the ground before a stair's foot. Round an outer corner its deck goes on past the ends of both sides that meet there. */
const isOn = ({ sides, isRing }: Walkway, [x, y]: readonly [number, number]) => sides.some(({ edge: [[px, py], [qx, qy]] }, i) => {
  const length = Math.hypot(qx - px, qy - py);
  const [dx, dy] = [(qx - px) / length, (qy - py) / length];
  const [along, out] = [(x - px) * dx + (y - py) * dy, (y - py) * dx - (x - px) * dy];
  const [before, after] = [isRing || i > 0, isRing || i < sides.length - 1].map((goesOn) => (goesOn ? WALKWAY_REACH : 0.01));
  return along > -before && along < length + after && out > 0 && out < WALKWAY_REACH;
});

describe.each(CASES)('the walkways of a castle: %s', (_, recipe, seed) => {
  let castle: Standing;
  let see: ReturnType<typeof looker>;
  standInHooks({ ...recipe, walkways: 'many', cloisters: 1, entrance: 'gatehouse' }, seed, (made) => { castle = made; });
  beforeAll(() => { see = looker(castle); });

  it('are walked from end to end, in by one door and out by another where there are two', () => {
    expect(castle.plan.walkways.length).toBeGreaterThan(10);
    for (const walkway of castle.plan.walkways) walkWalkway(castle.level, walkway);
  });

  it('leave every route as it was to walk', () => walkEveryRoute(castle));

  it('have no holes, and all that is seen from any room is drawn', () => lookRound(castle));

  it('have a balustrade that nobody can walk through or step over', () => {
    let tried = 0;
    for (const walkway of castle.plan.walkways) {
      const pieces = walkway.kind === 'outsideStair' ? stairDeck(walkway).pieces : walkway.sides.map((__, side) => ({ side, from: 0, to: lengthOf(walkway, side), low: (walkway.floor - 1) * 2, high: (walkway.floor - 1) * 2 }));
      for (const { side, from, to, low, high } of pieces) {
        if (Math.max(low, high) < 0.8 || to - from < 0.9) continue;
        for (const share of [0.35, 0.65]) {
          const along = from + (to - from) * share;
          const [x, y] = placeOn(walkway, side, along, 0.44);
          const [ox, oy] = placeOn(walkway, side, along, 1.44);
          const height = low + (high - low) * share;
          let player = placePlayer(x, height + 0.12, -y, Math.atan2(x - ox, oy - y));
          for (let i = 0; i < 90; i++) player = tick(castle.level, player, { right: 0, forward: 1, fast: true });
          // It may slide along, up or down a stair, but not over the edge.
          expect(player.y, `${walkway.id} (${walkway.kind}), side ${side}`).toBeGreaterThan(height - (low === high ? 0.05 : 1.1));
          // Where it can slide along to a door of the walkway's own, it may be in the room behind that.
          const cell = castle.dressed.storeys.cellAt(player.x, -player.z);
          const isByDoor = walkway.doors.some(({ floor, between }) => floor === walkway.floor && between.includes(cell!) && !walkway.sides.some((one) => one.cell === cell));
          expect(isByDoor || isOn(walkway, [player.x, -player.z]), `${walkway.id} (${walkway.kind}), side ${side}`).toBe(true);
          tried++;
        }
      }
    }
    expect(tried).toBeGreaterThan(20);
  });

  it('stand on brackets or on solid stone: nothing of a deck floats', () => {
    for (const walkway of castle.plan.walkways) {
      if (walkway.kind === 'outsideStair') {
        for (const { side, from, to, low, high } of stairDeck(walkway).pieces) {
          // In a corner the next side's steps are before it.
          if (low === high && to - from < WALKWAY_REACH + 0.01) continue;
          // From outside, low down, one sees its stone.
          const at = placeOn(walkway, side, (from + to) / 2, WALKWAY_REACH + 0.3);
          const [ix, iy] = placeOn(walkway, side, (from + to) / 2, 0);
          for (const up of [0.1, 0.5, 0.8]) {
            const met = see([...at, ((low + high) / 2) * up], [ix - at[0], iy - at[1], 0]);
            expect(met?.distance, walkway.id).toBeLessThan(0.45);
          }
        }
        continue;
      }
      walkway.sides.forEach((__, side) => {
        const under = (walkway.floor - 1) * 2 - 0.3;
        const length = lengthOf(walkway, side);
        // Looking along under it, close to the wall, from end to end: a bracket is met.
        const [from, to] = [placeOn(walkway, side, Math.min(0.02, length), 0.3), placeOn(walkway, side, length, 0.3)];
        const met = see([...from, under], [to[0] - from[0], to[1] - from[1], 0]);
        expect(met?.distance, `${walkway.id}, side ${side}`).toBeLessThan(length);
      });
    }
  });

  it('have the same baluster all over the castle, and few faces to draw', () => {
    const { models, pieces } = castle.dressed.walkways;
    const balusters = models.filter(({ kind }) => kind === 'Baluster');
    expect(balusters).toHaveLength(1);
    const count = pieces.filter(({ model }) => models[model] === balusters[0]).length;
    expect(count).toBeGreaterThan(200);
    const { models: [made] } = createModelMaker(createMaterialLibrary(1))(balusters);
    const [near, far] = [false, true].map((isFar) => made.pieces.filter((piece) => (piece.isFar ?? false) === isFar));
    // One draw each, near and far.
    expect([near.length, far.length]).toEqual([1, 1]);
    const faces = ([{ geometry }]: typeof near) => (geometry.index?.length ?? geometry.attributes.find(({ name }) => name === 'position')!.numbers.length / 3) / 3;
    expect(faces(near)).toBeLessThanOrEqual(48);
    expect(faces(far)).toBeLessThanOrEqual(12);
  });

  it('have nothing hanging or standing in them, and no window behind a stair', () => {
    const { plan, dressed } = castle;
    /** How far a place is along a walkway's side and out from it, and over its deck. */
    const isIn = (walkway: Walkway, [x, y, z]: readonly number[], spare: number, ends = 0.02) => walkway.sides.some(({ edge: [[px, py], [qx, qy]] }) => {
      const length = Math.hypot(qx - px, qy - py);
      const [dx, dy] = [(qx - px) / length, (qy - py) / length];
      const [along, out] = [(x - px) * dx + (y - py) * dy, (y - py) * dx - (x - px) * dy];
      const deck = (walkway.floor - 1) * 2;
      return along > ends && along < length - ends && out > 0.05 && out < WALKWAY_REACH + spare && z > deck - 0.1 && z < deck + 1;
    });
    const { hung } = placeCloths(dressed);
    for (const walkway of plan.walkways) {
      for (const { kind, at } of dressed.lamps) expect(isIn(walkway, at, kind === 'Chandelier' ? 0.36 : 0), `${kind} in ${walkway.id}`).toBe(false);
      for (const { at, model } of dressed.furnishings.pieces) expect(isIn(walkway, at, 0), `${dressed.furnishings.models[model].kind} in ${walkway.id}`).toBe(false);
      for (const { at, model } of dressed.doors.pieces) expect(isIn(walkway, at, 0), `${dressed.doors.models[model].kind} in ${walkway.id}`).toBe(false);
      for (const { at: [x, y, top], height, width, room } of hung) for (let z = top; z > top - height; z -= 0.4) expect(isIn(walkway, [x, y, z], room ? width / 2 : 0), `a banner in ${walkway.id}`).toBe(false);
      // Nor does anything grow up through it, nor on the wall over it as high as a player's head, nor through its brackets. At its ends
      // it can come up to a wall that has its own.
      const through = dressed.wallParts.meshes.reduce((sum, { positions }) => {
        for (let i = 0; i < positions.length; i += 3) {
          const at = [positions[i], -positions[i + 2], positions[i + 1]];
          if (isIn(walkway, at, 0, 0.25) || walkway.kind === 'balcony' && isIn(walkway, [at[0], at[1], at[2] + 0.4], 0, 0.25)) sum++;
        }
        return sum;
      }, 0);
      expect(through, `corners of what grows, in ${walkway.id}, ${walkway.kind}`).toBe(0);
      if (walkway.kind !== 'outsideStair') continue;
      for (const { cell, side, floor } of dressed.windows) {
        const { from, to } = dressed.storeys.cells.get(cell)!.sides[side];
        const isBehind = floor <= walkway.floor && walkway.sides.some(({ edge: [p, q] }) => Math.hypot((p[0] + q[0] - from[0] - to[0]) / 2, (p[1] + q[1] - from[1] - to[1]) / 2) < 1e-6);
        expect(isBehind, `a window behind ${walkway.id}`).toBe(false);
      }
    }
  });
});

describe.each([21, 41])('the balustrades of bridges and open stairwells: seed %i', (seed) => {
  let castle: Standing;
  standInHooks({ ...DEMO_RECIPE, entrance: 'gatehouse' }, seed, (made) => { castle = made; });

  it('stand wherever one could step off', () => {
    const { storeys } = castle.dressed;
    const { rooms, stairs } = castle.plan;
    const see = looker(castle);
    const centreOf = (id: string) => storeys.cells.get(id)!.centre;
    /** Something stands between a place and where one would step off, as high as a rail is, or as the gaps of battlements are. */
    const isGuarded = ([x, y]: readonly [number, number], floor: number, [ox, oy]: readonly [number, number], what: string, heights = [0.47]) => {
      const met = heights.map((up) => see([x, y, floor + up], [ox - x, oy - y, 0])?.distance ?? Infinity);
      expect(Math.min(...met), what).toBeLessThan(Math.hypot(ox - x, oy - y) + 0.12);
    };
    let [onBridges, onStairs] = [0, 0];
    for (const { id, kind, floor, cells } of rooms) {
      if (kind !== 'bridge') continue;
      for (const cell of cells) {
        for (const side of storeys.cells.get(cell)!.sides) {
          if (['clear', 'wall'].includes(storeys.standing(floor, cell, side).kind)) continue;
          onBridges++;
          isGuarded(centreOf(cell), (floor - 1) * 2, [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2], id, [0.47, 0.2]);
        }
      }
    }
    for (const { id, cells } of castle.plan.stairwells) {
      const middle = centreOf(cells[4]);
      const halfWay = (cell: string): [number, number] => { const [x, y] = centreOf(cell); return [(x + middle[0]) / 2, (y + middle[1]) / 2]; };
      for (const { bottom, over } of stairs.filter((stair) => stair.kind === 'flight' && cells.includes(stair.bottom.cell))) {
        // Half way up each of its two runs.
        for (const [k, climbed] of [[0, 0.5], [2, 1.5]] as const) { onStairs++; isGuarded(centreOf(over![k]), (bottom.floor - 1) * 2 + climbed + 0.05, halfWay(over![k]), `a flight of ${id}`); }
      }
    }
    expect([onBridges, onStairs].every((count) => count > 3)).toBe(true);
  });
});

describe('a cloister', () => {
  let castle: Standing;
  standInHooks({ cloisters: 1, entrance: 'gatehouse' }, 21, (made) => { castle = made; });
  const parts = () => {
    const [{ walk, garth }] = castle.plan.cloisters;
    return [walk, garth].map((id) => castle.plan.rooms.find((room) => room.id === id)!);
  };

  it('is there with no walkways at height, and has no balustrades', () => {
    expect(castle.plan.walkways).toEqual([]);
    expect(castle.plan.cloisters).toHaveLength(1);
    expect(castle.dressed.walkways.models.some(({ kind }) => kind === 'Baluster')).toBe(false);
  });

  it('is open to its garden on every side: by a way in the middle, and by arches with a low wall that one sees over and cannot cross', () => {
    const [walk, garth] = parts();
    const { storeys } = castle.dressed;
    let [ways, arches] = [0, 0];
    for (const cell of walk.cells) {
      for (const side of storeys.cells.get(cell)!.sides) {
        if (!garth.cells.includes(side.beyond!)) continue;
        const stand = storeys.standing(1, cell, side);
        const [mx, my] = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2];
        const [gx, gy] = storeys.cells.get(side.beyond!)!.centre;
        const [dx, dy] = [(gx - mx) / 0.8536, (gy - my) / 0.8536];
        // A little to one side, clear of the column in the middle.
        const [x, y] = [mx - dx * 0.7 - dy * 0.3, my - dy * 0.7 + dx * 0.3];
        let player = placePlayer(x, 0.02, -y, Math.atan2(-dx, dy));
        for (let i = 0; i < 60; i++) player = tick(castle.level, player, { right: 0, forward: 1, fast: true });
        const isThrough = garth.cells.includes(storeys.cellAt(player.x, -player.z)!);
        if (stand.kind === 'wall' && stand.opening === 'arcade') { ways++; expect(isThrough).toBe(true); } else { arches++; expect(stand).toEqual({ kind: 'wall', opening: 'cloisterArch' }); expect(isThrough).toBe(false); }
        // Over the wall there is only air.
        const ray = looker(castle)([x, y, 0.8], [dx, dy, 0]);
        expect(ray === null || ray.distance > 1.2).toBe(true);
      }
    }
    expect(ways).toBe(4);
    expect(arches).toBeGreaterThan(3);
  });

  it('has grass right up to its arches', () => {
    const [, garth] = parts();
    expect(garth.cells.filter((cell) => isPaved(castle.dressed.storeys, cell))).toEqual([]);
  });

  it('has something in the middle of its garden, with space to walk round it from each way in to the next', () => {
    const [walk, garth] = parts();
    const { storeys, garden } = castle.dressed;
    expect(garden.pieces.filter(({ at }) => garth.cells.includes(storeys.cellAt(...at)!)).length).toBeGreaterThan(0);
    const ways = castle.plan.openings.filter(({ floor, between }) => floor === 1 && between.some((id) => walk.cells.includes(id)) && between.some((id) => garth.cells.includes(id)))
      .map(({ edge: [p, q] }) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const);
    // Over a fine grid of the places in the garden where the player can stand.
    const isFree = (x: number, y: number) => castle.level.nearest(x, -y, 0.2, 0.875, 0.125) === undefined;
    const step = 0.05;
    const [start, ...others] = ways.map(([x, y]) => [Math.round(x / step), Math.round(y / step)]);
    const seen = new Set([start.join()]);
    for (const here of seen) {
      const [i, j] = here.split(',').map(Number);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = `${i + di},${j + dj}`;
        const cell = storeys.cellAt((i + di) * step, (j + dj) * step)!;
        const isWay = ways.some(([x, y]) => Math.hypot(x - (i + di) * step, y - (j + dj) * step) < 0.4);
        if (!seen.has(key) && (garth.cells.includes(cell) || isWay) && isFree((i + di) * step, (j + dj) * step)) seen.add(key);
      }
    }
    for (const way of others) expect(seen.has(way.join())).toBe(true);
  });

  it('is vaulted all the way round, over the heads of those who walk there', () => {
    const [walk] = parts();
    const see = looker(castle);
    for (const cell of walk.cells) {
      const over = see([...castle.dressed.storeys.cells.get(cell)!.centre, 0.8], [0, 0, 1]);
      expect(over?.owner).toBe(walk.id);
      expect(over!.z).toBeGreaterThan(1.7);
    }
  });
});
