import * as THREE from 'three';
import { createRng } from '../rng';
import { deriveSeed } from '../materials/noise';
import { versionBox, type Sheet } from '../materials/sheet';

/** Texture coordinates of a rectangle: left, bottom, width and height. */
type Box = readonly [number, number, number, number];

/**
 * How bright a large flat piece is from place to place: a slow, seeded drift between `darkest` and 1, over several
 * repeats, as of wear and old light. It keeps many repeats of one pattern from looking stamped.
 */
export function slowTone(seed: number, darkest: number): (x: number, y: number) => number {
  const rng = createRng(deriveSeed(seed, 'tone'));
  const waves = Array.from({ length: 5 }, () => {
    const [angle, length] = [rng() * Math.PI, 1.3 + rng() * 3.5];
    return { x: (Math.cos(angle) * 2 * Math.PI) / length, y: (Math.sin(angle) * 2 * Math.PI) / length, phase: rng() * 2 * Math.PI };
  });
  return (x, y) => {
    const sum = waves.reduce((total, wave) => total + Math.sin(x * wave.x + y * wave.y + wave.phase), 0) / waves.length;
    return darkest + (1 - darkest) * Math.min(1, Math.max(0, 0.5 + sum));
  };
}

/** Collects flat rectangles that show parts of a picture, into one shape. */
export class Rectangles {
  private readonly position: number[] = [];
  private readonly uv: number[] = [];
  private readonly colour: number[] = [];

  constructor(private readonly tone: (x: number, y: number) => number) {}

  /** `place` puts a point of the rectangle, 0 to 1 across and up it, on the piece. */
  add(place: (across: number, up: number) => readonly [number, number], [left, bottom, wide, high]: Box): this {
    for (const [across, up] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const [x, y] = place(across, up);
      this.position.push(x, y, 0);
      this.uv.push(left + across * wide, bottom + up * high);
      const tone = this.tone(x, y);
      this.colour.push(tone, tone, tone);
    }
    return this;
  }

  /** A flat shape facing +z. */
  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.position.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3));
    return geometry.setIndex(Array.from({ length: this.position.length / 12 }, (_, k) => [0, 1, 2, 0, 2, 3].map((i) => k * 4 + i)).flat());
  }
}

/** Fills a rectangle with whole units, `picked` saying which version goes where, in rows from its bottom left corner. */
export function fillWithVersions(face: Rectangles, sheet: Pick<Sheet, 'across' | 'up'>, picked: readonly number[], across: number, unit: { width: number; height: number }, left: number, bottom: number): void {
  picked.forEach((version, k) => {
    const [x, y] = [left + (k % across) * unit.width, bottom + Math.floor(k / across) * unit.height];
    face.add((u, w) => [x + u * unit.width, y + w * unit.height], versionBox(sheet, version));
  });
}
