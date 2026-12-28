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
/** The prizes' gold, as warm as the castle's gilding. */
const GILT = 0xd8882a;
const SILVER = 0xc9ced4;
const RUBY = 0xb3202c;
const SAPPHIRE = 0x2b4fb0;
const EMERALD = 0x1f8a55;
const GLASS = 0x7fb8c9;
const CRUST = 0xb9742f;
const CRUMB = 0xf0d49a;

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

/** A cut stone, at a place in metres. */
const jewel = (x: number, y: number, z: number, colour: number, radius = 0.01) => tinted(new THREE.OctahedronGeometry(metres(radius)).translate(metres(x), metres(y), metres(z)), colour);
/** So many of them round a stem. */
const jewels = (radius: number, y: number, count: number, colour: number) =>
  Array.from({ length: count }, (_, i) => jewel(Math.cos((i / count) * Math.PI * 2) * radius, y, Math.sin((i / count) * Math.PI * 2) * radius, colour, 0.008));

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
    case 'Silver ewer':
      return joined([
        lathe([[0, 0], [0.05, 0], [0.045, 0.012], [0.02, 0.03], [0.05, 0.06], [0.062, 0.1], [0.045, 0.15], [0.025, 0.18], [0.034, 0.22], [0.03, 0.22], [0.02, 0.185], [0, 0.17]], SILVER),
        tinted(new THREE.TorusGeometry(metres(0.045), metres(0.006), 5, 10, Math.PI).rotateZ(-Math.PI / 2).translate(metres(0.03), metres(0.15), 0), SILVER),
        tinted(new THREE.ConeGeometry(metres(0.014), metres(0.05), 6).rotateZ(Math.PI / 3).translate(metres(-0.045), metres(0.215), 0), SILVER),
        lathe([[0.063, 0.094], [0.066, 0.1], [0.063, 0.106]], GILT),
      ]);
    case 'Salt cellar':
      return joined([
        lathe([[0, 0], [0.068, 0], [0.064, 0.014], [0.03, 0.03], [0.022, 0.08], [0.034, 0.1], [0.022, 0.115], [0.06, 0.145], [0.066, 0.17], [0.056, 0.17], [0.05, 0.155], [0, 0.15]], GILT),
        lathe([[0.05, 0.156], [0.03, 0.172], [0, 0.18]], IVORY),
        ...jewels(0.033, 0.1, 5, RUBY),
      ]);
    case 'Reliquary':
      // A little gabled house of gold, with crystal in its sides.
      return joined([
        tinted(box(metres(0.18), metres(0.02), metres(0.11), 0, metres(0.01), 0), GILT),
        tinted(box(metres(0.155), metres(0.11), metres(0.085), 0, metres(0.075), 0), GILT),
        tinted(new THREE.CylinderGeometry(metres(0.062), metres(0.062), metres(0.17), 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, metres(0.16), 0), GILT),
        tinted(box(metres(0.09), metres(0.06), metres(0.09), 0, metres(0.075), 0), GLASS),
        tinted(box(metres(0.008), metres(0.04), metres(0.008), 0, metres(0.225), 0), GILT),
        ...[-1, 1].flatMap((x) => [-1, 1].map((z) => jewel(x * 0.063, 0.075, z * 0.045, x * z > 0 ? RUBY : SAPPHIRE))),
      ]);
    case 'Jewelled book':
      return joined([
        tinted(box(metres(0.2), metres(0.06), metres(0.26), 0, metres(0.03), 0), 0x23305e),
        tinted(box(metres(0.187), metres(0.05), metres(0.25), metres(0.009), metres(0.03), 0), PAGES),
        tinted(box(metres(0.17), metres(0.004), metres(0.23), 0, metres(0.062), 0), GILT),
        tinted(box(metres(0.14), metres(0.005), metres(0.2), 0, metres(0.0625), 0), 0x23305e),
        ...[-1, 1].flatMap((x) => [-1, 1].map((z) => jewel(x * 0.075, 0.064, z * 0.105, RUBY))), jewel(0, 0.065, 0, EMERALD, 0.018),
      ]);
    case 'Golden king':
      return joined([
        lathe([[0, 0], [0.038, 0], [0.035, 0.016], [0.018, 0.032], [0.013, 0.105], [0.024, 0.115], [0.021, 0.135], [0, 0.135]], GILT),
        tinted(box(metres(0.009), metres(0.036), metres(0.009), 0, metres(0.15), 0), GILT),
        tinted(box(metres(0.026), metres(0.009), metres(0.009), 0, metres(0.154), 0), GILT),
        ...jewels(0.024, 0.118, 4, SAPPHIRE),
      ]);
    case 'Astrolabe':
      // A brass disc on a stand, with its rings.
      return joined([
        lathe([[0, 0], [0.05, 0], [0.045, 0.012], [0.01, 0.025], [0.008, 0.07], [0, 0.07]], GILT),
        tinted(new THREE.CylinderGeometry(metres(0.075), metres(0.075), metres(0.01), 20).rotateX(Math.PI / 2).translate(0, metres(0.14), 0), GILT),
        tinted(new THREE.TorusGeometry(metres(0.078), metres(0.008), 5, 20).translate(0, metres(0.14), 0), DARK_WOOD),
        tinted(new THREE.TorusGeometry(metres(0.04), metres(0.004), 4, 16).translate(metres(0.015), metres(0.15), metres(0.007)), SILVER),
        tinted(box(metres(0.14), metres(0.01), metres(0.004), 0, 0, metres(0.008)).rotateZ(0.6).translate(0, metres(0.14), 0), SILVER),
        jewel(0, 0.14, 0.009, RUBY, 0.012),
      ]);
    case 'Scent bottle':
      return joined([
        lathe([[0, 0], [0.028, 0], [0.042, 0.03], [0.036, 0.065], [0.014, 0.085], [0.012, 0.1], [0, 0.1]], GLASS),
        lathe([[0.043, 0.026], [0.045, 0.03], [0.043, 0.034]], GILT),
        lathe([[0, 0.098], [0.016, 0.098], [0.016, 0.108], [0.006, 0.112], [0, 0.112]], GILT),
        jewel(0, 0.122, 0, EMERALD, 0.013),
      ]);
    case 'Jewel casket':
      return joined([
        tinted(box(metres(0.2), metres(0.075), metres(0.13), 0, metres(0.0375), 0), DARK_WOOD),
        tinted(new THREE.CylinderGeometry(metres(0.065), metres(0.065), metres(0.2), 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(0, metres(0.076), 0), DARK_WOOD),
        ...[-0.075, 0, 0.075].map((x) => tinted(box(metres(0.014), metres(0.079), metres(0.136), metres(x), metres(0.0395), 0), GILT)),
        tinted(box(metres(0.206), metres(0.01), metres(0.136), 0, metres(0.076), 0), GILT),
        jewel(0, 0.07, 0.069, RUBY, 0.016), jewel(-0.04, 0.05, 0.066, EMERALD), jewel(0.04, 0.05, 0.066, SAPPHIRE),
      ]);
    case 'Jewelled bracelet': {
      // Standing on its edge, leaning a little, its great stone up in front.
      const [ring, lean] = [0.046, 0.6];
      const about = (one: THREE.BufferGeometry) => one.rotateX(-lean).translate(0, metres(0.03), 0);
      const stones = Array.from({ length: 10 }, (_, k) => { const turn = (k / 10) * Math.PI * 2 + 0.31; return jewel(Math.sin(turn) * (ring + 0.005), Math.cos(turn) * (ring + 0.005) * 0.62, 0.003, [RUBY, SAPPHIRE, EMERALD][k % 3], 0.0085); });
      return joined([
        about(tinted(new THREE.TorusGeometry(metres(ring), metres(0.009), 6, 22).scale(1, 0.62, 1.7), GILT)),
        ...stones.map(about),
        about(jewel(0, ring * 0.62 + 0.006, 0.007, RUBY, 0.018)),
      ]);
    }
    case 'Gold candlestick':
      // Taller than an iron one, on a broad foot, with a knop half way up and rubies round it; a white candle.
      return joined([
        lathe([[0, 0], [0.07, 0], [0.066, 0.012], [0.03, 0.03], [0.016, 0.06], [0.014, 0.14], [0.03, 0.155], [0.032, 0.17], [0.016, 0.185], [0.013, 0.29], [0.04, 0.3], [0.036, 0.315], [0, 0.315]], GOLD),
        ...jewels(0.031, 0.162, 4, RUBY),
        tinted(post(metres(0.017), metres(0.05), 0, metres(0.31), 0), IVORY),
      ]);
    case 'Chess pawn':
      return joined([
        lathe([[0, 0], [0.018, 0], [0.016, 0.008], [0.007, 0.018], [0.006, 0.032], [0, 0.032]], IVORY),
        tinted(new THREE.SphereGeometry(metres(0.011), 8, 6).translate(0, metres(0.042), 0), IVORY),
      ]);
  }
}

/** Whatever comes to hand for a bonk: gripped at the middle, y = 0, with the end that does it up +y, some 0.35 m from the grip. */
export function clubShape(kind: 'Loaf' | 'Candlestick'): THREE.BufferGeometry {
  if (kind === 'Candlestick') return joined([lathe([[0, -0.14], [0.045, -0.13], [0.05, -0.1], [0.02, -0.085], [0.017, 0.2], [0.03, 0.22], [0.022, 0.24], [0.085, 0.31], [0.09, 0.335], [0, 0.335]], IRON)]);
  // A long one, a day or two old, slashed along the top.
  const slashes = [-0.04, 0.07, 0.18, 0.28].map((y) => tinted(new THREE.SphereGeometry(metres(0.03), 6, 4).scale(0.45, 1.5, 0.5).rotateZ(0.5).translate(0, metres(y), metres(-0.043)), CRUMB));
  return joined([lathe([[0, -0.16], [0.03, -0.145], [0.045, -0.09], [0.05, 0.1], [0.05, 0.26], [0.035, 0.34], [0, 0.36]], CRUST), ...slashes]);
}
