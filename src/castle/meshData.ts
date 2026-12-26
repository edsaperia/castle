// The castle's shapes as plain arrays, ready for the graphics chip. No Three.js: the drawing and the player's level both
// wrap these. Places go in as plan coordinates (x, y on the ground, z up) and are kept in the drawing's (y up).
import type { MaterialName } from '../materials/library';

export type Place = readonly [x: number, y: number, z: number];

/** What a face is made of: one of the castle's materials, or stained glass, which looks one way from inside and another from outside, or a plant's picture. */
export type CastleMaterial = MaterialName | 'Stained glass' | 'Stained glass from outside' | 'Ledge plants';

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
}

const DIAGONAL = Math.SQRT1_2;

/** The same numbers in an array twice as long. */
function longer<T extends Float32Array | Int8Array | Uint32Array>(array: T): T {
  const next = new (array.constructor as new (length: number) => T)(array.length * 2);
  next.set(array);
  return next;
}

/** One material's faces so far. A castle has a million corners and more, so they go straight into the arrays they end up in. */
class Sheet {
  /** How many corners there are, and how many of `index`. */
  corners = 0;
  indices = 0;
  uvs = new Float32Array(128);
  private positions = new Float32Array(192);
  private normals = new Int8Array(256);
  private index = new Uint32Array(192);

  triangle(a: number, b: number, c: number): void {
    if (this.indices + 3 > this.index.length) this.index = longer(this.index);
    this.index[this.indices++] = a;
    this.index[this.indices++] = b;
    this.index[this.indices++] = c;
  }

  corner([x, y, z]: Place, [nx, ny, nz]: Place, isFlat = Math.abs(nz) > 0.7): number {
    const at = this.corners++;
    if (at * 3 + 3 > this.positions.length) {
      this.positions = longer(this.positions);
      this.normals = longer(this.normals);
      this.uvs = longer(this.uvs);
    }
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
      const [ax, ay] = [-ny / level, nx / level];
      // Up the face: the normal turned a quarter up. On an upright wall this is just the height.
      this.uvs[at * 2] = x * ax + y * ay;
      this.uvs[at * 2 + 1] = z / Math.max(level, 0.2);
    }
    return at;
  }

  finish(material: CastleMaterial): MeshData {
    const light = new Uint8Array(this.corners * 4);
    for (let i = 3; i < light.length; i += 4) light[i] = 255;
    return {
      material, light, positions: this.positions.slice(0, this.corners * 3), normals: this.normals.slice(0, this.corners * 4),
      uvs: this.uvs.slice(0, this.corners * 2), index: this.index.slice(0, this.indices),
    };
  }
}

const minus = (a: Place, b: Place): Place => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Place, b: Place): Place => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Place): Place => {
  const size = Math.hypot(...a) || 1;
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
    let normal: Place = [0, 0, 0];
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % corners.length];
      normal = [normal[0] + (p[1] - q[1]) * (p[2] + q[2]), normal[1] + (p[2] - q[2]) * (p[0] + q[0]), normal[2] + (p[0] - q[0]) * (p[1] + q[1])];
    });
    if (Math.hypot(...normal) < 1e-9) return;
    const sheet = this.sheet(material);
    const n = unit(normal);
    const at = corners.map((corner) => sheet.corner(corner, n));
    for (let i = 2; i < at.length; i++) sheet.triangle(at[0], at[i - 1], at[i]);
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
      if (isUnderside) sheet.triangle(middle, b, a);
      else sheet.triangle(middle, a, b);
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
        if (!same(rows[j - 1][i - 1], rows[j - 1][i])) sheet.triangle(a, b, c);
        if (!same(rows[j][i], rows[j][i - 1])) sheet.triangle(a, c, d);
      }
    }
  }

  finish(): MeshData[] {
    return [...this.sheets].filter(([, { indices }]) => indices > 0).map(([material, sheet]) => sheet.finish(material));
  }
}
