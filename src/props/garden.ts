// The pieces that stand in courts and gardens: statues, pillars, fountains, wells and the rest. Each is made here as plain
// shapes with the name of their material, for the castle to join to its own stone; `gardenPiece` makes one by itself.
// A piece stands on height 0 round the origin, and its front faces z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BENCH, HEDGE, OF_THE_HOUSE, PLINTH_SHARE, type GardenModel, type PillarState, type StatueFigure } from '../gardenFitting';
import type { MaterialLibrary, MaterialName } from '../materials/library';
import { hash01 } from '../materials/noise';
import type { Season } from '../sky/settings';
import { flowerMaterial, sameOnBothSides } from './flowerMaterial';
import { slab } from './arches';
import { ball, bar, box, Parts, turned } from './parts';
import { flowerBed, knotGarden, roseArbour, roseBush, topiary } from './plants';
import { falls, flowing, pool } from './water';

export type GardenMaterial = Extract<MaterialName, 'Carved stone' | 'Flagstone floor' | 'Gravel' | 'Box hedge' | 'Rough timber' | 'Wrought iron'> | 'Water' | 'Flowers';
/** Shapes by material: one for each. */
export type GardenShapes = Map<GardenMaterial, THREE.BufferGeometry>;

type Spot = readonly [number, number, number];
type Radii = readonly [y: number, across: number, deep: number, forward?: number];

export class Shapes {
  private readonly all = new Map<GardenMaterial, THREE.BufferGeometry[]>();
  add(material: GardenMaterial, ...geometries: THREE.BufferGeometry[]): this {
    this.all.set(material, [...(this.all.get(material) ?? []), ...geometries]);
    return this;
  }
  stone(...geometries: THREE.BufferGeometry[]): this { return this.add('Carved stone', ...geometries); }
  finish(scale = 1): GardenShapes {
    return new Map([...this.all].map(([material, geometries]) => {
      const loose = geometries.map((geometry) => {
        const own = geometry.index ? geometry.toNonIndexed() : geometry;
        if (material !== 'Water' && material !== 'Flowers') own.deleteAttribute('uv');
        return own;
      });
      const merged = mergeGeometries(loose);
      merged.scale(scale, scale, scale);
      return [material, merged];
    }));
  }
}

/** Every face flat, as cut stone is. */
const loosen = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.toNonIndexed() : geometry);
const cut = (geometry: THREE.BufferGeometry) => {
  const loose = loosen(geometry);
  loose.computeVertexNormals();
  return loose;
};
/** Something turned with a few flat sides, a corner of it to each side of its front. */
const prism = (profile: readonly (readonly [number, number])[], sides: number) => cut(turned(profile, 0, 0, 0, sides).rotateY(Math.PI / sides));
/** A square block, as wide as it says between its flat sides. */
const block = (wide: number, high: number, y: number, deep = wide) => box(wide, high, deep, 0, y + high / 2, 0);

/** A smooth skin through rings of different sizes, one over the other, with folds that run up it. Closed at both ends. */
function skin(rings: readonly Radii[], { sides = 18, folds = 0, deep = 0, from = 0, phase = 0 }: { sides?: number; folds?: number; /** How deep the folds are at the lowest ring, as a share. They are gone by height `from`. */ deep?: number; from?: number; phase?: number } = {}): THREE.BufferGeometry {
  const [positions, index]: [number[], number[]] = [[], []];
  for (const [y, across, thick, forward = 0] of rings) {
    const strength = folds ? deep * Math.max(0, 1 - y / from) : 0;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * 2 * Math.PI;
      const fold = 1 + strength * (Math.sin(angle * folds + phase + y * 5) + 0.5 * Math.sin(angle * (folds * 0.5 + 1) - phase));
      positions.push(Math.sin(angle) * across * fold, y, Math.cos(angle) * thick * fold + forward);
    }
  }
  const last = rings.length - 1;
  for (let j = 0; j < last; j++) {
    for (let k = 0; k < sides; k++) {
      const [a, b] = [j * sides + k, j * sides + ((k + 1) % sides)];
      index.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  for (const [j, isTop] of [[0, false], [last, true]] as const) {
    const middle = positions.length / 3;
    const [y, , , forward = 0] = rings[j];
    positions.push(0, y, forward);
    for (let k = 0; k < sides; k++) {
      const [a, b] = [j * sides + k, j * sides + ((k + 1) % sides)];
      index.push(...(isTop ? [a, b, middle] : [b, a, middle]));
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Seen from a few metres off, few sides are enough: the light on them is smooth. */
const egg = ([x, y, z]: Spot, across: number, high: number, deep: number, sides = 8) => new THREE.SphereGeometry(1, sides, Math.max(4, Math.round(sides * 0.7))).scale(across, high, deep).translate(x, y, z);

/** A limb through a few places, thick at each as it says. */
function limb(...joints: readonly (readonly [...Spot, number])[]): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  for (let k = 1; k < joints.length; k++) {
    const [[ax, ay, az, from], [bx, by, bz, to]] = [joints[k - 1], joints[k]];
    const [a, b] = [new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)];
    const way = b.clone().sub(a);
    pieces.push(new THREE.CylinderGeometry(to, from, way.length(), 7, 1, true)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
      .translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2));
    pieces.push(egg([bx, by, bz], to, to, to, 6));
  }
  return mergeGeometries(pieces.map(loosen));
}

/** A face of broken stone: a low cap whose middle and rim are uneven. */
function broken(y: number, radius: number, seed: number, depth = radius * 0.7): THREE.BufferGeometry {
  const sides = 9;
  const rim = Array.from({ length: sides }, (_, k) => {
    const angle = (k / sides) * 2 * Math.PI;
    return new THREE.Vector3(Math.sin(angle) * radius, y + depth * (hash01(k, seed) - 0.3), Math.cos(angle) * radius);
  });
  const middle = new THREE.Vector3(radius * 0.2, y + depth * 0.45 * hash01(9, seed), 0);
  const foot = rim.map(({ x, z }) => new THREE.Vector3(x, y - depth * 0.6, z));
  return cut(new THREE.BufferGeometry().setFromPoints(rim.flatMap((p, k) => {
    const [q, a, b] = [rim[(k + 1) % sides], foot[k], foot[(k + 1) % sides]];
    return [p, q, middle, a, b, q, a, q, p];
  })).setIndex(Array.from({ length: sides * 9 }, (_, i) => i)));
}

// Statues. A figure is 1 high.

const ROBE: readonly Radii[] = [[0, 0.165, 0.13], [0.03, 0.17, 0.135], [0.2, 0.14, 0.11], [0.4, 0.118, 0.092], [0.56, 0.09, 0.072], [0.62, 0.086, 0.07], [0.7, 0.1, 0.076, 0.004], [0.77, 0.112, 0.07], [0.81, 0.098, 0.06], [0.84, 0.05, 0.045], [0.865, 0.034, 0.036, 0.004], [0.89, 0.032, 0.034, 0.006]];
const HEAD: Spot = [0, 0.93, 0.01];

function figure(shapes: Shapes, kind: StatueFigure, isWorn: boolean, headOf = shapes) {
  const [noHead, noArm] = [isWorn && (kind === 'Queen' || kind === 'Angel'), isWorn && !(kind === 'Queen' || kind === 'Angel')];
  const head = (...extra: THREE.BufferGeometry[]) => {
    if (noHead) shapes.stone(broken(0.885, 0.036, 3));
    else headOf.stone(egg(HEAD, 0.043, 0.062, 0.05, 12), new THREE.ConeGeometry(0.009, 0.026, 4).rotateX(-0.35).translate(0, 0.925, 0.063), ...extra);
  };
  /** An arm from the shoulder; the hand is where it ends. */
  const arm = (side: number, elbow: Spot, hand: Spot, sleeve = 0.034) => {
    if (noArm && side > 0) {
      shapes.stone(limb([side * 0.09, 0.785, 0, 0.038], [side * 0.125, 0.71, 0.005, 0.033]), broken(0, 0.03, 5).rotateZ(Math.PI * 0.86).translate(side * 0.13, 0.697, 0.006));
      return;
    }
    shapes.stone(limb([side * 0.09, 0.785, 0, 0.038], [...elbow, 0.033], [...hand, sleeve]), egg(hand, 0.02, 0.022, 0.024));
  };
  if (kind === 'Knight') {
    for (const side of [-1, 1]) {
      shapes.stone(limb([side * 0.05, 0.42, 0, 0.055], [side * 0.055, 0.24, 0.008, 0.042], [side * 0.058, 0.04, 0, 0.032]), egg([side * 0.06, 0.24, 0.02], 0.043, 0.04, 0.045), box(0.062, 0.035, 0.13, side * 0.062, 0.0175, 0.03));
      shapes.stone(egg([side * 0.11, 0.8, 0], 0.052, 0.042, 0.056));
    }
    // A surcoat to the knee over mail, and a cloak behind.
    shapes.stone(skin([[0.24, 0.125, 0.098], [0.27, 0.125, 0.1], [0.42, 0.104, 0.084], [0.56, 0.086, 0.07], [0.68, 0.106, 0.08], [0.77, 0.116, 0.074], [0.82, 0.075, 0.056], [0.87, 0.045, 0.043]], { folds: 9, deep: 0.13, from: 0.56 }));
    shapes.stone(skin([[0.02, 0.15, 0.035, -0.105], [0.3, 0.13, 0.034, -0.095], [0.6, 0.11, 0.028, -0.075], [0.8, 0.095, 0.026, -0.05]], { folds: 7, deep: 0.16, from: 0.8, sides: 16 }));
    shapes.stone(turned([[0, 0.535], [0.092, 0.535], [0.095, 0.55], [0.092, 0.565], [0, 0.565]], 0, 0, 0, 16).scale(1, 1, 0.82));
    // A great helm, flat on top, with its slit and a cross on its face.
    shapes.stone(turned([[0.046, 0.855], [0.056, 0.87], [0.058, 0.93], [0.054, 0.985], [0.042, 0.998], [0, 1]], 0, 0, 0.006, 14));
    shapes.stone(box(0.085, 0.009, 0.02, 0, 0.938, 0.056), box(0.012, 0.115, 0.02, 0, 0.927, 0.058));
    arm(-1, [-0.145, 0.65, 0.025], [-0.028, 0.555, 0.118], 0.026);
    arm(1, [0.145, 0.65, 0.025], [0.028, 0.545, 0.118], 0.026);
    // His sword, point down between his feet.
    shapes.stone(cut(new THREE.CylinderGeometry(0.02, 0.012, 0.47, 4).scale(1, 1, 0.45).translate(0, 0.245, 0.12)), box(0.13, 0.018, 0.018, 0, 0.485, 0.12), bar([new THREE.Vector3(0, 0.485, 0.12), new THREE.Vector3(0, 0.58, 0.12)], 0.009, 2), ball(0.016, 0, 0.59, 0.12));
    return;
  }
  shapes.stone(skin(ROBE, { folds: 11, deep: 0.1, from: 0.62, phase: kind.length, sides: 20 }));
  for (const side of [-1, 1]) shapes.stone(egg([side * 0.05, 0.012, 0.125], 0.028, 0.02, 0.04));
  // A girdle.
  shapes.stone(turned([[0, 0.6], [0.09, 0.6], [0.093, 0.61], [0.09, 0.62], [0, 0.62]], 0, 0, 0, 18).scale(1, 1, 0.82));
  if (kind === 'Queen') {
    head(egg([0, 0.925, -0.014], 0.05, 0.062, 0.046), skin([[0.74, 0.05, 0.024, -0.06], [0.84, 0.052, 0.03, -0.045], [0.95, 0.046, 0.034, -0.028]], { sides: 12 }),
      turned([[0.044, 0.965], [0.05, 0.965], [0.053, 0.985], [0.046, 0.985]], 0, 0, 0, 12),
      ...Array.from({ length: 6 }, (_, k) => new THREE.ConeGeometry(0.011, 0.034, 4).translate(0.05, 1, 0).rotateY((k * Math.PI) / 3)));
    shapes.stone(skin([[0, 0.19, 0.05, -0.115], [0.3, 0.15, 0.04, -0.1], [0.6, 0.115, 0.03, -0.075], [0.81, 0.1, 0.03, -0.035]], { folds: 8, deep: 0.13, from: 0.8, phase: 1 }));
    // One hand holds an orb, the other a sceptre.
    arm(1, [0.15, 0.66, 0.03], [0.075, 0.63, 0.125], 0.03);
    shapes.stone(egg([0.075, 0.672, 0.13], 0.03, 0.03, 0.03), box(0.008, 0.03, 0.008, 0.075, 0.714, 0.13), box(0.024, 0.008, 0.008, 0.075, 0.716, 0.13));
    arm(-1, [-0.155, 0.655, 0.02], [-0.13, 0.58, 0.12], 0.03);
    shapes.stone(limb([-0.115, 0.45, 0.135, 0.008], [-0.155, 0.83, 0.1, 0.009]), egg([-0.157, 0.85, 0.098], 0.018, 0.026, 0.018));
  } else if (kind === 'Pilgrim') {
    // A hood and shoulder-cape, a beard, and a staff.
    head(skin([[0.7, 0.128, 0.09], [0.76, 0.126, 0.086], [0.83, 0.078, 0.066, -0.004], [0.88, 0.056, 0.056, -0.012], [0.95, 0.056, 0.05, -0.02], [0.985, 0.034, 0.034, -0.024], [1, 0.006, 0.006, -0.026]], { folds: 6, deep: 0.05, from: 1 }),
      new THREE.ConeGeometry(0.03, 0.11, 7).rotateX(Math.PI - 0.12).scale(1, 1, 0.7).translate(0, 0.845, 0.058));
    arm(1, [0.16, 0.655, 0.035], [0.155, 0.7, 0.14], 0.042);
    if (!noArm) shapes.stone(limb([0.165, 0, 0.16, 0.0125], [0.152, 0.98, 0.135, 0.0125]), ball(0.022, 0.152, 0.99, 0.135));
    arm(-1, [-0.145, 0.655, 0.03], [-0.02, 0.6, 0.115], 0.042);
    shapes.stone(box(0.06, 0.075, 0.03, -0.1, 0.5, 0.085));
  } else {
    // An angel with folded wings, hands together.
    head(egg([0, 0.932, -0.012], 0.052, 0.062, 0.05), egg([0, 0.89, -0.036], 0.04, 0.05, 0.028));
    arm(-1, [-0.145, 0.665, 0.03], [-0.012, 0.715, 0.115], 0.036);
    arm(1, [0.145, 0.665, 0.03], [0.012, 0.715, 0.115], 0.036);
    shapes.stone(egg([0, 0.745, 0.122], 0.017, 0.04, 0.018));
    for (const side of [-1, 1]) {
      const feathers = [[0.0, 0.68], [0.04, 0.84], [0.1, 0.97], [0.165, 0.985], [0.205, 0.9], [0.205, 0.72], [0.185, 0.54], [0.15, 0.36], [0.115, 0.2], [0.09, 0.32], [0.065, 0.46], [0.03, 0.58]] as const;
      const wing = (grow: number, thick: number) => slab(feathers.map(([x, y]) => new THREE.Vector2(x * grow, 0.62 + (y - 0.62) * grow)).reverse(), thick);
      const both = [wing(1, 0.016), wing(0.8, 0.028), wing(0.58, 0.038)].map((one) => cut(one.rotateY(0.35)));
      for (const one of both) shapes.stone(side > 0 ? one.translate(0.012, 0, -0.075) : mirrored(one.translate(0.012, 0, -0.075)));
    }
  }
}

/** The other side of a shape, its faces still outwards. */
function mirrored(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const position = loose.getAttribute('position');
  const flipped = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const from = i - (i % 3) + (2 - (i % 3));
    flipped.set([-position.getX(from), position.getY(from), position.getZ(from)], i * 3);
  }
  loose.setAttribute('position', new THREE.BufferAttribute(flipped, 3));
  loose.computeVertexNormals();
  return loose;
}

/** A square plinth in steps, `width` across its foot. Returns the height of its top. */
function plinth(shapes: Shapes, width: number, height: number): number {
  const [foot, cap] = [height * 0.16, height * 0.16];
  const die = height - foot * 1.6 - cap;
  shapes.stone(block(width, foot, 0), block(width * 0.88, foot * 0.6, foot), block(width * 0.76, die, foot * 1.6));
  // A sunk panel's frame on each side.
  for (let k = 0; k < 4; k++) {
    const [half, thick, y] = [width * 0.31, width * 0.025, foot * 1.6 + die / 2];
    for (const [w, h, x, up] of [[half * 2, thick * 2, 0, die * 0.4], [half * 2, thick * 2, 0, -die * 0.4], [thick * 2, die * 0.8, half - thick, 0], [thick * 2, die * 0.8, thick - half, 0]]) {
      shapes.stone(box(w, h, thick, x, y + up, width * 0.38 + thick / 2).rotateY((k * Math.PI) / 2));
    }
  }
  shapes.stone(block(width * 0.86, cap * 0.45, height - cap), block(width * 0.96, cap * 0.55, height - cap * 0.55));
  return height;
}

function statue({ width, height, design = 'Queen', isWorn = false }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  const top = plinth(shapes, width, height * PLINTH_SHARE);
  if (design === OF_THE_HOUSE) return shapes.finish();
  const own = new Shapes();
  figure(own, design as StatueFigure, isWorn);
  for (const [material, geometry] of own.finish(height - top)) shapes.add(material, geometry.translate(0, top, 0));
  return shapes.finish();
}

/** Those that a castle of no house has as its small statues, and any castle until its house's animal is there. */
export const SMALL_FIGURES = ['Queen', 'Pilgrim', 'Angel'] as const;

/** A figure 1 high with its head apart, to fall by itself (src/clatter/). The knight's helmet is of one piece with him. */
export function figureInTwo(kind: Exclude<StatueFigure, 'Knight'>): { body: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const [body, head] = [new Shapes(), new Shapes()];
  figure(body, kind, false, head);
  return { body: body.finish().get('Carved stone')!, head: head.finish().get('Carved stone')! };
}

function pillar({ width, height, design = 'Whole', version = 0 }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  const [r, state] = [width * 0.3, design as PillarState];
  shapes.stone(block(width, r * 0.55, 0));
  shapes.stone(turned([[0, 0], [1.55, 0], [1.6, 0.12], [1.5, 0.26], [1.28, 0.32], [1.24, 0.42], [1.36, 0.52], [1.3, 0.64], [1.04, 0.72]].map(([x, y]) => [x * r, y * r + r * 0.55] as const), 0, 0, 0, 14));
  const foot = r * 1.2;
  const share = state === 'Whole' ? 1 : state === 'Broken' ? 0.62 + 0.09 * (version % 3) : 0.26 + 0.05 * (version % 3);
  const head = height - r * 2.1;
  const top = foot + (head - foot) * share;
  // Eight shallow flutes, and a waist that swells and draws in.
  const sides = 24;
  const rings = Array.from({ length: 5 }, (_, j): Radii => {
    const y = foot + ((top - foot) * j) / 4;
    const wide = r * (1 - 0.16 * ((y - foot) / (head - foot)) ** 1.6);
    return [y, wide, wide];
  });
  const shaft = skin(rings, { sides });
  const position = shaft.getAttribute('position');
  for (let i = 0; i < rings.length * sides; i++) {
    const inwards = i % 2 === 0 ? 1 : 0.955;
    // The broken end runs across the grain, higher on one side.
    const angle = ((i % sides) / sides) * 2 * Math.PI;
    const lift = state !== 'Whole' && i >= (rings.length - 1) * sides ? r * (0.55 * Math.sin(angle + version * 2) + 0.35 * (hash01(i, version + 7) - 0.5)) : 0;
    position.setXYZ(i, position.getX(i) * inwards, position.getY(i) + lift, position.getZ(i) * inwards);
  }
  shaft.computeVertexNormals();
  shapes.stone(shaft);
  if (state === 'Whole') {
    shapes.stone(turned([[0.86, 0], [1.02, 0.08], [0.9, 0.18], [0.92, 0.5], [1.06, 0.95], [1.42, 1.3], [1.42, 1.42], [0, 1.42]].map(([x, y]) => [x * r, y * r + head] as const), 0, 0, 0, 14));
    // Curled leaves under the corners of its slab.
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4 + Math.PI / 8;
      const at = (out: number, y: number) => new THREE.Vector3(Math.sin(angle) * out * r, head + y * r, Math.cos(angle) * out * r);
      // Only the curl at the end is round: the rest runs into the bell.
      shapes.stone(new THREE.CylinderGeometry(r * 0.2, r * 0.14, r * 0.9, 5, 1, true).rotateX(0.32).translate(0, head + r * 0.72, r * 1.08).rotateY(angle), egg([...at(1.42, 1.14).toArray()], r * 0.15, r * 0.13, r * 0.15, 5));
    }
    shapes.stone(block(width * 0.94, r * 0.4, head + r * 1.4), egg([0, head + r * 2.05, 0], r * 0.42, r * 0.42, r * 0.42));
  } else {
    // What fell from it lies at its foot.
    const drum = new THREE.CylinderGeometry(r * 0.88, r * 0.94, r * 1.7, 14).rotateZ(Math.PI / 2).rotateX(0.4).rotateY(0.5 + version * 1.3);
    const way = version * 2.1 + 0.4;
    shapes.stone(cut(drum).translate(Math.sin(way) * width * 0.98, r * 0.78, Math.cos(way) * width * 0.98));
  }
  return shapes.finish();
}

/** A stone basin's wall, with a rim that stands out, and its floor. */
function basin(shapes: Shapes, radius: number, height: number, thick: number, sides: number) {
  shapes.stone(prism(([
    [radius * 1.0, 0], [radius * 1.0, height * 0.16], [radius - thick * 0.45, height * 0.24], [radius - thick * 0.45, height * 0.72], [radius, height * 0.82], [radius, height], [radius - thick, height], [radius - thick, height * 0.12], [0, height * 0.12],
  ] as const).map(([x, y]) => [x / Math.cos(Math.PI / sides), y] as const), sides));
}

/** A bowl on a stem, with a lip: its rim is at `y`. */
const bowl = (radius: number, y: number, stem: number): THREE.BufferGeometry => turned([
  [stem, y - radius * 0.62], [stem * 1.25, y - radius * 0.56], [radius * 0.45, y - radius * 0.44], [radius * 0.82, y - radius * 0.22], [radius * 0.98, y - radius * 0.03], [radius, y], [radius * 0.93, y], [radius * 0.86, y - radius * 0.07], [0, y - radius * 0.16],
], 0, 0, 0, 20);
const stem = (radius: number, from: number, to: number): THREE.BufferGeometry => {
  const tall = to - from;
  return turned(([[1.9, 0], [1.9, 0.08], [1.35, 0.13], [1.05, 0.22], [1.3, 0.42], [1.55, 0.55], [1.15, 0.72], [0.95, 0.84], [1.2, 0.93], [1.3, 1]] as const).map(([x, y]) => [x * radius, from + y * tall] as const), 0, 0, 0, 12);
};

function tieredFountain({ width: w }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  // Its height is always 0.6 of its width, so all sizes are shares of the width.
  shapes.stone(prism([[w * 0.5, 0], [w * 0.5, w * 0.025], [0, w * 0.025]].map(([x, y]) => [x / Math.cos(Math.PI / 8), y] as const), 8));
  basin(shapes, w * 0.46, w * 0.16, w * 0.055, 8);
  const [low, high, water] = [w * 0.33, w * 0.485, w * 0.125];
  shapes.stone(stem(w * 0.032, w * 0.02, low - w * 0.12), bowl(w * 0.21, low, w * 0.04), stem(w * 0.02, low - w * 0.03, high - w * 0.06), bowl(w * 0.105, high, w * 0.024));
  shapes.stone(turned([[0.016, 0], [0.024, 0.02], [0.013, 0.045], [0.02, 0.07], [0.008, 0.095], [0, 0.1]].map(([x, y]) => [x * w, high - w * 0.015 + y * w] as const), 0, 0, 0, 12));
  shapes.add('Water', pool(w * 0.41 / Math.cos(Math.PI / 8) * 0.985, water, w * 0.25, 24).rotateY(Math.PI / 8), pool(w * 0.192, low - w * 0.012, w * 0.11), pool(w * 0.095, high - w * 0.008, 0, 16),
    falls(12, [w * 0.207, low], [w * 0.255, water], w * 0.036), falls(8, [w * 0.103, high], [w * 0.125, low - w * 0.012], w * 0.026),
    falls(6, [w * 0.006, high + w * 0.08], [w * 0.075, high - w * 0.008], w * 0.012, w * 0.035));
  return shapes.finish();
}

/** The water of a basin fountain of a width: what lies in its basin, and what falls, which stops when nothing feeds it, `from` a distance from its middle and a height. */
export const basinWater = (w: number, from: readonly [number, number] = [w * 0.01, w * 0.39]) => ({
  lies: pool(w * 0.425 / Math.cos(Math.PI / 8) * 0.985, w * 0.19, w * 0.17, 24).rotateY(Math.PI / 8),
  falling: falls(10, from, [w * 0.2, w * 0.19], w * 0.026, w * 0.08),
});

function basinFountain({ width: w }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  basin(shapes, w * 0.5, w * 0.24, w * 0.075, 8);
  shapes.stone(stem(w * 0.045, w * 0.03, w * 0.3), ball(w * 0.06, 0, w * 0.335, 0));
  const { lies, falling } = basinWater(w);
  shapes.add('Water', lies, falling);
  return shapes.finish();
}

function birdBath({ width: w, height: h }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  shapes.stone(block(w * 0.62, h * 0.09, 0), block(w * 0.5, h * 0.05, h * 0.09), stem(w * 0.085, h * 0.14, h * 0.76), bowl(w * 0.5, h, w * 0.11));
  // A bird has come to drink.
  shapes.stone(egg([w * 0.36, h * 1.045, w * 0.24], w * 0.05, w * 0.045, w * 0.075), egg([w * 0.36, h * 1.12, w * 0.3], w * 0.032, w * 0.032, w * 0.035), new THREE.ConeGeometry(w * 0.011, w * 0.035, 4).rotateX(Math.PI / 2).translate(w * 0.36, h * 1.115, w * 0.345),
    box(w * 0.035, w * 0.012, w * 0.09, w * 0.36, h * 1.055, w * 0.15));
  shapes.add('Water', pool(w * 0.46, h * 0.975, 0.4));
  return shapes.finish();
}

function well({ width: w, height: h }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  const kerb = h * 0.36;
  // Kerb stones, each a little unlike the next, in two courses that break joint, under a coping.
  const count = 12;
  for (const [course, y] of [[0, 0], [1, kerb * 0.42]]) {
    for (let k = 0; k < count; k++) {
      const [vary, wide] = [hash01(k, course + 3), (2 * Math.PI * w * 0.43) / count];
      shapes.stone(box(wide * 0.985, kerb * 0.415, w * (0.12 + 0.015 * vary), 0, y + kerb * 0.21, w * 0.42).rotateY(((k + course / 2) / count) * 2 * Math.PI));
    }
  }
  shapes.stone(prism([[w * 0.5, kerb * 0.84], [w * 0.5, kerb], [w * 0.33, kerb], [w * 0.33, kerb * 0.3], [w * 0.36, kerb * 0.3]], count));
  shapes.add('Water', pool(w * 0.36, kerb * 0.34, 0.5));
  // Two posts, a windlass between them with its rope and bucket.
  const [thick, beam] = [w * 0.07, h * 0.86];
  for (const side of [-1, 1]) shapes.add('Rough timber', box(thick, h - kerb, thick, side * w * 0.4, kerb + (h - kerb) / 2, 0));
  shapes.add('Rough timber', new THREE.CylinderGeometry(w * 0.05, w * 0.05, w * 0.74, 10).rotateZ(Math.PI / 2).translate(0, beam, 0), box(w * 0.98, thick * 0.8, thick * 1.2, 0, h - thick * 0.4, 0));
  shapes.add('Rough timber', limb([0, beam, w * 0.05, w * 0.012], [0, kerb * 1.5, w * 0.05, w * 0.012]), turned([[0, 0], [0.06, 0], [0.078, 0.14], [0.066, 0.14], [0.05, 0.02], [0, 0.02]].map(([x, y]) => [x * w, y * w + kerb * 1.12] as const), 0, 0, w * 0.05, 10));
  shapes.add('Wrought iron', bar([new THREE.Vector3(w * 0.42, beam, 0), new THREE.Vector3(w * 0.5, beam, 0), new THREE.Vector3(w * 0.5, beam - w * 0.14, w * 0.03), new THREE.Vector3(w * 0.56, beam - w * 0.15, w * 0.03)], w * 0.012, 8),
    new THREE.TorusGeometry(w * 0.07, w * 0.006, 4, 12, Math.PI).translate(0, kerb * 1.12 + w * 0.14, w * 0.05));
  return shapes.finish();
}

function sundial({ width: w, height }: GardenModel): GardenShapes {
  // The blade stands on its dial, and is part of its height.
  const h = (height - w * 0.3) / 0.93;
  const shapes = new Shapes();
  shapes.stone(prism([[w * 0.5, 0], [w * 0.5, h * 0.08], [w * 0.38, h * 0.08], [w * 0.38, h * 0.16], [0, h * 0.16]], 8), stem(w * 0.1, h * 0.16, h * 0.84));
  shapes.stone(prism([[w * 0.2, h * 0.82], [w * 0.4, h * 0.88], [w * 0.4, h * 0.93], [0, h * 0.93]], 8));
  // The hours round its edge, and the blade that throws the shadow, leaning north.
  for (let k = 0; k < 13; k++) shapes.add('Wrought iron', box(w * 0.012, h * 0.006, w * (k % 3 ? 0.05 : 0.08), 0, h * 0.932, w * 0.3).rotateY(((k - 6) / 12) * Math.PI));
  shapes.add('Wrought iron', slab([[-w * 0.2, 0], [w * 0.16, 0], [w * 0.16, w * 0.3]].map(([x, y]) => new THREE.Vector2(x, y + h * 0.93)), w * 0.016).translate(0, 0, -w * 0.008).rotateY(Math.PI / 2));
  return shapes.finish();
}

function bench({ width: w }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  const { depth, height } = BENCH;
  const seat = 0.045;
  shapes.stone(box(w, seat, depth, 0, height - seat / 2, 0), box(w - 0.04, 0.018, depth - 0.04, 0, height - seat - 0.009, 0));
  const legs = Math.max(2, Math.round(w / 0.75) + 1);
  for (let k = 0; k < legs; k++) {
    const x = (k / (legs - 1) - 0.5) * (w - 0.26);
    const line = [[-0.4, 0], [0.4, 0], [0.42, 0.1], [0.26, 0.3], [0.24, 0.62], [0.42, 0.9], [0.42, 1], [-0.42, 1], [-0.42, 0.9], [-0.24, 0.62], [-0.26, 0.3], [-0.42, 0.1]] as const;
    shapes.stone(cut(slab(line.map(([a, b]) => new THREE.Vector2(a * depth, b * (height - seat - 0.018))), 0.07).translate(0, 0, -0.035).rotateY(Math.PI / 2).translate(x, 0, 0)));
  }
  return shapes.finish();
}

const TOPS = [0.2, 0.26, 0.22] as const;
function urn({ width: w, height: h, version = 0 }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  const foot = h * 0.34;
  shapes.stone(block(w * 0.8, h * 0.05, 0), block(w * 0.66, foot - h * 0.1, h * 0.05), block(w * 0.78, h * 0.05, foot - h * 0.05));
  const tall = h - foot - h * TOPS[version % 3];
  shapes.stone(turned(([[0.6, 0], [0.6, 0.05], [0.28, 0.13], [0.24, 0.2], [0.62, 0.36], [0.9, 0.58], [0.92, 0.68], [0.7, 0.82], [0.72, 0.88], [1, 0.96], [1, 1], [0.86, 1], [0.8, 0.94], [0, 0.94]] as const).map(([x, y]) => [x * w * 0.5, foot + y * tall] as const), 0, 0, 0, 16));
  // Gadroons round its belly.
  for (let k = 0; k < 10; k++) shapes.stone(egg([0, foot + tall * 0.46, w * 0.37], w * 0.075, tall * 0.15, w * 0.05, 6).rotateY((k * Math.PI) / 5));
  shapes.add('Box hedge', leafy(w * 0.42, h * TOPS[version % 3] * 0.62, version).translate(0, foot + tall + h * TOPS[version % 3] * 0.36, 0));
  return shapes.finish();
}

/** A clipped bush: a ball that the shears have not made quite true. */
function leafy(across: number, high: number, seed: number): THREE.BufferGeometry {
  const ballShape = new THREE.SphereGeometry(1, 11, 7);
  const position = ballShape.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const rough = 1 + 0.045 * Math.sin(x * 9 + seed) * Math.sin(y * 8 + seed * 2) + 0.035 * Math.sin(z * 11 - seed);
    position.setXYZ(i, x * across * rough, y * high * rough, z * across * rough);
  }
  ballShape.computeVertexNormals();
  return ballShape;
}

function planter({ width: w, height: h, version = 0 }: GardenModel): GardenShapes {
  const shapes = new Shapes();
  const tub = w * 0.7;
  shapes.stone(block(w * 0.9, tub * 0.12, 0), block(w * 0.8, tub * 0.76, tub * 0.12));
  for (const side of [-1, 1]) for (const way of [0, 1]) shapes.stone(box(w, tub * 0.14, w * 0.14, 0, tub * 0.93, side * w * 0.43).rotateY((way * Math.PI) / 2));
  for (let k = 0; k < 4; k++) shapes.stone(egg([0, tub * 0.5, w * 0.4], w * 0.13, w * 0.13, w * 0.03).rotateY((k * Math.PI) / 2));
  shapes.add('Box hedge', block(w * 0.74, tub * 0.04, tub * 0.86));
  const [from, tall] = [tub * 0.9, h - tub * 0.9];
  // Clipped as a cone, a ball on a ball, or a single ball.
  if (version % 3 === 0) shapes.add('Box hedge', skin([[from, w * 0.34, w * 0.34], [from + tall * 0.12, w * 0.38, w * 0.38], [from + tall * 0.55, w * 0.22, w * 0.22], [from + tall * 0.95, w * 0.05, w * 0.05], [from + tall, w * 0.01, w * 0.01]], { sides: 14, folds: 5, deep: 0.03, from: h }));
  else if (version % 3 === 1) shapes.add('Box hedge', leafy(w * 0.38, tall * 0.34, 1).translate(0, from + tall * 0.33, 0), leafy(w * 0.22, tall * 0.2, 2).translate(0, from + tall * 0.8, 0));
  else shapes.add('Box hedge', leafy(w * 0.44, tall * 0.5, 3).translate(0, from + tall * 0.5, 0));
  return shapes.finish();
}

function hedge({ width: w, height: h, version = 0 }: GardenModel): GardenShapes {
  // Clipped, but by hand: its faces lean and wave by a leaf or two.
  const [along, half] = [Math.max(2, Math.round(w / 0.22)), HEDGE.depth / 2];
  const line = [[-half, 0], [-half * 0.96, h * 0.55], [-half * 0.86, h * 0.95], [-half * 0.6, h], [half * 0.6, h], [half * 0.86, h * 0.95], [half * 0.96, h * 0.55], [half, 0]] as const;
  const [positions, index]: [number[], number[]] = [[], []];
  for (let j = 0; j <= along; j++) {
    const x = (j / along - 0.5) * w;
    // The ends are clipped round a little.
    const end = j === 0 || j === along ? 0.82 : 1;
    line.forEach(([z, y], k) => positions.push(x, y * (1 + 0.035 * Math.sin(j * 2.3 + version + k)) * (end === 1 ? 1 : 0.95), z * end * (1 + 0.06 * Math.sin(j * 1.7 + k * 1.1 + version * 2))));
    if (j > 0) for (let k = 0; k + 1 < line.length; k++) { const a = (j - 1) * line.length + k; index.push(a, a + line.length + 1, a + line.length, a, a + 1, a + line.length + 1); }
  }
  for (const [first, isEnd] of [[0, false], [along * line.length, true]] as const) for (let k = 1; k + 1 < line.length; k++) index.push(...(isEnd ? [first, first + k, first + k + 1] : [first, first + k + 1, first + k]));
  const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index);
  shape.computeVertexNormals();
  return new Shapes().add('Box hedge', shape).finish();
}

/** A path is level, a hair over the grass. It runs along x. */
const path = ({ width, height, design }: GardenModel): GardenShapes =>
  new Shapes().add(design === 'Flags' ? 'Flagstone floor' : 'Gravel', box(width, 0.028, height, 0, -0.006, 0)).finish();

const MAKERS: Record<GardenModel['kind'], (model: GardenModel) => GardenShapes> = {
  Statue: statue, Pillar: pillar, 'Tiered fountain': tieredFountain, 'Basin fountain': basinFountain, 'Bird bath': birdBath, Well: well, Sundial: sundial,
  'Stone bench': bench, Urn: urn, Planter: planter, Hedge: hedge, 'Garden path': path,
  'Flower bed': (model) => flowerBed(new Shapes(), model), 'Knot garden': (model) => knotGarden(new Shapes(), model), 'Rose bush': (model) => roseBush(new Shapes(), model),
  'Rose arbour': (model) => roseArbour(new Shapes(), model), Topiary: (model) => topiary(new Shapes(), model),
};

export const gardenShapes = (model: GardenModel): GardenShapes => MAKERS[model.kind](model);

/** A block as wide as the foot of a garden piece, from there down into the ground. */
export function footingUnder(shapes: GardenShapes, deep: number): THREE.BufferGeometry {
  const position = shapes.get('Carved stone')!.getAttribute('position');
  let [wide, long] = [0, 0];
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0.01) [wide, long] = [Math.max(wide, Math.abs(position.getX(i))), Math.max(long, Math.abs(position.getZ(i)))];
  }
  return new THREE.BoxGeometry(wide * 2, deep, long * 2).translate(0, -deep / 2, 0).toNonIndexed();
}

/** One piece by itself, in a season. If it has water, `userData.blow` makes that flow. */
export function gardenPiece(library: MaterialLibrary, model: GardenModel, season: Season = 'summer'): THREE.Group {
  const parts = new Parts(library);
  let flow: ((seconds: number) => void) | undefined;
  for (const [material, geometry] of gardenShapes(model)) {
    if (material === 'Flowers') parts.addWith(sameOnBothSides(flowerMaterial(season)), geometry);
    else if (material !== 'Water') parts.add(material, geometry);
    else {
      const water = flowing(new THREE.MeshStandardMaterial({ roughness: 0.25 }));
      flow = water.flow;
      parts.addWith(water.material, geometry);
    }
  }
  const group = parts.build(model.kind);
  for (const child of group.children) if (((child as THREE.Mesh).material as THREE.Material).name === 'Water') child.castShadow = false;
  if (flow) group.userData.blow = flow;
  return group;
}
