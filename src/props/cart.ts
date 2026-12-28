// A handcart with a chest on it, and the earth thrown up round a hole: for the mouse and the dachshund, as the heist opens
// (src/tavern/waiting.ts) and as they get away (src/heist/scenes/). In metres, with a colour at each corner and no picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  loose.deleteAttribute('uv');
  const { r, g, b } = new THREE.Color(colour);
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}
const [WOOD, DARK, IRON] = [0x7a5433, 0x4a301c, 0x3b3b3e];
/** Fresh earth. */
export const EARTH = 0x4b3826;
const box = (wide: number, high: number, deep: number, x: number, y: number, z: number) => new THREE.BoxGeometry(wide, high, deep).translate(x, y, z);


/** An open chest on the floor of a room, in metres, its front towards +z and its lid up behind it (src/heist/ridesIn.ts). */
export const packingChest = (): THREE.BufferGeometry => mergeGeometries([
  tinted(box(0.9, 0.05, 0.68, 0, 0.03, 0), WOOD),
  ...[-0.46, 0.46].map((x) => tinted(box(0.05, 0.5, 0.75, x, 0.25, 0), DARK)), ...[-0.35, 0.35].map((z) => tinted(box(0.9, 0.5, 0.05, 0, 0.25, z), DARK)),
  // Its iron: two bands down its front and its back, and a rim.
  ...[-0.3, 0.3].flatMap((x) => [-0.38, 0.38].map((z) => tinted(box(0.06, 0.5, 0.012, x, 0.25, z), IRON))),
  ...[-0.37, 0.37].map((z) => tinted(box(0.98, 0.03, 0.03, 0, 0.5, z), IRON)), ...[-0.475, 0.475].map((x) => tinted(box(0.03, 0.03, 0.75, x, 0.5, 0), IRON)),
  // A rounded lid, hinged along its back and leant a little past upright.
  tinted(new THREE.CylinderGeometry(0.37, 0.37, 0.96, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.37).rotateX((-105 * Math.PI) / 180).translate(0, 0.51, -0.37), WOOD),
])!;

/** A handcart with an open chest on it, in metres, its shafts towards +z. */
export function handcart(): THREE.BufferGeometry {
  const wheel = (x: number) => [tinted(new THREE.TorusGeometry(0.42, 0.045, 5, 18).rotateY(Math.PI / 2).translate(x, 0.45, 0), DARK), ...[0, 1, 2].map((k) => tinted(box(0.03, 0.8, 0.05, 0, 0, 0).rotateX((k * Math.PI) / 3).translate(x, 0.45, 0), WOOD))];
  return mergeGeometries([
    ...wheel(-0.62), ...wheel(0.62),
    tinted(box(1.08, 0.07, 1.7, 0, 0.55, 0), WOOD), tinted(box(1.3, 0.06, 0.06, 0, 0.45, 0), IRON),
    ...[-0.42, 0.42].map((x) => tinted(box(0.06, 0.06, 1.3, x, 0.55, 1.4), WOOD)),
    // The chest: four sides, a floor, bands, and its lid thrown back.
    ...[-0.46, 0.46].map((x) => tinted(box(0.05, 0.5, 0.7, x, 0.84, -0.2), DARK)), ...[-0.55, 0.15].map((z) => tinted(box(0.94, 0.5, 0.05, 0, 0.84, z), DARK)),
    ...[-0.3, 0.3].map((x) => tinted(box(0.06, 0.52, 0.76, x, 0.84, -0.2), IRON)),
    tinted(new THREE.CylinderGeometry(0.36, 0.36, 0.94, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-1.9).translate(0, 1.18, -0.78), DARK),
  ])!;
}

/** The earth round a hole that somebody has come up by: a low ring of clods, dark in the middle. */
export function earthHole(): THREE.BufferGeometry {
  const clods = Array.from({ length: 22 }, (_, i) => {
    const [round, size] = [(i / 22) * 2 * Math.PI, 0.17 + 0.1 * Math.abs(Math.sin(i * 2.7))];
    const far = 0.55 + 0.09 * Math.sin(i * 4.3);
    return tinted(new THREE.DodecahedronGeometry(size).rotateY(i * 1.7).rotateX(i).scale(1.15, 0.8, 1.15).translate(Math.sin(round) * far, 0.03, Math.cos(round) * far), i % 3 ? EARTH : 0x5d4630);
  });
  return mergeGeometries([...clods, tinted(new THREE.CircleGeometry(0.56, 18).rotateX(-Math.PI / 2).translate(0, 0.04, 0), 0x0b0705)])!;
}
