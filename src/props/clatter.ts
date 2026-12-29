// The pieces of what can fall on the ways of a heist (src/clatter/kinds.ts), each with its own middle at the origin and its
// colours in its corners, so that all of one shape are drawn at once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PieceShape } from '../clatter/kinds';
import type { HousePlant } from '../materials/housePlants';
import { createRng } from '../rng';
import { metres } from '../scale';
import type { Season } from '../sky/settings';
import type { Model } from '../crew/storybook/readModel';
import type { HouseName } from '../houses';
import { carvedGuard, proud, weathered } from './carved';
import { figureInTwo } from './garden';

const m = metres;
const PINE = 0xa67f50;
const [STEEL, DARK_STEEL, IRON, GILT, BLUE, WHITE, WAX, WOOD, STONE, COPPER, LEATHER, RED, BRASS] = [0x8d949e, 0x50565e, 0x3b3b3e, 0xc4923a, 0x2f5fae, 0xf0ece0, 0xf3ead0, 0x6d4a2b, 0xd9d3c4, 0xb8693a, 0x54301f, 0x9e2b2b, 0xb98a3c];

/** A geometry in one colour, kept in its corners, so that many can be joined into one draw. The puzzles use it too (#267). */
export function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  const { r, g, b } = new THREE.Color(colour);
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}
/** Tinted parts joined into one geometry, the parts let go. */
export const joined = (parts: THREE.BufferGeometry[]) => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};
/** Turned on a lathe, from its half widths at heights over its middle, in metres. */
const lathe = (points: readonly (readonly [number, number])[], colour: number, round = 12) => tinted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(m(x), m(y))), round), colour);
const rod = (from: readonly [number, number, number], to: readonly [number, number, number], thick: number, colour: number, round = 7) => {
  const [a, b] = [from, to].map(([x, y, z]) => new THREE.Vector3(m(x), m(y), m(z)));
  const way = b.clone().sub(a);
  return tinted(new THREE.CylinderGeometry(m(thick), m(thick), way.length(), round).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray()), colour);
};
const box = (x: number, y: number, z: number, wide: number, high: number, deep: number, colour: number) => tinted(new THREE.BoxGeometry(m(wide), m(high), m(deep)).translate(m(x), m(y), m(z)), colour);
const ball = (x: number, y: number, z: number, wide: number, high: number, deep: number, colour: number) => tinted(new THREE.SphereGeometry(1, 9, 6).scale(m(wide), m(high), m(deep)).translate(m(x), m(y), m(z)), colour);
const ring = (y: number, wide: number, thick: number, colour: number) => tinted(new THREE.TorusGeometry(m(wide), m(thick), 5, 16).rotateX(Math.PI / 2).translate(0, m(y), 0), colour);

const candleAt = () => joined([lathe([[0, -0.07], [0.022, -0.07], [0.022, 0.06], [0.012, 0.07], [0, 0.07]], WAX, 8), rod([0, 0.07, 0], [0, 0.085, 0], 0.003, IRON, 4)]);

/** What a castle's own things are like: the plant in its pots, which is what it grows on its walls, the time of year, and whose statues it has. */
export interface ClatterLook { readonly plant?: HousePlant; readonly season: Season; readonly figure: Parameters<typeof figureInTwo>[0]; /** The house's guard, once his file is here. */ readonly guard?: { readonly house: HouseName; readonly model: Model } }
export const PLAIN_LOOK: ClatterLook = { season: 'summer', figure: 'Queen' };

/** Of each plant: its leaves in spring, summer and autumn, and in winter if it keeps them; its flowers, berries or grapes, and when it has them; and how many trail over the rim. */
const POTTED: Readonly<Record<HousePlant | 'any', { leaves: readonly [number, number, number, number?]; blooms: number; also?: number; when: readonly Season[]; trails: number }>> = {
  any: { leaves: [0x6f9b45, 0x4f7f38, 0x8a7a3a], blooms: 0xc8342c, also: 0xe9e2d2, when: ['spring', 'summer', 'autumn'], trails: 2 },
  roses: { leaves: [0x6a9a48, 0x44733a, 0x8d7436], blooms: 0xd65a78, also: 0xf0d8d6, when: ['spring', 'summer', 'autumn'], trails: 1 },
  creeper: { leaves: [0x86a044, 0x587f36, 0xb5341f], blooms: 0x2f3353, when: ['autumn'], trails: 6 },
  brambles: { leaves: [0x6d8c42, 0x3f6234, 0x86432c, 0x4d5633], blooms: 0x33182c, also: 0xa02338, when: ['summer', 'autumn'], trails: 5 },
  wisteria: { leaves: [0x8aa650, 0x5d8a42, 0xb39a42], blooms: 0x9a83c9, also: 0xc3b3e0, when: ['spring', 'summer'], trails: 6 },
  honeysuckle: { leaves: [0x7ba04e, 0x527f43, 0x9a8a44], blooms: 0xf0c65c, also: 0xf3e6cf, when: ['spring', 'summer', 'autumn'], trails: 4 },
  'old ivy': { leaves: [0x4f7a3c, 0x3a5f33, 0x43602f, 0x36512f], blooms: 0x23261c, when: ['winter'], trails: 6 },
  vine: { leaves: [0x92ab4c, 0x5f8a3a, 0xb0702c], blooms: 0x5a2b56, also: 0x7b3f73, when: ['summer', 'autumn'], trails: 4 },
};
const [TERRACOTTA, EARTH, TWIG] = [0xb5623c, 0x3d2a1c, 0x6a5138];
/** As a season has it: what its flowers are, or nothing. */
const bloomsOf = ({ plant = 'any' as const, season }: { plant?: HousePlant | 'any'; season: Season }) => (POTTED[plant].when.includes(season) ? POTTED[plant] : undefined);

/** A plant as high as it is wide, its middle at the origin and its foot in the pot. */
function potted({ plant, season }: ClatterLook): THREE.BufferGeometry {
  const { leaves, trails } = POTTED[plant ?? 'any'];
  const rng = createRng(91);
  const leaf = leaves[(['spring', 'summer', 'autumn', 'winter'] as const).indexOf(season)];
  const parts: THREE.BufferGeometry[] = [];
  const clump = (x: number, y: number, z: number, size: number, colour: number) => tinted(new THREE.IcosahedronGeometry(1, 0).rotateY(rng() * 6).scale(m(size), m(size * 0.75), m(size)).translate(m(x), m(y), m(z)), colour);
  const shaded = (colour: number, by: number) => new THREE.Color(colour).multiplyScalar(by).getHex();
  const tips = Array.from({ length: 15 }, (_, k) => {
    const [angle, out] = [k * 2.4, 0.05 + 0.15 * Math.sqrt((k + 0.5) / 15)];
    return [Math.cos(angle) * out, 0.3 - out * 0.9 + 0.05 * rng(), Math.sin(angle) * out] as const;
  });
  for (const [x, y, z] of tips.filter((_, k) => k % 2 === 0)) parts.push(rod([x * 0.25, -0.12, z * 0.25], [x, y, z], 0.008, TWIG, 4));
  if (leaf !== undefined) {
    for (const [x, y, z] of tips) parts.push(clump(x, y, z, 0.075 + 0.03 * rng(), shaded(leaf, 0.8 + 0.4 * rng())));
    for (let k = 0; k < 6; k++) parts.push(clump(Math.cos(k * 1.05) * 0.12, -0.02 + 0.04 * rng(), Math.sin(k * 1.05) * 0.12, 0.09, shaded(leaf, 0.7)));
    // Over the rim of the pot and down its side.
    for (let k = 0; k < trails; k++) for (let j = 0; j < 3; j++) { const angle = k * 1.13 + j * 0.12; parts.push(clump(Math.cos(angle) * (0.215 + 0.01 * j), -0.05 - 0.07 * j, Math.sin(angle) * (0.215 + 0.01 * j), 0.05 - 0.008 * j, shaded(leaf, 0.75 + 0.35 * rng()))); }
  }
  const blooms = bloomsOf({ plant, season });
  if (blooms) for (const [k, [x, y, z]] of tips.entries()) if (k % 3 !== 1) parts.push(clump(x * 1.2, y + 0.055, z * 1.2, 0.038 + 0.012 * rng(), k % 2 && blooms.also !== undefined ? blooms.also : blooms.blooms));
  return joined(parts);
}

/** The house's statue, 85 cm high, its body and its head each about its own middle. */
const figureOf = ({ figure }: ClatterLook, part: 'body' | 'head'): THREE.BufferGeometry => {
  const own = figureInTwo(figure);
  own[part === 'body' ? 'head' : 'body'].dispose();
  const geometry = own[part].scale(m(FIGURE), m(FIGURE), m(FIGURE));
  // They face the way that a suit of armour does.
  return tinted(geometry.translate(0, -m(part === 'body' ? 0.44 : 0.81), 0).rotateY(Math.PI), MARBLE);
};
/** The house's animal, 90 cm high with his plume, and likewise; until his file is here, the other statue in his place. */
const beastOf = (look: ClatterLook, part: 'body' | 'head'): THREE.BufferGeometry => {
  if (!look.guard) return figureOf(look, part).translate(0, m(part === 'body' ? 0.17 : 0.12), part === 'body' ? 0 : -m(0.08));
  const own = carvedGuard(look.guard.model, proud(look.guard.house));
  own.head.computeBoundingBox();
  const scale = m(BEAST) / own.head.boundingBox!.max.y;
  own[part === 'body' ? 'head' : 'body'].dispose();
  const geometry = weathered(own[part].scale(scale, scale, scale), look.season, m(BEAST));
  return geometry.translate(0, -m(part === 'body' ? 0.27 : 0.69), part === 'body' ? 0 : -m(0.08));
};
const BEAST = 0.9;
const [FIGURE, MARBLE] = [0.87, 0xe4dfd2];

export const CLATTER_SHAPES: Readonly<Record<PieceShape, (look?: ClatterLook) => THREE.BufferGeometry>> = {
  // A stand of pale stone, as slim as will hold a vase.
  pedestal: () => joined([box(0, -0.43, 0, 0.36, 0.06, 0.36, STONE), lathe([[0, -0.4], [0.15, -0.4], [0.13, -0.34], [0.09, -0.3], [0.085, 0.33], [0.12, 0.38], [0.15, 0.41], [0, 0.41]], STONE, 10), box(0, 0.435, 0, 0.32, 0.05, 0.32, STONE)]),
  // White, with a blue belly and gilt lips.
  vase: () => joined([
    lathe([[0, -0.25], [0.09, -0.25], [0.075, -0.2], [0.1, -0.16]], WHITE, 14), lathe([[0.1, -0.16], [0.165, -0.04], [0.17, 0.03]], BLUE, 14), lathe([[0.17, 0.03], [0.15, 0.1], [0.075, 0.17], [0.065, 0.22], [0.1, 0.27], [0.085, 0.27], [0.05, 0.2]], WHITE, 14),
    ring(-0.16, 0.1, 0.008, GILT), ring(0.03, 0.171, 0.008, GILT), ring(0.27, 0.095, 0.009, GILT),
  ]),
  // What rolls on when the rest of it is in bits.
  'vase lid': () => joined([lathe([[0, 0.045], [0.05, 0.035], [0.075, 0.005], [0.075, -0.01], [0.04, -0.015], [0, -0.015]], WHITE, 12), ring(0, 0.075, 0.006, GILT), ball(0, 0.06, 0, 0.02, 0.022, 0.02, GILT)]),
  // A curved bit of it.
  shard: () => { const own = new THREE.SphereGeometry(m(0.17), 3, 2, 0, 0.75, 1.1, 0.7); return joined([tinted(own.clone().translate(-m(0.12), 0, -m(0.05)).rotateZ(Math.PI / 2), BLUE), tinted(own.scale(-0.95, 0.95, 0.95).translate(m(0.115), 0, -m(0.05)).rotateZ(-Math.PI / 2), WHITE)]).center(); },
  'armour base': () => joined([box(0, 0, 0, 0.56, 0.09, 0.5, WOOD)]),
  greave: () => joined([ball(0, -0.37, -0.06, 0.055, 0.05, 0.12, STEEL), lathe([[0.05, -0.36], [0.06, -0.26], [0.072, -0.1], [0.058, 0.02]], STEEL, 9), ball(0, 0.04, -0.01, 0.07, 0.065, 0.075, DARK_STEEL), lathe([[0.062, 0.06], [0.088, 0.25], [0.09, 0.36], [0, 0.36]], STEEL, 9)]),
  // Its breast, belt and skirt of plates, with a red cloth down its front.
  breastplate: () => joined([
    lathe([[0, 0.27], [0.08, 0.26], [0.19, 0.17], [0.2, 0.02], [0.15, -0.19]], STEEL, 14), lathe([[0.155, -0.19], [0.165, -0.24]], LEATHER, 14), lathe([[0.165, -0.24], [0.225, -0.45], [0.2, -0.45]], STEEL, 14),
    ring(-0.215, 0.163, 0.012, GILT), box(0, -0.12, -0.205, 0.2, 0.52, 0.012, RED), box(0, -0.12, -0.212, 0.03, 0.4, 0.008, GILT),
  ]),
  arm: () => joined([ball(0, 0.22, 0, 0.1, 0.09, 0.1, STEEL), rod([0, 0.2, 0], [0, -0.04, 0], 0.055, STEEL), ball(0, -0.06, 0, 0.062, 0.06, 0.062, DARK_STEEL), rod([0, -0.06, 0], [0, -0.28, -0.03], 0.047, STEEL), ball(0, -0.31, -0.04, 0.05, 0.055, 0.05, STEEL)]),
  // A round helm with a pointed visor, a slit, and a plume that is the last thing to lie still.
  helmet: () => joined([
    lathe([[0.1, -0.16], [0.115, -0.05], [0.12, 0.03], [0.095, 0.12], [0.04, 0.165], [0, 0.17]], STEEL, 12), tinted(new THREE.ConeGeometry(m(0.1), m(0.12), 8).rotateX(-Math.PI / 2).translate(0, -m(0.03), -m(0.15)), STEEL),
    box(0, 0.035, -0.112, 0.17, 0.018, 0.03, IRON), ring(-0.15, 0.105, 0.01, GILT), ball(0, 0.2, 0.04, 0.025, 0.05, 0.1, RED), ball(0, 0.16, 0.13, 0.025, 0.09, 0.045, RED),
  ]),
  shield: () => joined([tinted(new THREE.CylinderGeometry(m(0.24), m(0.24), m(0.03), 18), RED), ring(0, 0.24, 0.018, STEEL), ball(0, 0.02, 0, 0.07, 0.04, 0.07, GILT)]),
  // Of brass, on three feet, with two arms.
  'tall candlestick': () => joined([
    rod([0, -0.62, 0], [0, 0.72, 0], 0.026, BRASS), ...[0, 1, 2].map((k) => rod([0, -0.55, 0], [Math.cos(k * 2.094) * 0.19, -0.7, Math.sin(k * 2.094) * 0.19], 0.022, BRASS)),
    ball(0, -0.25, 0, 0.055, 0.045, 0.055, GILT), ball(0, 0.35, 0, 0.05, 0.04, 0.05, GILT), rod([-0.16, 0.62, 0], [0, 0.45, 0], 0.017, BRASS), rod([0.16, 0.62, 0], [0, 0.45, 0], 0.017, BRASS),
    ...([[0, 0.73], [0.16, 0.65], [-0.16, 0.65]] as const).map(([x, y]) => tinted(new THREE.CylinderGeometry(m(0.062), m(0.03), m(0.035), 9).translate(m(x), m(y), 0), GILT)),
  ]),
  candle: candleAt,
  flame: () => joined([lathe([[0, -0.02], [0.013, 0.005], [0.011, 0.025], [0, 0.065]], 0xffd98a, 7), lathe([[0, -0.018], [0.006, 0.004], [0, 0.03]], 0xffffff, 6)]),
  stool: () => joined([tinted(new THREE.CylinderGeometry(m(0.2), m(0.2), m(0.05), 12).translate(0, m(0.215), 0), WOOD), ...[0, 1, 2].map((k) => rod([Math.cos(k * 2.094) * 0.12, 0.2, Math.sin(k * 2.094) * 0.12], [Math.cos(k * 2.094) * 0.19, -0.24, Math.sin(k * 2.094) * 0.19], 0.02, WOOD))]),
  pot: () => joined([lathe([[0, -0.13], [0.15, -0.13], [0.17, -0.09], [0.165, 0.11], [0.18, 0.13], [0.165, 0.13], [0.15, 0.1], [0.15, -0.1]], COPPER, 14), ...[-1, 1].map((side) => tinted(new THREE.TorusGeometry(m(0.045), m(0.01), 5, 8).translate(side * m(0.19), m(0.05), 0), IRON))]),
  pan: () => joined([lathe([[0, -0.045], [0.17, -0.045], [0.2, 0.04], [0.19, 0.045], [0.16, -0.03], [0, -0.03]], IRON, 14), rod([0.19, 0.03, 0], [0.42, 0.05, 0], 0.014, IRON, 5)]),
  'flower pot': () => joined([lathe([[0, -0.21], [0.13, -0.21], [0.185, 0.11], [0.21, 0.11], [0.215, 0.2], [0.19, 0.2], [0.175, 0.12], [0, 0.12]], TERRACOTTA, 14), ring(-0.02, 0.166, 0.007, 0x9a4f2f)]),
  'pot shard': () => tinted(new THREE.SphereGeometry(m(0.17), 3, 2, 0, 0.75, 1.1, 0.7).translate(-m(0.12), 0, -m(0.05)).rotateZ(Math.PI / 2), TERRACOTTA),
  earth: () => joined([ball(0, -0.005, 0, 0.165, 0.055, 0.165, EARTH), ball(0.05, 0.01, 0.03, 0.08, 0.05, 0.07, 0x4a3423), ball(-0.06, 0.005, -0.04, 0.07, 0.05, 0.08, 0x342317)]),
  plant: (look = PLAIN_LOOK) => potted(look),
  petal: (look = PLAIN_LOOK) => tinted(new THREE.SphereGeometry(m(0.03), 5, 3).scale(1, 0.3, 0.65), bloomsOf(look)?.blooms ?? POTTED[look.plant ?? 'any'].leaves[(['spring', 'summer', 'autumn'] as Season[]).indexOf(look.season)] ?? TWIG),
  // Pine staves and iron hoops; its middle is half way up.
  churn: () => joined([lathe([[0, -0.36], [0.185, -0.36], [0.14, 0.36], [0.125, 0.36], [0, 0.3]], PINE, 12), ...([[-0.29, 0.183], [0, 0.166], [0.3, 0.147]] as const).map(([y, r]) => ring(y, r, 0.009, IRON))]),
  'churn lid': () => joined([lathe([[0, 0.018], [0.15, 0.014], [0.15, -0.014], [0, -0.014]], 0x8d6841, 12), ring(0.016, 0.03, 0.008, IRON)]),
  dasher: () => joined([rod([0, -0.2, 0], [0, 0.22, 0], 0.014, PINE, 6), box(0, -0.2, 0, 0.1, 0.02, 0.03, PINE)]),
  pail: () => joined([lathe([[0, -0.13], [0.115, -0.13], [0.15, 0.13], [0.138, 0.13], [0.105, -0.11], [0, -0.11]], PINE, 11), ring(-0.07, 0.126, 0.007, IRON), ring(0.07, 0.145, 0.007, IRON), tinted(new THREE.TorusGeometry(m(0.148), m(0.006), 4, 10, Math.PI).rotateX(-0.9).translate(0, m(0.12), 0), IRON)]),
  broom: () => joined([rod([0, -0.52, 0], [0, 0.18, 0], 0.013, PINE, 6), lathe([[0, 0.4], [0.095, 0.38], [0.07, 0.24], [0.025, 0.14], [0, 0.14]], 0xb08a4a, 8), ring(0.22, 0.055, 0.008, 0x8a6a42)]),
  plinth: () => joined([box(0, -0.22, 0, 0.42, 0.08, 0.42, STONE), box(0, 0, 0, 0.33, 0.4, 0.33, STONE), box(0, 0.19, 0, 0.36, 0.03, 0.36, STONE), box(0, 0.232, 0, 0.4, 0.055, 0.4, STONE)]),
  statue: (look = PLAIN_LOOK) => figureOf(look, 'body'),
  'statue head': (look = PLAIN_LOOK) => figureOf(look, 'head'),
  beast: (look = PLAIN_LOOK) => beastOf(look, 'body'),
  'beast head': (look = PLAIN_LOOK) => beastOf(look, 'head'),
  lid: () => joined([lathe([[0, 0.03], [0.1, 0.02], [0.18, -0.005], [0.18, -0.015], [0, -0.015]], COPPER, 14), ball(0, 0.045, 0, 0.022, 0.02, 0.022, GILT)]),
};
