// The land round the castle, ready to draw: its ground in tiles that can be laid with few triangles or many, and its trees in
// groups. Far off, and where it is smooth, the ground needs only a few triangles to look the same.
import * as THREE from 'three';
import { distantHillsGeometry, distantSeaGeometry } from '../render/distantHillsView';
import { groundGeometry, waterGeometry } from '../render/terrainView';
import type { Heightfield } from '../terrain/heightfield';
import type { Terrain } from '../terrain/terrain';
import { extentOf, ExtentMaker, type Extent } from './extents';
import { packGeometry, type PackedGeometry } from './packed';

/**
 * Squares along a tile's side: a power of 2, for a tile is two triangles that are halved again and again, at the middle of
 * their longest side, wherever the ground needs it.
 */
export const TILE_SQUARES = 64;
/** Trees, and the water, are drawn in this many groups each way. */
const GROUPS = 7;

type Ball = readonly [x: number, y: number, z: number, radius: number];

export interface TreeGroup {
  /** A ball round it, in the land's drawing coordinates: x, y up, z, and its radius. */
  ball: Ball;
  matrices: Float32Array;
  colours: Float32Array;
  /** Where they are, in the plan's coordinates. */
  extent: Extent;
}

/** A sheet of water or hills in pieces that share their corners. */
export interface Pieces { corners: PackedGeometry; pieces: { ball: Ball; index: Uint32Array; extent: Extent }[] }

export interface Land {
  /** The corners that all tiles share: `size` each way, `spacing` apart. */
  ground: PackedGeometry;
  size: number;
  spacing: number;
  tiles: Ball[];
  /** Where each tile's ground is, in the plan's coordinates. */
  tilesAt: Extent[];
  /**
   * For each corner, how far off the ground would look there if the triangles whose longest side it is the middle of were
   * not halved, counting all the halving that would come after; and how far away from it the last of those corners are.
   */
  faults: Float32Array;
  reaches: Float32Array;
  trees: TreeGroup[];
  water: Pieces;
  distantHills: Pieces;
  distantSea: Pieces;
}

/** Every triangle there can be in a tile, from the largest to the smallest that can still be halved: a, b, c with c its right angle. */
const HALVABLE = (() => {
  let row = [[0, 0, TILE_SQUARES, TILE_SQUARES, TILE_SQUARES, 0], [TILE_SQUARES, TILE_SQUARES, 0, 0, 0, TILE_SQUARES]];
  const rows: number[][][] = [];
  while (Math.abs(row[0][0] - row[0][2]) + Math.abs(row[0][1] - row[0][3]) > 1 && Number.isInteger((row[0][0] + row[0][2]) / 2) && Number.isInteger((row[0][1] + row[0][3]) / 2)) {
    rows.push(row);
    row = row.flatMap(([ax, ay, bx, by, cx, cy]) => {
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      return [[cx, cy, ax, ay, mx, my], [bx, by, cx, cy, mx, my]];
    });
  }
  return rows;
})();

/** How much a corner's own colour, or the way it faces, counts beside its height, for each unit of the side it halves. */
const COLOUR_COUNTS = 0.12;
const FACING_COUNTS = 0.06;

/** Works out `faults` and `reaches`, from the smallest triangles up, so that a corner's always cover those of its children. */
function measureFaults({ size, spacing, heights }: Heightfield, colours: ArrayLike<number>, facings: ArrayLike<number>): { faults: Float32Array; reaches: Float32Array } {
  const [faults, reaches] = [new Float32Array(size * size), new Float32Array(size * size)];
  const off = (values: ArrayLike<number>, a: number, b: number, m: number) => {
    let most = 0;
    for (let k = 0; k < 3; k++) most = Math.max(most, Math.abs(values[m * 3 + k] - (values[a * 3 + k] + values[b * 3 + k]) / 2));
    return most;
  };
  for (const row of [...HALVABLE].reverse()) {
    for (let top = 0; top + TILE_SQUARES < size; top += TILE_SQUARES) {
      for (let left = 0; left + TILE_SQUARES < size; left += TILE_SQUARES) {
        const at = (x: number, y: number) => (top + y) * size + left + x;
        // No lists are made in here, for there are 200,000 of these.
        for (let t = 0; t < row.length; t++) {
          const corners = row[t];
          const ax = corners[0], ay = corners[1], bx = corners[2], by = corners[3], cx = corners[4], cy = corners[5];
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          const a = at(ax, ay), b = at(bx, by), m = at(mx, my);
          const long = Math.hypot(ax - bx, ay - by) * spacing;
          let fault = Math.max(Math.abs(heights[m] - (heights[a] + heights[b]) / 2),
            off(colours, a, b, m) * long * COLOUR_COUNTS, off(facings, a, b, m) * long * FACING_COUNTS);
          let reach = 0;
          for (let side = 0; side < 2; side++) {
            const x = ((side ? bx : cx) + (side ? cx : ax)) / 2, y = ((side ? by : cy) + (side ? cy : ay)) / 2;
            if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
            const child = at(x, y);
            fault = Math.max(fault, faults[child]);
            reach = Math.max(reach, reaches[child] + Math.hypot(x - mx, y - my) * spacing);
          }
          faults[m] = Math.max(faults[m], fault);
          reaches[m] = Math.max(reaches[m], reach);
        }
      }
    }
  }
  return { faults, reaches };
}

/** A fault that looks smaller than this, as a share of its distance, is let be: about two of a phone's pixels. */
export const FINEST = 0.0045;

/**
 * The triangles of one tile, as seen from a place in the land's drawing coordinates, written into `into`. Returns how many
 * numbers there are. Neighbouring triangles, in one tile or two, always agree on whether to halve the side they share.
 */
export function layTile({ size, spacing, faults, reaches }: Pick<Land, 'size' | 'spacing' | 'faults' | 'reaches'>, tile: number, eye: { x: number; z: number }, into: Uint32Array): number {
  const across = (size - 1) / TILE_SQUARES;
  const [left, top] = [(tile % across) * TILE_SQUARES, Math.floor(tile / across) * TILE_SQUARES];
  const half = (size - 1) / 2;
  const [ex, ey] = [eye.x / spacing + half - left, -eye.z / spacing + half - top];
  let count = 0;
  const lay = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    if (Number.isInteger(mx) && Number.isInteger(my)) {
      const m = (top + my) * size + left + mx;
      if (faults[m] > FINEST * (Math.hypot(mx - ex, my - ey) * spacing - reaches[m])) {
        lay(cx, cy, ax, ay, mx, my);
        lay(bx, by, cx, cy, mx, my);
        return;
      }
    }
    into[count++] = (top + ay) * size + left + ax;
    into[count++] = (top + cy) * size + left + cx;
    into[count++] = (top + by) * size + left + bx;
  };
  lay(0, 0, TILE_SQUARES, TILE_SQUARES, TILE_SQUARES, 0);
  lay(TILE_SQUARES, TILE_SQUARES, 0, 0, 0, TILE_SQUARES);
  return count;
}

/** The most numbers a tile's triangles can take. */
export const MOST_IN_TILE = TILE_SQUARES * TILE_SQUARES * 6;

const ballOf = (points: Iterable<readonly [number, number, number]>, spare = 0): Ball => {
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (const p of points) box.expandByPoint(corner.set(...p));
  const { center, radius } = box.getBoundingSphere(new THREE.Sphere());
  return [center.x, center.y, center.z, radius + spare];
};

/** Divides a shape by where its triangles are, so that what is behind the player can be left out. */
function inPieces(geometry: THREE.BufferGeometry, toPlan: readonly number[]): Pieces {
  const { index, ...corners } = packGeometry(geometry);
  const positions = geometry.getAttribute('position').array;
  if (!index?.length) return { corners: { ...corners, index: null }, pieces: [] };
  let [low, high] = [Infinity, -Infinity];
  for (const i of index) [low, high] = [Math.min(low, positions[i * 3], positions[i * 3 + 2]), Math.max(high, positions[i * 3], positions[i * 3 + 2])];
  const of = (value: number) => Math.min(GROUPS - 1, Math.floor(((value - low) / (high - low)) * GROUPS));
  const pieces = new Map<number, number[]>();
  for (let t = 0; t < index.length; t += 3) {
    const key = of(positions[index[t] * 3 + 2]) * GROUPS + of(positions[index[t] * 3]);
    if (!pieces.has(key)) pieces.set(key, []);
    pieces.get(key)!.push(index[t], index[t + 1], index[t + 2]);
  }
  return {
    corners: { ...corners, index: null },
    pieces: [...pieces.values()].map((own) => ({ index: Uint32Array.from(own), extent: extentOf(positions, own, toPlan), ball: ballOf(own.map((i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]] as const)) })),
  };
}

/** A place on the map, in the plan. The plan is only turned and moved. */
const onPlan = (m: readonly number[], x: number, y: number) => [m[0] * x - m[8] * y + m[12], -(m[2] * x - m[10] * y + m[14])] as const;
/** How far a tree's branches reach from its stem, as a share of its height. */
const TREE_REACH = 0.31;
/** The ground's extent is taken from pieces of so many squares each way. */
const BLOCK = 8;

function treeGroups({ trees, field }: Terrain, toPlan: readonly number[]): TreeGroup[] {
  const whole = (field.size - 1) * field.spacing;
  const groups = new Map<number, number[]>();
  const of = (value: number) => Math.min(GROUPS - 1, Math.max(0, Math.floor((value / whole + 0.5) * GROUPS)));
  trees.forEach(({ x, y }, i) => {
    const key = of(y) * GROUPS + of(x);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(i);
  });
  const [matrix, tint, size] = [new THREE.Matrix4(), new THREE.Color(), new THREE.Vector3()];
  return [...groups.values()].map((own) => {
    const [matrices, colours] = [new Float32Array(own.length * 16), new Float32Array(own.length * 3)];
    const extent = new ExtentMaker();
    own.forEach((i, k) => {
      const { x, y, ground, height } = trees[i];
      const [px, py] = onPlan(toPlan, x, y);
      const wide = TREE_REACH * height;
      extent.add(px - wide, px + wide, py - wide, py + wide, ground - 0.15 + toPlan[13], ground + height + toPlan[13]);
      const vary = (i * 0.618034) % 1;
      matrix.makeRotationY(vary * 2 * Math.PI).scale(size.setScalar(height)).setPosition(x, ground - 0.15, -y).toArray(matrices, k * 16);
      tint.setHSL(0.27 + vary * 0.07, 0.34, 0.2 + ((i * 0.7548) % 1) * 0.08).toArray(colours, k * 3);
    });
    return { matrices, colours, extent: extent.finish(), ball: ballOf(own.map((i) => [trees[i].x, trees[i].ground + trees[i].height / 2, -trees[i].y] as const), 2) };
  });
}

/** `toPlan` is the matrix from the map's drawing coordinates to the plan's. */
export function makeLand(terrain: Terrain, toPlan: readonly number[]): Land {
  const { size, spacing } = terrain.field;
  const ground = packGeometry(groundGeometry(terrain));
  const [positions, normals, colours] = ['position', 'normal', 'color'].map((name) => ground.attributes.find((one) => one.name === name)!.numbers);
  const tiles: Ball[] = [];
  const tilesAt: Extent[] = [];
  const rise = toPlan[13];
  const blockAt = (extent: ExtentMaker, row: number, column: number) => {
    let [low, high] = [Infinity, -Infinity];
    for (let r = row; r <= row + BLOCK; r++) {
      for (let i = r * size + column; i <= r * size + column + BLOCK; i++) [low, high] = [Math.min(low, positions[i * 3 + 1]), Math.max(high, positions[i * 3 + 1])];
    }
    const corners = [row, row + BLOCK].flatMap((r) => [column, column + BLOCK].map((c) => onPlan(toPlan, positions[(r * size + c) * 3], -positions[(r * size + c) * 3 + 2])));
    const [xs, ys] = [0, 1].map((axis) => corners.map((p) => p[axis]));
    extent.add(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), low + rise, high + rise);
  };
  for (let row = 0; row + TILE_SQUARES < size; row += TILE_SQUARES) {
    for (let column = 0; column + TILE_SQUARES < size; column += TILE_SQUARES) {
      const points: [number, number, number][] = [];
      for (let r = row; r <= row + TILE_SQUARES; r++) for (let i = r * size + column; i <= r * size + column + TILE_SQUARES; i++) points.push([positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]]);
      tiles.push(ballOf(points));
      const extent = new ExtentMaker();
      for (let r = 0; r < TILE_SQUARES; r += BLOCK) for (let c = 0; c < TILE_SQUARES; c += BLOCK) blockAt(extent, row + r, column + c);
      tilesAt.push(extent.finish());
    }
  }
  return {
    ground: { ...ground, index: null }, size, spacing, tiles, tilesAt, ...measureFaults(terrain.field, colours, normals), trees: treeGroups(terrain, toPlan),
    water: inPieces(waterGeometry(terrain), toPlan), distantHills: inPieces(distantHillsGeometry(terrain), toPlan), distantSea: inPieces(distantSeaGeometry(terrain), toPlan),
  };
}

/** Joins cones and sticks, shaded from dark at `y` 0 to light at 1. Colours are shares of the tree's own. */
function treeOf(pieces: readonly { shape: THREE.BufferGeometry; colour(y: number): readonly [number, number, number] }[]): THREE.BufferGeometry {
  const [positions, normals, colours]: [number[], number[], number[]] = [[], [], []];
  for (const { shape, colour } of pieces) {
    const loose = shape.toNonIndexed();
    const position = loose.getAttribute('position');
    for (let i = 0; i < position.count; i++) colours.push(...colour(position.getY(i)));
    positions.push(...position.array);
    normals.push(...loose.getAttribute('normal').array);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
}

const BARK = [0.9, 0.55, 0.4] as const;
const stick = (sides: number) => ({ shape: new THREE.CylinderGeometry(0.02, 0.04, 0.3, sides, 1, true).translate(0, 0.05, 0), colour: () => BARK });

/** A fir close by, 1 high: skirts of branches one over the other. */
export const nearTree = (): THREE.BufferGeometry => treeOf([
  stick(5),
  ...([[0.12, 0.3, 0.44], [0.3, 0.25, 0.4], [0.5, 0.18, 0.32], [0.68, 0.11, 0.32]] as const).map(([foot, radius, high], k) => ({
    shape: new THREE.ConeGeometry(radius, high, 8, 1, true).rotateY(k).translate(0, foot + high / 2, 0),
    colour: (y: number) => {
      const share = 0.55 + 0.6 * ((y - foot) / high) + k * 0.05;
      return [share, share, share] as const;
    },
  })),
]);

/** The same from afar: a cone with four sides. */
export const farTree = (): THREE.BufferGeometry => treeOf([{
  shape: new THREE.CylinderGeometry(0, 0.27, 0.92, 4, 1, true).translate(0, 0.54, 0),
  colour: (y) => { const share = 0.72 + 0.3 * y; return [share, share, share] as const; },
}]);
