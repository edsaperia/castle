import { beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { isBeforeClimb } from '../src/castle/climbWindow';
import { planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { MOST_LAMPS_OUTSIDE } from '../src/castle/lamps';
import { overBanner } from '../src/castle/wallPlants';
import { settle } from '../src/castle/wish';
import { CASTLES } from '../src/campaign/castles';
import { CLIMBER_SEASONS, CLIMBER_SHEET, paintClimbers } from '../src/materials/climbers';
import { createMaterialLibrary } from '../src/materials/library';
import { climbersOf, HOUSE_TILES, plantOf, type HousePlant } from '../src/materials/housePlants';

/** By castle, as Ed's issue #236 has them. */
const PLANTS: Record<string, HousePlant> = {
  mousehold: 'roses', 'belfry-crag': 'creeper', houndsmoor: 'brambles', goosemere: 'wisteria', bearbridge: 'honeysuckle', owlscar: 'old ivy', foxhall: 'vine',
};

/** One of each to walk round, and one built round a heist, whose fox climbs in by a window. */
const [castles, heists] = [new Map<string, DressedCastle>(), new Map<string, DressedCastle>()];
for (const { id, recipe } of CASTLES) {
  for (const [into, isHeist] of [[castles, false], [heists, true]] as const) {
    let planned: Planned;
    beforeAll(() => { planned = planFor(settle(recipe, 12), 12, isHeist); });
    beforeAll(() => { into.set(id, dressCastle(planned.plan)); });
  }
}

/** The middle of each card, in plan and up, with its lowest and highest corner. */
function cardsOf({ wallParts: { meshes } }: DressedCastle) {
  const { positions, index } = meshes.find(({ material }) => material === 'Climbers')!;
  return Array.from({ length: index.length / 6 }, (_, k) => {
    const corners = [...new Set(index.subarray(k * 6, k * 6 + 6))].map((i) => [positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1]]);
    const [x, y, z] = [0, 1, 2].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length);
    return { x, y, z };
  });
}

describe('the plant of each house', () => {
  it('is another on each of the seven castles', () => {
    expect(Object.fromEntries(CASTLES.map(({ id, recipe }) => [id, plantOf(recipe.house)]))).toEqual(PLANTS);
  });

  it('is no other than the mixture where a castle is nobody\'s', () => {
    expect(plantOf('none')).toBeUndefined();
    expect(climbersOf('none', 3)).toEqual(paintClimbers(3));
  });

  it('takes the place of the last castle\'s on the page, and is sent to the graphics chip', () => {
    const materials = createCastleMaterials(createMaterialLibrary(1, new Map()));
    const { map } = materials.get('Climbers') as THREE.MeshLambertMaterial;
    const before = map!.version;
    const sheet = climbersOf('swank', 1);
    materials.replant(sheet);
    expect((map!.image as { data: Uint8Array }).data).toBe(sheet);
    expect(map!.version).toBeGreaterThan(before);
  });

  it.each(Object.keys(HOUSE_TILES) as HousePlant[])('has a picture for each season, on one sheet as large as the mixture\'s: %s', (plant) => {
    const house = CASTLES.find(({ recipe }) => plantOf(recipe.house) === plant)!.recipe.house;
    const pixels = climbersOf(house, 1);
    expect(pixels.length).toBe(CLIMBER_SHEET.width * CLIMBER_SHEET.height * 4);
    const tile = CLIMBER_SHEET.height / CLIMBER_SEASONS.length;
    const columns = Object.keys(HOUSE_TILES[plant]).length;
    expect(columns).toBeLessThanOrEqual(CLIMBER_SHEET.width / tile);
    for (let row = 0; row < CLIMBER_SEASONS.length; row++) {
      for (let column = 0; column < columns; column++) {
        let filled = 0;
        for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) if (pixels[((row * tile + y) * CLIMBER_SHEET.width + column * tile + x) * 4 + 3] > 0) filled++;
        // Even bare stems in winter are more than one part in fifty of it.
        expect(filled / tile ** 2, `${CLIMBER_SEASONS[row]}, picture ${column}`).toBeGreaterThan(0.02);
      }
    }
  });
});

describe.each(CASTLES.map(({ id }) => id))('on the walls of %s', (id) => {
  it('grows its own plant and no other', () => {
    const { wallParts } = castles.get(id)!;
    const kinds = new Set(wallParts.parts.map(({ kind }) => kind).filter((kind) => kind !== 'streaks'));
    expect([...kinds]).toEqual([`${PLANTS[id]} of the house`]);
    expect(wallParts.parts.filter(({ kind }) => kind !== 'streaks').length).toBeGreaterThanOrEqual(5);
    // As many draws as the mixture at most: its leaves, and the rain's streaks.
    expect(wallParts.meshes.map(({ material }) => material).sort()).toEqual(['Climbers', 'Rain streaks']);
  });

  it('keeps off the windows', () => {
    const castle = castles.get(id)!;
    const cards = cardsOf(castle);
    expect(cards.length).toBeGreaterThan(40);
    for (const { cell, side, foot, top, width } of castle.windows) {
      const { from, to } = castle.storeys.cells.get(cell)!.sides[side];
      const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      const over = cards.filter(({ x, y, z }) => z > foot && z < top && Math.hypot(x - mx, y - my) < width / 2);
      expect(over, `window of ${cell}`).toEqual([]);
    }
  });

  it('keeps off the banners', () => {
    const { cloths } = castles.get(id)!;
    const isOver = overBanner(cloths.hung);
    expect(cardsOf(castles.get(id)!).filter(({ x, y, z }) => isOver([x, y, z], 0))).toEqual([]);
  });

  it('leaves the wall bare that a heist\'s fox climbs', () => {
    const castle = heists.get(id)!;
    expect(castle.climbTo).toBeDefined();
    const cards = cardsOf(castle);
    expect(cards.length).toBeGreaterThan(40);
    expect(cards.filter(({ x, y, z }) => isBeforeClimb(castle.climbTo!, [x, y], [x, y], z, z))).toEqual([]);
  });
});

describe('a lantern for the vine', () => {
  const lanterns = (castle: DressedCastle) => castle.lamps.filter(({ room, kind }) => room === null && kind === 'Lantern');

  it('hangs beside the vine by Foxhall\'s gate, and on no other castle', () => {
    // Two at the gate, and one by the vine.
    expect(lanterns(castles.get('foxhall')!)).toHaveLength(3);
    const { at: [x, y, z] } = lanterns(castles.get('foxhall')!)[2];
    const near = cardsOf(castles.get('foxhall')!).filter((card) => Math.hypot(card.x - x, card.y - y) < 1.3 && card.z > z);
    expect(near.length).toBeGreaterThan(0);
    for (const { id } of CASTLES) if (id !== 'foxhall') expect(lanterns(castles.get(id)!), id).toHaveLength(2);
  });

  it('leaves no more lamps outside than each stone can be lit by', () => {
    for (const castle of [...castles.values(), ...heists.values()]) expect(castle.lamps.filter(({ room }) => room === null).length).toBeLessThanOrEqual(MOST_LAMPS_OUTSIDE);
  });
});
