// The shapes of the parts of machines (docs/MACHINES.md), shared by all of them: cogs, drums, pulleys, weights, shafts, a
// pendulum, and a clock's face and hands. Each about its own middle, its axle along z, in grid units. Colours are in the corners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';
import { wheel } from './lockWorks';
import { box } from './parts';

export const METAL = { iron: 0x4a4a50, steel: 0x8b929c, brass: 0xc79a45, lead: 0x6d7078, oak: 0x6b4a2e, hemp: 0x9a8258, stone: 0xb9b0a0, enamel: 0xf1e8d2, ink: 0x1f1c22, gilt: 0xd8a848, night: 0x1d2c55 } as const;

export function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position') loose.deleteAttribute(name);
  loose.computeVertexNormals();
  const { r, g, b } = new THREE.Color(colour);
  const { count } = loose.getAttribute('position');
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3] * (0.93 + 0.14 * ((Math.floor(i / 18) * 37) % 11) / 10)), 3));
  return loose;
}
export function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}
const round = (radius: number, long: number, sides = 14) => new THREE.CylinderGeometry(radius, radius, long, sides).rotateX(Math.PI / 2);

/** Teeth for each grid unit of a wheel's size: any two then have teeth as large as each other's. */
export const TEETH = 190;
export const teethOf = (size: number): number => Math.max(8, Math.round(size * TEETH));

/** A toothed wheel that meets another at `size` from its middle, with a tooth to the right, its back at 0. Of the machines’ and of Mouse’s clockwork. */
export const toothed = (size: number, teeth: number, thick: number): THREE.BufferGeometry => wheel(teeth, size / (1 - (Math.PI * 0.65) / teeth), thick).rotateZ(-Math.PI / (4 * teeth));

/** A cog that meets another at `size` from its middle, with a tooth to the right, on an axle `axle` long. */
export function cog(size: number, colour: number, axle = 0): THREE.BufferGeometry {
  const thick = metres(0.035);
  const own = toothed(size, teethOf(size), thick).translate(0, 0, -thick / 2);
  return joined([tinted(own, colour), tinted(round(size * 0.16, thick * 2.2), METAL.iron), ...(axle ? [tinted(round(metres(0.018), axle, 8), METAL.steel)] : [])]);
}
/** What a cog's turn has to be for its teeth to stand in the gaps of another that is turned `turn`; the way to it is `towards`, in radians. */
export const meshedTurn = (size: number, turn: number, own: number, towards: number): number => towards + Math.PI - (Math.PI - teethOf(size) * (towards - turn)) / teethOf(own);

/** A drum with rope round it. */
export const drum = (radius: number, long: number): THREE.BufferGeometry => joined([
  tinted(round(radius * 0.92, long, 18), METAL.oak),
  ...Array.from({ length: 7 }, (_, k) => tinted(new THREE.TorusGeometry(radius, metres(0.013), 5, 20).translate(0, 0, ((k - 3) / 8) * long), METAL.hemp)),
  ...[-1, 1].map((side) => tinted(round(radius * 1.2, metres(0.02), 18).translate(0, 0, (side * long) / 2), METAL.iron)),
]);

/** A pulley with a groove, in a fork that hangs from above. */
export const pulley = (radius: number): THREE.BufferGeometry => joined([-1, 1].map((side) => tinted(new THREE.CylinderGeometry(side > 0 ? radius : radius * 0.82, side > 0 ? radius * 0.82 : radius, metres(0.03), 16).rotateX(Math.PI / 2).translate(0, 0, side * metres(0.015)), METAL.oak)));
export const pulleyFork = (radius: number, out: number): THREE.BufferGeometry => joined([
  ...[-1, 1].map((side) => tinted(box(metres(0.03), radius + metres(0.12), metres(0.015), 0, (radius + metres(0.12)) / 2, side * metres(0.045)), METAL.iron)),
  tinted(box(metres(0.05), metres(0.05), out + metres(0.06), 0, radius + metres(0.12), -out / 2 + metres(0.03)), METAL.iron),
]);

/** A weight of stacked lead, hung from the origin. */
export const weight = (radius: number): THREE.BufferGeometry => joined([
  tinted(new THREE.TorusGeometry(radius * 0.35, metres(0.014), 5, 12).translate(0, -radius * 0.35, 0), METAL.iron),
  ...[0, 1, 2].map((k) => tinted(new THREE.CylinderGeometry(radius * (0.86 + 0.05 * k), radius * (0.92 + 0.05 * k), radius * 0.92, 12).translate(0, -radius * (1.15 + 0.96 * k), 0), METAL.lead)),
]);
/** A length of rope down from the origin, 1 long, to be stretched. */
export const rope = (): THREE.BufferGeometry => tinted(new THREE.CylinderGeometry(metres(0.016), metres(0.016), 1, 6).translate(0, -0.5, 0), METAL.hemp);

/** A pendulum hung from the origin, so long to the middle of its bob. */
export const pendulum = (long: number): THREE.BufferGeometry => joined([
  // The pin it hangs by, out from the wall.
  tinted(round(metres(0.03), metres(0.22), 8), METAL.iron), tinted(box(metres(0.12), metres(0.16), metres(0.03), 0, 0, -metres(0.085)), METAL.iron),
  tinted(box(metres(0.035), long, metres(0.02), 0, -long / 2, 0), METAL.oak),
  tinted(new THREE.SphereGeometry(metres(0.17), 18, 10).scale(1, 1, 0.3).translate(0, -long, 0), METAL.brass),
]);

/** An iron shelf, its top at 0 and its back towards -z, on two brackets from the wall `off` behind it. */
export const clockShelf = (wide: number, deep: number, off: number): THREE.BufferGeometry => {
  const [thick, back] = [metres(0.04), -deep / 2 - off];
  return joined([
    tinted(box(wide, metres(0.012), deep, 0, -metres(0.006), 0), METAL.iron),
    tinted(box(wide, thick, metres(0.03), 0, -thick / 2 - metres(0.012), deep / 2 - metres(0.015)), METAL.iron),
    ...[-1, 1].flatMap((side) => {
      const x = side * (wide / 2 - thick);
      const [long, high] = [deep + off, metres(0.34)];
      const brace = box(thick, thick * 0.8, Math.hypot(long, high) * 0.96, 0, 0, 0).rotateX(-Math.atan2(high, long)).translate(x, -high / 2 - thick, back + long / 2);
      return [tinted(box(thick, thick, long, x, -thick / 2 - metres(0.012), back + long / 2), METAL.iron), tinted(box(thick, high + thick * 2, thick, x, -high / 2 - thick, back + thick / 2), METAL.iron), tinted(brace, METAL.iron)];
    }),
  ]);
};

/** A shaft so long, with a small bevelled cog at each end. It is square, so that one sees it turn. */
export const shaft = (long: number): THREE.BufferGeometry => joined([
  tinted(box(metres(0.045), metres(0.045), long), METAL.iron),
  ...[-1, 1].map((side) => tinted(new THREE.CylinderGeometry(metres(0.06), metres(0.11), metres(0.05), 12).rotateX((side * Math.PI) / 2).translate(0, 0, side * (long / 2 - metres(0.03))), METAL.brass)),
]);

/** A clock's face, its back on the wall at 0 and its front towards z: a ring of stone, cream enamel, and the hours as strokes. One for stars is the same, with a plate of them in its middle. */
export function clockDial(radius: number, isStars = false): THREE.BufferGeometry {
  const front = metres(0.1);
  const stroke = (angle: number, wide: number, from: number, to: number, aside = 0) => tinted(box(wide * radius, (to - from) * radius, metres(0.015), aside * radius, ((from + to) / 2) * radius, front).rotateZ(angle), METAL.ink);
  const hours = Array.from({ length: 12 }, (_, k) => {
    const angle = (-k * Math.PI) / 6;
    return k % 3 ? [stroke(angle, 0.05, 0.66, 0.84)] : [-0.045, 0.045].map((aside) => stroke(angle, 0.05, 0.6, 0.84, aside));
  }).flat();
  const minutes = Array.from({ length: 60 }, (_, k) => (k % 5 ? [stroke((-k * Math.PI) / 30, 0.012, 0.87, 0.91)] : [])).flat();
  return joined([
    tinted(new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, front, 40).rotateX(Math.PI / 2).translate(0, 0, front / 2), METAL.enamel),
    tinted(new THREE.TorusGeometry(radius * 0.96, radius * 0.045, 8, 48).translate(0, 0, front), METAL.gilt),
    tinted(new THREE.TorusGeometry(radius * (isStars ? 0.6 : 0.55), radius * (isStars ? 0.02 : 0.012), 5, 40).translate(0, 0, front), METAL.gilt),
    ...hours, ...minutes,
  ]);
}
/** One of its hands, pointing up from the origin: long and slim for the minutes, and short with a broad head for the hours. */
export function clockHand(long: number, isHour: boolean, colour: number = METAL.ink): THREE.BufferGeometry {
  const wide = long * (isHour ? 0.1 : 0.055);
  const shape = new THREE.Shape(([[-wide, -long * 0.22], [wide, -long * 0.22], [wide * 0.6, 0], [wide * 0.6, long * 0.55], [wide * (isHour ? 2.3 : 1.7), long * 0.72], [0, long], [-wide * (isHour ? 2.3 : 1.7), long * 0.72], [-wide * 0.6, long * 0.55], [-wide * 0.6, 0]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  return joined([tinted(new THREE.ExtrudeGeometry(shape, { depth: metres(0.02), bevelEnabled: false }), colour), tinted(round(wide * 1.6, metres(0.05), 16), METAL.gilt)]);
}

/** The night in the middle of a star clock's dial, its back on the wall: a moon, and stars as the Plough and the Pole Star are. */
export function starPlate(radius: number): THREE.BufferGeometry {
  const front = metres(0.108);
  const star = ([x, y, size]: readonly [number, number, number]) => {
    const points = Array.from({ length: 10 }, (_, k) => { const [angle, out] = [(k * Math.PI) / 5, size * (k % 2 ? 0.42 : 1)]; return new THREE.Vector2((x + Math.sin(angle) * out) * radius, (y + Math.cos(angle) * out) * radius); });
    return tinted(new THREE.ShapeGeometry(new THREE.Shape(points)).translate(0, 0, front + metres(0.002)), METAL.gilt);
  };
  const moon = new THREE.Shape().absarc(0, 0, radius * 0.2, 0.9, Math.PI * 2 - 0.9, false).absarc(radius * 0.12, 0, radius * 0.163, Math.PI * 2 - 1.3, 1.3, true) as THREE.Shape;
  return joined([
    tinted(new THREE.CircleGeometry(radius, 36).translate(0, 0, front), METAL.night),
    tinted(new THREE.ShapeGeometry(moon).translate(-radius * 0.05, -radius * 0.62, front + metres(0.002)), METAL.enamel),
    ...PLOUGH.map(star),
  ]);
}
const PLOUGH = [
  [-0.78, 0.2, 0.09], [-0.6, 0.38, 0.09], [-0.42, 0.42, 0.09], [-0.24, 0.4, 0.08], [-0.16, 0.2, 0.09], [0.12, 0.2, 0.09], [0.16, 0.44, 0.1], [0.3, 0.82, 0.13],
  [0.62, 0.3, 0.06], [0.76, -0.12, 0.07], [0.5, -0.4, 0.06], [-0.66, -0.3, 0.07], [-0.4, -0.16, 0.05], [0.4, 0.02, 0.05],
] as const;
