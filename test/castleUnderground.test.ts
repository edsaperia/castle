import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { BODY_HEIGHT, BODY_RADIUS, EYE_HEIGHT, STEP_HEIGHT } from '../src/player/measures';
import { settle } from '../src/castle/wish';
import { Sightlines, sightlinesOf } from '../src/castle/sight';
import { isBuilt } from '../src/castle/storeys';
import type { LightWell, Room } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { isInPit, pitsOf } from '../src/castle/pits';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { facesOf, flatGround } from './helpers/castleChecks';
import { looker, lookRound, standCastle, walkEveryRoute, type Standing } from './helpers/grandChecks';
import { dressedInHooks } from './helpers/castleInHooks';

const VALLEY = { ...DEMO_RECIPE, siteKind: 'valley' } as const;
/** Among them are sunken halls, wells, routes that go down, and rooms two floors down. */
const CASES: [string, RecipeRequest, number][] = [
  ['the demo’s castle', { ...VALLEY, floorsBelow: 1 }, 8], ['the demo’s with two floors', { ...VALLEY, floorsBelow: 2 }, 13], ['another with two', { ...VALLEY, floorsBelow: 2 }, 4],
  ['one across a river', { ...VALLEY, siteKind: 'river', floorsBelow: 2 }, 10], ['a plain one with two floors', { floorsBelow: 2 }, 3],
  ['a mirrored one', { symmetry: 'mirror', floorsBelow: 2 }, 9], ['one that turns by halves', { symmetry: 'halfTurn', floorsBelow: 2 }, 3],
  // The page's own, where nothing is asked for.
  ['one with stairs in its courts', settle({}, 13), 13], ['one with four mirrors', settle({}, 18), 18],
];

/** Every place on the ground floor and below that is come to from the gate, looked for on a fine grid: the heights walked at in each cell, to the nearest half. */
function onFoot({ plan, level, dressed: { storeys } }: Standing): Map<string, Set<number>> {
  const STEP = 0.1;
  // The far bank of a river can be come to by the first floor alone.
  const highest = plan.channel ? 2.5 : 0.5;
  const reached = new Map<string, Set<number>>();
  const seen = new Set<string>();
  const [gx, gy] = storeys.cells.get(plan.gate.cell)!.centre;
  const next: [i: number, j: number, height: number][] = [[Math.round(gx / STEP), Math.round(gy / STEP), 0]];
  for (let at = next.pop(); at; at = next.pop()) {
    const [i, j, from] = at;
    const [x, y] = [i * STEP, j * STEP];
    const height = level.surfaceBelow(x, -y, from + STEP_HEIGHT + 0.01, from - STEP_HEIGHT - 0.01);
    if (height === undefined || height > highest) continue;
    const key = `${i} ${j} ${Math.round(height * 5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const cell = storeys.cellAt(x, y);
    if (cell === undefined || !storeys.isInside(cell) || level.nearest(x, -y, height + STEP_HEIGHT + 0.01, height + BODY_HEIGHT, BODY_RADIUS)) continue;
    if (!reached.has(cell)) reached.set(cell, new Set());
    reached.get(cell)!.add(Math.round(height * 2) / 2);
    next.push([i + 1, j, height], [i - 1, j, height], [i, j + 1, height], [i, j - 1, height]);
  }
  return reached;
}

describe.each(CASES)('the castle below the ground: %s', (_, recipe, seed) => {
  let castle: Standing;
  let reached: Map<string, Set<number>>;
  let below: Room[];
  let halls: Room[];
  beforeAll(() => {
    castle = standCastle({ ...recipe, entrance: 'gatehouse' }, seed);
    reached = onFoot(castle);
    const { rooms, underground } = castle.plan;
    below = rooms.filter(({ floor, kind }) => floor < 1 && kind !== 'straightStair');
    halls = underground!.sunkenHalls.map(({ room }) => rooms.find(({ id }) => id === room)!);
  }, 60_000);

  it('has rooms there', () => expect(below.length).toBeGreaterThan(2));

  it('every route is walked from end to end', () => walkEveryRoute(castle));

  it('every cell of every room there, and of every sunken hall, is come to on foot from the gate', () => {
    for (const room of [...below, ...halls]) {
      const height = (room.floor - 1) * 2 - castle.dressed.storeys.dropOf(room);
      expect(room.cells.filter((cell) => !castle.dressed.storeys.sunken.get(cell)?.steps && !reached.get(cell)?.has(height)), room.id).toEqual([]);
    }
  });

  it('there are no holes to be seen, and all that is seen is drawn', () => lookRound(castle));

  it('no window is under the ground, and a sunken hall’s are high over its floor and just over the ground', () => {
    const { windows, storeys } = castle.dressed;
    expect(windows.every(({ foot }) => foot > 0.2)).toBe(true);
    for (const hall of halls) {
      const own = windows.filter(({ room, floor }) => room === hall.id && floor === 1);
      expect(own.length, hall.id).toBeGreaterThan(0);
      // 2.6 m over its floor, and more only where a roof outside is in the way.
      expect(Math.min(...own.map(({ foot }) => foot + storeys.dropOf(hall)))).toBeCloseTo(1.3, 1);
    }
  });

  it('the ground has holes only where something goes down through it', () => {
    const { storeys } = castle.dressed;
    const [ground, pits] = [createMeshLevel([flatGround(storeys)]), pitsOf(storeys)];
    let [open, wrong] = [0, 0];
    for (let i = -75; i <= 75; i++) for (let j = -75; j <= 75; j++) {
      const [x, y] = [i * 0.279 + 0.003, j * 0.279 + 0.004];
      const isOpen = ground.surfaceBelow(x, -y, 1, -1) === undefined;
      if (isOpen) open++;
      // Not by the edge of a hole, where either will do.
      const near = [-0.01, 0.01].flatMap((dx) => [-0.01, 0.01].map((dy) => isInPit(pits, x + dx, y + dy)));
      if (near.every((one) => one === near[0]) && near[0] !== isOpen) wrong++;
    }
    expect(open).toBeGreaterThan(10);
    expect(wrong).toBe(0);
  });

  it('guards know how high the floor is there, on the steps into a sunken hall and round a light well', () => {
    const graph = buildNavGraph(castle.dressed.storeys);
    // As the page does, before any guard walks.
    while (!clearJoins(graph, castle.level)(1000));
    const down = new Set(halls.map(({ id }) => id));
    const placed = graph.kind.flatMap((kind, id) => (graph.next[id].length > 0 && Number.isFinite(graph.height[id]) && (graph.floor[id] < 1 || kind === 'round' || down.has(graph.room[id])) ? [id] : []));
    expect(placed.length).toBeGreaterThan(5);
    for (const id of placed) {
      const [x, y, height] = [graph.x[id], graph.y[id], graph.height[id]];
      // Within a step: a door at the foot of a stair may stand over its first.
      expect(castle.level.surfaceBelow(x, -y, height + STEP_HEIGHT, height - STEP_HEIGHT), `${graph.kind[id]} of ${graph.room[id]} at ${x}, ${y}, ${height}`).toBeDefined();
    }
  });

  it('what is in a sunken hall stands on its floor, clear of its steps, and nobody sleeps below the first floor', () => {
    const { furnishings, lamps, crypts, doors, storeys } = castle.dressed;
    const down = new Set(halls.map(({ id }) => id));
    // No leaf of a door on the ground floor swings out over its steps or its floor.
    expect(doors.pieces.filter(({ room, at }) => down.has(room) && at[2] === 0)).toEqual([]);
    for (const { room, at: [x, y, z], model, block } of furnishings.pieces) {
      if (!down.has(room) || z >= 2) continue;
      const { kind } = furnishings.models[model];
      const { depth, steps } = storeys.sunken.get(storeys.cellAt(x, y)!)!;
      expect(steps, kind).toBeUndefined();
      if (block) expect(z, kind).toBe(-depth);
      else expect(z, kind).toBeLessThan(1);
    }
    for (const { room, kind, at: [x, y, z] } of lamps) if (down.has(room!) && (kind === 'Fireplace' || kind === 'Floor candelabrum')) expect([z, storeys.sunken.get(storeys.cellAt(x, y)!)!.steps]).toEqual([-1, undefined]);
    const lowRooms = new Set(castle.plan.rooms.filter(({ floor }) => floor < 2).map(({ id }) => id));
    expect(furnishings.pieces.filter(({ room, model }) => lowRooms.has(room) && ['Single bed', 'Truckle bed', 'Canopy bed', 'Four-poster bed'].includes(furnishings.models[model].kind))).toEqual([]);
    const cryptIds = below.filter(({ kind }) => kind === 'crypt').map(({ id }) => id);
    for (const { room, at } of crypts.pieces) expect([cryptIds.includes(room), at[2]]).toEqual([true, (below.find(({ id }) => id === room)!.floor - 1) * 2]);
  });
});

describe('the sunken halls of seed 22', () => {
  // Its wall follows the edge of its site.
  let dressed: DressedCastle;
  dressedInHooks(settle({}, 22), 22, false, (own) => { dressed = own; });

  it('are closed all round: whoever looks up in one sees out through its doors and windows alone', () => {
    const { storeys } = dressed;
    const { tree } = facesOf(dressed, true);
    const ray = new THREE.Ray();
    let looks = 0;
    for (const { room, depth, steps } of storeys.plan.underground!.sunkenHalls) {
      const own = new Set(storeys.plan.rooms.find(({ id }) => id === room)!.cells);
      // From the cells furthest from its middle, one sees all the piers.
      const middle = [0, 1].map((k) => [...own].reduce((sum, cell) => sum + storeys.cells.get(cell)!.centre[k] / own.size, 0));
      const far = (cell: string) => Math.hypot(...storeys.cells.get(cell)!.centre.map((v, k) => v - middle[k]));
      for (const cell of [...own].filter((id) => !steps.some((one) => one.cell === id)).sort((a, b) => far(b) - far(a)).slice(0, 2)) {
        const [x, y] = storeys.cells.get(cell)!.centre;
        for (let i = 0; i < 40_000; i++) {
          // Close together, about where the walls end and the vaults spring.
          const [turn, rise] = [i * 2.39996, 0.1 + ((i + 0.5) / 40_000) * 0.25];
          const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
          ray.origin.set(x, EYE_HEIGHT - depth, -y);
          ray.direction.set(dx, rise, -dy).normalize();
          looks++;
          // Only fronts of faces are drawn.
          if (tree.raycastFirst(ray, THREE.FrontSide)) continue;
          let [at, out] = [cell, 0];
          while (own.has(at)) at = storeys.cellAt(x + dx * (out += 0.02), y + dy * out)!;
          const from = storeys.cellAt(x + dx * (out - 0.02), y + dy * (out - 0.02))!;
          expect(storeys.opening(1, from, at), `${room} from ${cell}, ${turn}, ${rise}`).toBeDefined();
        }
      }
    }
    expect(looks).toBeGreaterThan(50_000);
  });
});

describe('light wells', () => {
  /** Castles that have two or three each, over passages, cellars and crypts. */
  const WITH_WELLS: [RecipeRequest, number][] = [[{ ...VALLEY, floorsBelow: 1 }, 3], [{ ...VALLEY, floorsBelow: 1 }, 8], [{ ...VALLEY, floorsBelow: 2 }, 7]];
  let castles: { castle: Standing; wells: readonly LightWell[]; see: ReturnType<typeof looker>; sight: Sightlines }[] = [];
  beforeAll(() => {
    castles = WITH_WELLS.map(([recipe, seed]) => {
      const castle = standCastle({ ...recipe, entrance: 'gatehouse' }, seed);
      return { castle, wells: castle.plan.underground!.lightWells, see: looker(castle), sight: sightlinesOf(castle.dressed) };
    });
  }, 60_000);
  const eachWell = (check: (one: (typeof castles)[number], well: LightWell) => void, which = castles) => which.forEach((one) => { expect(one.wells.length).toBeGreaterThan(0); one.wells.forEach((well) => check(one, well)); });
  /** The well's own ways: out through the middles of its sides, and so far along them from a corner. */
  const waysOf = ({ castle }: (typeof castles)[number], { cell, at: [x, y] }: LightWell) => castle.dressed.storeys.cells.get(cell)!.sides.map(({ from, to }) => {
    const out: Point = [(from[0] + to[0]) / 2 - x, (from[1] + to[1]) / 2 - y];
    const size = Math.hypot(...out);
    return [out[0] / size, out[1] / size] as Point;
  });

  it('are open from the sky to the room under them, with nothing across them', () => {
    eachWell(({ see }, { at: [x, y], half }) => {
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
        // Its square is turned as the cells are.
        const [u, v] = [(i / 5) * half * 0.96, (j / 5) * half * 0.96];
        const at: Point = [x + (u - v) * Math.SQRT1_2, y + (u + v) * Math.SQRT1_2];
        const hit = see([...at, 1.5], [0, 0, -1]);
        expect(hit!.z, `${i} ${j}`).toBeLessThan(-1.3);
      }
    });
  });

  it('show no cut edge of the vault in the sides of their shafts', () => {
    let near = 0;
    eachWell(({ castle }, { room, at: [x, y], half, cell }) => {
      const { outline } = castle.dressed.storeys.cells.get(cell)!.cell;
      const [ex, ey] = [outline[1][0] - outline[0][0], outline[1][1] - outline[0][1]].map((n) => n / Math.hypot(outline[1][0] - outline[0][0], outline[1][1] - outline[0][1]));
      for (const { positions } of castle.dressed.rooms.get(room)!) for (let i = 0; i < positions.length; i += 3) {
        const [dx, dy, up] = [positions[i] - x, -positions[i + 2] - y, positions[i + 1]];
        // Over the shaft's lower edge, how far it is from the middle, square on to the sides.
        const away = Math.max(Math.abs(dx * ex + dy * ey), Math.abs(dy * ex - dx * ey));
        if (up < -0.43 || up > -0.02 || away > half + 0.2) continue;
        near++;
        expect(away).toBeGreaterThan(half + 0.02);
      }
    });
    expect(near).toBeGreaterThan(20);
  });

  it('are closed all round: from below, what is seen of the outside is seen up through their mouths', () => {
    const isInMouth = (u: number, v: number, half: number) => Math.max(Math.abs(u + v), Math.abs(u - v)) * Math.SQRT1_2 < half + 0.01;
    eachWell(({ castle: { dressed: { storeys } }, see, wells }, well) => {
      const { at: [x, y], half, cell } = well;
      const mouth = storeys.cells.get(cell)!.sides;
      const room = storeys.at(0, cell) as Room;
      const eyes = [[x, y], ...mouth.flatMap(({ beyond, from, to }): Point[] => (storeys.at(0, beyond) === room ? [[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]] : []))];
      let up = 0;
      for (const [ex, ey] of eyes) for (let i = 0; i < 4000; i++) {
        const rise = (i + 0.5) / 4000;
        const [level, turn] = [Math.sqrt(1 - rise * rise), i * 2.39996];
        const way = [level * Math.cos(turn), level * Math.sin(turn), rise] as const;
        const from = [ex + 0.013, ey + 0.017, -1.2] as const;
        const hit = see(from, way);
        if (hit && hit.owner !== 'outside') continue;
        up++;
        // Where it passes the lower edge of the shaft.
        const over = 1.2 - 0.46;
        const [gx, gy] = [from[0] + (way[0] / rise) * over - x, from[1] + (way[1] / rise) * over - y];
        // Or that of another well, through a door.
        if (wells.some((other) => other !== well && isInMouth(gx + x - other.at[0], gy + y - other.at[1], half))) continue;
        expect(isInMouth(gx, gy, half), `${ex} ${ey} ${way}`).toBe(true);
      }
      expect(up).toBeGreaterThan(100);
    });
  });

  it('have railings that nobody gets through or over, even with a run and a jump', () => {
    eachWell((one, well) => {
      const { castle: { level } } = one;
      for (const [ox, oy] of waysOf(one, well)) for (const aside of [-0.4, 0, 0.3]) {
        let player = placePlayer(well.at[0] + ox * 0.95 - oy * aside, 0.02, -(well.at[1] + oy * 0.95 + ox * aside), Math.atan2(ox, -oy));
        for (let k = 0; k < 150; k++) {
          player = tick(level, player, { right: 0, forward: 1, fast: true, jump: k % 25 === 5 });
          expect(player.y).toBeGreaterThan(-0.05);
          expect(Math.hypot(player.x - well.at[0], player.z + well.at[1])).toBeGreaterThan(well.half);
        }
      }
    });
  });

  it('let the sky’s light down: it is brightest right under them', () => {
    eachWell(({ castle: { dressed } }, { room, at: [x, y] }) => {
      const near: number[] = [];
      const far: number[] = [];
      for (const { positions, light, normals } of dressed.rooms.get(room)!) for (let i = 0; i < positions.length / 3; i++) {
        if (normals[i * 4 + 1] < 100) continue;
        const away = Math.hypot(positions[i * 3] - x, positions[i * 3 + 2] + y);
        if (away < 1) near.push(light[i * 4 + 3]);
        else if (away > 2.8) far.push(light[i * 4 + 3]);
      }
      expect(Math.max(...near)).toBeGreaterThan(60);
      expect(Math.max(...near)).toBeGreaterThan(3 * Math.max(...far, 1));
    });
  });

  // One castle at a time, for it is slow work.
  it.each(WITH_WELLS.map((_, i) => i))('all that is seen up them and down them is drawn, in castle %i', (i) => {
    eachWell(({ castle, see, sight }, well) => {
      const { storeys } = castle.dressed;
      let seenDown = 0;
      const eyes: [number, number, number][] = [];
      for (let k = 0; k < 24; k++) for (const [away, feet] of [[0.8, 0], [1.4, 0], [2.6, 0], [4, 0], [0.3, -2], [1.2, -2], [2.4, -2]]) {
        const [x, y] = [well.at[0] + away * Math.cos((k * Math.PI) / 12 + 0.05), well.at[1] + away * Math.sin((k * Math.PI) / 12 + 0.05)];
        const here = storeys.at(feet === 0 ? 1 : 0, storeys.cellAt(x, y));
        // Not in a wall.
        if (typeof here === 'object' && here.id === (feet === 0 ? well.court : well.room) && !castle.level.nearest(x, -y, feet + 0.3, feet + 0.85, BODY_RADIUS)) eyes.push([x, y, feet]);
      }
      // From a walk or a window high over the court.
      for (const feet of [2, 4, 8]) if (!isBuilt(storeys.at(feet / 2 + 1, storeys.cellAt(well.at[0] + 1.6, well.at[1] + 0.3)))) eyes.push([well.at[0] + 1.6, well.at[1] + 0.3, feet]);
      for (const [x, y, feet] of eyes) {
        const { rooms, outside } = sight.from(x, y, feet, feet + EYE_HEIGHT);
        for (let i = 0; i < 300; i++) {
          // At the well's mouth and a little round it, from corner to corner.
          const [tx, ty] = [well.at[0] + ((i % 20) / 19 - 0.5) * 1.6, well.at[1] + (Math.floor(i / 20) / 14 - 0.5) * 1.6];
          const hit = see([x, y, feet + EYE_HEIGHT], [tx - x, ty - y, -feet - EYE_HEIGHT]);
          if (!hit || hit.owner === 'outside') expect(outside, `${x} ${y} ${feet}`).toBe(true);
          else {
            expect(rooms.has(hit.owner), `${hit.owner} from ${x} ${y} ${feet}`).toBe(true);
            if (feet >= 0 && hit.owner === well.room) seenDown++;
          }
        }
      }
      expect(seenDown).toBeGreaterThan(100);
    }, [castles[i]]);
  });
});
