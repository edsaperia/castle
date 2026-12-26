import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildLand, castleSolids, firstPlan, packLand, packShape, type Outdoors } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { feature } from '../src/castle/feature';
import { FEATURES, lightsOf, propsOf, type AnyFeature } from '../src/castle/features';
import type { MeshData } from '../src/castle/meshData';
import { openMeshLevel } from '../src/player/meshLevel';
import { USUAL_RECIPE } from './helpers/usualRecipe';

declare module '../src/castle/feature' {
  interface Made { 'test stones': { lamps: number; gate: [number, number]; room: string; hall: [number, number] } }
  interface MadeOnLand { 'test stones': { rooms: number } }
}

/** Far over the castle, or far under it, where nothing else is. */
const [OVER, UNDER] = [90, -40];
const PROP_BLOCK = { width: 2, from: 0, to: 4, height: 6 };

/** A feature with some of everything that one can have on the threads. */
const testStones = feature({
  name: 'test stones',
  make({ plan, storeys, made, outsideAt, inRoom }) {
    const gate = plan.crown.at as [number, number];
    const room = plan.rooms.find(({ kind }) => kind === 'greatHall')!.id;
    const square = [[gate[0] - 1, gate[1] - 1], [gate[0] + 1, gate[1] - 1], [gate[0] + 1, gate[1] + 1], [gate[0] - 1, gate[1] + 1]] as const;
    outsideAt(gate).level('Carved stone', gate, square, OVER);
    inRoom(room).level('Carved stone', gate, square, OVER + 1);
    const hall = [...storeys.cells.get(plan.rooms.find(({ id }) => id === room)!.cells[0])!.centre] as [number, number];
    return { lamps: made.lamps.length, gate, room, hall };
  },
  props: ({ gate, room }) => ({
    models: [{ kind: 'Oak chair', width: 1, length: 1, version: 0 }],
    pieces: [{ model: 0, room, at: [...gate, OVER + 5], facing: 0, block: PROP_BLOCK }, { model: 0, room: '', at: [...gate, OVER + 9], facing: 0, block: null }],
  }),
  // Where any lamp in the hall might be, for its light to reach the rooms beside it.
  lights: ({ hall, room }) => [{ room, light: [...hall, 1], strength: 1, reach: 3 }],
  solids: ({ gate: [x, y] }) => [new THREE.BoxGeometry(1, 1, 1).translate(x, OVER + 20.5, -y)],
  land: {
    make: ({ plan }) => ({ rooms: plan.rooms.length }),
    stone: (maker, { rooms }) => maker.level('Carved stone', [0, 0], [[-1, -1], [1, -1], [1, 1], [-1, 1]], UNDER - rooms),
    shapes: (maker) => maker.level('Carved stone', [0, 0], [[-1, -1], [1, -1], [1, 1], [-1, 1]], UNDER + 2),
    solids: () => [new THREE.BoxGeometry(1, 1, 1).translate(0, UNDER + 5, 0)],
  },
});

const heightsOf = (all: readonly MeshData[]) => new Set(all.flatMap(({ positions }) => [...positions].filter((_, i) => i % 3 === 1)));

describe('the castle\'s features', () => {
  let [plain, castle] = [] as unknown as [DressedCastle, DressedCastle];
  let outdoors: Outdoors;
  let lightsBefore: number;

  beforeAll(() => {
    const plan = firstPlan(USUAL_RECIPE, 1);
    plain = dressCastle(plan);
    lightsBefore = lightsOf(plain).length;
    // All that a new feature needs.
    (FEATURES as AnyFeature[]).push(testStones);
    castle = dressCastle(plan);
    outdoors = buildLand(USUAL_RECIPE, plan.seed, { plan });
  }, 60_000);
  afterAll(() => { (FEATURES as AnyFeature[]).splice(FEATURES.indexOf(testStones), 1); });

  it('each have a name of their own', () => {
    const names = FEATURES.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('are handed what those before them made, and what they make goes to the page under their name', () => {
    expect(castle['test stones'].lamps).toBe(plain.lamps.length);
    expect(plain.lamps.length).toBeGreaterThan(0);
    expect(structuredClone(packShape(castle)).dressed['test stones']).toEqual(castle['test stones']);
  });

  it('add stone outside and in rooms, at no more draws', () => {
    expect(heightsOf(castle.outside.flat())).toContain(OVER);
    expect(heightsOf(castle.rooms.get(castle['test stones'].room)!)).toContain(OVER + 1);
    expect(castle.outside.flat().length).toBeLessThanOrEqual(plain.outside.flat().length + 1);
  });

  it('have their props drawn, lit where they stand and solid', () => {
    expect(propsOf(castle).at(-1)!.name).toBe('test stones');
    const light = castle.propLight['test stones'];
    expect(light).toHaveLength(8);
    // The first, high over its room, has the darkest corner's 0.03 of the sky's light, 8 of 255, and its room's number.
    expect([...light.slice(0, 4)]).toEqual([castle.roomNumbers.get(castle['test stones'].room), 0, 0, 8]);
    // The second is in no room, and over all there is.
    expect([...light.slice(4, 7)]).toEqual([0, 0, 0]);
    expect(light[7]).toBeGreaterThan(200);
    const [x, y] = castle['test stones'].gate;
    const boxes = castleSolids(castle).map((shape) => { shape.computeBoundingBox(); return shape.boundingBox!; });
    const block = boxes.find(({ min }) => Math.abs(min.y - (OVER + 5)) < 1e-6)!;
    [block.min.x - x, block.max.x - x, block.max.y, block.min.z + y, block.max.z + y].forEach((value, i) => expect(value).toBeCloseTo([0, 4, OVER + 11, -1, 1][i], 5));
    expect(boxes.filter(({ min, max }) => min.y === OVER + 20 && max.y === OVER + 21)).toHaveLength(1);
  });

  it('bring their lights after those before them', () => {
    expect(lightsOf(castle)).toHaveLength(lightsBefore + 1);
    expect(lightsOf(castle).at(-1)!.strength).toBe(1);
  });

  it('are made on the land too, with stone and blocks that are met there', () => {
    const { rooms } = outdoors.onLand['test stones'];
    expect(rooms).toBeGreaterThan(10);
    expect(packLand(outdoors).onLand['test stones']).toEqual({ rooms });
    expect(heightsOf(outdoors.stone)).toContain(UNDER - rooms);
    expect(heightsOf(outdoors.stone)).toContain(UNDER + 2);
    const level = openMeshLevel(outdoors.level);
    // A block's top, and the paving.
    expect(level.surfaceBelow(0.1, 0.2, UNDER + 7, UNDER + 1)).toBeCloseTo(UNDER + 5.5, 5);
    expect(level.surfaceBelow(0.1, 0.2, UNDER - rooms + 1, UNDER - rooms - 1)).toBeCloseTo(UNDER - rooms, 5);
    // What is only seen is not met.
    expect(level.surfaceBelow(0.1, 0.2, UNDER + 3, UNDER + 1)).toBeUndefined();
    // So low down, the open sky is 0.87 of all there could be: 222 of 255.
    expect(outdoors.stone.every(({ light }) => light.every((value, i) => i % 4 !== 3 || value === 222))).toBe(true);
  });

  it('change nothing else of a castle', () => {
    for (const name of ['lamps', 'doors', 'railings', 'garden', 'cloths', 'crown', 'windows', 'furnishings'] as const) expect(castle[name], name).toEqual(plain[name]);
    // Its light goes on a little into the rooms beside its own, but not into the open.
    const lampLight = (all: Uint8Array) => all.reduce((sum, value, i) => sum + (i % 4 === 2 ? value : 0), 0);
    expect(lampLight(castle.propLight.doors)).toBeGreaterThan(lampLight(plain.propLight.doors));
    expect(castle.propLight.railings).toEqual(plain.propLight.railings);
  });
});
