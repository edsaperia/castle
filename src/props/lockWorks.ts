// The parts of a lock seen close to, for Mouse's fitting (docs/MINIGAMES.md, *The lock*): its plate with a hollow in it,
// the pieces that fill it, wheels, a spring, a bolt, and a pair of small paws. Only shapes, in hands (`HAND`): x to the
// right, y up and z out to whoever looks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type At = readonly [x: number, y: number];

/** A line round something, drawn in by `by` all along. Against the clock round what is solid, and with it round a hole. */
export function drawnIn(line: readonly At[], by: number): THREE.Vector2[] {
  return line.map(([x, y], i) => {
    const [[px, py], [nx, ny]] = [line[(i + line.length - 1) % line.length], line[(i + 1) % line.length]];
    const [a, b] = [new THREE.Vector2(x - px, y - py).normalize(), new THREE.Vector2(nx - x, ny - y).normalize()];
    // Along both sides' own ways in, as far as it takes to be `by` from each.
    const [m, n] = [new THREE.Vector2(-a.y, a.x), new THREE.Vector2(-b.y, b.x)];
    const way = m.clone().add(n);
    const scale = by / Math.max(0.2, 1 + m.dot(n));
    return new THREE.Vector2(x + way.x * scale, y + way.y * scale);
  });
}

const isSolid = (line: readonly At[]) => line.reduce((sum, [x, y], i) => { const [nx, ny] = line[(i + 1) % line.length]; return sum + x * ny - nx * y; }, 0) > 0;

/** A flat shape from the lines round it and its holes. */
function flat(lines: readonly (readonly At[])[], by: number): THREE.Shape {
  const shape = new THREE.Shape(drawnIn(lines.find(isSolid)!, by));
  for (const line of lines) if (!isSolid(line)) shape.holes.push(new THREE.Path(drawnIn(line, by)));
  return shape;
}

/** Metal cut to a line, its back on 0, with a sloping edge all round that takes the light. */
export function cutMetal(lines: readonly (readonly At[])[], thick: number, slope: number, gap = 0): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(flat(lines, gap), { depth: thick - slope, bevelEnabled: true, bevelThickness: slope, bevelSize: slope, bevelOffset: -slope, bevelSegments: 2, curveSegments: 6 });
}

/** The same with nothing of its thickness, for a shadow or a glow. */
export const cutFlat = (lines: readonly (readonly At[])[], gap = 0): THREE.BufferGeometry => new THREE.ShapeGeometry(flat(lines, gap));

/** A line round a box with its corners cut off. */
export const boxLine = (left: number, low: number, right: number, high: number, corner: number): At[] => [
  [left + corner, low], [right - corner, low], [right, low + corner], [right, high - corner], [right - corner, high], [left + corner, high], [left, high - corner], [left, low + corner],
];

/** The moulding round a hollow: a raised band that follows its line. */
export function band(line: readonly At[], wide: number, thick: number): THREE.BufferGeometry {
  const [outer, inner] = isSolid(line) ? [drawnIn(line, -wide), drawnIn(line, 0)] : [drawnIn(line, 0), drawnIn(line, -wide)];
  const shape = new THREE.Shape(isSolid(line) ? outer : [...outer].reverse());
  shape.holes.push(new THREE.Path(isSolid(line) ? [...inner].reverse() : inner));
  const slope = wide * 0.38;
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: slope, bevelSize: slope, bevelOffset: -slope, bevelSegments: 2 });
}

/** A toothed wheel with spokes, about its own middle, its back on 0. */
export function wheel(teeth: number, radius: number, thick: number): THREE.BufferGeometry {
  const deep = (Math.PI * radius) / teeth;
  const shape = new THREE.Shape(Array.from({ length: teeth * 4 }, (_, k) => {
    const [angle, far] = [((k + (k % 4 === 0 ? 0.25 : k % 4 === 1 ? -0.25 : 0)) / (teeth * 4)) * 2 * Math.PI, k % 4 < 2 ? radius : radius - deep * 1.3];
    return new THREE.Vector2(Math.cos(angle) * far, Math.sin(angle) * far);
  }));
  const [rim, hub, spokes] = [radius - deep * 2.4, radius * 0.24, 5];
  for (let k = 0; k < spokes; k++) {
    const [from, to, half] = [(k / spokes) * 2 * Math.PI, ((k + 1) / spokes) * 2 * Math.PI, 0.16];
    const arc = (r: number, a: number, b: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => { const t = a + ((b - a) * i) / steps; return new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r); });
    if (rim > hub * 1.5) shape.holes.push(new THREE.Path([...arc(rim, from + half * 0.7, to - half * 0.7, 6), ...arc(hub, to - half * 2, from + half * 2, 3)]));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick * 0.7, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: deep * 0.18, bevelOffset: -deep * 0.18, bevelSegments: 1 });
}

/** A coiled spring along x, from 0 to 1, to be pressed together by its scale. */
export function coil(turns: number, radius: number, wire: number): THREE.BufferGeometry {
  const points = Array.from({ length: turns * 12 + 1 }, (_, k) => new THREE.Vector3(k / (turns * 12), Math.cos((k / 12) * 2 * Math.PI) * radius, Math.sin((k / 12) * 2 * Math.PI) * radius));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 14, wire, 5);
}

/** The head of a screw, and a jewel in its setting, both with their backs on 0. */
export function screwHead(radius: number): THREE.BufferGeometry {
  const head = new THREE.Shape(Array.from({ length: 18 }, (_, k) => new THREE.Vector2(Math.cos((k / 18) * 2 * Math.PI) * radius, Math.sin((k / 18) * 2 * Math.PI) * radius)));
  const [long, half] = [radius * 0.78, radius * 0.13];
  head.holes.push(new THREE.Path([[-long, -half], [-long, half], [long, half], [long, -half]].map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(head, { depth: radius * 0.16, bevelEnabled: true, bevelThickness: radius * 0.16, bevelSize: radius * 0.14, bevelOffset: -radius * 0.14, bevelSegments: 2 });
}
export const jewel = (radius: number): THREE.BufferGeometry => new THREE.SphereGeometry(radius, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55);
export const setting = (radius: number): THREE.BufferGeometry => new THREE.TorusGeometry(radius, radius * 0.24, 6, 20);
/** A domed nail. */
export const nail = (radius: number): THREE.BufferGeometry => new THREE.SphereGeometry(radius, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6);

/** Mouse's left paw, palm in and fingers up, its fingertips at (0, 0): the bare of it, and the fur at its wrist. The right is the same turned about. */
export function smallPaw(): { bare: THREE.BufferGeometry; fur: THREE.BufferGeometry } {
  const finger = (x: number, long: number, lean: number) => new THREE.CapsuleGeometry(0.0175, long, 4, 9).rotateX(-0.35).rotateZ(-lean).translate(x, -0.035 + (long - 0.07) / 2, 0);
  const bare = [
    new THREE.SphereGeometry(0.058, 14, 10).scale(1, 0.95, 0.62).translate(0, -0.115, -0.012),
    finger(-0.046, 0.062, -0.26), finger(-0.015, 0.078, -0.07), finger(0.018, 0.074, 0.12),
    new THREE.CapsuleGeometry(0.018, 0.045, 4, 9).rotateZ(-1.0).translate(0.058, -0.105, 0.01),
  ];
  const fur = [
    new THREE.SphereGeometry(0.06, 12, 9).scale(0.95, 0.75, 0.8).translate(0, -0.18, -0.02),
    // Tufts over the cuff.
    ...Array.from({ length: 7 }, (_, k) => new THREE.ConeGeometry(0.02, 0.06, 5).rotateZ(Math.PI - (k - 3) * 0.22).translate((k - 3) * 0.018, -0.142 + Math.abs(k - 3) * 0.007, 0.024)),
  ];
  return { bare: mergeGeometries(bare.map((one) => one.toNonIndexed()))!, fur: mergeGeometries(fur.map((one) => one.toNonIndexed()))! };
}
/** Its sleeve: from 0 at the wrist down to -1, to be stretched to the elbow. */
export const sleeve = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.05, 0.082, 1, 14, 1, true).translate(0, -0.5, 0);
/** The bracer over it at the wrist: a plate of leather that flares to the elbow and its two straps, and the pale edges of it. */
export function bracer(): { plate: THREE.BufferGeometry; edge: THREE.BufferGeometry } {
  const ring = (radius: number, wire: number, y: number) => new THREE.TorusGeometry(radius, wire, 6, 18).rotateX(Math.PI / 2).translate(0, y, 0);
  const plate = [new THREE.CylinderGeometry(0.056, 0.08, 0.25, 14, 1, true).translate(0, -0.125, 0), ring(0.066, 0.011, -0.075), ring(0.073, 0.011, -0.165)];
  return { plate: mergeGeometries(plate.map((one) => one.toNonIndexed()))!, edge: mergeGeometries([ring(0.056, 0.0075, 0), ring(0.081, 0.0085, -0.25)].map((one) => one.toNonIndexed()))! };
}
