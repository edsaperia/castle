import * as THREE from 'three';
import { bannerCloth } from '../materials/heraldry';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { landscapePicture, portraitPicture } from '../materials/pictures';
import { metres } from '../scale';
import { archHeightAt, pictureFace, pointedArch, slab } from './arches';
import type { Contact } from './contactShadow';
import { at, ball, bar, box, Parts, post, turned } from './parts';

export interface PaintingSize {
  /** Overall, with the frame. */
  width: number;
  height: number;
  depth: number;
  subject: 'landscape' | 'portrait';
  seed: number;
}

/** A picture in a gilded frame. Its back is at z = 0, for the wall, and its foot at height 0. */
export function painting(library: MaterialLibrary, options: Partial<PaintingSize> = {}): THREE.Group {
  const { subject = 'landscape', seed = library.seed } = options;
  const { width, height, depth } = {
    ...(subject === 'landscape' ? { width: metres(1.3), height: metres(1) } : { width: metres(0.8), height: metres(1) }),
    depth: metres(0.08),
    ...options,
  };
  const parts = new Parts(library);
  const border = Math.min(width, height) * 0.12;
  // The frame's section, from its outer edge at the wall to the picture: how far in, and how far out from the wall.
  const section: readonly (readonly [number, number])[] = [
    [0, 0], [0, 0.55], [0.06, 0.62], [0.12, 0.6], [0.2, 0.9], [0.3, 1], [0.42, 0.92], [0.62, 0.5], [0.72, 0.46], [0.78, 0.56], [0.86, 0.56], [0.92, 0.4], [1, 0.3],
  ];
  const corner = (k: number, inset: number, z: number) => {
    const [x, y] = [width / 2 - inset * border, height / 2 - inset * border];
    return at([-x, x, x, -x][k % 4], height / 2 + [-y, -y, y, y][k % 4], z * depth);
  };
  const points: THREE.Vector3[] = [];
  for (let s = 0; s < section.length - 1; s++) {
    for (let k = 0; k < 4; k++) {
      const [a, b] = [corner(k, ...section[s]), corner(k + 1, ...section[s])];
      const [c, d] = [corner(k + 1, ...section[s + 1]), corner(k, ...section[s + 1])];
      points.push(a, b, c, a, c, d);
    }
  }
  const frame = new THREE.BufferGeometry().setFromPoints(points);
  frame.computeVertexNormals();
  parts.add('Gilding', frame);
  const [innerWidth, innerHeight] = [width - border * 2, height - border * 2];
  const surface = (subject === 'landscape' ? landscapePicture : portraitPicture)(seed, innerWidth / innerHeight);
  parts.addWith(surfaceMaterial(surface), new THREE.PlaneGeometry(innerWidth, innerHeight).translate(0, height / 2, depth * 0.3));
  const group = parts.build(subject === 'landscape' ? 'Landscape painting' : 'Portrait painting');
  group.userData.contact = { on: 'wall', width, height, middle: [0, height / 2], spread: depth * 1.6 } satisfies Contact;
  return group;
}

export interface BannerSize {
  /** Across the pole, with its knobs. */
  width: number;
  /** From the top of the knobs to the points of the cloth. */
  height: number;
  /** How far it stands out from the wall. */
  depth: number;
  seed: number;
}

/** Painted cloth with two points, hung from a pole. Its back is at z = 0, for the wall, and its points at height 0. */
export function banner(library: MaterialLibrary, {
  width = metres(1), height = metres(2.1), depth = metres(0.16), seed = library.seed,
}: Partial<BannerSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const knob = Math.min(width * 0.035, depth * 0.4);
  const poleY = height - knob;
  const poleZ = depth / 2;
  parts.add('Rough timber', new THREE.CylinderGeometry(knob * 0.55, knob * 0.55, width - knob * 2, 10),
    new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, poleY, poleZ));
  // Knobs with an upright axis, so that they reach exactly to the ends and the top.
  for (const side of [-1, 1]) parts.add('Gilding', new THREE.SphereGeometry(knob, 12, 8).translate(side * (width / 2 - knob), poleY, poleZ));
  for (const side of [-1, 1]) parts.add('Wrought iron', box(knob * 0.5, knob * 0.5, poleZ, side * width * 0.42, poleY, poleZ / 2));
  const clothWidth = width - knob * 5;
  const cloth = new THREE.PlaneGeometry(1, 1, 24, 36);
  const position = cloth.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [position.getX(i) * 2, position.getY(i) + 0.5];
    // The lower edge has two points, and the folds deepen towards it.
    const bottom = height * 0.13 * (1 - Math.abs(Math.abs(u) - 0.5) * 2);
    const fold = Math.sin(u * 7 + 0.6 + v) * 0.6 + Math.sin(u * 3.1 - v * 4) * 0.4;
    position.setXYZ(i, u * clothWidth / 2, height * 0.13 - bottom + v * (poleY - height * 0.13 + bottom), poleZ + knob * 0.6 * (v ** 4) + fold * (depth / 2 - knob) * 0.8 * (1 - v));
  }
  cloth.computeVertexNormals();
  const material = surfaceMaterial(bannerCloth(seed));
  material.side = THREE.DoubleSide;
  parts.addWith(material, cloth);
  const group = parts.build('Banner');
  // To the middle of its two points.
  const tall = poleY - height * 0.065;
  group.userData.contact = { on: 'wall', width: clothWidth, height: tall, middle: [0, poleY - tall / 2], spread: depth * 0.9 } satisfies Contact;
  return group;
}

export interface DoorSize {
  /** Overall, with its stone surround. */
  width: number;
  height: number;
  depth: number;
}

/** A pointed door of oak planks with iron straps, in a stone surround. Its back is at z = 0 and it stands on height 0. */
export function woodenDoor(library: MaterialLibrary, {
  width = metres(1.5), height = metres(2.7), depth = metres(0.3),
}: Partial<DoorSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const surround = width * 0.13;
  // The surround stands on the ground: it has no sill.
  const arch = (inset: number) => pointedArch(width - inset * 2, height - inset);
  const ring = (outerInset: number, innerInset: number, thick: number) => {
    const [outer, inner] = [arch(outerInset), arch(innerInset)];
    // Out along one side and back along the other, leaving the doorway open.
    parts.add('Carved stone', slab([...outer.slice(1), outer[0], inner[0], ...inner.slice(1).reverse()], thick));
  };
  ring(0, surround * 0.5, depth);
  ring(surround * 0.5, surround, depth * 0.75);

  const [leafWidth, leafHeight] = [width - surround * 2, height - surround];
  const planks = Math.max(3, Math.round(leafWidth / metres(0.19)));
  const plank = leafWidth / planks;
  const [leafZ, thick] = [depth * 0.2, depth * 0.2];
  const gap = plank * 0.03;
  for (let k = 0; k < planks; k++) {
    const left = -leafWidth / 2 + k * plank + gap;
    const right = left + plank - gap * 2;
    const top = Array.from({ length: 7 }, (_, j) => {
      const x = right + ((left - right) * j) / 6;
      return new THREE.Vector2(x, archHeightAt(x, leafWidth, leafHeight));
    });
    const outline = [new THREE.Vector2(left, 0), new THREE.Vector2(right, 0), ...top];
    // Each plank is cut from its own stretch of timber.
    const shift = k * 0.37;
    const board = slab(outline, thick * (0.88 + 0.12 * ((k * 5) % 3) / 2)).translate(shift, 0, leafZ);
    parts.add('Rough timber', board, new THREE.Matrix4().makeTranslation(-shift, 0, 0));
  }
  // A dark back, so that no light comes through between the planks.
  parts.add('Wrought iron', pictureFace(pointedArch(leafWidth, leafHeight), leafZ + thick * 0.4));
  const face = leafZ + thick;
  const strapHeight = metres(0.07);
  for (const y of [leafHeight * 0.14, leafHeight * 0.58]) {
    parts.add('Wrought iron', box(leafWidth * 0.86, strapHeight, metres(0.014), -leafWidth * 0.07, y, face));
    const end = leafWidth * 0.36;
    parts.add('Wrought iron', new THREE.CylinderGeometry(strapHeight * 0.95, strapHeight * 0.95, metres(0.014), 4).rotateX(Math.PI / 2).translate(end, y, face));
    for (let k = 0; k < planks; k++) {
      const x = -leafWidth / 2 + (k + 0.5) * plank;
      if (x < end + strapHeight) parts.add('Wrought iron', ball(metres(0.014), x, y, face + metres(0.007)));
    }
  }
  const [ringX, ringY, ringSize] = [leafWidth * 0.36, leafHeight * 0.4, metres(0.06)];
  parts.add('Wrought iron', new THREE.CylinderGeometry(metres(0.035), metres(0.035), metres(0.012), 12).rotateX(Math.PI / 2).translate(ringX, ringY, face));
  parts.add('Wrought iron', new THREE.TorusGeometry(ringSize, metres(0.009), 6, 20).translate(ringX, ringY - ringSize, face + metres(0.016)));
  return parts.build('Wooden door');
}

export interface LecternSize {
  height: number;
  width: number;
  depth: number;
}

const PARCHMENT = new THREE.MeshStandardMaterial({ color: 0xe6d6ae, roughness: 1, name: 'Parchment' });

/** A sloping oak reading desk on a turned post, with an open book. It stands on height 0 and faces +z. */
export function lectern(library: MaterialLibrary, {
  height = metres(1.3), width = metres(0.62), depth = metres(0.5),
}: Partial<LecternSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const base = height * 0.045;
  parts.add('Rough timber', box(width * 0.8, base, depth * 0.8, 0, base / 2));
  parts.add('Rough timber', box(width * 0.55, base, depth * 0.55, 0, base * 1.5));
  const r = width * 0.075;
  const [postFoot, postTop] = [base * 2, height * 0.78];
  const long = postTop - postFoot;
  parts.add('Rough timber', turned([
    [r * 1.7, 0], [r * 1.7, 0.05], [r, 0.09], [r * 0.85, 0.3], [r * 1.5, 0.45], [r * 1.5, 0.5], [r * 0.85, 0.62], [r, 0.9], [r * 1.7, 1],
  ].map(([radius, h]) => [radius, h * long] as const), 0, postFoot));

  // The desk is built flat, tilted towards the reader, then moved so that it fits the size asked for.
  const thick = height * 0.022;
  const slope = 0.5;
  const long2 = (depth - thick * Math.sin(slope) * 2) / Math.cos(slope);
  const desk: [THREE.BufferGeometry, 'timber' | 'parchment' | 'gilding'][] = [
    [box(width, thick, long2, 0, thick / 2), 'timber'],
    [box(width, thick * 1.4, thick, 0, thick * 1.4 / 2 + thick * 0.4, long2 / 2 - thick / 2), 'timber'],
  ];
  const page = width * 0.36;
  for (const side of [-1, 1]) {
    // Each page rises from the spine and falls to its edge.
    const leaf = new THREE.BoxGeometry(page, thick * 0.9, long2 * 0.62, 8, 1, 1);
    const position = leaf.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) / page + 0.5;
      if (position.getY(i) > 0) position.setY(i, thick * (0.2 + 0.7 * Math.sin(Math.min(1, u * 1.5 + 0.12) * Math.PI * 0.72)));
    }
    if (side < 0) leaf.rotateY(Math.PI);
    leaf.computeVertexNormals();
    desk.push([leaf.translate(side * page / 2, thick * 1.5, 0), 'parchment']);
  }
  desk.push([box(width * 0.02, thick * 0.3, long2 * 0.7, 0, thick * 1.5), 'gilding']);
  const pieces = desk.map(([geometry, kind]) => [geometry.rotateX(slope), kind] as const);
  const bounds = new THREE.Box3();
  for (const [geometry] of pieces) {
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox!);
  }
  const fit = depth / (bounds.max.z - bounds.min.z);
  for (const [geometry, kind] of pieces) {
    geometry.translate(0, height - bounds.max.y, -(bounds.max.z + bounds.min.z) / 2).scale(1, 1, fit);
    if (kind === 'parchment') parts.addWith(PARCHMENT, geometry);
    else parts.add(kind === 'timber' ? 'Rough timber' : 'Gilding', geometry);
  }
  // A bracket between the post and the desk.
  parts.add('Rough timber', post(r * 1.3, height * 0.1, 0, postTop - height * 0.02));
  parts.add('Rough timber', bar([at(0, postTop * 0.8, 0), at(0, postTop * 0.92, depth * 0.12), at(0, postTop * 0.98, depth * 0.2)], r * 0.5));
  return parts.build('Lectern');
}
