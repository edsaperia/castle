// The chair that the bat sits astride at the table, its back before him (Ed, 2026-12-28: "maybe with the chair backwards leaning
// on the chair back?"). Plain oak, with a ladder back, in metres: it faces away from the table, so its back is towards -z. The
// clip *astride* (art/storybook/bat_moves.py) is made to it: how high its seat is, and where its top rail is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CHAIR = { seat: 0.455, rail: 0.858, back: -0.262 } as const;
/** Where the bat's hips are on it, which it goes with as he tips it up: that far over the floor, and behind its middle. */
export const SAT_ON = { up: CHAIR.seat + 0.095, behind: 0.02 } as const;
const [OAK, WORN, DARK] = [0x7a5230, 0x93683f, 0x5c3b22];

/** One bar from a place to another, `wide` across and `thick` through. */
function bar([x, y, z]: readonly number[], [tx, ty, tz]: readonly number[], wide: number, thick: number, colour: number): THREE.BufferGeometry {
  const [from, to] = [new THREE.Vector3(x, y, z), new THREE.Vector3(tx, ty, tz)];
  const along = to.clone().sub(from);
  const shape = new THREE.BoxGeometry(wide, along.length(), thick).toNonIndexed();
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
  shape.translate(...from.add(to).multiplyScalar(0.5).toArray());
  const { r, g, b } = new THREE.Color(colour);
  const count = shape.getAttribute('position').count;
  shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  shape.deleteAttribute('uv');
  return shape;
}

/** All of it as one shape, about the place on the floor that its middle is over. */
export function chairShape(): THREE.BufferGeometry {
  const { seat, rail, back } = CHAIR;
  const [half, front] = [0.17, 0.17];
  const parts = [
    bar([0, seat - 0.032, (back + front) / 2 + 0.012], [0, seat, (back + front) / 2 + 0.012], 2 * half + 0.05, front - back + 0.02, WORN),
    // Its top rail is worn by sleeves, and the two under it are not.
    bar([0, rail - 0.062, back], [0, rail, back], 2 * half + 0.09, 0.026, WORN),
    ...[0.565, 0.685].map((up) => bar([0, up, back + 0.004], [0, up + 0.036, back + 0.004], 2 * half, 0.016, OAK)),
    bar([-half, 0.16, back], [half, 0.16, back], 0.022, 0.022, DARK),
  ];
  for (const side of [-1, 1]) {
    parts.push(bar([side * half, 0, back - 0.012], [side * half, rail - 0.01, back], 0.034, 0.034, OAK), bar([side * (half + 0.008), 0, front + 0.012], [side * half, seat - 0.02, front], 0.034, 0.034, OAK), bar([side * half, 0.21, back], [side * half, 0.21, front], 0.022, 0.022, DARK));
  }
  const whole = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return whole;
}
