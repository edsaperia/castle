import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { createFurnishingsView, createModelStore } from '../src/castle/furnishingsView';
import { AGAINST_WALLS as ON_WALLS, modelKey, type Furnishing, type Model } from '../src/castle/furnish';
import { createModelMaker, type PackedModels } from '../src/castle/models';
import { hasCandles, hasFire, type FurnitureKind } from '../src/furnitureFitting';
import { createMaterialLibrary } from '../src/materials/library';
import { createMeshLevel } from '../src/player/meshLevel';
import { BED } from '../src/castle/slabs';
import { facesOf } from './helpers/castleChecks';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const CASTLES = [firstPlan(DEMO_RECIPE, 1), firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7)].map(dressCastle);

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

describe('the furnishings', () => {
  it('are of every sort, and few enough different ones to be drawn quickly', () => {
    each(({ furnishings: { models, pieces } }) => {
      const kinds = new Set(pieces.map(({ model }) => models[model].kind));
      for (const kind of ['Large rug', 'Runner', 'Trestle table', 'Tapestry', 'Bookshelf', 'Landscape painting', 'Portrait painting', 'Banner'] as const) expect(kinds).toContain(kind);
      expect(pieces.length).toBeGreaterThan(200);
      // Arms and the chambers' furniture have limits of their own, in castleArms.test.ts and castleFurniture.test.ts.
      expect(models.filter(({ arms, furniture }) => !arms && !furniture).length).toBeLessThan(60);
      expect(new Set(models.map(modelKey)).size).toBe(models.length);
    });
  });

  it('hang or stand with their backs against a real wall, from end to end of them', () => {
    each((castle) => {
      const { tree } = facesOf(castle);
      const ray = new THREE.Ray();
      const { models, pieces } = castle.furnishings;
      const wrong: string[] = [];
      let count = 0;
      for (const { model, at: [x, y, z], facing, room } of pieces) {
        const { kind, width, length } = models[model];
        if (!ON_WALLS.has(kind)) continue;
        for (const along of [-0.45, 0, 0.45]) {
          for (const up of [0.1, 0.9]) {
            // From just in front of it, back towards the wall: 0.2 out, so the wall is 0.2 behind.
            const [px, py] = [x + Math.cos(facing) * 0.2 - Math.sin(facing) * along * width, y + Math.sin(facing) * 0.2 + Math.cos(facing) * along * width];
            ray.origin.set(px, z + up * length, -py);
            ray.direction.set(-Math.cos(facing), 0, Math.sin(facing));
            const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, 0.5);
            count++;
            if (!hit || Math.abs(hit.distance - 0.2) > 0.03) wrong.push(`${kind} ${width} by ${length} in ${room}, at ${along}, ${up}: ${hit?.distance.toFixed(3)}`);
          }
        }
      }
      expect(count).toBeGreaterThan(500);
      expect(wrong).toEqual([]);
    });
  });

  it('lie or stand on their room’s floor, clear of its columns', () => {
    each((castle) => {
      const { plan, storeys, furnishings: { models, pieces } } = castle;
      const level = createMeshLevel([...[...castle.rooms.values()].flat().map(({ positions, index }) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1)))]);
      for (const { model, at: [x, y, z], facing, room } of pieces) {
        const { kind, width, length: fitted, furniture } = models[model];
        // Furniture is looked at in castleFurniture.test.ts. A spiral stair's runner lies on its steps (test/spiralStairs.test.ts).
        if (ON_WALLS.has(kind) || furniture || kind === 'Stair runner') continue;
        // With a carpet's fringe, 0.04 at each end. Square ones have none.
        const length = fitted + ((kind === 'Large rug' || kind === 'Runner') && fitted > width + 0.01 ? 0.08 : 0);
        const own = plan.rooms.find(({ id }) => id === room)!;
        for (const along of [-0.5, 0, 0.5]) {
          for (const across of [-0.5, 0, 0.5]) {
            const [px, py] = [x + Math.cos(facing) * along * length - Math.sin(facing) * across * width, y + Math.sin(facing) * along * length + Math.cos(facing) * across * width];
            expect(storeys.at(own.floor, storeys.cellAt(px, py)), `${kind} in ${room}`).toBe(own);
            // Over a joint between slabs, the floor is their bed.
            const down = z - (level.surfaceBelow(px, -py, z + 0.05, z - 0.05) ?? NaN);
            expect(down).toBeGreaterThan(-0.0005);
            expect(down).toBeLessThan(BED + 0.0005);
            expect(level.nearest(px, -py, z + 0.05, z + 0.4, 0.02), `${kind} in ${room} at ${px}, ${py}`).toBeUndefined();
          }
        }
      }
    });
  });

  it('are met as solid things when they stand on the floor, and are off every route', () => {
    each((castle) => {
      const level = createMeshLevel(castleSolids(castle));
      const { plan, storeys, furnishings: { models, pieces } } = castle;
      const onRoutes = new Set(plan.routes.flat().map(({ floor, cell }) => `${floor} ${cell}`));
      let count = 0;
      for (const { model, at: [x, y, z], facing, room } of pieces) {
        const { kind } = models[model];
        if (!['Trestle table', 'Lectern', 'High-backed chair', 'Bookshelf', 'Weapon rack', 'Suit of armour'].includes(kind)) continue;
        count++;
        const out = ON_WALLS.has(kind) ? 0.1 : 0;
        expect(level.nearest(x + Math.cos(facing) * out, -(y + Math.sin(facing) * out), z + 0.22, z + 0.8, 0.2), `${kind} in ${room}`).toBeDefined();
        const floor = plan.rooms.find(({ id }) => id === room)!.floor;
        if (kind !== 'Bookshelf' && kind !== 'Weapon rack') expect(onRoutes.has(`${floor} ${storeys.cellAt(x + Math.cos(facing) * out, y + Math.sin(facing) * out)}`), `${kind} in ${room}`).toBe(false);
      }
      expect(count).toBeGreaterThan(20);
    });
  });
});

describe('the models of the furnishings', () => {
  let some: readonly Model[];
  let packed: PackedModels;
  beforeAll(() => {
    const [{ furnishings: { models } }] = CASTLES;
    // One of each kind: the slow part is their pictures.
    some = models.filter(({ kind }, i) => models.findIndex((other) => other.kind === kind) === i);
    packed = createModelMaker(createMaterialLibrary(1))(some);
  }, 60_000);

  it('are each as large as they were fitted, with the pictures they need', () => {
    const { models: made, pictures } = packed;
    made.forEach(({ pieces, flames }, i) => {
      const { kind, width, length } = some[i];
      // A spiral stair's runner is as large as its stair, which it is made from; the house's animal in a niche is carved
      // later, from its guards' file (test/nicheHeads.test.ts).
      if (kind === 'Stair runner' || kind === 'Stone beast') return;
      const box = new THREE.Box3();
      for (const { geometry } of pieces) box.union(new THREE.Box3().setFromArray(geometry.attributes.find(({ name }) => name === 'position')!.numbers));
      const size = box.getSize(new THREE.Vector3());
      const isUpright = ON_WALLS.has(kind) || some[i].furniture !== undefined;
      // A table's benches stand outside its own width, and a chair's and a desk's sizes are those of their feet.
      if (kind !== 'Trestle table' && kind !== 'Lectern' && kind !== 'High-backed chair') expect(Math.abs(size.x - width), kind).toBeLessThan(0.006);
      if (kind !== 'Lectern' && kind !== 'High-backed chair') {
        // A carpet's fringe lies 0.04 past each of its ends, unless it is square.
        const isCarpet = kind === 'Large rug' || kind === 'Runner';
        const isFringed = isCarpet && length > width + 0.01;
        expect(isUpright ? size.y : size.z, kind).toBeCloseTo(length + (isFringed ? 0.08 : 0), isCarpet ? 2 : 1);
      }
      if (isUpright) expect(box.min.z, kind).toBeGreaterThan(-0.001);
      expect(flames.length > 0, kind).toBe(kind === 'Trestle table' || kind === 'Niche candle' || kind === 'Oil lamp' || (some[i].furniture !== undefined && (hasCandles(kind as FurnitureKind, some[i].furniture!.design) || hasFire(kind as FurnitureKind))));
      for (const { material } of pieces) if (material !== null && !['Rough timber', 'Carved stone', 'Tapestry'].includes(material)) expect(pictures.has(material)).toBe(true);
    });
  });

});

describe('the furnishings that lie or hang flat', () => {
  const [castle] = CASTLES;
  let some: readonly Furnishing[];
  let view: ReturnType<typeof createFurnishingsView>;
  beforeAll(() => {
    const { furnishings: { models, pieces } } = castle;
    // One rug and one painting, in different rooms, and a bookshelf, which is no flat thing.
    const rug = pieces.find(({ model }) => models[model].kind === 'Large rug')!;
    const picture = pieces.find(({ model, room }) => models[model].kind === 'Landscape painting' && room !== rug.room)!;
    const shelf = pieces.find(({ model, room }) => models[model].kind === 'Bookshelf' && room !== rug.room && room !== picture.room)!;
    some = [rug, picture, shelf];
    const furnishings = { models: some.map(({ model }) => models[model]), pieces: some.map((piece, i) => ({ ...piece, model: i })) };
    const library = createMaterialLibrary(1);
    const store = createModelStore(createCastleMaterials(library));
    store.add(furnishings.models, createModelMaker(library)(furnishings.models));
    view = createFurnishingsView(furnishings, castle.propLight.furnishings, castle.roomNumbers, store);
  });

  it('press their shadows on the floor or the wall behind them, seen only with their rooms', () => {
    const [rug, picture, shelf] = some;
    const shadows = view.object.children.filter(({ name }) => name === 'Contact shadows') as THREE.Mesh[];
    expect(shadows).toHaveLength(2);
    const seenWith = (rooms: string[]) => {
      view.showFor(new Set(rooms), { x: 0, y: 0, z: 0 });
      return shadows.filter(({ visible }) => visible).map(({ geometry }) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute));
    };
    expect(seenWith([])).toEqual([]);
    expect(seenWith([shelf.room])).toEqual([]);
    // Flat on the rug's floor, about its middle, and 0.05 past its edges.
    const [under] = seenWith([rug.room, shelf.room]);
    expect(under.max.y - under.min.y).toBeLessThan(1e-5);
    expect(under.min.y - rug.at[2]).toBeCloseTo(0.0015, 4);
    const middle = under.getCenter(new THREE.Vector3());
    expect([middle.x, -middle.z]).toEqual([expect.closeTo(rug.at[0], 3), expect.closeTo(rug.at[1], 3)]);
    // As flat on the wall behind the painting: no part is further out along the way it faces.
    const behind = shadows.find(({ visible }) => !visible)!.geometry.getAttribute('position');
    for (let i = 0; i < behind.count; i++) {
      const out = (behind.getX(i) - picture.at[0]) * Math.cos(picture.facing) + (-behind.getZ(i) - picture.at[1]) * Math.sin(picture.facing);
      expect(out).toBeCloseTo(0.0015, 4);
    }
    view.dispose();
  });
});
