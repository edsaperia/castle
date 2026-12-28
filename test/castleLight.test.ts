import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readAddress, skyOver } from '../src/castle/address';
import { lampPixels } from '../src/castle/castleLight';
import { DEMO_RECIPE, castleSolids, firstPlan } from '../src/castle/createCastle';
import { chapelRooms } from '../src/castle/chapel';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { glassFor, onSheet, SHEET, tilePlace, TILE } from '../src/castle/glassTiles';
import type { MeshData } from '../src/castle/meshData';
import { landingSides, paneOf } from '../src/castle/shafts';
import { poolsOf } from '../src/lighting/pools';
import { shaftThrough } from '../src/lighting/shaft';
import { createMeshLevel } from '../src/player/meshLevel';
import { createSky, timeOfDayAt } from '../src/sky/sky';
import { MeshBVH } from 'three-mesh-bvh';

const CASTLES = [1, 2, 3].map((seed) => dressCastle(firstPlan(DEMO_RECIPE, seed)));
const LAMPS_IN_A_ROOM = 6;

function each(check: (castle: DressedCastle) => void) {
  for (const castle of CASTLES) {
    try {
      check(castle);
    } catch (error) {
      (error as Error).message = `seed ${castle.plan.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

describe('lamps', () => {
  it('are at most 6 to a room, however large the castle', () => {
    each(({ lamps, plan }) => {
      const counts = new Map<string | null, number>();
      for (const { room } of lamps) counts.set(room, (counts.get(room) ?? 0) + 1);
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(LAMPS_IN_A_ROOM);
      expect(counts.get(null)).toBe(4); // two torches and two lanterns at the gate
      // Enough of them to find the way by, and dark rooms too.
      const share = (counts.size - 1) / plan.rooms.length;
      expect(share).toBeGreaterThan(0.25);
      expect(share).toBeLessThan(0.75);
    });
  });

  it('give their light inside the room they belong to', () => {
    each(({ lamps, storeys }) => {
      const astray = lamps.filter(({ room, light: [x, y, z] }) => {
        const cell = storeys.cellAt(x, y);
        const there = storeys.at(storeys.sunken.has(cell ?? '') && z < 0 ? 1 : Math.floor(z / 2) + 1, cell);
        return room !== null && !(typeof there === 'object' && there.id === room);
      });
      expect(astray).toEqual([]);
    });
  });

  it('light the gate hall, the great hall and the top room', () => {
    each(({ lamps, plan }) => {
      for (const kind of ['gateHall', 'greatHall', 'topRoom']) {
        const { id } = plan.rooms.find((room) => room.kind === kind)!;
        expect(lamps.filter(({ room }) => room === id).length, kind).toBeGreaterThanOrEqual(2);
      }
    });
  });

  it('hang clear of the player’s head, or are met as solid things', () => {
    each((castle) => {
      const level = createMeshLevel(castleSolids(castle));
      const { lamps, plan } = castle;
      for (const { kind, at: [x, y, z], room } of lamps) {
        if (room === null) continue;
        const own = plan.rooms.find(({ id }) => id === room)!;
        const floor = (own.floor - 1) * 2 - castle.storeys.dropOf(own);
        // The chandelier is 0.75 high (1.5 m) and the player 0.875.
        if (kind === 'Chandelier') expect(z - 0.75 - floor).toBeGreaterThan(0.9);
        if (kind === 'Floor candelabrum') expect(level.nearest(x, -y, floor + 0.3, floor + 0.7, 0.1)).toBeDefined();
      }
      expect(lamps.filter(({ kind }) => kind === 'Fireplace').length).toBeGreaterThan(0);
    });
  });

  it('are written in their rooms’ rows of the picture the shader reads, 6 to a row', () => {
    const lamp = (room: string | null, x: number) => ({ kind: 'Wall torch' as const, room, at: [0, 0, 0] as const, chain: 0, facing: 0, light: [x, 2, 3] as const, strength: 0.5, reach: 4 });
    const { width, height, data } = lampPixels([lamp('b', 1), lamp(null, 5), ...Array.from({ length: 9 }, () => lamp('a', 7))], new Map([['a', 1], ['b', 2]]));
    expect([width, height]).toEqual([16, 3]);
    const pixel = (row: number, column: number) => [...data.slice((row * width + column) * 4, (row * width + column) * 4 + 4)];
    // The drawing's y is up and its z is the plan's south.
    expect(pixel(0, 0)).toEqual([5, 3, -2, 0.5]);
    expect(pixel(2, 0)).toEqual([1, 3, -2, 0.5]);
    expect(pixel(2, 1)[0]).toBe(4);
    expect(pixel(2, 2)[3]).toBe(0); // no second lamp in that row
    expect(pixel(1, 10)[3]).toBe(0.5); // the sixth of nine; the rest are left out
    expect(pixel(1, 12)[3]).toBe(0);
  });
});

/** The sky's share at every corner of some meshes. */
const skyShares = (meshes: readonly MeshData[]) => meshes.filter(({ material }) => !material.startsWith('Stained')).flatMap(({ light }) => Array.from({ length: light.length / 4 }, (_, i) => light[i * 4 + 3] / 255));
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe('the light worked out beforehand', () => {
  it('leaves the inside dim, with windowed rooms brighter than the others', () => {
    each(({ rooms, windows, plan }) => {
      const withWindows = new Set(windows.map(({ room }) => room));
      const [bright, dark] = [true, false].map((has) => mean(plan.rooms.filter(({ id, openToSky, kind }) => !openToSky && kind === 'chamber' && withWindows.has(id) === has).map(({ id }) => mean(skyShares(rooms.get(id)!)))));
      expect(dark).toBeLessThan(0.1);
      expect(bright).toBeGreaterThan(dark * 2);
      expect(bright).toBeLessThan(0.5);
    });
  });

  it('gives each corner its own room’s number, and 0 in the open', () => {
    const [castle] = CASTLES;
    const numbers = [...castle.rooms].map(([id, meshes]) => {
      const own = new Set(meshes.flatMap(({ light }) => Array.from({ length: light.length / 4 }, (_, i) => light[i * 4] + 256 * light[i * 4 + 1])));
      expect(own).toEqual(new Set([castle.roomNumbers.get(id)]));
      return [...own][0];
    });
    expect(new Set(numbers).size).toBe(castle.rooms.size);
    expect(Math.min(...numbers)).toBe(1);
    for (const { light } of castle.outside.flat()) for (let i = 0; i < light.length; i += 4) if (light[i] + light[i + 1] !== 0) throw new Error('an outside corner has a room');
  });
});

describe('stained glass', () => {
  it('needs no more pictures than its one sheet holds, and every window has one', () => {
    each(({ glass, windows, plan, storeys }) => {
      expect(glass.length).toBeLessThanOrEqual(48);
      expect(windows.length).toBeGreaterThan(100);
      expect(windows.filter(({ tile }) => !glass[tile])).toEqual([]);
      // One design of each tier, and the chapel's own where it has windows.
      const chapel = chapelRooms(plan, storeys).candidates[0]?.id;
      expect(new Set(glass.map(({ design }) => design)).size).toBe(windows.some(({ room }) => room === chapel) ? 4 : 3);
    });
  });

  it('has a place for each picture that no other shares', () => {
    const places = Array.from({ length: 48 }, (_, i) => tilePlace(i));
    for (const [i, [x, y]] of places.entries()) {
      expect(x + TILE.width).toBeLessThanOrEqual(2048);
      expect(y + TILE.height).toBeLessThanOrEqual(2048);
      for (const [s, t] of places.slice(i + 1)) expect(Math.abs(x - s) >= TILE.width + 8 || Math.abs(y - t) >= TILE.height + 8).toBe(true);
    }
    expect(onSheet(0, 0, 0)).toEqual([4 / 2048, 4 / 2048]);
    expect(SHEET.columns * SHEET.rows).toBe(48);
  });

  it('is chosen by the window’s shape', () => {
    expect(glassFor(0.84, 1.05, 0, 0)).toMatchObject({ shape: 'great', panels: 1 });
    expect(glassFor(0.84, 2.62, 0, 0)).toMatchObject({ shape: 'great', panels: 4 });
    expect(glassFor(0.26, 0.65, 0, 0)).toMatchObject({ shape: 'light', panels: 2 });
  });

  it('shows the same pane in the same place from both sides', () => {
    const [{ rooms, outside }] = CASTLES;
    const corners = (meshes: readonly MeshData[]) => meshes.filter(({ material }) => material.startsWith('Stained')).flatMap(({ positions, uvs }) =>
      Array.from({ length: positions.length / 3 }, (_, i) => ({ at: [0, 1, 2].map((k) => positions[i * 3 + k]), uv: [uvs[i * 2], uvs[i * 2 + 1]] })));
    const key = (at: number[]) => at.map((value) => Math.round(value * 20)).join(' ');
    const inside = new Map(corners([...rooms.values()].flat()).map(({ at, uv }) => [key(at), { at, uv }]));
    let compared = 0;
    for (const { at, uv } of corners(outside.flat())) {
      const same = inside.get(key(at));
      if (!same || Math.hypot(...at.map((value, k) => value - same.at[k])) > 0.02) continue;
      compared++;
      expect(Math.abs(uv[0] - same.uv[0]) + Math.abs(uv[1] - same.uv[1])).toBeLessThan(0.002);
    }
    expect(compared).toBeGreaterThan(500);
  });
});

describe('light shafts', () => {
  it('end where the light really lands: on the room’s floor or wall', () => {
    const sky = createSky({ hour: 9.5, season: 'summer', weather: 'clear' });
    each((castle) => {
      const solids = [...castle.rooms.values(), ...castle.outside].flat().filter(({ material }) => !material.startsWith('Stained'));
      const positions = new Float32Array(solids.reduce((sum, mesh) => sum + mesh.positions.length, 0));
      const index: number[] = [];
      let corners = 0;
      for (const mesh of solids) {
        positions.set(mesh.positions, corners * 3);
        for (const i of mesh.index) index.push(i + corners);
        corners += mesh.positions.length / 3;
      }
      const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(index));
      const [same, all, cutShort] = [[] as string[], [] as string[], [] as string[]];
      // A spiral stair's clear window has no shaft: the sky's light shows on its steps.
      for (const window of castle.windows.filter(({ isClear }) => !isClear)) {
        const pane = paneOf(window, castle.storeys);
        const shaft = shaftThrough(pane, sky.direct);
        if (!shaft) continue;
        const { travel } = shaft;
        const from = new THREE.Vector3(pane.foot.x + pane.inward.x * 0.01, pane.foot.z + pane.height * 0.6, -(pane.foot.y + pane.inward.y * 0.01));
        const hit = tree.raycastFirst(new THREE.Ray(from, new THREE.Vector3(travel.x, travel.z, -travel.y).normalize()), THREE.DoubleSide);
        const sides = landingSides(window, castle.storeys, travel);
        // The shaft is cut off by the flat of every side it lands on.
        const lands = poolsOf(pane, shaft, sides).map(({ side }) => {
          const [{ x, y, z }] = side.outline;
          const { facing } = side;
          return ((x - from.x) * facing.x + (y + from.z) * facing.y + (z - from.y) * facing.z) / (travel.x * facing.x + travel.y * facing.y + travel.z * facing.z);
        });
        all.push(window.room);
        // Columns and piers stand in some, which the shaft goes past; but none may end before the light does.
        const beyond = Math.min(...lands) - (hit?.distance ?? Infinity);
        if (beyond < -0.45) cutShort.push(window.room);
        if (Math.abs(beyond) < 0.45) same.push(window.room);
      }
      expect(all.length).toBeGreaterThan(20);
      expect(cutShort).toEqual([]);
      expect(same.length / all.length).toBeGreaterThan(0.6);
    });
  });
});

describe('the sky over a castle', () => {
  const rolls = Array.from({ length: 1200 }, (_, seed) => skyOver(seed, {}));

  it('is one of the six times of day, at equal chances, and any season and weather', () => {
    const counts = new Map<string, number>();
    for (const { hour, season } of rolls) counts.set(timeOfDayAt(hour, season), (counts.get(timeOfDayAt(hour, season)) ?? 0) + 1);
    expect([...counts.keys()].sort()).toEqual(['afternoon', 'dawn', 'dusk', 'morning', 'night', 'noon']);
    for (const count of counts.values()) expect(Math.abs(count - 200)).toBeLessThan(50); // a sixth of 1200
    expect(new Set(rolls.map(({ season }) => season)).size).toBe(4);
    expect(new Set(rolls.map(({ weather }) => weather)).size).toBe(7);
  });

  it('is the same again for the same seed, and as the address asks', () => {
    expect(skyOver(12, {})).toEqual(rolls[12]);
    const { sky } = readAddress('?season=winter&weather=snow&time=dusk');
    expect(sky).toEqual({ season: 'winter', weather: 'snow', time: 'dusk' });
    const asked = skyOver(12, sky);
    expect(asked).toMatchObject({ season: 'winter', weather: 'snow' });
    expect(timeOfDayAt(asked.hour, 'winter')).toBe('dusk');
    // A time alone leaves the season to the seed, and is right for it.
    for (const seed of [1, 2, 3, 4, 5]) {
      const { hour, season } = skyOver(seed, { time: 'dawn' });
      expect(timeOfDayAt(hour, season)).toBe('dawn');
    }
    expect(readAddress('?weather=frogs').sky).toEqual({});
  });
});

describe('the parts of Three.js’s shaders that the castle’s light is put into', () => {
  it('are all there', () => {
    const { lambert, standard } = THREE.ShaderLib;
    for (const { vertexShader, fragmentShader } of [lambert, standard]) {
      for (const part of ['#include <common>', '#include <begin_vertex>']) expect(vertexShader).toContain(part);
      for (const part of ['#include <common>', '#include <lights_pars_begin>', '#include <lights_fragment_end>', '#include <fog_fragment>']) expect(fragmentShader).toContain(part);
    }
    expect(THREE.ShaderChunk.shadowmap_pars_fragment).toContain('varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];');
    expect(THREE.ShaderChunk.lights_pars_begin).toContain('uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];');
  });
});
