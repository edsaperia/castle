// Somewhere to try the player: a terrain with the sketched cathedral on its castle site, and beside it two stair towers
// joined by a high bridge, because the cathedral has no stair of its own. The generated castle will take their place.
import * as THREE from 'three';
import { cellWalls, doorway, lancet } from '../architecture/arches';
import { highBridge } from '../architecture/bridges';
import { cathedral } from '../architecture/cathedral';
import { FLOOR_HEIGHT as FLOOR } from '../architecture/measures';
import { prism, type Part } from '../architecture/parts';
import { edgesOf } from '../architecture/plan';
import { octagonalSpire, pinnacles } from '../architecture/spires';
import { spiralStair } from '../architecture/stairs';
import { completeCells, H, makeCutMap, type Point } from '../grid/grid';
import { createMeshLevel } from '../player/meshLevel';
import type { Level } from '../player/level';
import { placePlayer, type Player } from '../player/movement';
import { groundGeometry } from '../render/terrainView';
import { heightAt, positionOf } from '../terrain/heightfield';
import { smoothstep } from '../terrain/noise';
import { generateTerrain, type Terrain } from '../terrain/terrain';

export interface PracticeGround {
  readonly terrain: Terrain;
  /** The buildings, in the drawing's coordinates. */
  readonly parts: readonly Part[];
  readonly level: Level;
  readonly start: Player;
}

/** The buildings stand on ground made quite level this far from the middle of the site. */
const LEVEL_REACH = 17;
/** Water deeper than this (1 m) is not walked into. */
export const DEEPEST_WADE = 0.5;
/** From the middle of the site, along the way the nave runs: in front of the west door, 20 m off. */
const START_WEST = 19;
const TOWERS_NORTH = 9;
const BRIDGE_DECK = 2 * FLOOR;
/** A tree's trunk, as the player meets it: a little thicker than it is drawn. */
const TRUNK_RADIUS = 0.15;

/** The same terrain, but with its castle site quite level in the middle. */
function withLevelSite(terrain: Terrain): Terrain {
  const { field, site } = terrain;
  const heights = field.heights.map((height, i) => {
    const column = i % field.size;
    const [x, y] = [positionOf(field, column), positionOf(field, (i - column) / field.size)];
    const own = smoothstep(LEVEL_REACH, site.radius, Math.hypot(x - site.x, y - site.y));
    return site.height * (1 - own) + height * own;
  });
  return { ...terrain, field: { ...field, heights } };
}

/** Two octagon towers, each with a spiral stair up to one end of a bridge between them. The bridge runs along x. */
export function stairTowers(): Part[] {
  const around = completeCells(makeCutMap({ u0: -2, v0: -2, columns: 10, rows: 4 }, () => 'octagon'));
  const towers = [0, 6].flatMap((u): Part[] => {
    const { outline } = around.find(({ id }) => id === `main:${u},0`)!;
    const centre: Point = [u * H, 0];
    const facing = edgesOf(outline).findIndex(({ from, to }) => [from, to].every(([x]) => Math.abs(x - (u === 0 ? H : 5 * H)) < 1e-9));
    const walls = (floor: number, hasDoor: boolean) => cellWalls(outline, floor * FLOOR, FLOOR, (edge, length) =>
      (edge === facing ? (hasDoor ? [doorway(length, 'pointed')] : []) : edge % 2 === 1 ? [lancet(0.2, 0.7, 1.6)] : []));
    const top = BRIDGE_DECK + FLOOR;
    return [
      { tone: 'floor', geometry: prism(outline, -0.3, 0) },
      ...walls(0, true), ...walls(1, false), ...walls(2, true),
      ...spiralStair(outline, centre, facing, 0, BRIDGE_DECK / FLOOR),
      ...octagonalSpire(outline, centre, top, 2.6 * FLOOR, 0.2),
      ...pinnacles(outline, top, 1.2),
    ];
  });
  return [...towers, ...highBridge([H, -1 / 2], [5 * H, -1 / 2], 1, BRIDGE_DECK)];
}

/** Uprights that nobody sees, this `high`, along the edge of deep water and round the map, to keep the player out of both. */
export function barriers({ field, lakes, lakeOf, riverDepth }: Pick<Terrain, 'field' | 'lakes' | 'lakeOf' | 'riverDepth'>, high = 4): THREE.BufferGeometry {
  const { size, heights } = field;
  const depth = (i: number) => (lakeOf[i] >= 0 ? lakes[lakeOf[i]].level - heights[i] : riverDepth[i]);
  /** A square of four points is out of bounds if any of them is deep, or if it is on the map's edge. */
  const isShut = (column: number, row: number) => {
    if (column < 1 || row < 1 || column >= size - 2 || row >= size - 2) return true;
    const i = row * size + column;
    return Math.max(depth(i), depth(i + 1), depth(i + size), depth(i + size + 1)) > DEEPEST_WADE;
  };
  const positions: number[] = [];
  const fence = (i: number, j: number) => {
    const [p, q] = [i, j].map((k) => [positionOf(field, k % size), -positionOf(field, Math.floor(k / size))]);
    const [low, top] = [Math.min(heights[i], heights[j]) - 1, Math.max(heights[i], heights[j]) + high];
    positions.push(p[0], low, p[1], q[0], low, q[1], q[0], top, q[1], p[0], low, p[1], q[0], top, q[1], p[0], top, p[1]);
  };
  for (let row = 1; row < size - 1; row++) {
    for (let column = 1; column < size - 1; column++) {
      const i = row * size + column;
      const shut = isShut(column, row);
      if (shut !== isShut(column - 1, row)) fence(i, i + size);
      if (shut !== isShut(column, row - 1)) fence(i, i + 1);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
}

/** Three-sided posts where the trees are, all in one geometry. */
export function trunks({ trees }: Pick<Terrain, 'trees'>): THREE.BufferGeometry {
  const corners = [0, 1, 2].map((k) => [Math.cos((k * 2 * Math.PI) / 3), Math.sin((k * 2 * Math.PI) / 3)].map((d) => d * TRUNK_RADIUS));
  const positions = trees.flatMap(({ x, y, ground, height }) => corners.flatMap(([px, py], k) => {
    const [qx, qy] = corners[(k + 1) % 3];
    const [a, b] = [[x + px, -(y + py)], [x + qx, -(y + qy)]];
    const [low, high] = [ground - 0.5, ground + height * 0.8];
    return [a[0], low, a[1], b[0], low, b[1], b[0], high, b[1], a[0], low, a[1], b[0], high, b[1], a[0], high, a[1]];
  }));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
}

export function createPracticeGround(seed: number): PracticeGround {
  const terrain = withLevelSite(generateTerrain({ seed }));
  const { site, field } = terrain;
  // The buildings are in plan coordinates, z up. The nave runs along the grid's diagonal, and the bridge is turned to match.
  const place = (part: Part, turn: number, x: number, y: number): Part => {
    part.geometry.rotateZ(turn).translate(site.x + x, site.y + y, site.height + 0.01).rotateX(-Math.PI / 2);
    return part;
  };
  const diagonal = Math.PI / 4;
  const fromMiddle = (east: number, north: number): Point =>
    [(east - north) * Math.SQRT1_2, (east + north) * Math.SQRT1_2];
  // The cathedral's middle is its crossing: the whole of it lies further west.
  const [cx, cy] = fromMiddle(2, 0);
  const [tx, ty] = fromMiddle(-3 * H, TOWERS_NORTH);
  const parts = [
    ...cathedral().map((part) => place(part, 0, cx, cy)),
    ...stairTowers().map((part) => place(part, diagonal, tx, ty)),
  ];
  const [sx, sy] = fromMiddle(-START_WEST, 0);
  const [x, y] = [site.x + sx, site.y + sy];
  return {
    terrain,
    parts,
    level: createMeshLevel([groundGeometry(terrain), barriers(terrain), trunks(terrain), ...parts.map(({ geometry }) => geometry)]),
    // Looking east along the nave: plan (1, 1) is (1, -1) in the drawing.
    start: placePlayer(x, heightAt(field, x, y) + 0.05, -y, -diagonal),
  };
}
