// What a great spit has besides its cogs (docs/MACHINES.md): the fan in the flue, the lever, the spit with what is on it, the
// dumb waiter's shaft and tray, and a small bell. Each about its own middle, its axle along z, in grid units but for `M`.
import * as THREE from 'three';
import { metres } from '../scale';
import { joined, METAL, teethOf, tinted } from './machineParts';
import { wheel } from './lockWorks';
import { box } from './parts';

const COPPER = [0xb4653a, 0xcf8558] as const;
const CHEESE = { rind: 0xc4731a, paste: 0xf0b030, hole: 0xa9680f } as const;
const SOOT = 0x15100d;
/** Shapes are written in metres, and brought to the castle's scale. */
const M = metres(1);
const sized = (parts: THREE.BufferGeometry[]) => joined(parts).scale(M, M, M);

/** The round opening in the chimney breast that the fan turns in: dark within, with a ring of stone round it. */
export const fanEye = (size: number): THREE.BufferGeometry => joined([
  tinted(new THREE.CircleGeometry(size * 0.86, 28).translate(0, 0, 0.004), SOOT),
  tinted(new THREE.RingGeometry(size * 0.84, size * 0.99, 28).translate(0, 0, 0.007), METAL.stone),
]);
/** Eight leaves that lean, in a rim whose teeth meet a cog's at `size`. */
export function fan(size: number): THREE.BufferGeometry {
  const teeth = teethOf(size);
  const outline = Array.from({ length: teeth * 4 }, (_, k) => {
    const [angle, far] = [((k + (k % 4 === 0 ? 0.25 : k % 4 === 1 ? -0.25 : 0) - 0.5) / (teeth * 4)) * 2 * Math.PI, k % 4 < 2 ? size * (1 + 2 / teeth) : size * (1 - 2.1 / teeth)];
    return new THREE.Vector2(Math.cos(angle) * far, Math.sin(angle) * far);
  });
  const rim = new THREE.Shape(outline);
  rim.holes.push(new THREE.Path().absarc(0, 0, size * 0.86, 0, Math.PI * 2, true) as THREE.Path);
  const thick = metres(0.04);
  const leaf = new THREE.Shape(([[0.13, -0.05], [0.87, -0.25], [0.87, 0.2], [0.13, 0.06]] as const).map(([x, y]) => new THREE.Vector2(x * size, y * size)));
  return joined([
    tinted(new THREE.ExtrudeGeometry(rim, { depth: thick, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, metres(0.03)), METAL.brass),
    ...Array.from({ length: 8 }, (_, k) => tinted(new THREE.ExtrudeGeometry(leaf, { depth: metres(0.01), bevelEnabled: false }).rotateX(0.5).translate(0, 0, metres(0.05)).rotateZ((k / 8) * Math.PI * 2), COPPER[k % 2])),
    tinted(new THREE.SphereGeometry(size * 0.17, 14, 8).scale(1, 1, 0.8).translate(0, 0, metres(0.07)), METAL.brass),
  ]);
}

/** A lever with a red knob, standing up from its pin, which is along x. */
export const lever = (long: number): THREE.BufferGeometry => sized([
  tinted(box(0.05, long / M, 0.04, 0, long / M / 2, 0), METAL.iron),
  tinted(new THREE.SphereGeometry(0.075, 12, 8).translate(0, long / M, 0), 0xb3261e),
  tinted(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12).rotateZ(Math.PI / 2), METAL.brass),
]);
/** What it is pinned to: a plate on the wall, with a cheek to each side of it. */
export const leverBracket = (): THREE.BufferGeometry => sized([
  tinted(box(0.24, 0.34, 0.025, 0, 0, 0.0125), METAL.iron),
  ...[-0.07, 0.07].map((x) => tinted(box(0.025, 0.16, 0.12, x, 0, 0.06), METAL.steel)),
]);

/** The spit, along x, with a crown wheel at its right end. */
export function spitRod(long: number): THREE.BufferGeometry {
  const half = long / M / 2;
  return sized([
    tinted(new THREE.CylinderGeometry(0.024, 0.024, half * 2 + 0.2, 8).rotateZ(Math.PI / 2), METAL.steel),
    tinted(wheel(12, 0.13, 0.05).rotateY(Math.PI / 2).translate(half - 0.02, 0, 0), METAL.brass),
  ]);
}
/** The wedge on the spit is as long as Mouse is wide: this much of it goes in a paw. */
export const IN_A_PAW = 0.6;
/** And all it is for: one small wedge of cheese. */
export function cheeseWedge(): THREE.BufferGeometry {
  const wedge = new THREE.Shape([new THREE.Vector2(-0.23, -0.11), new THREE.Vector2(0.2, -0.11), new THREE.Vector2(0.2, 0.16)]);
  const holes = [[-0.08, -0.055, 0.03], [0.03, -0.02, 0.042], [0.13, 0.065, 0.032], [0.12, -0.06, 0.026], [-0.01, -0.078, 0.019]] as const;
  return sized([
    tinted(new THREE.ExtrudeGeometry(wedge, { depth: 0.19, bevelEnabled: false }).translate(0, 0, -0.095), CHEESE.paste),
    tinted(box(0.025, 0.285, 0.205, 0.21, 0.025, 0), CHEESE.rind),
    ...holes.flatMap(([x, y, r]) => [1, -1].map((side) => tinted(new THREE.CircleGeometry(r, 12).rotateY(side > 0 ? 0 : Math.PI).translate(x, y, side * 0.0965), CHEESE.hole))),
  ]);
}

export interface Shaft { readonly wide: number; readonly deep: number; readonly high: number; readonly low: number }
/** The waiter's shaft from the floor up, its back `back` behind its middle: posts, rails, and a boarded foot. All in metres. */
export function waiterShaft({ wide, deep, high, low }: Shaft, back: number, isOpenAbove: boolean): THREE.BufferGeometry {
  const [thick, half] = [0.09, wide / 2 - 0.045];
  const [near, far] = [thick / 2 - back, deep - back - thick / 2];
  const rails = [low - 0.13, ...(isOpenAbove ? [high] : [high * 0.6, high - thick / 2])];
  return sized([
    ...[-half, half].flatMap((x) => [near, far].map((z) => tinted(box(thick, high, thick, x, high / 2, z), METAL.oak))),
    ...rails.flatMap((y) => [tinted(box(wide, thick, thick, 0, y, far), METAL.oak), ...[-half, half].map((x) => tinted(box(thick, thick, far - near, x, y, (near + far) / 2), METAL.oak))]),
    ...[-1, 0, 1].map((k) => tinted(box((wide - thick * 2) / 3 - 0.01, low - 0.2, 0.03, (k * (wide - thick * 2)) / 3, (low - 0.2) / 2 + 0.02, far), 0x5d4028)),
  ]);
}
/** The tray in its frame, its floor at 0, with a silver plate. */
export const waiterTray = (wide: number): THREE.BufferGeometry => sized([
  tinted(box(wide, 0.05, 0.62), 0x553a24),
  ...[-1, 1].map((side) => tinted(box(0.045, 0.85, 0.05, side * (wide / 2 - 0.02), 0.42, 0), 0x553a24)),
  tinted(box(wide, 0.05, 0.07, 0, 0.86, 0), 0x553a24),
  tinted(new THREE.CylinderGeometry(0.31, 0.27, 0.03, 22).translate(0, 0.045, 0.03), METAL.steel),
]);
/** Its cover, from where the tray's floor is: a tall one, for one never knows what is for dinner. */
export const waiterCover = (): THREE.BufferGeometry => sized([
  tinted(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.37, 0.66, 0.34).translate(0, 0.06, 0), 0xc9d0d8),
  tinted(new THREE.TorusGeometry(1, 0.045, 5, 28).rotateX(Math.PI / 2).scale(0.37, 0.4, 0.34).translate(0, 0.065, 0), METAL.brass),
  tinted(new THREE.SphereGeometry(0.045, 10, 6).translate(0, 0.755, 0), METAL.brass),
]);

/** A ledge before the waiter in the hall, `front` out from its middle, laid for one: a plate, a knife and a fork, and a mug. In metres. */
export const laidForOne = ({ wide, low, front }: { readonly wide: number; readonly low: number; readonly front: number }): THREE.BufferGeometry => {
  const [top, middle] = [low - 0.03, front + 0.1];
  const cutlery = (x: number, tip: number) => [tinted(box(0.014, 0.008, 0.1, x, top + 0.004, middle + 0.045), METAL.oak), tinted(box(tip, 0.006, 0.09, x, top + 0.004, middle - 0.05), METAL.steel)];
  return sized([
    tinted(box(wide, 0.035, 0.24, 0, top - 0.0175, front + 0.1), METAL.oak),
    ...[-1, 1].map((side) => tinted(box(0.05, 0.12, 0.12, side * (wide / 2 - 0.12), top - 0.09, front + 0.05), 0x5d4028)),
    // Red rims, for it is small, and is to be seen across a hall.
    tinted(new THREE.CylinderGeometry(0.105, 0.07, 0.016, 22).translate(0, top + 0.01, middle), 0xb3261e),
    tinted(new THREE.CylinderGeometry(0.088, 0.088, 0.004, 22).translate(0, top + 0.02, middle), 0xf4efe2),
    ...cutlery(0.15, 0.018), ...cutlery(-0.15, 0.028),
    tinted(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 14).translate(0.29, top + 0.06, middle - 0.02), METAL.steel),
    tinted(new THREE.TorusGeometry(0.032, 0.008, 5, 12).translate(0.345, top + 0.06, middle - 0.02), METAL.steel),
  ]);
};

/** A small bell hung from the origin. */
export const hungBell = (radius: number): THREE.BufferGeometry => joined([
  tinted(new THREE.LatheGeometry(([[0, 0], [0.3, -0.03], [0.5, -0.25], [0.6, -0.8], [0.72, -1.2], [1, -1.6], [0.94, -1.62], [0.6, -1.1], [0, -0.3]] as const).map(([r, y]) => new THREE.Vector2(r * radius, (y - 0.3) * radius)), 16), METAL.brass),
  tinted(new THREE.SphereGeometry(radius * 0.2, 8, 6).translate(0, -radius * 1.95, 0), METAL.iron),
  tinted(new THREE.TorusGeometry(radius * 0.18, radius * 0.06, 5, 10).translate(0, -radius * 0.15, 0), METAL.iron),
]);
/** The iron arm it hangs by, from the wall `out` behind. */
export const bellArm = (out: number): THREE.BufferGeometry => joined([
  tinted(box(metres(0.045), metres(0.045), out, 0, metres(0.02), -out / 2), METAL.iron),
  tinted(box(metres(0.1), metres(0.22), metres(0.03), 0, metres(0.02), -out + metres(0.015)), METAL.iron),
]);
