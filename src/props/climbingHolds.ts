// The shapes of the climb's holds (docs/minigames/climb.md): stones, a loose stone and the hole it leaves, a ledge on corbels,
// ivy, a beam for the hook, and crumbs. Each is one shape with its colours in its corners, a little different on each
// face, as if painted. The wall is at z = 0 and out of it is +z; the paws are at the origin, or, for a ledge, the feet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../rng';
import { metres } from '../scale';
import { box, post } from './parts';

const STONE = 0xf0dcae;
const LOOSE = 0x8a8478;
const CRACK = 0x2e251d;
const SLAB = 0xf2e4c2;
const MOSS = 0x7d8f4a;
const OAK = 0x84603a;
const ROPE = 0xc9ac72;
const LEAVES = [0x5f8a3c, 0x7ba34c, 0x4a7034, 0x93b862] as const;

/** Colours a shape, each face a stroke of its own, and knocks its corners about by up to `rough`. */
function hewn(geometry: THREE.BufferGeometry, colour: number, rng: Rng, rough = 0, spread = 0.13): THREE.BufferGeometry {
  if (rough > 0) {
    // Corners at one place move together, so that no crack opens.
    const at = geometry.getAttribute('position');
    const moves = new Map<string, readonly number[]>();
    for (let i = 0; i < at.count; i++) {
      const key = [at.getX(i), at.getY(i), at.getZ(i)].map((value) => value.toFixed(4)).join();
      const by = moves.get(key) ?? [rng() - 0.5, rng() - 0.5, rng() - 0.5].map((value) => value * 2 * rough);
      moves.set(key, by);
      // What is in the wall stays there.
      if (at.getZ(i) > 0.001) at.setXYZ(i, at.getX(i) + by[0], at.getY(i) + by[1], at.getZ(i) + by[2]);
    }
  }
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position') loose.deleteAttribute(name);
  loose.computeVertexNormals();
  const base = new THREE.Color(colour);
  const { count } = loose.getAttribute('position');
  const colours = new Float32Array(count * 3);
  for (let face = 0; face < count / 3; face++) {
    const light = 1 - spread + rng() * spread * 2;
    const warm = (rng() - 0.5) * 0.07;
    for (let k = 0; k < 3; k++) colours.set([base.r * light * (1 + warm), base.g * light, base.b * light * (1 - warm)], (face * 3 + k) * 3);
  }
  loose.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return loose;
}

function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

/** A block of stone standing out of the wall, its top edge at the paws. */
function block(width: number, height: number, deep: number): THREE.BufferGeometry {
  const shape = new THREE.BoxGeometry(metres(width), metres(height), metres(deep), 3, 2, 2);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    // Rounded off as it comes out of the wall.
    const out = at.getZ(i) / metres(deep) + 0.5;
    at.setX(i, at.getX(i) * (1 - 0.22 * out * out));
    at.setY(i, at.getY(i) * (1 - 0.18 * out * out));
  }
  return shape.translate(0, -metres(height) * 0.35, metres(deep) / 2);
}

export const stoneHold = (): THREE.BufferGeometry => hewn(block(0.42, 0.22, 0.24), STONE, createRng(11), metres(0.018));

/** Stones up a wall by turns to left and right, the lowest first, for whoever comes down it (src/heist/scenes/escapes.ts); from the wall's foot. */
export const holdsUp = (count: number, { first, apart }: { readonly first: number; readonly apart: number }, aside = metres(0.2)): THREE.BufferGeometry => joined(Array.from({ length: count }, (_, i) => stoneHold().rotateZ(((i % 3) - 1) * 0.05).translate((i % 2 ? 1 : -1) * aside, first + i * apart, 0)));

/** A stone that will not bear much: darker, askew, and cracked round. */
export function looseHold(): THREE.BufferGeometry {
  const rng = createRng(23);
  const crack = (x: number, y: number, long: number, turn: number) =>
    hewn(new THREE.BoxGeometry(metres(long), metres(0.022), metres(0.02)).rotateZ(turn).translate(metres(x), metres(y), metres(0.245)), CRACK, rng, 0, 0.02);
  return joined([
    hewn(block(0.4, 0.26, 0.25).rotateZ(0.16), LOOSE, rng, metres(0.035), 0.2),
    crack(-0.05, 0, 0.2, 0.9), crack(0.05, -0.06, 0.17, -0.5), crack(0.03, 0.02, 0.1, 1.9),
  ]);
}

/** The hole a loose stone leaves: dark, with a lip that the paws can hold. */
export function socketHold(): THREE.BufferGeometry {
  const rng = createRng(31);
  return joined([
    hewn(box(metres(0.4), metres(0.24), metres(0.012), 0, -metres(0.09), metres(0.006)), 0x3a3128, rng, 0, 0.08),
    hewn(box(metres(0.42), metres(0.05), metres(0.05), 0, -metres(0.21), metres(0.025)), LOOSE, rng, metres(0.01)),
  ]);
}

/** A slab on two corbels, its top at the feet, wide enough to stand on. */
export function ledgeHold(): THREE.BufferGeometry {
  const rng = createRng(47);
  const corbel = (x: number) => hewn(new THREE.CylinderGeometry(metres(0.17), metres(0.04), metres(0.24), 6, 1).scale(0.6, 1, 1.5).translate(metres(x), -metres(0.22), metres(0.05)), SLAB, rng, metres(0.008));
  const tuft = (x: number) => hewn(new THREE.IcosahedronGeometry(metres(0.05 + rng() * 0.03), 0).scale(1.5, 0.4, 1).translate(metres(x), 0, metres(0.12 + rng() * 0.22)), MOSS, rng, 0, 0.2);
  return joined([
    hewn(new THREE.BoxGeometry(metres(1.1), metres(0.1), metres(0.46), 5, 1, 2).translate(0, -metres(0.05), metres(0.23)), SLAB, rng, metres(0.012)),
    corbel(-0.34), corbel(0.34), tuft(-0.42), tuft(-0.3), tuft(0.36), tuft(0.46),
  ]);
}

/** A thick cluster of ivy that the paws can close on, trailing below. */
export function ivyHold(): THREE.BufferGeometry {
  const rng = createRng(59);
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 74; i++) {
    const turn = rng() * 2 * Math.PI;
    const far = Math.sqrt(rng());
    const isTrail = i > 52;
    const x = isTrail ? (Math.floor(rng() * 4) - 1.5) * 0.16 + (rng() - 0.5) * 0.06 : Math.cos(turn) * far * 0.36;
    const y = isTrail ? -0.3 - rng() * 0.55 : Math.sin(turn) * far * 0.36 - 0.05;
    const out = isTrail ? 0.03 + rng() * 0.05 : 0.04 + (1 - far) * 0.18 + rng() * 0.04;
    const size = metres(0.055 + rng() * 0.045);
    const leaf = new THREE.CircleGeometry(size, 4).scale(0.85, 1.15, 1).rotateX(-0.5 + rng() * 0.6).rotateY((rng() - 0.5) * 1.2).rotateZ(rng() * 6).translate(metres(x), metres(y), metres(out));
    leaves.push(hewn(leaf, LEAVES[Math.floor(rng() * LEAVES.length)], rng, 0, 0.12));
  }
  return joined(leaves);
}

/** How far out of the wall the beam's ring is, that the hook takes. */
export const BEAM_OUT = metres(0.8);
/** A straight oak beam out of the wall, with a rope wound twice round its end and hanging from it, a loop at its foot. */
export function beamHold(): THREE.BufferGeometry {
  const rng = createRng(67);
  const long = metres(0.95);
  const [thick, high] = [metres(0.2), metres(0.12)];
  // The rope's windings are square, as the beam is.
  const winding = (z: number) => hewn(box(thick + metres(0.05), thick + metres(0.05), metres(0.045), 0, high, z), ROPE, rng);
  return joined([
    hewn(new THREE.BoxGeometry(thick, thick, long, 1, 1, 4).translate(0, high, long / 2), OAK, rng, metres(0.008), 0.16),
    winding(BEAM_OUT - metres(0.03)),
    winding(BEAM_OUT + metres(0.03)),
    hewn(post(metres(0.026), metres(0.3), 0, -metres(0.13), BEAM_OUT), ROPE, rng),
    hewn(new THREE.TorusGeometry(metres(0.12), metres(0.026), 5, 14).scale(1, 1.3, 1).translate(0, -metres(0.42), BEAM_OUT), ROPE, rng),
  ]);
}

export const crumb = (): THREE.BufferGeometry => hewn(new THREE.IcosahedronGeometry(metres(0.035), 0), 0xffffff, createRng(71), 0, 0.1);
/** A rope let down from above has a knot at its foot. */
export const knot = (): THREE.BufferGeometry => hewn(post(metres(0.04), metres(0.08), 0, -metres(0.04), 0), 0xa38a5c, createRng(73));
