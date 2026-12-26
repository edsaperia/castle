import * as THREE from 'three';
import { hash01 } from '../materials/noise';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { ball, bar, box, Parts, turned } from './parts';

export interface CrownSize {
  /** Across its band. */
  diameter: number;
  /** From the cushion to the top of its cross. */
  height: number;
  seed: number;
}

const VELVET = new THREE.MeshStandardMaterial({ color: 0x6d1220, roughness: 0.95, name: 'Velvet' });
const JEWELS = [0xa01228, 0x1a3fa8, 0x0f7a4a].map((color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.1, emissive: color, emissiveIntensity: 0.35, name: 'Jewel' }));

/** A fleur-de-lis cut from a sheet of gold, 1 high and standing on 0. */
function fleur(height: number, depth: number): THREE.BufferGeometry {
  const half = [[0.1, 0], [0.09, 0.3], [0.24, 0.24], [0.4, 0.36], [0.42, 0.56], [0.3, 0.6], [0.22, 0.48], [0.13, 0.5], [0.2, 0.72], [0, 1]];
  const outline = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x * height, y * height));
  return new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** A closed crown: a jewelled band with fleurs-de-lis, two arches over a velvet cap, and a cross. It stands on height 0. */
export function crown(library: MaterialLibrary, { diameter = metres(0.42), height = metres(0.42), seed = library.seed }: Partial<CrownSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const radius = diameter / 2;
  const cross = height * 0.17;
  const top = height - cross;
  const band = height * 0.22;
  const thick = radius * 0.06;
  parts.add('Gilding', turned([
    [radius - thick * 2, 0], [radius - thick * 0.3, 0], [radius, thick], [radius - thick, thick * 2], [radius - thick, band - thick * 2],
    [radius, band - thick], [radius - thick * 0.3, band], [radius - thick * 2, band], [radius - thick * 2, 0],
  ], 0, 0, 0, 32));
  parts.addWith(VELVET, turned([[radius * 0.84, band * 0.3], [radius * 0.86, band], [radius * 0.8, top * 0.62], [radius * 0.45, top * 0.82], [0, top * 0.84]], 0, 0, 0, 20));
  const around = (angle: number, out: number, up: number) => new THREE.Matrix4().makeRotationY(angle).multiply(new THREE.Matrix4().makeTranslation(0, up, out));
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const size = i % 2 === 0 ? height * 0.36 : height * 0.24;
    parts.add('Gilding', fleur(size, thick), around(angle, radius - thick, band * 0.95));
    for (const between of [0, 0.5]) {
      const jewel = JEWELS[Math.floor(hash01(i * 2 + between * 2, seed) * JEWELS.length)];
      const gem = new THREE.OctahedronGeometry(band * (between ? 0.16 : 0.26)).scale(1, 1, 0.6);
      parts.addWith(jewel, gem.applyMatrix4(around(angle + (between * Math.PI) / 4, radius - thick * 0.4, band / 2)));
    }
  }
  for (const turn of [0, Math.PI / 2]) {
    const arch = [-1, -0.92, -0.55, 0, 0.55, 0.92, 1].map((k) =>
      new THREE.Vector3(k * (radius - thick), band + (top - band) * Math.sqrt(Math.max(0, 1 - Math.abs(k) ** 2.6)), 0));
    parts.add('Gilding', bar(arch, thick * 0.9, 28), new THREE.Matrix4().makeRotationY(turn));
    for (const k of [-0.8, -0.45, 0.45, 0.8]) {
      const place = new THREE.Vector3(k * (radius - thick), band + (top - band) * Math.sqrt(1 - Math.abs(k) ** 2.6), 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      parts.add('Gilding', ball(thick * 1.5, place.x, place.y, place.z));
    }
  }
  parts.add('Gilding', ball(cross * 0.32, 0, top + cross * 0.2, 0));
  parts.add('Gilding', box(cross * 0.18, cross * 0.65, cross * 0.14, 0, top + cross * 0.675, 0));
  parts.add('Gilding', box(cross * 0.55, cross * 0.18, cross * 0.14, 0, top + cross * 0.72, 0));
  return parts.build('Crown');
}

/** An eight-sided stone stand with a velvet cushion on it, for the crown to lie on. Its cushion's top is at `height`. */
export function crownPedestal(library: MaterialLibrary, { height = metres(1), radius = metres(0.42) }: Partial<{ height: number; radius: number }> = {}): THREE.Group {
  const parts = new Parts(library);
  const cushion = height * 0.12;
  const stone = height - cushion;
  parts.add('Carved stone', turned([
    [0, 0], [radius, 0], [radius, stone * 0.09], [radius * 0.82, stone * 0.17], [radius * 0.55, stone * 0.26], [radius * 0.5, stone * 0.7],
    [radius * 0.72, stone * 0.84], [radius * 0.88, stone * 0.89], [radius * 0.88, stone], [0, stone],
  ], 0, 0, 0, 8));
  parts.addWith(VELVET, turned([[0, stone], [radius * 0.66, stone], [radius * 0.8, stone + cushion * 0.45], [radius * 0.62, stone + cushion * 0.92], [0, height]], 0, 0, 0, 20));
  return parts.build('Crown pedestal');
}
