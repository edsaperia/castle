// Where the castle goes down through the ground: over stairs to the floors below, in sunken halls and in light wells. The
// land has a hole at each of these, both as it is drawn and as it is walked on (docs/UNDERGROUND.md).
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { cutOut, isLeft, type FaceCorner } from './cutOut';
import type { Storeys } from './storeys';

/** The land goes in under a light well's kerb as far as this past the opening. */
const UNDER_KERB = 0.06;

/** The corners of a square of a cell's, turned as the cell is, by half its side. */
export function squareIn(centre: Point, outline: readonly Point[], half: number): Point[] {
  return outline.map(([x, y]): Point => {
    const share = (half * Math.SQRT2) / Math.hypot(x - centre[0], y - centre[1]);
    return [centre[0] + (x - centre[0]) * share, centre[1] + (y - centre[1]) * share];
  });
}

/** All of the holes, as triangles that run anticlockwise. */
export function pitsOf(storeys: Storeys): Point[][] {
  const { plan, cells } = storeys;
  if (!plan.underground) return [];
  const open = new Set([
    ...storeys.sunken.keys(),
    ...plan.rooms.filter(({ kind, floor }) => kind === 'straightStair' && floor === 0).flatMap(({ cells: own }) => own),
  ]);
  const fan = (centre: Point, outline: readonly Point[]) => outline.map((p, i): Point[] => [centre, p, outline[(i + 1) % outline.length]]);
  return [
    ...[...open].flatMap((id) => fan(cells.get(id)!.centre, cells.get(id)!.cell.outline)),
    ...plan.underground.lightWells.flatMap(({ cell, at, half }) => fan(at, squareIn(at, cells.get(cell)!.cell.outline, half + UNDER_KERB))),
  ];
}

/** Whether a place in plan is in any of some triangles. */
export const isInPit = (pits: readonly (readonly Point[])[], x: number, y: number): boolean =>
  pits.some((pit) => pit.every((p, i) => isLeft(p, pit[(i + 1) % pit.length], x, y) >= -1e-9));

/** The land as it is walked on, in the plan's drawing coordinates, without what is in the pits. */
export function landWithout(land: THREE.BufferGeometry, pits: readonly (readonly Point[])[]): THREE.BufferGeometry {
  if (pits.length === 0) return land;
  const [positions, index] = [land.getAttribute('position').array, land.getIndex()!.array];
  const boxes = pits.map((pit) => ({ pit, x0: Math.min(...pit.map(([x]) => x)), x1: Math.max(...pit.map(([x]) => x)), y0: Math.min(...pit.map(([, y]) => y)), y1: Math.max(...pit.map(([, y]) => y)) }));
  const [x0, x1, y0, y1] = [Math.min(...boxes.map((box) => box.x0)), Math.max(...boxes.map((box) => box.x1)), Math.min(...boxes.map((box) => box.y0)), Math.max(...boxes.map((box) => box.y1))];
  // Of the land's 200,000 triangles only a few hundred are by a hole, so the rest are looked at without making anything.
  const kept = new Uint32Array(index.length);
  let count = 0;
  const [corners, faces]: number[][] = [[], []];
  const keep = (i: number) => { for (let k = 0; k < 3; k++) kept[count++] = index[i + k]; };
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ax = positions[a], bx = positions[b], cx = positions[c];
    const ay = -positions[a + 2], by = -positions[b + 2], cy = -positions[c + 2];
    if (ax <= x0 && bx <= x0 && cx <= x0 || ax >= x1 && bx >= x1 && cx >= x1 || ay <= y0 && by <= y0 && cy <= y0 || ay >= y1 && by >= y1 && cy >= y1) {
      keep(i);
      continue;
    }
    const [left, right, low, high] = [Math.min(ax, bx, cx), Math.max(ax, bx, cx), Math.min(ay, by, cy), Math.max(ay, by, cy)];
    const near = boxes.filter((box) => left < box.x1 && right > box.x0 && low < box.y1 && high > box.y0);
    if (near.length === 0) {
      keep(i);
      continue;
    }
    const face: FaceCorner[] = [a, b, c].map((at) => [positions[at], -positions[at + 2], positions[at + 1]]);
    const pieces = cutOut(face, near.map(({ pit }) => pit));
    if (pieces.length === 1 && pieces[0].length === 3 && pieces[0].every((p, k) => p === face[k])) {
      keep(i);
      continue;
    }
    for (const piece of pieces) {
      const first = (positions.length + corners.length) / 3;
      for (const [x, y, z] of piece) corners.push(x, z, -y);
      for (let k = 2; k < piece.length; k++) faces.push(first, first + k - 1, first + k);
    }
  }
  const [all, triangles] = [new Float32Array(positions.length + corners.length), new Uint32Array(count + faces.length)];
  all.set(positions);
  all.set(corners, positions.length);
  triangles.set(kept.subarray(0, count));
  triangles.set(faces, count);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(all, 3)).setIndex(new THREE.BufferAttribute(triangles, 1));
}

/** A map of the holes for drawing the ground: so many points each way, over so much of the plan round its middle. */
export const PITS_MAP = { points: 1536, across: 96 } as const;

/** Takes x and z on the land to that map, from 0 to 1. */
export function toPitsMap(toPlan: THREE.Matrix4): THREE.Matrix3 {
  const at = (x: number, z: number) => {
    const place = new THREE.Vector3(x, 0, z).applyMatrix4(toPlan);
    return [place.x / PITS_MAP.across + 0.5, -place.z / PITS_MAP.across + 0.5];
  };
  const [[a, b], [c, d], [e, f]] = [at(0, 0), at(1, 0), at(0, 1)];
  return new THREE.Matrix3(c - a, e - a, a, d - b, f - b, b, 0, 0, 1);
}

/** 255 in the holes and 0 round them, row by row from the lowest y; or null if there are none. */
export function pitsMap(pits: readonly (readonly Point[])[]): Uint8Array<ArrayBuffer> | null {
  if (pits.length === 0) return null;
  const { points, across } = PITS_MAP;
  const map = new Uint8Array(points * points);
  const toMap = (v: number) => (v / across + 0.5) * points - 0.5;
  for (const pit of pits) {
    const [x0, x1] = [Math.min, Math.max].map((most) => most(...pit.map(([x]) => toMap(x))));
    const [y0, y1] = [Math.min, Math.max].map((most) => most(...pit.map(([, y]) => toMap(y))));
    for (let row = Math.ceil(y0); row <= y1; row++) {
      for (let column = Math.ceil(x0); column <= x1; column++) {
        if (isInPit([pit], ((column + 0.5) / points - 0.5) * across, ((row + 0.5) / points - 0.5) * across)) map[row * points + column] = 255;
      }
    }
  }
  return map;
}
