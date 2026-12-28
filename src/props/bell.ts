// A bell of cast bronze, about the middle of its height: the tower's, that the clock strikes, and the small one of the shot.
// Turned with a flared lip, bands round its shoulder, waist and rim, and a crown of loops that it hangs by. It is darker in
// its grooves, under its bands and inside. Colours are in the corners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const [BRONZE, WORN, DARK, INSIDE, IRON] = [0xb9853c, 0xe3b660, 0x6d4d2a, 0x5c4327, 0x3a3a40].map((colour) => new THREE.Color(colour));

/** From its crown down the outside and up the inside, as shares of its radius: how far out, how high, and of what colour. */
const LINE: readonly (readonly [out: number, up: number, colour: THREE.Color])[] = [
  [0, 0.86, BRONZE], [0.3, 0.85, BRONZE], [0.42, 0.79, WORN], [0.5, 0.68, BRONZE],
  // Two rings round its shoulder, a groove between them.
  [0.525, 0.6, DARK], [0.565, 0.585, WORN], [0.565, 0.55, WORN], [0.54, 0.535, DARK], [0.54, 0.51, DARK], [0.575, 0.495, WORN], [0.575, 0.465, WORN], [0.55, 0.45, DARK],
  [0.575, 0.2, BRONZE], [0.6, -0.05, BRONZE], [0.645, -0.32, BRONZE],
  // One round its waist.
  [0.665, -0.4, DARK], [0.7, -0.415, WORN], [0.71, -0.455, WORN], [0.69, -0.47, DARK],
  [0.76, -0.64, BRONZE], [0.85, -0.76, BRONZE],
  // The bow that the clapper strikes, and the lip.
  [0.9, -0.79, DARK], [0.955, -0.81, WORN], [1, -0.87, WORN], [1, -0.905, WORN], [0.95, -0.92, BRONZE],
  [0.86, -0.86, INSIDE], [0.66, -0.5, INSIDE], [0.52, 0, INSIDE], [0.46, 0.5, INSIDE], [0, 0.68, INSIDE],
];
const ROUND = 28;

function coloured(source: THREE.BufferGeometry, colourOf: (i: number) => THREE.Color): THREE.BufferGeometry {
  const colours = new Float32Array(source.getAttribute('position').count * 3);
  for (let i = 0; i < colours.length / 3; i++) colourOf(i).toArray(colours, i * 3);
  source.deleteAttribute('uv');
  source.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return source;
}

export function bell(radius: number): THREE.BufferGeometry {
  // The lathe has the points of one line after another, from the bottom of the list as it is given; upwards, its faces look out.
  const line = [...LINE].reverse();
  const cast = coloured(new THREE.LatheGeometry(line.map(([out, up]) => new THREE.Vector2(out * radius, up * radius)), ROUND), (i) => line[i % line.length][2]);
  const plain = (geometry: THREE.BufferGeometry, colour: THREE.Color) => coloured(geometry, () => colour);
  const parts = [
    cast,
    // The crown it hangs by, up to its beam.
    ...[0, 1].map((k) => plain(new THREE.TorusGeometry(radius * 0.17, radius * 0.045, 7, 14).scale(1, 0.75, 1).rotateY((k * Math.PI) / 2).translate(0, radius * 0.93, 0), WORN)),
    // Its clapper.
    plain(new THREE.CylinderGeometry(radius * 0.03, radius * 0.04, radius * 1.45, 6).translate(0, -radius * 0.1, 0), IRON),
    plain(new THREE.SphereGeometry(radius * 0.14, 12, 8).translate(0, -radius * 0.84, 0), IRON),
    plain(new THREE.CylinderGeometry(radius * 0.05, radius * 0.035, radius * 0.2, 7).translate(0, -radius * 1.03, 0), IRON),
  ];
  const own = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return own;
}
