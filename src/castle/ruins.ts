// The castle's age: here and there a broken wall-top, a tower that lost its spire, stones that fell from it, and plants
// wherever they find a hold. It is an accent: the castle is not a ruin (Ed, 2026-12-26).
import { PARAPET_THICKNESS } from '../architecture/battlements';
import type { Point } from '../grid/grid';
import { bar, type Frame } from './halfWall';
import type { MeshMaker, Place } from './meshData';
import { flowerBox } from '../materials/flowers';
import { PLANT_TILES, plantBox, type Plant } from './plantPictures';

/** A course of broken stone, and about how long its stones are. */
const COURSE = 0.13;
const STONE = 0.23;

/**
 * A wall-top broken down to an uneven line, from `start` high at one end to `finish` at the other, in whole courses. The
 * ends of two that meet are the same height if both are given the same number.
 */
export function brokenWall(maker: MeshMaker, frame: Frame, start: number, finish: number, roll: (step: number) => number, thickness = PARAPET_THICKNESS) {
  const count = Math.max(2, Math.round(frame.length / STONE));
  for (let k = 0; k < count; k++) {
    const share = (k + 0.5) / count;
    const rough = ((roll(k) - 0.5) * 0.5 - 0.1) * Math.sin(share * Math.PI);
    const height = Math.max(1, Math.round((start + (finish - start) * share + rough) / COURSE)) * COURSE;
    bar(maker, 'Ashlar wall', frame, [(k / count) * frame.length, ((k + 1) / count) * frame.length], [0, thickness], [0, height], { back: true, ends: true });
  }
}

/** A stone lying where it fell: a squared block, tipped, sunk a little into the ground. */
export function fallenStone(maker: MeshMaker, [x, y]: Point, base: number, size: number, turn: number, tip: number) {
  const [long, wide, high] = [size, size * 0.7, size * 0.55];
  const [cos, sin, up, over] = [Math.cos(turn), Math.sin(turn), Math.cos(tip), Math.sin(tip)];
  const corner = (a: number, b: number, c: number): Place => {
    // Tipped about its long way, then turned.
    const [across, z] = [(b * wide * up - c * high * over) / 2, (b * wide * over + c * high * up) / 2];
    return [x + (a * long * cos) / 2 - across * sin, y + (a * long * sin) / 2 + across * cos, base + z + high * 0.3];
  };
  const faces: [number, number, number][][] = [
    [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, 1, -1], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1]],
    [[1, 1, -1], [-1, 1, -1], [-1, 1, 1], [1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  ];
  for (const face of faces) maker.face('Ashlar wall', face.map(([a, b, c]) => corner(a, b, c)));
}

/** A plant's picture on an upright sheet, from `left` to `right` along its foot. The material shows both sides of it. */
function sheet(maker: MeshMaker, [lx, ly]: readonly [number, number], [rx, ry]: readonly [number, number], z: number, high: number, tile: number | 'climbing roses') {
  const isRose = tile === 'climbing roses';
  const [u, v, w, h] = isRose ? flowerBox(tile) : plantBox(tile);
  const spots = [[u, v], [u + w, v], [u + w, v + h], [u, v + h]] as const;
  maker.picture(isRose ? 'Flowers' : 'Ledge plants', [[lx, ly, z], [rx, ry, z], [rx, ry, z + high], [lx, ly, z + high]], (k) => spots[k]);
}

/** A tuft or a shrub standing free, on two sheets that cross. `roll` is from 0 to 1. */
export function growTuft(maker: MeshMaker, plant: Exclude<Plant, 'hanging ivy' | 'climbing ivy'>, [x, y, z]: Place, size: number, roll: number) {
  const tiles = PLANT_TILES[plant];
  const tile = tiles[Math.floor(roll * 97) % tiles.length];
  for (const turn of [roll * Math.PI, roll * Math.PI + Math.PI / 2]) {
    const [dx, dy] = [(Math.cos(turn) * size) / 2, (Math.sin(turn) * size) / 2];
    sheet(maker, [x - dx, y - dy], [x + dx, y + dy], z, size, tile);
  }
}

/** Ivy flat against a wall, out from it a little so that its leaves stand clear. It hangs from `z`, or climbs from it. */
export function growIvy(maker: MeshMaker, plant: 'hanging ivy' | 'climbing ivy', frame: Frame, along: number, out: number, z: number, wide: number, high: number, roll: number) {
  const tiles = PLANT_TILES[plant];
  const tile = tiles[Math.floor(roll * 97) % tiles.length];
  const foot = plant === 'hanging ivy' ? z - high : z;
  // As seen from in front of the wall, its frame runs from right to left.
  const [left, right] = [frame.at(along + wide / 2, out, foot), frame.at(along - wide / 2, out, foot)];
  sheet(maker, [left[0], left[1]], [right[0], right[1]], left[2], high, tile);
}

/** Roses trained up a wall from its foot: two or three plants side by side, each in front of the last by a leaf. */
export function growRoses(maker: MeshMaker, frame: Frame, along: number, out: number, wide: number, high: number, roll: number) {
  const count = Math.max(1, Math.round(wide / 0.7));
  for (let k = 0; k < count; k++) {
    const [middle, half] = [along + ((k + 0.5) / count - 0.5) * wide, (wide / count) * 0.68];
    const [near, tall] = [out + k * 0.012, high * (0.8 + 0.2 * ((roll * 13 + k * 0.41) % 1))];
    const [left, right] = [frame.at(middle + half, near, -0.03), frame.at(middle - half, near, -0.03)];
    sheet(maker, [left[0], left[1]], [right[0], right[1]], left[2], tall, 'climbing roses');
  }
}
