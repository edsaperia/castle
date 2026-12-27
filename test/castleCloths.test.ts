import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { beforeAll, describe, expect, it } from 'vitest';
import { couldTouch, placeCloths, type CastleCloths, type FlownCloth, type HungCloth } from '../src/castle/cloths';
import { firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { MeshData } from '../src/castle/meshData';
import type { RecipeRequest } from '../src/recipe/recipe';

const RECIPES: [RecipeRequest, number][] = [
  [{ floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 0 }, 5],
  [{ floors: 4, pathsToTopRoom: 3, otherDestinationRooms: 4, symmetry: 'mirror' }, 7],
  [{ floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'none' }, 12],
  [{ floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'none' }, 3],
  [{ floors: 9, pathsToTopRoom: 4, otherDestinationRooms: 10, symmetry: 'mirror' }, 9],
  // With buttresses, whose pinnacles and piers stand up among the flags, and flying ones that meet the walls that banners hang on.
  [{ floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'none', buttresses: 'many' }, 12],
  [{ floors: 5, pathsToTopRoom: 3, otherDestinationRooms: 4, symmetry: 'mirror', buttresses: 'many' }, 7],
];

/** The castle's stone and glass as it is drawn, to look at along a line. This knows nothing of how cloths are placed. */
function stoneOf({ rooms, outside }: DressedCastle) {
  const meshes: { inside: string | null; mesh: MeshData }[] = [
    ...outside.flat().map((mesh) => ({ inside: null, mesh })), ...[...rooms].flatMap(([inside, all]) => all.map((mesh) => ({ inside, mesh }))),
  ];
  const positions = new Float32Array(meshes.reduce((sum, { mesh }) => sum + mesh.positions.length, 0));
  const index = new Uint32Array(meshes.reduce((sum, { mesh }) => sum + mesh.index.length, 0));
  const firsts: number[] = [];
  let [corners, count] = [0, 0];
  for (const { mesh } of meshes) {
    positions.set(mesh.positions, corners * 3);
    mesh.index.forEach((i, k) => { index[count + k] = i + corners; });
    corners += mesh.positions.length / 3;
    count += mesh.index.length;
    firsts.push(count / 3);
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));
  const tree = new MeshBVH(geometry, { indirect: true });
  const ray = new THREE.Ray();
  /** What is first met from one place towards another, in plan coordinates, and how far off; nothing if the way is clear. */
  return (from: readonly number[], to: readonly number[]) => {
    ray.origin.set(from[0], from[2], -from[1]);
    ray.direction.set(to[0] - from[0], to[2] - from[2], from[1] - to[1]);
    const length = ray.direction.length();
    ray.direction.divideScalar(length);
    const hit = tree.raycastFirst(ray, THREE.DoubleSide);
    if (!hit || hit.distance > length) return undefined;
    const { inside, mesh } = meshes[firsts.findIndex((first) => hit.faceIndex! < first)];
    return { away: hit.distance, material: mesh.material, inside };
  };
}

const CASTLES = RECIPES.map(([recipe, seed]) => {
  const dressed = dressCastle(firstPlan(recipe, seed));
  return { name: `${JSON.stringify(recipe)}, seed ${seed}`, dressed, cloths: placeCloths(dressed), look: stoneOf(dressed) };
});
/** Every cloth of every castle that passes a check, so that a test can say how many it looked at. */
function each<T>(clothsOf: (cloths: CastleCloths) => readonly T[], check: (cloth: T, castle: (typeof CASTLES)[number]) => void): number {
  let checked = 0;
  for (const castle of CASTLES) {
    for (const cloth of clothsOf(castle.cloths)) {
      try {
        check(cloth, castle);
      } catch (error) {
        (error as Error).message = `${castle.name}: ${JSON.stringify(cloth)}: ${(error as Error).message}`;
        throw error;
      }
      checked++;
    }
  }
  return checked;
}
const shares = (count: number) => Array.from({ length: count + 1 }, (_, i) => i / count);

describe('flags and pennants', () => {
  it('stand on the very top of a tower, a pinnacle or a battlement, with nothing over them', () => {
    const checked = each(({ flown }) => flown, ({ at: [x, y, z], pole, on }, { dressed, look }) => {
      // Down beside the pole there is stone or gilding within 0.2 m of its foot, and up it there is nothing. A pinnacle's
      // point is hollow, so not right in the middle.
      const under = look([x + 0.025, y + 0.015, z + 0.5], [x + 0.025, y + 0.015, z - 0.1]);
      expect(under, 'what it stands on').toBeDefined();
      expect(look([x + 0.004, y + 0.003, z + 0.2], [x + 0.004, y + 0.003, z + pole + 3]), 'over it').toBeUndefined();
      const roof = [...dressed.roofs.values()].some(({ kind, cell }) => kind === 'spire' && cell === dressed.storeys.cellAt(x * 0.9999, y * 0.9999));
      if (on === 'spire') expect(roof, 'a tower under it').toBe(true);
      if (on !== 'battlement') expect(under!.material).toBe(on === 'spire' ? 'Gilding' : 'Roof slates');
    });
    expect(checked).toBeGreaterThan(150);
  });

  it('meet no stone, whichever way the wind blows and however weakly', () => {
    const checked = each(({ flown }) => flown, ({ at: [x, y, z], pole, width, height }, { look }) => {
      for (let i = 0; i < 24; i++) {
        const turn = (i / 24) * 2 * Math.PI + 0.05;
        // From straight out to almost straight down, along the cloth's upper edge and its lower one.
        for (const down of [0, 0.3, 0.6, 0.9, 1.15]) {
          for (const edge of [0, height]) {
            const from = [x + Math.cos(turn) * 0.1, y + Math.sin(turn) * 0.1, z + pole - edge];
            const to = [x + Math.cos(turn) * width * Math.cos(down), y + Math.sin(turn) * width * Math.cos(down), z + pole - edge * 0.5 - width * Math.sin(down) * 0.95];
            expect(look(from, to), `${turn} round, ${down} down`).toBeUndefined();
          }
        }
      }
    });
    expect(checked).toBeGreaterThan(150);
  });

  it('are too far apart to touch, or at different heights', () => {
    for (const { cloths: { flown } } of CASTLES) {
      flown.forEach((a, i) => flown.slice(i + 1).forEach((b) => {
        const apart = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
        const [low, high] = a.at[2] + a.pole < b.at[2] + b.pole ? [a, b] : [b, a];
        const isUnder = high.at[2] + high.pole - high.height - high.width * 0.93 > low.at[2] + low.pole;
        expect(isUnder || apart > Math.max(a.width, b.width), JSON.stringify([a, b])).toBe(true);
      }));
    }
  });

  it('could touch if one is closer than a cloth’s length, unless it is well below', () => {
    // Its top is 11 up, and its lower corner 10; a limp end of it hangs 1.4 lower still, at 8.6.
    const flag: FlownCloth = { kind: 'Flag', on: 'spire', at: [0, 0, 9], pole: 2, width: 1.5, height: 1, house: 0 };
    const beside = (x: number, z: number): FlownCloth => ({ ...flag, at: [x, 0, z] });
    expect(couldTouch(flag, beside(1.4, 9))).toBe(true);
    expect(couldTouch(flag, beside(1.7, 9))).toBe(false);
    // One whose top is at 9 reaches into that; one whose top is at 8 does not.
    for (const [z, touches] of [[7, true], [6, false]] as const) {
      expect(couldTouch(flag, beside(1, z))).toBe(touches);
      expect(couldTouch(beside(1, z), flag)).toBe(touches);
    }
  });

  it('are led by the castle’s own house, whose flag, the largest, is over the crown', () => {
    for (const { dressed, cloths: { flown }, name } of CASTLES) {
      const [x, y] = dressed.storeys.cells.get(dressed.plan.crown.cell)!.centre;
      const keep = flown.find(({ at }) => Math.hypot(at[0] - x, at[1] - y) < 1e-6);
      expect(keep, name).toMatchObject({ kind: 'Flag', on: 'spire', house: 0 });
      for (const { kind, width } of flown) if (kind === 'Flag') expect(width).toBeLessThanOrEqual(keep!.width);
    }
  });
});

const outside = ({ hung }: CastleCloths) => hung.filter(({ room }) => room === null);
const overhead = ({ hung }: CastleCloths) => hung.filter(({ room }) => room !== null);
/** A place on a banner: along its width from its middle, out from its wall, and down from its top. */
const on = ({ at: [x, y, z], facing }: HungCloth, across: number, out: number, down: number) =>
  [x - Math.sin(facing) * across + Math.cos(facing) * out, y + Math.cos(facing) * across + Math.sin(facing) * out, z - down];

describe('banners on the outside walls', () => {
  it('have bare wall behind every part of them: no window, way, pier, ledge or roof', () => {
    const checked = each(outside, (banner, { look }) => {
      for (const across of shares(8)) {
        for (const down of shares(Math.ceil(banner.height * 6))) {
          const place = [(across - 0.5) * (banner.width + 0.1), down * banner.height] as const;
          // As far out as a storm blows it.
          const met = look(on(banner, place[0], 0.37, place[1]), on(banner, place[0], -0.2, place[1]));
          expect(met, `behind ${place}`).toMatchObject({ material: 'Ashlar wall', inside: null });
          expect(met!.away, `behind ${place}`).toBeCloseTo(0.37, 4);
        }
      }
    });
    expect(checked).toBeGreaterThan(80);
  });

  it('hang over the heads of those who pass, and none is over three storeys', () => {
    each(outside, (banner, { look }) => {
      const [x, y, z] = on(banner, 0, 0.3, banner.height);
      expect(z).toBeGreaterThan(1);
      // Over a walk or a court too, though it may hang down to a roof where nobody goes.
      expect(look([x, y, z], [x, y, z - 0.95])?.material ?? 'nothing').not.toMatch(/floor/);
      expect(banner.height).toBeLessThanOrEqual(6);
    });
  });

  it('never cross each other', () => {
    const crossing: string[] = [];
    let pairs = 0;
    for (const { cloths } of CASTLES) {
      const all = outside(cloths);
      for (const one of all) {
        const places = shares(4).flatMap((across) => shares(12).flatMap((down) => [0, 0.18, 0.37].map((out) => on(one, (across - 0.5) * one.width, out, down * one.height))));
        for (const other of all) {
          if (one === other) continue;
          pairs++;
          const [cos, sin] = [Math.cos(other.facing), Math.sin(other.facing)];
          const isCrossed = places.some(([x, y, z]) => {
            const [dx, dy] = [x - other.at[0], y - other.at[1]];
            const [along, away] = [dy * cos - dx * sin, dx * cos + dy * sin];
            return Math.abs(along) < other.width / 2 && away > 0 && away < 0.37 && z < other.at[2] && z > other.at[2] - other.height;
          });
          if (isCrossed) crossing.push(JSON.stringify([one, other]));
        }
      }
    }
    expect(crossing).toEqual([]);
    expect(pairs).toBeGreaterThan(1000);
  });

  it('hang in matching pairs beside the front gate', () => {
    // The demo's castle 12 has room beside its gate, whose wall is 1.707 long to a cell.
    const { dressed: { plan: { gate: { edge: [p, q] } } }, cloths } = CASTLES[2];
    const gate = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const beside = outside(cloths).filter(({ at }) => Math.hypot(at[0] - gate[0], at[1] - gate[1]) < 1);
    expect(beside).toHaveLength(2);
    const [left, right] = beside;
    expect(right).toEqual({ ...left, at: right.at });
    expect(right.at[2]).toBe(left.at[2]);
    expect((left.at[0] + right.at[0]) / 2 - gate[0]).toBeCloseTo(0.12 * Math.cos(left.facing), 6);
    expect((left.at[1] + right.at[1]) / 2 - gate[1]).toBeCloseTo(0.12 * Math.sin(left.facing), 6);
    expect(left.house).toBe(0);
  });
});

describe('banners overhead indoors', () => {
  it('hang clear of everything in rooms two storeys high or more, their feet 2.6 m over the floor', () => {
    const checked = each(overhead, (banner, { dressed, look }) => {
      const room = dressed.plan.rooms.find(({ id }) => id === banner.room)!;
      const floor = (room.floor - 1) * 2;
      expect(banner.at[2]).toBeGreaterThan(floor + 2);
      expect(banner.at[2] - banner.cords - banner.height).toBeGreaterThanOrEqual(floor + 1.3 - 1e-9);
      const half = banner.width / 2 + 0.05;
      const [top, foot] = [banner.cords, banner.cords + banner.height];
      for (const out of [-0.1, 0, 0.1]) {
        for (const down of [top, (top + foot) / 2, foot]) expect(look(on(banner, -half, out, down), on(banner, half, out, down)), 'across').toBeUndefined();
        for (const across of [-half, 0, half]) expect(look(on(banner, across, out, top), on(banner, across, out, foot)), 'down').toBeUndefined();
      }
      // Its cords reach up to a ceiling.
      expect(look(banner.at, [banner.at[0], banner.at[1], banner.at[2] + 0.35])).toBeDefined();
      for (const lamp of dressed.lamps) {
        if (lamp.room === banner.room && lamp.kind === 'Chandelier') expect(Math.hypot(lamp.at[0] - banner.at[0], lamp.at[1] - banner.at[1])).toBeGreaterThan(1);
      }
    });
    expect(checked).toBeGreaterThan(20);
  });
});

describe('a castle’s cloths', () => {
  let again: ReturnType<typeof dressCastle>;
  beforeAll(() => { again = dressCastle(firstPlan(...RECIPES[2])); });

  it('are the same for the same castle, and others for another', () => {
    const [, , one, other] = CASTLES;
    expect(placeCloths(again)).toEqual(one.cloths);
    expect(other.cloths).not.toEqual(one.cloths);
  });

  it('are mostly its own house’s, with some guests’', () => {
    const houses = CASTLES.flatMap(({ cloths: { flown, hung } }) => [...flown, ...hung].map((cloth: FlownCloth | HungCloth) => cloth.house));
    const own = houses.filter((house) => house === 0).length / houses.length;
    expect(own).toBeGreaterThan(0.6);
    expect(own).toBeLessThan(0.95);
    expect([...new Set(houses)].sort()).toEqual([0, 1, 2]);
  });
});
