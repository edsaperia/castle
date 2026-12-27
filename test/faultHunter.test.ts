// The fault hunter (docs/HUNTER.md): each of its checks finds a fault planted in a castle, where it was planted, and the
// kinds of fault that no castle has had since it first ran stay away from a few castles here.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Furnishing } from '../src/castle/furnish';
import { MeshMaker, type MeshData } from '../src/castle/meshData';
import { readAddress } from '../src/castle/address';
import { buildLand, buildStone, planFor, type Planned, type Stone } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { RecipeRequest } from '../src/recipe/recipe';
import { huntAddress, huntCases, WISHES } from '../tools/hunt/castles';
import type { Finding } from '../tools/hunt/finding';
import { heistFindings } from '../tools/hunt/heist';
import { buildToHunt, checksOf, putTogether, type CheckName } from '../tools/hunt/hunt';
import { propInDoorwayFindings, propInStoneFindings, propOverlapFindings, roadFindings } from '../tools/hunt/props';
import { floatingFindings, lookFindings, vaultFindings, zFightingFindings } from '../tools/hunt/stone';
import { joinedToGate } from '../tools/hunt/walking';
import { spotKey } from './helpers/floorPlans';

const SMALL: RecipeRequest = { floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, entrance: 'gatehouse' };

/** Whether a find of a kind is within reach of a place in plan. */
const isFoundAt = (found: readonly Finding[], kind: Finding['kind'], [x, y, z]: readonly number[], reach = 0.6) =>
  found.some((one) => one.kind === kind && Math.hypot(one.at[0] - x, one.at[1] - y, one.at[2] - z) < reach);

/** A box of stone, as the castle's meshes have it. */
function box(material: 'Ashlar wall' | 'Carved stone', [x, y, z]: readonly number[], half: number): MeshData[] {
  const maker = new MeshMaker();
  const corner = (i: number): [number, number, number] => [x + (i & 1 ? half : -half), y + (i & 2 ? half : -half), z + (i & 4 ? half : -half)];
  for (const quad of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) maker.face(material, quad.map(corner));
  return maker.finish();
}

describe('the fault hunter finds what is planted in a castle', () => {
  let castle: ReturnType<typeof buildToHunt>;
  let planned: Planned;
  let stone: Stone;
  beforeAll(() => { planned = planFor(SMALL, 1); });
  beforeAll(() => { stone = buildStone(SMALL, 1, planned); });
  beforeAll(() => { castle = putTogether(stone, buildLand(SMALL, 1, planned)); });

  it('a block of stone in the air, and not the castle’s own pieces near it', () => {
    const { plan: { gate: { edge: [p] } } } = castle;
    const place = [p[0] * 1.6, p[1] * 1.6, 3];
    expect(isFoundAt(floatingFindings(castle.built), 'floating piece', place)).toBe(false);
    const planted = { ...castle.dressed, outside: [...castle.dressed.outside, box('Ashlar wall', place, 0.2)] };
    expect(isFoundAt(floatingFindings({ plan: castle.plan, dressed: planted }), 'floating piece', place, 0.4)).toBe(true);
  });

  it('two faces of different materials in one plane', () => {
    const room = castle.plan.rooms.find(({ kind, openToSky }) => kind === 'chamber' && !openToSky)!;
    const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
    const floor = (room.floor - 1) * 2;
    // Only that room's faces are looked at, for the whole castle takes seconds.
    const own = { ...castle.dressed, rooms: new Map([[room.id, castle.dressed.rooms.get(room.id)!]]), outside: [] };
    expect(isFoundAt(zFightingFindings({ plan: castle.plan, dressed: own }), 'z-fighting', [x, y, floor])).toBe(false);
    // A rug of roof slates laid exactly on the floor.
    const maker = new MeshMaker();
    maker.face('Roof slates', [[x - 0.2, y - 0.2, floor], [x + 0.2, y - 0.2, floor], [x + 0.2, y + 0.2, floor], [x - 0.2, y + 0.2, floor]]);
    const rooms = new Map([[room.id, [...castle.dressed.rooms.get(room.id)!, ...maker.finish()]]]);
    expect(isFoundAt(zFightingFindings({ plan: castle.plan, dressed: { ...own, rooms } }), 'z-fighting', [x, y, floor])).toBe(true);
  });

  it('a ceiling with a piece taken out of it', () => {
    const room = castle.plan.rooms.find(({ kind, openToSky, floorsHigh }) => kind === 'chamber' && !openToSky && floorsHigh === 1)!;
    const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
    const top = (room.floor - 1) * 2;
    // Only that room is looked at, for the whole castle takes seconds.
    const plan = { ...castle.plan, rooms: [room], arches: [] };
    expect(vaultFindings({ plan, dressed: castle.dressed }).filter(({ room: own }) => own === room.id).length).toBeLessThan(3);
    // Every face of the room that is over its first cell's middle, high up, is taken away.
    const rooms = new Map(castle.dressed.rooms);
    rooms.set(room.id, rooms.get(room.id)!.map((mesh) => {
      const index = Array.from(mesh.index).filter((_, i, all) => {
        const first = i - (i % 3);
        const corners = [0, 1, 2].map((k) => all[first + k]);
        const over = corners.every((c) => mesh.positions[c * 3 + 1] > top + 1.3) && corners.some((c) => Math.hypot(mesh.positions[c * 3] - x, -mesh.positions[c * 3 + 2] - y) < 0.4);
        return !over;
      });
      return { ...mesh, index: Uint32Array.from(index) };
    }));
    const found = vaultFindings({ plan, dressed: { ...castle.dressed, rooms } }).filter(({ room: own }) => own === room.id);
    expect(found.some(({ at }) => Math.hypot(at[0] - x, at[1] - y) < 0.6)).toBe(true);
  });

  /** The castle with one more solid prop: a chest of the castle's own first model, standing at a place. */
  const withChest = ([x, y, z]: readonly number[], facing = 0) => {
    const furnishings = castle.dressed.furnishings;
    const chest: Furnishing = { model: 0, room: 'planted', at: [x, y, z], facing, block: { width: 0.4, from: -0.3, to: 0.3, height: 0.5 } };
    return { plan: castle.plan, dressed: { ...castle.dressed, furnishings: { ...furnishings, pieces: [...furnishings.pieces, chest] } } };
  };

  it('a chest in a doorway between two rooms, in another chest, and in a wall', () => {
    const roomOf = (floor: number, cell: string) => castle.plan.rooms.find((room) => floor >= room.floor && floor < room.floor + room.floorsHigh && room.cells.includes(cell))?.id;
    const doorway = castle.plan.openings.find(({ floor, kind, between: [a, b] }) => kind === 'doorway' && roomOf(floor, a) !== roomOf(floor, b))!;
    const [[px, py], [qx, qy]] = doorway.edge;
    const middle = [(px + qx) / 2, (py + qy) / 2, (doorway.floor - 1) * 2];
    expect(isFoundAt(propInDoorwayFindings(castle.built), 'prop in doorway', middle)).toBe(false);
    expect(isFoundAt(propInDoorwayFindings(withChest(middle)), 'prop in doorway', middle)).toBe(true);
    // Standing in the wall beside the doorway, across it.
    const along = Math.atan2(qy - py, qx - px);
    const inWall = [px + (qx - px) * 0.02, py + (qy - py) * 0.02, middle[2]];
    expect(isFoundAt(propInStoneFindings(withChest(inWall, along)), 'prop in stone', inWall)).toBe(true);
    const [one] = castle.dressed.furnishings.pieces.filter(({ block }) => block);
    expect(isFoundAt(propOverlapFindings(withChest(one.at)), 'props overlap', one.at)).toBe(true);
  });

  it('no heist to tell in a castle that should have one', () => {
    expect(heistFindings(castle.built).map(({ kind, detail }) => `${kind}: ${detail}`)).toEqual(['heist plan: the castle was asked for a heist, and has no plan of one']);
  });

  it('a tree on the road', () => {
    const { ground } = castle;
    const { path } = ground.approach!;
    const { at: [x, y], height } = path[Math.floor(path.length / 2)];
    expect(isFoundAt(roadFindings({ ...castle.built, ground }), 'prop on road', [x, y, height], 1)).toBe(false);
    // Into the map's own frame, as the terrain keeps its trees.
    const there = new THREE.Vector3(x, height, -y).applyMatrix4(ground.toPlan.clone().invert());
    const terrain = { ...ground.terrain, trees: [...ground.terrain.trees, { x: there.x, y: -there.z, ground: there.y, height: 3 }] };
    expect(isFoundAt(roadFindings({ ...castle.built, ground: { ...ground, terrain } }), 'prop on road', [x, y, height], 1)).toBe(true);
  });
});

describe('what the hunter does not take for a fault', () => {
  it('is a room with no way to it but along a gallery', () => {
    const { plan } = planFor(settle({}, 36677), 36677);
    const spots = (floor: number, cells: readonly string[]) => cells.map((cell) => spotKey({ floor, cell }));
    // Nobody stands in an open stairwell's storeys but on its landings.
    const cutOff = (own: FloorPlan) => {
      const joined = joinedToGate(own);
      return own.rooms.filter(({ kind, floor, cells }) => kind !== 'stairwell' && !spots(floor, cells).some((spot) => joined.has(spot))).map(({ id }) => id);
    };
    expect(cutOff(plan)).toEqual([]);
    expect(cutOff({ ...plan, walkways: [] }).length).toBeGreaterThan(0);
  });
});

describe('the castles that are hunted through', () => {
  it('are half the page’s own, and by fourths round a heist and asked something of', () => {
    const cases = huntCases(40, 5);
    expect(cases.filter(({ name }) => name === 'page')).toHaveLength(20);
    expect(cases.filter(({ isHeist }) => isHeist)).toHaveLength(10);
    expect(new Set(cases.map(({ name }) => name))).toEqual(new Set(['page', 'heist', ...WISHES.map(({ name }) => name)]));
    for (const { name, recipe, seed } of cases) if (name === 'page' || name === 'heist') expect(recipe).toEqual(settle({}, seed));
    // What is asked for can be had, and is kept.
    for (const { name, recipe } of cases) for (const { wish } of WISHES.filter((one) => one.name === name)) expect(recipe).toMatchObject(wish);
  });

  it('go on where a hunt ended', () => {
    expect([...huntCases(8, 5), ...huntCases(8, 5, 8)]).toEqual(huntCases(16, 5));
  });

  it('are linked to by the address that gives them on the page', () => {
    for (const one of huntCases(40, 5)) {
      const address = huntAddress(one, one.seed);
      const { recipe, seed } = readAddress(address);
      expect(seed).toBe(one.seed);
      expect(settle(recipe, one.seed)).toEqual(one.recipe);
      expect(new URLSearchParams(address).has('heist')).toBe(one.isHeist);
    }
  });
});

// One of each sort: the page's own, one round a heist, and one that something was asked of.
describe.each(huntCases(4, 1).filter(({ name }, i, all) => all.findIndex((one) => one.name === name) === i))('the castle hunted through, $name, seed $seed', ({ recipe, seed, isHeist }) => {
  let planned: Planned;
  let stone: Stone;
  let castle: ReturnType<typeof putTogether>;
  // Each step in a hook of its own, and each check a test of its own, for CI's machines are slow.
  beforeAll(() => { planned = planFor(recipe, seed, isHeist); });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { castle = putTogether(stone, buildLand(recipe, seed, planned)); });

  const said = (found: readonly Finding[]) => found.map(({ at, detail }) => `${at.join(', ')}: ${detail}`);

  it.each([0, 1, 2])('has no hole, in the rooms of share %i of 3', (share) => {
    const { plan, dressed } = castle.built;
    const rooms = plan.rooms.filter((_, i) => i % 3 === share);
    expect(rooms.length).toBeGreaterThan(50);
    expect(said(lookFindings({ dressed, plan: { ...plan, rooms } }).filter((one) => one.kind === 'hole'))).toEqual([]);
  });

  it.each<[Finding['kind'], CheckName]>([
    ['props overlap', 'prop overlaps'], ['prop in stone', 'props in stone'], ['prop on road', 'road'], ['heist plan', 'heist'],
  ])('has no %s', (kind, check) => {
    expect(said(checksOf(castle)[check]().filter((one) => one.kind === kind))).toEqual([]);
  });
});
