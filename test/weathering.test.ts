import { beforeAll, describe, expect, it } from 'vitest';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { showsAt, type OnWalls, type WallPart } from '../src/castle/wallPlants';
import type { Point } from '../src/grid/grid';
import { CLIMBER_SEASONS, CLIMBER_SHEET, CLIMBER_TILES, paintClimbers } from '../src/materials/climbers';
import { createMaterialLibrary } from '../src/materials/library';
import type { RecipeRequest } from '../src/recipe/recipe';
import { drawnColour } from './helpers/drawnSurface';

const RECIPES: [string, RecipeRequest, number][] = [
  ['a gatehouse', { entrance: 'gatehouse' }, 2], ['a moat', { entrance: 'moat' }, 5], ['a porch', { entrance: 'porch' }, 3], ['a small castle', { floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 4, greatArches: 0, stairwells: 0, descents: 0 }, 6],
];
const castles: DressedCastle[] = [];
/** For the slower checks: one test for each castle. */
const EACH = RECIPES.map(([name], i) => [name, i] as const);
for (const [, recipe, seed] of RECIPES) beforeAll(() => { castles.push(dressCastle(firstPlan({ ...DEMO_RECIPE, ...recipe }, seed))); });

/** The middle of each card of a part, in plan, and its lowest and highest corner. */
function cardsOf({ meshes }: OnWalls, { parts }: WallPart) {
  return parts.flatMap(({ mesh, from, to }) => {
    const { positions, index } = meshes[mesh];
    return Array.from({ length: (to - from) / 6 }, (_, k) => {
      const corners = [...new Set(index.subarray(from + k * 6, from + k * 6 + 6))].map((i) => [positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1]]);
      expect(corners).toHaveLength(4);
      const middle = [0, 1, 2].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / 4);
      return { x: middle[0], y: middle[1], z: middle[2], corners };
    });
  });
}
const ivyOf = ({ wallParts }: DressedCastle) => wallParts.parts.filter(({ kind }) => kind === 'ivy');
/** How far a place is out from a window's wall and along it from the window's middle. */
function before({ storeys }: DressedCastle, { cell, side }: DressedCastle['windows'][number], x: number, y: number) {
  const { from, to } = storeys.cells.get(cell)!.sides[side];
  const [ax, ay] = [(to[0] - from[0]) / Math.hypot(to[0] - from[0], to[1] - from[1]), (to[1] - from[1]) / Math.hypot(to[0] - from[0], to[1] - from[1])];
  const [dx, dy] = [x - (from[0] + to[0]) / 2, y - (from[1] + to[1]) / 2];
  return { along: dx * ax + dy * ay, out: dx * ay - dy * ax };
}

describe('ivy on a castle', () => {
  it('climbs a few walls from the ground, and thins as it rises', () => {
    for (const castle of castles) {
      const plants = ivyOf(castle);
      expect(plants.length).toBeGreaterThan(2);
      expect(plants.length).toBeLessThanOrEqual(14);
    }
    let [low, high] = [0, 0];
    for (const castle of castles) {
      for (const plant of ivyOf(castle)) {
        const heights = cardsOf(castle.wallParts, plant).map(({ z }) => z);
        const top = Math.max(...heights);
        expect(Math.min(...heights)).toBeLessThan(0.8);
        low += heights.filter((z) => z < top / 3).length;
        high += heights.filter((z) => z > (top * 2) / 3).length;
      }
    }
    expect(low).toBeGreaterThan(high * 2);
    expect(high).toBeGreaterThan(20);
  });

  it.each(EACH)('leaves windows and doors to be seen: %s', (_, i) => {
    let near = 0;
    for (const castle of [castles[i]]) {
      const { storeys, plan } = castle;
      const middles = castle.windows.map(({ cell, side }) => { const { from, to } = storeys.cells.get(cell)!.sides[side]; return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]; });
      for (const plant of ivyOf(castle)) {
        const windows = castle.windows.filter((_, k) => Math.hypot(middles[k][0] - plant.ball[0], middles[k][1] + plant.ball[2]) < plant.ball[3] + 1.5);
        const ways = [...plan.openings, ...plan.gates].filter(({ edge: [[px, py]] }) => Math.hypot(px - plant.ball[0], py + plant.ball[2]) < plant.ball[3] + 2);
        for (const { x, y, z } of cardsOf(castle.wallParts, plant)) {
          for (const window of windows) {
            const { along, out } = before(castle, window, x, y);
            if (out < 0 || out > 0.4 || Math.abs(along) > 1.5) continue;
            near++;
            // The middle of a cluster is never over the glass: clusters are 0.42 across at least, and the window's frame is outside it.
            expect(Math.abs(along) < window.width / 2 && z > window.foot && z < window.top, `${window.cell} at ${along.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
          }
          for (const { edge: [p, q], floor } of ways) {
            const isAt = z > (floor - 1) * 2 && z < (floor - 1) * 2 + 0.8 && Math.hypot(x - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2) < 0.35;
            expect(isAt, `a way on floor ${floor}`).toBe(false);
          }
        }
      }
      expect(storeys.highest).toBeGreaterThan(1);
    }
    expect(near).toBeGreaterThan(0);
  });

  it('is on more walls to the north than to the south, whichever way the castle is turned', () => {
    let [north, south] = [0, 0];
    for (const castle of castles) {
      for (let turn = 0; turn < 16; turn++) {
        const way: Point = [Math.sin((turn * Math.PI) / 8), Math.cos((turn * Math.PI) / 8)];
        for (const plant of ivyOf(castle)) {
          const facing = plant.out[0] * way[0] + plant.out[1] * way[1];
          if (!showsAt(plant, way)) continue;
          if (facing > 0.5) north++;
          if (facing < -0.5) south++;
        }
      }
    }
    expect(north).toBeGreaterThan(south * 2.5);
    expect(south).toBeGreaterThan(0);
  });

  it('and nothing else that grows lies over a banner', () => {
    let near = 0;
    for (const castle of castles) {
      const banners = castle.cloths.hung.filter(({ room }) => room === null);
      for (const part of castle.wallParts.parts) {
        if (part.kind === 'streaks') continue;
        for (const { x, y, z } of cardsOf(castle.wallParts, part)) {
          for (const { at, facing, width, height } of banners) {
            const [dx, dy] = [x - at[0], y - at[1]];
            if (Math.abs(dx * Math.cos(facing) + dy * Math.sin(facing)) > 0.3) continue;
            const aside = Math.abs(dy * Math.cos(facing) - dx * Math.sin(facing));
            if (aside < width / 2 + 0.6 && z < at[2] && z > at[2] - height) near++;
            expect(aside < width / 2 && z < at[2] && z > at[2] - height, part.kind).toBe(false);
          }
        }
      }
    }
    expect(near).toBeGreaterThan(5);
  });
});

describe('wisteria on a castle', () => {
  const wisteriaOf = ({ wallParts }: DressedCastle) => wallParts.parts.filter(({ kind }) => kind === 'wisteria');

  it('goes up from the ground and along the wall, over no window, and off the ivy', () => {
    let plants = 0;
    for (const castle of castles) {
      expect(wisteriaOf(castle).length).toBeLessThanOrEqual(6);
      const ivy = ivyOf(castle).flatMap((plant) => cardsOf(castle.wallParts, plant));
      for (const plant of wisteriaOf(castle)) {
        plants++;
        const [trunk, ...sprays] = cardsOf(castle.wallParts, plant);
        expect(Math.min(...trunk.corners.map(([, , z]) => z))).toBeLessThan(0.05);
        expect(sprays.length).toBeGreaterThan(5);
        const spread = Math.max(...sprays.map(({ x, y }) => Math.hypot(x - sprays[0].x, y - sprays[0].y)));
        // Wider than one wall of 1.71, and the flowers over the player's head or near it: 0.875.
        expect(spread).toBeGreaterThan(1.2);
        for (const { x, y, z } of sprays) {
          expect(z).toBeGreaterThan(0.8);
          for (const window of castle.windows) {
            const { along, out } = before(castle, window, x, y);
            if (out > 0 && out < 0.4) expect(Math.abs(along) < window.width / 2 && z > window.foot && z < window.top).toBe(false);
          }
          for (const leaf of ivy) expect(Math.hypot(leaf.x - x, leaf.y - y, leaf.z - z)).toBeGreaterThan(0.1);
        }
        // It is shown to the south, and not to the north.
        expect([showsAt(plant, [-plant.out[0], -plant.out[1]]), showsAt(plant, plant.out)]).toEqual([true, false]);
      }
    }
    expect(plants).toBeGreaterThan(2);
  });
});

describe('climbing roses on a castle', () => {
  const rosesOf = ({ wallParts }: DressedCastle) => wallParts.parts.filter(({ kind }) => kind === 'roses');

  it('grow up a few walls, some round a door, and never over glass', () => {
    let atDoors = 0;
    for (const castle of castles) {
      const { storeys, plan } = castle;
      const roses = rosesOf(castle);
      expect(roses.length).toBeGreaterThan(0);
      expect(roses.length).toBeLessThanOrEqual(12);
      for (const rose of roses) {
        const cards = cardsOf(castle.wallParts, rose);
        // From the ground, and no higher than its storey.
        expect(Math.min(...cards.flatMap(({ corners }) => corners.map(([, , z]) => z)))).toBeLessThan(0.05);
        expect(Math.max(...cards.flatMap(({ corners }) => corners.map(([, , z]) => z)))).toBeLessThan(2);
        const isNearWay = [...plan.openings].some(({ floor, edge: [p, q] }) => floor === 1 && cards.some(({ x, y, z }) => z > 1 && Math.hypot(x - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2) < 0.6));
        if (isNearWay) atDoors++;
        for (const { corners } of cards) {
          for (const window of castle.windows) {
            if (window.foot > 2) continue;
            const spots = corners.map(([x, y]) => before(castle, window, x, y));
            if (spots.some(({ out }) => out < 0 || out > 0.4)) continue;
            const [near, far] = [Math.min(...spots.map(({ along }) => along)), Math.max(...spots.map(({ along }) => along))];
            const top = Math.max(...corners.map(([, , z]) => z));
            // Its edges are clear leaves: a tenth of a card beside the glass, and none of its height.
            if (far > -window.width / 2 + 0.1 && near < window.width / 2 - 0.1) expect(top, `under the window of ${window.cell}`).toBeLessThanOrEqual(window.foot + 1e-6);
          }
        }
      }
      expect(storeys.highest).toBeGreaterThan(1);
    }
    expect(atDoors).toBeGreaterThan(0);
  });

  it('are shown on sunny walls, and never on one that faces north', () => {
    let south = 0;
    for (const castle of castles) {
      for (let turn = 0; turn < 16; turn++) {
        const way: Point = [Math.sin((turn * Math.PI) / 8), Math.cos((turn * Math.PI) / 8)];
        for (const rose of rosesOf(castle)) {
          const facing = rose.out[0] * way[0] + rose.out[1] * way[1];
          if (facing > 0.56) expect(showsAt(rose, way)).toBe(false);
          if (facing < -0.76) { expect(showsAt(rose, way)).toBe(true); south++; }
        }
      }
    }
    expect(south).toBeGreaterThan(20);
  });

  it('keep clear of the ivy', () => {
    for (const castle of castles) {
      const stems = ivyOf(castle).map((plant) => cardsOf(castle.wallParts, plant).at(-1)!);
      for (const rose of rosesOf(castle)) {
        const [{ x, y }] = cardsOf(castle.wallParts, rose);
        // Both start in the middles of walls, 2.2 apart or more, and a wall is 1.71 long at most.
        for (const stem of stems) expect(Math.hypot(stem.x - x, stem.y - y)).toBeGreaterThan(0.5);
      }
    }
  });
});

describe('streaks of rain', () => {
  it.each(EACH)('run down from ledges and sills, and stop before a window: %s', (_, i) => {
    for (const castle of [castles[i]]) {
      const streaks = castle.wallParts.parts.filter(({ kind }) => kind === 'streaks');
      // In groups that can each be left out.
      expect(streaks.length).toBeGreaterThan(3);
      const all = streaks.flatMap((part) => cardsOf(castle.wallParts, part));
      expect(all.length).toBeGreaterThan(60);
      const sills = new Set(castle.windows.map(({ foot }) => (foot - 0.06).toFixed(3)));
      for (const { x, y, corners } of all) {
        const [foot, top] = [Math.min(...corners.map(([, , z]) => z)), Math.max(...corners.map(([, , z]) => z))];
        // Under a sill, or the ledge at the top of a storey, which is 2 high.
        expect(sills.has(top.toFixed(3)) || Math.abs(((top + 0.16) % 2) - 0) < 1e-3 || Math.abs(((top + 0.16) % 2) - 2) < 1e-3, `top ${top}`).toBe(true);
        expect(top - foot).toBeGreaterThan(0.17);
        for (const window of castle.windows) {
          const { along, out } = before(castle, window, x, y);
          if (out > 0 && out < 0.3 && Math.abs(along) < window.width / 2) expect(foot >= window.top || top <= window.foot, `over the window of ${window.cell}`).toBe(true);
        }
      }
    }
  });
});

describe('weathered stone', () => {
  const materials = createCastleMaterials(createMaterialLibrary(1), new Uint8Array(768 * 384 * 4), new Uint8Array(CLIMBER_SHEET.width * CLIMBER_SHEET.height * 4));
  materials.weather.set([0, 1], 7);
  const PLACES = Array.from({ length: 300 }, (_, i) => [((i * 0.7548776662) % 1) * 9, ((i * 0.569840291) % 1) * 9] as const);
  /** The mean colour of a stretch of wall, 9 long and from `low` to `low` + 3 high. North is y in plan, so -z as drawn. */
  const wall = (facing: [number, number, number], low: number, sky = 0.9, room = 0, off = 0) => {
    const all = PLACES.map(([u, v]) => drawnColour(materials.get('Ashlar wall') as never, 1 / 256, { vCornerLight: [room / 255, 0, 0, sky], vFacing: facing, vPlace: [u + off, low + v / 3, off] })(u, v));
    return [0, 1, 2].map((c) => all.reduce((sum, one) => sum + one[c], 0) / all.length);
  };
  const [NORTH, SOUTH]: [number, number, number][] = [[0, 0, -1], [0, 0, 1]];
  const light = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

  it('is damper to the north, in the shade and by the ground, and warmer to the south', () => {
    const [north, south, shaded, foot, indoors] = [wall(NORTH, 6), wall(SOUTH, 6), wall(NORTH, 6, 0.35), wall(NORTH, 0), wall(NORTH, 6, 0.9, 3)];
    expect(light(north)).toBeLessThan(light(south) * 0.97);
    expect(light(shaded)).toBeLessThan(light(north) * 0.98);
    expect(light(foot)).toBeLessThan(light(north) * 0.97);
    // Red over blue.
    expect(south[0] / south[2]).toBeGreaterThan((indoors[0] / indoors[2]) * 1.04);
    // The castle stays white: high up no wall loses more than a tenth of its light, nor a sixth in deep shade.
    for (const high of [north, south]) expect(light(high)).toBeGreaterThan(light(indoors) * 0.9);
    expect(light(shaded)).toBeGreaterThan(light(indoors) * 0.83);
  });

  it('leaves rooms as they were, on every side', () => {
    const [one, other] = [wall(NORTH, 0, 0.3, 3), wall(SOUTH, 6, 0.9, 3)];
    one.forEach((value, c) => expect(value).toBeCloseTo(other[c], 9));
  });

  it('is not alike on two walls that face the same way, nor in two castles', () => {
    const tones = Array.from({ length: 12 }, (_, i) => light(wall(NORTH, 3, 0.6, 0, i * 5)));
    expect(Math.max(...tones) / Math.min(...tones)).toBeGreaterThan(1.03);
    const before = wall(NORTH, 3, 0.6);
    materials.weather.set([0, 1], 8);
    expect(Math.abs(light(wall(NORTH, 3, 0.6)) / light(before) - 1)).toBeGreaterThan(0.002);
    materials.weather.set([0, 1], 7);
  });
});

describe('the picture of the climbers', () => {
  it('is red in autumn, green in summer, and sparse in winter', () => {
    const pixels = paintClimbers(1);
    const { width, height } = CLIMBER_SHEET;
    const size = width / CLIMBER_TILES.length;
    expect(height / size).toBe(CLIMBER_SEASONS.length);
    const seasons = CLIMBER_SEASONS.map((_, row) => {
      let [r, g, leaves] = [0, 0, 0];
      // The three clusters, without the stems.
      for (let y = row * size; y < (row + 1) * size; y++) for (let x = 0; x < 3 * size; x++) {
        const i = (y * width + x) * 4;
        if (pixels[i + 3] === 0) continue;
        [r, g, leaves] = [r + pixels[i], g + pixels[i + 1], leaves + 1];
      }
      return { red: r / g, covered: leaves / (3 * size * size) };
    });
    const [spring, summer, autumn, winter] = seasons;
    expect(autumn.red).toBeGreaterThan(1.5);
    for (const green of [spring, summer]) expect(green.red).toBeLessThan(0.95);
    expect(summer.covered).toBeGreaterThan(0.2);
    expect(winter.covered).toBeLessThan(summer.covered * 0.6);
  });

  it('has wisteria lilac in spring, green in summer, yellow in autumn and bare in winter', () => {
    const pixels = paintClimbers(1);
    const size = CLIMBER_SHEET.width / CLIMBER_TILES.length;
    const left = CLIMBER_TILES.indexOf('wisteria') * size;
    const [spring, summer, autumn, winter] = CLIMBER_SEASONS.map((_, row) => {
      const counts = { lilac: 0, green: 0, yellow: 0, all: 0 };
      for (let y = row * size; y < (row + 1) * size; y++) for (let x = left; x < left + size; x++) {
        const [r, g, b, a] = pixels.subarray((y * CLIMBER_SHEET.width + x) * 4);
        if (a === 0) continue;
        counts.all++;
        if (b > g * 1.2) counts.lilac++;
        else if (g > r * 1.1) counts.green++;
        else if (r > g && g > b * 1.6) counts.yellow++;
      }
      return counts;
    });
    expect(spring.lilac).toBeGreaterThan(spring.all * 0.4);
    expect(summer.green).toBeGreaterThan(summer.all * 0.4);
    expect(autumn.yellow).toBeGreaterThan(autumn.all * 0.4);
    expect(winter.all).toBeLessThan(summer.all * 0.6);
    for (const { lilac } of [autumn, winter]) expect(lilac).toBe(0);
  });
});
