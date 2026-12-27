// A bell's rope, hanging from the origin: two strands of dull hemp laid round each other, with a striped woollen grip near
// its end, where the ringer's paws go, and a loop below it. Colours are in the corners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';

const HEMP = [0x8d7650, 0x5f4d33] as const;
const WOOL = [0x8a2f2c, 0xd9ccb0] as const;
/** Half the rope's thickness, and how far down the strands go for one turn. */
const RADIUS = metres(0.022);
const TURN = metres(0.35);
const GRIP = { radius: metres(0.045), length: metres(0.9), stripe: metres(0.15) };
const LOOP = metres(0.12);

/** Each face the colour that `shade` gives for its middle. */
function coloured(source: THREE.BufferGeometry, shade: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const geometry = source.toNonIndexed();
  geometry.deleteAttribute('uv');
  const position = geometry.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 3) {
    const [x, y, z] = [position.getX(i) + position.getX(i + 1) + position.getX(i + 2), position.getY(i) + position.getY(i + 1) + position.getY(i + 2), position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)].map((sum) => sum / 3);
    const { r, g, b } = new THREE.Color(shade(x, y, z));
    for (let k = i; k < i + 3; k++) colours.set([r, g, b], k * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  source.dispose();
  return geometry;
}

/** A rope so long, down to the lowest of its loop. */
export function bellRope(length: number): THREE.BufferGeometry {
  const straight = length - LOOP * 2;
  const strand = (x: number, y: number, z: number) => HEMP[Math.abs(Math.floor((Math.atan2(z, x) / Math.PI) + (2 * y) / TURN)) % 2];
  const parts = [
    coloured(new THREE.CylinderGeometry(RADIUS, RADIUS, straight, 6, Math.ceil(straight / (TURN / 6)), true).translate(0, -straight / 2, 0), strand),
    coloured(new THREE.CylinderGeometry(GRIP.radius, GRIP.radius, GRIP.length, 7, 6).translate(0, -straight + GRIP.length / 2, 0), (_, y) => WOOL[Math.floor((y + straight) / GRIP.stripe) % 2]),
    coloured(new THREE.TorusGeometry(LOOP - RADIUS, RADIUS, 5, 12).translate(0, -straight - LOOP, 0), () => HEMP[0]),
  ];
  const rope = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return rope;
}
