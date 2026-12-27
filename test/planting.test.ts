import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { onRoad } from '../src/castle/approach';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { entrancesOf, inFrame } from '../src/castle/entrances';
import { inside, PATH_WIDTH } from '../src/castle/grounds';
import { makeMaze, type Maze } from '../src/castle/maze';
import { plantGrounds } from '../src/castle/planting';
import { chanceOf } from '../src/castle/chance';
import { fitRound, reachOf } from '../src/gardenFitting';
import type { Point } from '../src/grid/grid';
import { FLOWER_SEASONS, FLOWER_SHEET, FLOWER_TILES, flowerBox, paintFlowers, seasonShift } from '../src/materials/flowers';
import { placePlayer, tick } from '../src/player/movement';
import { gardenShapes } from '../src/props/garden';
import { createRng } from '../src/rng';
import { heightAt } from '../src/terrain/heightfield';
import { walkTo } from './helpers/walkRoutes';
import { castleInSteps } from './helpers/castleInSteps';

/** The cells one can go between, found from the hedges alone: a step is free if no hedge lies across it. */
function wayThrough({ size, hedges, entry }: Maze, to: Point): Point[] | null {
  const isShut = ([ax, ay]: Point, [bx, by]: Point) => {
    const [mx, my] = [(ax + bx) / 2 + 0.5, (ay + by) / 2 + 0.5];
    return hedges.some(([[x0, y0], [x1, y1]]) => (x0 === x1 ? Math.abs(mx - x0) < 0.1 && my > y0 && my < y1 : Math.abs(my - y0) < 0.1 && mx > x0 && mx < x1));
  };
  const from: Point = [entry, 0];
  const cameFrom = new Map<string, Point | null>([[from.join(), null]]);
  const next: Point[] = [from];
  for (const cell of next) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const beside: Point = [cell[0] + dx, cell[1] + dy];
      if (beside.some((v) => v < 0 || v >= size) || cameFrom.has(beside.join()) || isShut(cell, beside)) continue;
      cameFrom.set(beside.join(), cell);
      next.push(beside);
    }
  }
  if (!cameFrom.has(to.join())) return null;
  const way: Point[] = [];
  for (let at: Point | null = to; at; at = cameFrom.get(at.join()) ?? null) way.unshift(at);
  return way;
}

describe('a hedge maze', () => {
  it('has a way from its entry to every cell, one door to the room in its middle, and one way in', () => {
    const lengths: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const maze = makeMaze(9, createRng(seed));
      for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) if (!wayThrough(maze, [x, y])) throw new Error(`seed ${seed}: no way to ${x}, ${y}`);
      lengths.push(wayThrough(maze, [4, 4])!.length);
      const long = (hedges: Maze['hedges']) => hedges.reduce((sum, [a, b]) => sum + Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 0);
      // Round the outside 4 × 9 less the way in; round the room 4 × 3 less its door.
      expect(long(maze.hedges.filter(([a, b]) => [0, 9].some((edge) => a[0] === edge && b[0] === edge || a[1] === edge && b[1] === edge)))).toBe(35);
      const room = maze.hedges.flatMap(([[x0, y0], [x1, y1]]) => Array.from({ length: Math.abs(x1 - x0) + Math.abs(y1 - y0) }, (_, k) => (x0 === x1 ? [x0, y0 + k + 0.5] : [x0 + k + 0.5, y0])))
        .filter(([x, y]) => x >= 3 && x <= 6 && y >= 3 && y <= 6 && (x === 3 || x === 6 || y === 3 || y === 6));
      expect(room).toHaveLength(11);
    }
    // One has to look for it: straight in would be 5 cells.
    expect(Math.min(...lengths)).toBeGreaterThan(6);
    expect(lengths.reduce((a, b) => a + b) / lengths.length).toBeGreaterThan(14);
  });
});

/** Castles with a maze, in different lands, and a palace. */
const CASTLES = [[{ entrance: 'gatehouse' }, 5], [{}, 9], [{ siteKind: 'coast', entrance: 'porch' }, 3]] as const;
const castles: Castle[] = [];
for (const [recipe, seed] of CASTLES) castleInSteps({ ...DEMO_RECIPE, ...recipe }, seed, (castle) => { castles.push(castle); });
const EACH = CASTLES.map(([recipe, seed], i) => [`${JSON.stringify(recipe)}, seed ${seed}`, i] as const);
/** The ground itself, whatever stands on it. */
const landAt = ({ ground: { terrain, toPlan } }: Castle, x: number, y: number) => {
  const place = new THREE.Vector3(x, 0, -y).applyMatrix4(toPlan.clone().invert());
  place.y = heightAt(terrain.field, place.x, -place.z);
  return place.applyMatrix4(toPlan).y;
};

describe('the maze of a castle', () => {
  const withMaze = () => castles.filter(({ onLand }) => onLand.planting?.maze);
  const placeIn = ({ onLand: { planting: planted } }: Castle, i: number, j: number): Point => {
    const { corner, right, up } = planted!.maze!;
    return [corner[0] + right[0] * i + up[0] * j, corner[1] + right[1] * i + up[1] * j];
  };

  it('is walked from before its entry to its middle and out again, by the player’s own movement', () => {
    expect(withMaze().length).toBeGreaterThanOrEqual(2);
    for (const castle of withMaze()) {
      const { maze } = castle.onLand.planting!.maze!;
      const [low] = maze.room;
      // As far as the room's own first cell: what is in the middle stands in the middle one.
      const cells = [[maze.entry, -1], ...[...Array(9)].map((_, k) => [low + (k % 3), low + Math.floor(k / 3)] as Point).filter(([x, y]) => x !== 4 || y !== 4)
        .map((cell) => wayThrough(maze, cell)!).filter((way) => way.every((cell) => cell.join() !== '4,4')).sort((a, b) => a.length - b.length)[0]] as Point[];
      const way = cells.map(([i, j]) => ({ at: placeIn(castle, i + 0.5, j + 0.5), height: NaN, name: `cell ${i}, ${j}` }));
      const start = placePlayer(way[0].at[0], landAt(castle, ...(way[0].at as [number, number])) + 0.02, -way[0].at[1], 0);
      walkTo(castle.level, start, [...way.slice(1), ...way.slice(0, -1).reverse()]);
    }
  });

  it('has hedges that nobody walks through, and that the player cannot see over', () => {
    let tried = 0;
    for (const castle of withMaze()) {
      const { maze } = castle.onLand.planting!.maze!;
      for (const [[ax, ay], [bx]] of maze.hedges) {
        // Beside the middle of a cell, where no other hedge meets it.
        const [mx, my] = ax === bx ? [ax, ay + 0.5] : [ax + 0.5, ay];
        const [nx, ny] = ax === bx ? [1, 0] : [0, 1];
        for (const side of [-1, 1]) {
          const [from, to] = [placeIn(castle, mx + nx * 0.5 * side, my + ny * 0.5 * side), placeIn(castle, mx, my)];
          const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
          let player = placePlayer(from[0], landAt(castle, ...(from as [number, number])) + 0.02, -from[1], Math.atan2(-dx, dy));
          for (let t = 0; t < 60; t++) player = tick(castle.level, player, { right: 0, forward: 1, fast: true });
          const gone = ((player.x - from[0]) * dx + (-player.z - from[1]) * dy) / Math.hypot(dx, dy);
          expect(gone, `${castle.plan.seed}: hedge at ${mx}, ${my}`).toBeLessThan(Math.hypot(dx, dy));
          tried++;
        }
      }
      const hedge = new THREE.BufferAttribute(castle.onLand.planting!.hedges[0], 3);
      let highest = 0;
      for (let i = 0; i < hedge.count; i++) highest = Math.max(highest, hedge.getY(i) - landAt(castle, hedge.getX(i), -hedge.getZ(i)));
      // The player's eyes are 0.8 up.
      expect(highest).toBeGreaterThan(0.9);
    }
    expect(tried).toBeGreaterThan(100);
  });
});

describe('what is planted in the grounds', () => {
  it('has arbours whose posts go down into the ground', () => {
    const timber = gardenShapes(fitRound('Rose arbour', { width: 1, height: 9 })!).get('Rough timber')!;
    timber.computeBoundingBox();
    expect(timber.boundingBox!.min.y).toBeCloseTo(-0.15, 5);
  });

  it.each(EACH)('stands in its plots, or over the paths beside them, clear of the road and none on a plot it crosses: %s', (_, i) => {
    const { plan, ground: { grounds, approach }, onLand: { planting: planted } } = castles[i];
    const [front] = entrancesOf(plan);
    expect(planted!.pieces.length).toBeGreaterThan(5);
    for (const { model, at } of planted!.pieces) {
      const [u, v] = inFrame(front, ...(at as [number, number]));
      const plot = grounds!.plots.find((one) => inside({ at: one.at, half: [one.half[0] + PATH_WIDTH, one.half[1] + PATH_WIDTH] }, u, v) > 0 && !one.isCrossed);
      expect(plot, `${model.kind} at ${u}, ${v}`).toBeDefined();
      if (model.kind !== 'Rose arbour') expect(inside(plot!, u, v), `${model.kind} at ${u}, ${v}`).toBeGreaterThan(0.2);
      expect(onRoad(approach!, ...(at as [number, number])).away - reachOf(model), `${model.kind} at ${u}, ${v}`).toBeGreaterThan(0.95);
    }
  });

  it.each(EACH)('lies on the land, however that leans: %s', (_, i) => {
    const castle = castles[i];
    const { planting: planted } = castle.onLand;
    let [flowers, lowest, highest] = [0, Infinity, -Infinity];
    for (const { material, positions } of planted!.meshes) {
      if (material !== 'Flowers') continue;
      // A card's six corners: its foot is the lowest of them.
      for (let k = 0; k < positions.length; k += 18 * 7) {
        const [x, y, z] = [positions[k], positions[k + 1], positions[k + 2]];
        // Arbours have roses up in the air.
        if (planted!.pieces.some(({ model, at }) => model.kind === 'Rose arbour' && Math.hypot(at[0] - x, at[1] + z) < reachOf(model) + 0.3)) continue;
        const over = y - landAt(castle, x, -z);
        [lowest, highest] = [Math.min(lowest, over), Math.max(highest, over)];
        flowers++;
      }
    }
    expect(flowers).toBeGreaterThan(20);
    // A bush is set in at its middle, and the land can lean by its own width.
    expect(lowest).toBeGreaterThan(-0.15);
    expect(highest).toBeLessThan(0.06);
  });

  it.each(EACH)('is one mesh for each of its few materials, and its plots know which triangles are theirs: %s', (_, i) => {
    const { meshes, plots } = castles[i].onLand.planting!;
    expect(new Set(meshes.map(({ material }) => material)).size).toBe(meshes.length);
    expect(meshes.length).toBeLessThanOrEqual(7);
    for (const { material, index } of meshes) {
      const own = plots.flatMap(({ parts }) => parts).filter((part) => part.material === material).sort((a, b) => a.from - b.from);
      let at = 0;
      for (const { from, to } of own) { expect(from).toBe(at); at = to; }
      expect(at).toBe(index.length);
      // Whole cards.
      if (material === 'Flowers') expect(own.every(({ from, to }) => from % 6 === 0 && to % 6 === 0)).toBe(true);
    }
    expect(meshes.reduce((sum, { index }) => sum + index.length / 3, 0)).toBeLessThan(60_000);
  });

  it('is the same each time, and more formal before a palace', () => {
    const { plan, ground: { grounds, approach }, onLand: { planting: planted } } = castles[0];
    const plant = (kind: 'gatehouse' | 'porch') => plantGrounds({ plan: { ...plan, recipe: { ...plan.recipe, entrance: kind } }, grounds: grounds!, approach, heightAt: () => 0, chance: chanceOf(plan.seed) }).pieces;
    expect(plant('gatehouse').map(({ model }) => model)).toEqual(planted!.pieces.map(({ model }) => model));
    const topiary = (kind: 'gatehouse' | 'porch') => plant(kind).filter(({ model }) => model.kind === 'Topiary').length;
    expect(topiary('porch')).toBeGreaterThan(topiary('gatehouse'));
  });
});

describe('the picture of the flowers', () => {
  const pixels = paintFlowers(1);
  const tile = (column: number, row: number) => {
    const [w, h] = [FLOWER_SHEET.width / FLOWER_TILES.length, FLOWER_SHEET.height / FLOWER_SEASONS.length];
    const all: number[][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) all.push([...pixels.slice(((row * h + y) * FLOWER_SHEET.width + column * w + x) * 4, ((row * h + y) * FLOWER_SHEET.width + column * w + x) * 4 + 4)]);
    return all;
  };

  it('has every plant in every season, each unlike the last', () => {
    FLOWER_TILES.forEach((name, column) => {
      const seasons = FLOWER_SEASONS.map((_, row) => tile(column, row));
      for (const [row, all] of seasons.entries()) {
        const drawn = all.filter(([, , , alpha]) => alpha > 0).length / all.length;
        if (name === 'bed') expect(drawn).toBe(1);
        else expect(drawn, `${name} in ${FLOWER_SEASONS[row]}`).toBeGreaterThan(0.04);
        const mean = (one: number[][], k: number) => { const own = one.filter(([, , , alpha]) => alpha > 0); return own.reduce((sum, pixel) => sum + pixel[k], 0) / own.length; };
        const other = seasons[(row + 1) % 4];
        expect(Math.max(...[0, 1, 2].map((k) => Math.abs(mean(all, k) - mean(other, k)))), `${name}, ${FLOWER_SEASONS[row]}`).toBeGreaterThan(4);
      }
    });
  });

  it('keeps each plant inside its own tile, whatever the season', () => {
    for (const name of FLOWER_TILES) {
      const [u, v, w, h] = flowerBox(name);
      const column = FLOWER_TILES.indexOf(name);
      expect(u * 8).toBeGreaterThan(column);
      expect((u + w) * 8).toBeLessThan(column + 1);
      FLOWER_SEASONS.forEach((season, row) => {
        expect((v + seasonShift(season)) * 4).toBeGreaterThan(row);
        expect((v + h + seasonShift(season)) * 4).toBeLessThan(row + 1);
      });
    }
  });

  it('is painted in under a second [timed]', () => {
    const start = performance.now();
    paintFlowers(2);
    const taken = performance.now() - start;
    console.info(`Flowers painted in ${Math.round(taken)} ms`);
    expect(taken).toBeLessThan(1000);
  });
});
