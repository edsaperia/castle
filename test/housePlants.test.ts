import { beforeAll, describe, expect, it } from 'vitest';
import { firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { CASTLES } from '../src/campaign/castles';
import { CLIMBER_SEASONS, CLIMBER_SHEET, paintClimbers } from '../src/materials/climbers';
import { climbersOf, HOUSE_TILES, plantOf, type HousePlant } from '../src/materials/housePlants';

/** By castle, as Ed's issue #236 has them. */
const PLANTS: Record<string, HousePlant> = {
  mousehold: 'roses', 'belfry-crag': 'creeper', houndsmoor: 'brambles', goosemere: 'wisteria', bearbridge: 'honeysuckle', owlscar: 'old ivy', foxhall: 'vine',
};

const castles = new Map<string, DressedCastle>();
for (const { id, recipe } of CASTLES) beforeAll(() => { castles.set(id, dressCastle(firstPlan(settle(recipe, 12), 12))); });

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
});
