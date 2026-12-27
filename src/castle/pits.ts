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
  const [position, index] = [land.getAttribute('position'), land.getIndex()!];
  const [low, high] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  for (const pit of pits) for (const p of pit) for (const axis of [0, 1]) [low[axis], high[axis]] = [Math.min(low[axis], p[axis]), Math.max(high[axis], p[axis])];
  const corners: number[] = Array.from(position.array);
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const face = three.map((k): FaceCorner => [position.getX(k), -position.getZ(k), position.getY(k)]);
    const isBy = [0, 1].every((axis) => face.some((p) => p[axis] > low[axis]) && face.some((p) => p[axis] < high[axis]));
    const pieces = isBy ? cutOut(face, pits.filter((pit) => [0, 1].every((axis) => Math.min(...face.map((p) => p[axis])) < Math.max(...pit.map((p) => p[axis])) && Math.max(...face.map((p) => p[axis])) > Math.min(...pit.map((p) => p[axis]))))) : undefined;
    if (!pieces || (pieces.length === 1 && pieces[0].length === 3 && pieces[0].every((p, k) => p === face[k]))) {
      kept.push(...three);
      continue;
    }
    for (const piece of pieces) {
      const first = corners.length / 3;
      for (const [x, y, z] of piece) corners.push(x, z, -y);
      for (let k = 2; k < piece.length; k++) kept.push(first, first + k - 1, first + k);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)).setIndex(kept);
}

/** A map of the holes for drawing the ground: so many points each way, over so much of the plan round its middle. */
export const PITS_MAP = { points: 1024, across: 56 } as const;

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
export function pitsMap(storeys: Storeys): Uint8Array<ArrayBuffer> | null {
  const pits = pitsOf(storeys);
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
