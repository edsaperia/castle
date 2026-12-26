// The fault hunter (docs/HUNTER.md): each of its checks finds a fault planted in a castle, where it was planted, and the
// kinds of fault that no castle has had since it first ran stay away from a few castles here.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Furnishing } from '../src/castle/furnish';
import { MeshMaker, type MeshData } from '../src/castle/meshData';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import type { RecipeRequest } from '../src/recipe/recipe';
import { huntCases } from '../tools/hunt/castles';
import type { Finding } from '../tools/hunt/finding';
import { buildToHunt, huntCastle } from '../tools/hunt/hunt';
import { propInDoorwayFindings, propInStoneFindings, propOverlapFindings, roadFindings } from '../tools/hunt/props';
import { floatingFindings, vaultFindings, zFightingFindings } from '../tools/hunt/stone';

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
  // As other tests that make a castle give it (#69).
  beforeAll(() => { castle = buildToHunt(SMALL, 1); }, 60_000);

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

describe.each([['the demo’s', 1, DEMO_RECIPE], ...huntCases(4, 3).filter(({ name }) => name !== 'demo').map(({ name, recipe, seed }): [string, number, RecipeRequest] => [name, seed, recipe])])('a castle with %s recipe, seed %i', (_, seed, recipe) => {
  let found: Finding[];
  beforeAll(() => {
    const hunted = huntCastle('ci', recipe, seed, ['look', 'prop overlaps', 'props in stone', 'road']);
    expect(hunted.errors).toEqual({});
    found = hunted.findings;
  }, 60_000);

  // None of the 191 castles of the first hunt had any of these (PR #70).
  it.each(['hole', 'props overlap', 'prop in stone', 'prop on road'] as const)('has no %s', (kind) => {
    expect(found.filter((one) => one.kind === kind).map(({ at, detail }) => `${at.join(', ')}: ${detail}`)).toEqual([]);
  });
});
