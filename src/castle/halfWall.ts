// One cell's half of a wall, with its share of any arch through it, and the piers and low walls that go with walls.
import { archHeight, archStops } from '../architecture/arches';
import { crenels, CRENEL_SILL, MERLON_TOP, PARAPET_THICKNESS } from '../architecture/battlements';
import { direction, leftOf } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { FLOOR, HALF_WALL, PARAPET, type Hole } from './measures';
import type { CastleMaterial, MeshMaker, Place } from './meshData';

/** A cell's side seen from inside the cell: `along` it from its start, `into` the cell, and up. */
export interface Frame {
  readonly length: number;
  at(along: number, into: number, height: number): Place;
}

export function frameOf(from: Point, to: Point, base: number): Frame {
  const d = direction(from, to);
  const n = leftOf(d);
  return {
    length: Math.hypot(to[0] - from[0], to[1] - from[1]),
    at: (s, t, z) => [from[0] + d[0] * s + n[0] * t, from[1] + d[1] * s + n[1] * t, base + z],
  };
}

/** An upright face, seen from inside the cell. */
export function panel(maker: MeshMaker, material: CastleMaterial, { at }: Frame, s0: number, s1: number, into: number, z0: number, z1: number) {
  if (s1 - s0 > 1e-6 && z1 - z0 > 1e-6) maker.face(material, [at(s1, into, z0), at(s0, into, z0), at(s0, into, z1), at(s1, into, z1)]);
}

/** A square bar along a side, its back against the wall at `from`: front, top, underside and ends. */
export function bar(maker: MeshMaker, material: CastleMaterial, frame: Frame, [s0, s1]: readonly [number, number], [from, to]: readonly [number, number], [z0, z1]: readonly [number, number], faces: { back?: boolean; ends?: boolean; under?: boolean; top?: boolean } = {}) {
  const { at } = frame;
  panel(maker, material, frame, s0, s1, to, z0, z1);
  if (faces.top ?? true) maker.face(material, [at(s0, from, z1), at(s1, from, z1), at(s1, to, z1), at(s0, to, z1)]);
  if (faces.under) maker.face(material, [at(s0, to, z0), at(s1, to, z0), at(s1, from, z0), at(s0, from, z0)]);
  if (faces.back) maker.face(material, [at(s0, from, z0), at(s1, from, z0), at(s1, from, z1), at(s0, from, z1)]);
  if (faces.ends) {
    maker.face(material, [at(s0, to, z0), at(s0, from, z0), at(s0, from, z1), at(s0, to, z1)]);
    maker.face(material, [at(s1, from, z0), at(s1, to, z0), at(s1, to, z1), at(s1, from, z1)]);
  }
}

/** The line round a hole, from the foot of its near side over the top to the foot of its far side, as [along, height]. */
export function holeLine(length: number, { width, springing, top, sill, opensAbove }: Hole, stops = 5): [number, number][] {
  const [middle, half] = [length / 2, width / 2];
  if (opensAbove) return [[middle - half, sill], [middle - half, FLOOR], [middle + half, FLOOR], [middle + half, sill]];
  const rise = archStops(stops).map((k): [number, number] => [k * half, springing + archHeight(k * half, half, top - springing)]);
  return [
    [middle - half, sill],
    ...rise.map(([x, z]): [number, number] => [middle - half + x, z]),
    ...rise.slice(0, -1).reverse().map(([x, z]): [number, number] => [middle + half - x, z]),
    [middle + half, sill],
  ];
}

export interface HalfWall {
  material: CastleMaterial;
  /** How much shorter the face is at each end for each unit of thickness, where it meets this cell's next wall. */
  mitres: readonly [number, number];
  hole?: Hole;
  /** Its glass: the picture's place for each place on the wall, as [along, height]. */
  glass?: { material: CastleMaterial; pictureAt(along: number, height: number): readonly [number, number] };
  /** The moulding round the hole. */
  surround?: boolean;
  /** Below 0 for walls that go into the ground. */
  foot?: number;
  thickness?: number;
  /** Heights at which the face is divided, for its light to change over a short way there. */
  bands?: readonly number[];
  /** Only the stone over the hole's arch, as over a bridge's. */
  onlyOver?: boolean;
}

const GLASS = 0.006;
/** The moulding round a hole. */
export const SURROUND = { width: 0.065, proud: 0.03 };

export function halfWall(maker: MeshMaker, frame: Frame, { material, mitres, hole, glass, surround = true, foot = 0, thickness = HALF_WALL, bands = [], onlyOver = false }: HalfWall) {
  const { length, at } = frame;
  const [start, end] = [mitres[0] * thickness, length - mitres[1] * thickness];
  const upright = (s0: number, s1: number, z0: number, z1: number) => {
    const heights = [z0, ...bands.filter((z) => z > z0 + 0.01 && z < z1 - 0.01), z1];
    heights.slice(1).forEach((top, i) => panel(maker, material, frame, s0, s1, thickness, heights[i], top));
  };
  if (!hole) {
    upright(start, end, foot, FLOOR);
    return;
  }
  const line = holeLine(length, hole);
  const [left, right] = [line[0][0], line.at(-1)![0]];
  if (!onlyOver) {
    upright(start, left, foot, FLOOR);
    upright(right, end, foot, FLOOR);
    upright(left, right, foot, hole.sill);
  }
  const over = line.slice(1, -1);
  if (!hole.opensAbove) {
    over.slice(1).forEach(([s, z], i) => {
      const [r, y] = over[i];
      maker.face(material, [at(s, thickness, z), at(r, thickness, y), at(r, thickness, FLOOR), at(s, thickness, FLOOR)]);
    });
  }
  // The hole's own sides: up, over and down, and its sill if it has one.
  const dressed = 'Carved stone' as const;
  const front = surround && thickness > 0 ? thickness + SURROUND.proud : thickness;
  const round = hole.sill > 0 && !hole.opensBelow && !onlyOver ? [...line, line[0]] : line;
  const isCut = (i: number) => hole.opensAbove && i === 2;
  round.slice(1).forEach(([s, z], i) => {
    if (isCut(i + 1)) return;
    const [r, y] = round[i];
    if (front > 0) maker.face(dressed, [at(r, front, y), at(s, front, z), at(s, 0, z), at(r, 0, y)]);
  });
  if (glass) {
    const middle = length / 2;
    line.slice(1).forEach(([s, z], i) => {
      const [r, y] = line[i];
      const corners = [[middle, hole.sill], [r, y], [s, z]] as const;
      // Each half has its own sheet, a hair apart.
      maker.picture(glass.material, corners.map(([along, height]) => at(along, GLASS, height)), (k) => glass.pictureAt(...corners[k]));
    });
  }
  if (front === thickness) return;
  // The moulding: each point of the line moved out from the hole.
  const outer = round.map(([s, z], i): [number, number] => {
    const [p, q] = [round[Math.max(0, i - 1)], round[Math.min(round.length - 1, i + 1)]];
    const isRing = round.length > line.length;
    const [before, after] = isRing && (i === 0 || i === round.length - 1) ? [round[round.length - 2], round[1]] : [p, q];
    const [ds, dz] = [after[0] - before[0], after[1] - before[1]];
    const size = Math.hypot(ds, dz) || 1;
    // Left of the way round, which runs clockwise as seen along `at`: away from the hole. Corners are drawn out square.
    const corner = isRing && (i === 0 || i === round.length - 1 || i === round.length - 2) ? Math.SQRT2 : 1;
    return [s - (dz / size) * SURROUND.width * corner, z + (ds / size) * SURROUND.width * corner];
  });
  round.slice(1).forEach(([s, z], i) => {
    if (isCut(i + 1)) return;
    const [r, y] = round[i];
    const [[os, oz], [or, oy]] = [outer[i + 1], outer[i]];
    maker.face(dressed, [at(s, front, z), at(r, front, y), at(or, front, oy), at(os, front, oz)]);
    maker.face(dressed, [at(os, front, oz), at(or, front, oy), at(or, thickness, oy), at(os, thickness, oz)]);
  });
}

/** A cell's corner: where it is, and the angles its two sides leave it at, anticlockwise from the next to the last. */
export interface Corner { at: Point; from: number; to: number }

export function cornerOf(before: Point, at: Point, after: Point): Corner {
  const from = Math.atan2(after[1] - at[1], after[0] - at[0]);
  let to = Math.atan2(before[1] - at[1], before[0] - at[0]);
  while (to <= from + 1e-9) to += 2 * Math.PI;
  return { at, from, to };
}

/** The part of a round pier in one cell. `profile` gives its [radius, height] from the bottom up. */
export function pier(maker: MeshMaker, material: CastleMaterial, { at: [x, y], from, to }: Corner, base: number, profile: readonly (readonly [number, number])[]) {
  const count = Math.max(1, Math.round((to - from) / (Math.PI / 4)));
  const angles = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
  const place = (angle: number, [r, z]: readonly [number, number]): Place => [x + r * Math.cos(angle), y + r * Math.sin(angle), base + z];
  for (let i = 1; i < angles.length; i++) {
    for (let j = 1; j < profile.length; j++) {
      const [low, high] = [profile[j - 1], profile[j]];
      maker.face(material, [place(angles[i - 1], low), place(angles[i], low), place(angles[i], high), place(angles[i - 1], high)]);
    }
  }
}

export const plainPier = (radius: number, from: number, to: number, isCapped = false): [number, number][] =>
  [[radius, from], [radius, to], ...(isCapped ? [[0, to + radius * 0.9] as [number, number]] : [])];

/** How far a shaft's capital and abacus reach out past the shaft. */
export const CAPITAL_FLARE = 0.05;

/** A shaft with a base and a capital. */
export const shaft = (radius: number, from: number, to: number): [number, number][] => [
  [radius + 0.05, from], [radius + 0.05, from + 0.1], [radius, from + 0.17], [radius, to - 0.2],
  [radius + 0.02, to - 0.17], [radius, to - 0.14], [radius + CAPITAL_FLARE, to - 0.03], [radius + CAPITAL_FLARE, to], [0, to],
];

/** A battlement or a plain parapet along a side, standing inside the cell. */
export function lowWall(maker: MeshMaker, frame: Frame, kind: 'battlements' | 'parapet') {
  const { length } = frame;
  const deep = [0, PARAPET_THICKNESS] as const;
  if (kind === 'parapet') {
    bar(maker, 'Ashlar wall', frame, [0, length], deep, [0, PARAPET], { back: true });
    return;
  }
  bar(maker, 'Ashlar wall', frame, [0, length], deep, [0, CRENEL_SILL], { back: true });
  const notches = crenels(length);
  const stops = [0, ...notches.flat(), length];
  for (let i = 0; i < stops.length; i += 2) bar(maker, 'Ashlar wall', frame, [stops[i], stops[i + 1]], deep, [CRENEL_SILL, MERLON_TOP], { back: true, ends: true });
}
