// The castle's shapes as plain arrays, ready for the graphics chip. Of Three.js, only its types: the drawing and the player's level both
// wrap these. Places go in as plan coordinates (x, y on the ground, z up) and are kept in the drawing's (y up).
import type * as THREE from 'three';
import type { MaterialName } from '../materials/library';
import { cutOut } from './cutOut';
import { extentOf, type Extent } from './extents';

export type Place = readonly [x: number, y: number, z: number];

/** What a face is made of: one of the castle's materials, or stained glass, which looks one way from inside and another from outside, or a plant's picture. */
export type CastleMaterial = MaterialName | 'Stained glass' | 'Stained glass from outside' | 'Ledge plants' | 'Water' | 'Flowers' | 'Climbers' | 'Rain streaks';

export interface MeshData {
  material: CastleMaterial;
  /** Three for each corner: x, y up, z. */
  positions: Float32Array;
  /** Four for each corner (the last unused), as shares of 127. */
  normals: Int8Array;
  /** Two for each corner, in grid units along the face, so that a material's repeat can be set when it is drawn. */
  uvs: Float32Array;
  /**
   * Four for each corner: its room's number (low byte, then high; 0 in the open), lamplight from other rooms, and the
   * share of the sky's light that gets here, the last two out of 255.
   */
  light: Uint8Array;
  index: Uint32Array;
  /** Where it is, for what stands outside: so that it can be left out when the castle hides it. */
  extent?: Extent;
  /** A ball round it: x, y up, z, and its radius. */
  ball?: Ball;
}

export type Ball = readonly [x: number, y: number, z: number, radius: number];

/** The ball round the box round some corners. */
export function ballOf(positions: Float32Array): Ball {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const axis = i % 3;
    if (positions[i] < low[axis]) low[axis] = positions[i];
    if (positions[i] > high[axis]) high[axis] = positions[i];
  }
  const [x, y, z] = low.map((v, axis) => (v + high[axis]) / 2);
  return [x, y, z, Math.hypot(high[0] - x, high[1] - y, high[2] - z)];
}

/**
 * The same meshes, with the corners of all those of one material in the same arrays, one after another, so that they can be
 * drawn at once. Each still has its own part of them, and an index that counts from its own first corner.
 */
export function shareCorners(meshes: readonly MeshData[]): MeshData[] {
  const corners = new Map<CastleMaterial, number>();
  for (const { material, positions } of meshes) corners.set(material, (corners.get(material) ?? 0) + positions.length / 3);
  const shared = new Map([...corners].map(([material, count]) => [material, {
    count: 0, positions: new Float32Array(count * 3), normals: new Int8Array(count * 4), uvs: new Float32Array(count * 2), light: new Uint8Array(count * 4),
  }]));
  return meshes.map((mesh) => {
    const all = shared.get(mesh.material)!;
    const [first, last] = [all.count, all.count += mesh.positions.length / 3];
    all.positions.set(mesh.positions, first * 3);
    all.normals.set(mesh.normals, first * 4);
    all.uvs.set(mesh.uvs, first * 2);
    all.light.set(mesh.light, first * 4);
    return {
      ...mesh, ball: ballOf(mesh.positions), positions: all.positions.subarray(first * 3, last * 3), normals: all.normals.subarray(first * 4, last * 4),
      uvs: all.uvs.subarray(first * 2, last * 2), light: all.light.subarray(first * 4, last * 4),
    };
  });
}

/** The same meshes, which now know where they are. */
export const placed = (meshes: readonly MeshData[]): MeshData[] => meshes.map((mesh) => ({ ...mesh, extent: extentOf(mesh.positions, mesh.index) }));

const DIAGONAL = Math.SQRT1_2;

/** The faces of one material. A castle has some 300,000 corners, so nothing here makes a list for each. */
class Sheet {
  /** How many corners there are. */
  corners = 0;
  private room = 256;
  positions = new Float32Array(3 * 256);
  normals = new Int8Array(4 * 256);
  uvs = new Float32Array(2 * 256);
  readonly index: number[] = [];

  corner(place: Place, normal: Place, isFlat = Math.abs(normal[2]) > 0.7): number {
    const x = place[0], y = place[1], z = place[2];
    const nx = normal[0], ny = normal[1], nz = normal[2];
    const at = this.corners++;
    if (at === this.room) this.grow();
    this.positions[at * 3] = x;
    this.positions[at * 3 + 1] = z;
    this.positions[at * 3 + 2] = -y;
    this.normals[at * 4] = Math.round(nx * 127);
    this.normals[at * 4 + 1] = Math.round(nz * 127);
    this.normals[at * 4 + 2] = Math.round(-ny * 127);
    if (isFlat) {
      // Along the diagonals, as the castle's long walls run.
      this.uvs[at * 2] = (x + y) * DIAGONAL;
      this.uvs[at * 2 + 1] = (y - x) * DIAGONAL;
    } else {
      const level = Math.hypot(nx, ny);
      // Up the face: the normal turned a quarter up. On an upright wall this is just the height.
      this.uvs[at * 2] = x * (-ny / level) + y * (nx / level);
      this.uvs[at * 2 + 1] = z / Math.max(level, 0.2);
    }
    return at;
  }

  /** A corner of a shape that is already as it is drawn: y up, and with its own texture coordinates. */
  drawn(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): void {
    const at = this.corners++;
    if (at === this.room) this.grow();
    this.positions[at * 3] = x;
    this.positions[at * 3 + 1] = y;
    this.positions[at * 3 + 2] = z;
    this.normals[at * 4] = Math.round(nx * 127);
    this.normals[at * 4 + 1] = Math.round(ny * 127);
    this.normals[at * 4 + 2] = Math.round(nz * 127);
    this.uvs[at * 2] = u;
    this.uvs[at * 2 + 1] = v;
    this.index.push(at);
  }

  private grow() {
    this.room *= 3;
    const { positions, normals, uvs } = this;
    (this.positions = new Float32Array(3 * this.room)).set(positions);
    (this.normals = new Int8Array(4 * this.room)).set(normals);
    (this.uvs = new Float32Array(2 * this.room)).set(uvs);
  }
}

const minus = (a: Place, b: Place): Place => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Place, b: Place): Place => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Place): Place => {
  const size = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};

/** Collects faces by material. Every face is given anticlockwise as seen from its front. */
export class MeshMaker {
  private readonly sheets = new Map<CastleMaterial, Sheet>();

  private sheet(material: CastleMaterial): Sheet {
    let sheet = this.sheets.get(material);
    if (!sheet) this.sheets.set(material, (sheet = new Sheet()));
    return sheet;
  }

  /** A flat convex face. */
  face(material: CastleMaterial, corners: readonly Place[]): void {
    // Newell's sum, which does not mind two corners in one place or three in a line.
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i];
      const q = corners[(i + 1) % corners.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]);
      ny += (p[2] - q[2]) * (p[0] + q[0]);
      nz += (p[0] - q[0]) * (p[1] + q[1]);
    }
    if (Math.hypot(nx, ny, nz) < 1e-9) return;
    const sheet = this.sheet(material);
    const n = unit([nx, ny, nz]);
    const first = sheet.corners;
    for (let i = 0; i < corners.length; i++) sheet.corner(corners[i], n);
    for (let i = 2; i < corners.length; i++) sheet.index.push(first, first + i - 1, first + i);
  }

  /** A flat face with a picture on it: `pictureAt` gives the texture coordinates of each corner. */
  picture(material: CastleMaterial, corners: readonly Place[], pictureAt: (corner: number) => readonly [number, number]): void {
    const sheet = this.sheet(material);
    const first = sheet.corners;
    this.face(material, corners);
    if (sheet.corners === first) return;
    corners.forEach((_, i) => { [sheet.uvs[(first + i) * 2], sheet.uvs[(first + i) * 2 + 1]] = pictureAt(i); });
  }

  /** A level face over an outline that can all be seen from `centre`, facing up, or down if `isUnderside`. */
  level(material: CastleMaterial, centre: readonly [number, number], outline: readonly (readonly [number, number])[], z: number, isUnderside = false): void {
    const sheet = this.sheet(material);
    const n: Place = [0, 0, isUnderside ? -1 : 1];
    const middle = sheet.corner([...centre, z], n);
    const rim = outline.map((p) => sheet.corner([...p, z], n));
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % rim.length];
      if (isUnderside) sheet.index.push(middle, b, a);
      else sheet.index.push(middle, a, b);
    });
  }

  /**
   * A curved sheet through rows of places, all of one length, shaded smoothly. Its front is on the side from which the
   * rows run upwards when each row runs to the right.
   */
  sheetThrough(material: CastleMaterial, rows: readonly (readonly Place[])[]): void {
    const sheet = this.sheet(material);
    const at = rows.map((row, j) => row.map((place, i) => {
      const [left, right] = [row[Math.max(0, i - 1)], row[Math.min(row.length - 1, i + 1)]];
      const [below, above] = [rows[Math.max(0, j - 1)][i], rows[Math.min(rows.length - 1, j + 1)][i]];
      let normal = cross(minus(right, left), minus(above, below));
      if (Math.hypot(...normal) < 1e-9) {
        // Where a row has shrunk to a point: take the way it widens.
        const other = rows[j > 0 ? j - 1 : j + 1];
        normal = cross(minus(other[Math.min(row.length - 1, i + 1)], other[Math.max(0, i - 1)]), minus(above, below));
      }
      // All of it is laid out as seen from below, so that nothing smears where it turns steep.
      return sheet.corner(place, unit(normal), true);
    }));
    for (let j = 1; j < at.length; j++) {
      for (let i = 1; i < at[j].length; i++) {
        const [a, b, c, d] = [at[j - 1][i - 1], at[j - 1][i], at[j][i], at[j][i - 1]];
        const same = (p: Place, q: Place) => Math.hypot(...minus(p, q)) < 1e-9;
        if (!same(rows[j - 1][i - 1], rows[j - 1][i])) sheet.index.push(a, b, c);
        if (!same(rows[j][i], rows[j][i - 1])) sheet.index.push(a, c, d);
      }
    }
  }

  /**
   * A shape made with Three.js, in its own coordinates, put in its place by `matrix`. Each of its triangles is laid with the
   * material square on, from a place of its own in the pattern, unless the shape says where (`isLaid`).
   */
  shape(material: CastleMaterial, geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, isLaid = false): void {
    const sheet = this.sheet(material);
    const [position, normal, uv] = ['position', 'normal', 'uv'].map((name) => geometry.getAttribute(name) as THREE.BufferAttribute);
    const e = matrix.elements;
    const turned = (x: number, y: number, z: number, row: number) => e[row] * x + e[4 + row] * y + e[8 + row] * z;
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = [i, i + 1, i + 2].map((k): Place => [position.getX(k), position.getY(k), position.getZ(k)]);
      const [fx, fy, fz] = cross(minus(b, a), minus(c, a)).map(Math.abs);
      [a, b, c].forEach(([x, y, z], k) => {
        const [nx, ny, nz] = [normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k)];
        const [u, v] = isLaid ? [uv.getX(i + k), uv.getY(i + k)] : fy > fx && fy > fz ? [x, -z] : fx > fz ? [z, y] : [x, y];
        sheet.drawn(turned(x, y, z, 0) + e[12], turned(x, y, z, 1) + e[13], turned(x, y, z, 2) + e[14],
          turned(nx, ny, nz, 0), turned(nx, ny, nz, 1), turned(nx, ny, nz, 2), isLaid ? u : u + e[12], isLaid ? v : v + e[14]);
      });
    }
  }

  /**
   * A round wall about an upright line, shaded smoothly, from one angle anticlockwise to another in `count` flat strips.
   * `profile` gives its [radius, height] from the bottom up, with a crease at each. It is seen from outside, or from
   * within if `isInside`. Its picture runs on round it, as if the wall were unrolled at the radius `unrolledAt`.
   */
  round(material: CastleMaterial, [cx, cy]: readonly [number, number], profile: readonly (readonly [number, number])[], from: number, to: number, count: number, { isInside = false, unrolledAt = Math.max(...profile.map(([r]) => r)) }: { isInside?: boolean; unrolledAt?: number } = {}): void {
    const sheet = this.sheet(material);
    const side = isInside ? -1 : 1;
    let up = 0;
    for (let j = 1; j < profile.length; j++) {
      const [[r0, z0], [r1, z1]] = [profile[j - 1], profile[j]];
      const size = Math.hypot(r1 - r0, z1 - z0);
      if (size < 1e-9) continue;
      const [level, rise] = [((z1 - z0) / size) * side, (-(r1 - r0) / size) * side];
      // A ledge has its picture laid flat, and a wall has its own going up from where the last left off.
      const isFlat = Math.abs(rise) > 0.7;
      const start = isFlat ? 0 : j === 1 ? z0 : up;
      up = isFlat ? z1 : start + size;
      const rows = [[r0, z0, start], [r1, z1, up]].map(([r, z, high]) => Array.from({ length: count + 1 }, (_, i) => {
        const angle = from + ((to - from) * i) / count;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const at = sheet.corner([cx + r * cos, cy + r * sin, z], [cos * level, sin * level, rise], isFlat);
        if (!isFlat) [sheet.uvs[at * 2], sheet.uvs[at * 2 + 1]] = [angle * unrolledAt * side, high];
        return at;
      }));
      for (let i = 0; i < count; i++) {
        const [a, b, c, d] = [rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]];
        const faces = isInside ? [[b, a, d], [b, d, c]] : [[a, b, c], [a, c, d]];
        if (r0 > 1e-9) sheet.index.push(...faces[0]);
        if (r1 > 1e-9) sheet.index.push(...faces[1]);
      }
    }
  }

  /** What other makers have made, but for what of it is within some convex outlines in plan. */
  addOutside(meshes: readonly MeshData[], holes: readonly (readonly (readonly [number, number])[])[]): void {
    for (const { material, positions, normals, uvs, index } of meshes) {
      const sheet = this.sheet(material);
      // In the plan's coordinates, and then as they are drawn.
      const cornerOf = (i: number) => [positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1], ...[0, 1, 2].map((k) => normals[i * 4 + k] / 127), uvs[i * 2], uvs[i * 2 + 1]];
      for (let i = 0; i < index.length; i += 3) {
        for (const piece of cutOut([0, 1, 2].map((k) => cornerOf(index[i + k])), holes)) {
          for (let k = 2; k < piece.length; k++) for (const [x, y, z, nx, ny, nz, u, v] of [piece[0], piece[k - 1], piece[k]]) sheet.drawn(x, z, -y, nx, ny, nz, u, v);
        }
      }
    }
  }

  /** How long the index of each material is so far. */
  *counts(): Generator<[CastleMaterial, number]> {
    for (const [material, { index }] of this.sheets) yield [material, index.length];
  }

  finish(): MeshData[] {
    return [...this.sheets].filter(([, { index }]) => index.length > 0).map(([material, { corners, positions, normals, uvs, index }]) => {
      const light = new Uint8Array(corners * 4);
      for (let i = 3; i < light.length; i += 4) light[i] = 255;
      return { material, positions: positions.slice(0, corners * 3), normals: normals.slice(0, corners * 4), uvs: uvs.slice(0, corners * 2), light, index: Uint32Array.from(index) };
    });
  }
}
