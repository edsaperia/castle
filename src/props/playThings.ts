// The shapes of the prototypes' things: a crossbow bolt, the crossbow, the grappling hook and its rope, and the small
// things that can be carried. Each is one shape with its colours in its corners, so that it is drawn at once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ThingKind } from '../play/carry';
import { metres } from '../scale';
import { box, post, turned } from './parts';

const WOOD = 0x6b4a2c;
const DARK_WOOD = 0x3e2a1a;
const IRON = 0x3b3b3e;
const GOLD = 0xc9a24a;
const FEATHER = 0xe8e0cc;
const LEATHER = 0x7a2e22;
const PAGES = 0xeee4c8;
const IVORY = 0xf1ead8;
const EBONY = 0x26201c;
const ROPE = 0xa38a5c;

/** One part, in one colour. Only positions and normals are kept. */
function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  const { r, g, b } = new THREE.Color(colour);
  const count = loose.getAttribute('position').count;
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}

const joined = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};

/** A bolt, its head at the middle and its shaft back along +z, so that it points along -z. */
export function boltShape(length = metres(0.38)): THREE.BufferGeometry {
  const shaft = metres(0.006);
  const head = metres(0.045);
  return joined([
    tinted(new THREE.CylinderGeometry(shaft, shaft, length - head, 6).rotateX(Math.PI / 2).translate(0, 0, head + (length - head) / 2), WOOD),
    tinted(new THREE.ConeGeometry(shaft * 2.2, head, 6).rotateX(-Math.PI / 2).translate(0, 0, head / 2), IRON),
    // Two vanes of fletching, crossed.
    tinted(new THREE.BoxGeometry(metres(0.03), metres(0.001), metres(0.07)).translate(0, 0, length - metres(0.05)), FEATHER),
    tinted(new THREE.BoxGeometry(metres(0.001), metres(0.03), metres(0.07)).translate(0, 0, length - metres(0.05)), FEATHER),
  ]);
}

/** A thin cord from one place to another, level, at the height of the bow. */
function stringFrom(x0: number, z0: number, x1: number, z1: number): THREE.BufferGeometry {
  const length = Math.hypot(x1 - x0, z1 - z0);
  return box(metres(0.005), metres(0.005), length).rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, metres(0.02), (z0 + z1) / 2);
}

/** A crossbow held to the eye, looking along -z: its stock runs back under the eye, its bow across the front. */
export function crossbowShape(): THREE.BufferGeometry {
  const span = metres(0.6);
  return joined([
    tinted(box(metres(0.04), metres(0.05), metres(0.55), 0, 0, metres(-0.05)), WOOD),
    tinted(box(metres(0.05), metres(0.09), metres(0.2), 0, metres(-0.04), metres(0.25)), DARK_WOOD),
    tinted(box(span, metres(0.018), metres(0.025), 0, metres(0.01), metres(-0.3)), DARK_WOOD),
    // The string, drawn back from the bow's tips to the nut.
    tinted(stringFrom(span / 2 - metres(0.01), metres(-0.3), 0, metres(0.03)), FEATHER),
    tinted(stringFrom(-span / 2 + metres(0.01), metres(-0.3), 0, metres(0.03)), FEATHER),
    tinted(box(metres(0.03), metres(0.03), metres(0.06), 0, metres(-0.03), metres(0.03)), IRON),
  ]);
}

/** A rope one unit long, from 0 up the y axis, to be stretched between two places. */
export const ropeShape = (): THREE.BufferGeometry => tinted(new THREE.CylinderGeometry(metres(0.012), metres(0.012), 1, 5, 1, true).translate(0, 0.5, 0), ROPE);

/** A hook of three iron prongs round a shank along y. */
export function hookShape(): THREE.BufferGeometry {
  const prong = (turn: number) => tinted(new THREE.TorusGeometry(metres(0.06), metres(0.008), 4, 8, Math.PI).rotateY(turn).translate(0, metres(0.02), 0), IRON);
  return joined([tinted(post(metres(0.01), metres(0.16), 0, -metres(0.04), 0), IRON), prong(0), prong((Math.PI * 2) / 3), prong((Math.PI * 4) / 3)]);
}

const lathe = (profile: readonly (readonly [number, number])[], colour: number) =>
  tinted(turned(profile.map(([r, h]) => [metres(r), metres(h)] as const), 0, 0, 0, 12), colour);

/** A thing standing with its foot's middle at the origin. The crown is the castle's own (src/props/crown.ts). */
export function thingShape(kind: Exclude<ThingKind, 'Crown'>): THREE.BufferGeometry {
  switch (kind) {
    case 'Goblet':
      return lathe([[0, 0], [0.04, 0], [0.038, 0.008], [0.008, 0.02], [0.007, 0.08], [0.012, 0.09], [0.038, 0.12], [0.045, 0.17], [0.04, 0.17], [0.034, 0.125], [0, 0.11]], GOLD);
    case 'Candlestick':
      return joined([
        lathe([[0, 0], [0.06, 0], [0.055, 0.015], [0.015, 0.04], [0.012, 0.22], [0.035, 0.235], [0.03, 0.25], [0, 0.25]], IRON),
        tinted(post(metres(0.018), metres(0.08), 0, metres(0.245), 0), IVORY),
      ]);
    case 'Book':
      return joined([
        tinted(box(metres(0.22), metres(0.06), metres(0.3), 0, metres(0.03), 0), LEATHER),
        tinted(box(metres(0.205), metres(0.05), metres(0.29), metres(0.01), metres(0.03), 0), PAGES),
      ]);
    case 'Chess king':
      return joined([
        lathe([[0, 0], [0.022, 0], [0.02, 0.01], [0.01, 0.02], [0.008, 0.07], [0.014, 0.075], [0.012, 0.085], [0, 0.085]], EBONY),
        tinted(box(metres(0.006), metres(0.022), metres(0.006), 0, metres(0.095), 0), EBONY),
        tinted(box(metres(0.016), metres(0.006), metres(0.006), 0, metres(0.097), 0), EBONY),
      ]);
    case 'Chess pawn':
      return joined([
        lathe([[0, 0], [0.018, 0], [0.016, 0.008], [0.007, 0.018], [0.006, 0.032], [0, 0.032]], IVORY),
        tinted(new THREE.SphereGeometry(metres(0.011), 8, 6).translate(0, metres(0.042), 0), IVORY),
      ]);
  }
}
