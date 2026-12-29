// The loot of the seven castles (#410): each castle's own few things, and its great prize. Fancy, and each unlike the rest and
// unlike any furniture at a glance, on a phone. In metres, each standing on its foot at the origin, its front along +z.
import * as THREE from 'three';
import type { ThingKind } from '../play/carry';
import { metres } from '../scale';
import { block, jewel, jewels, joined, lathe, orb, plate, ring, rod, type Shape, type Spot, tinted } from './tinted';

/** Gold as warm as the castle's gilding, its light and its shade. */
const [GILT, PALE_GILT, DEEP_GILT] = [0xd8882a, 0xf0b24a, 0x9c5a16];
const [SILVER, PALE_SILVER, DEEP_SILVER] = [0xa4acb6, 0xbcc6d0, 0x6d7580];
const [RUBY, SAPPHIRE, EMERALD, AMBER, PEARL] = [0xc01f30, 0x2b55c8, 0x1f9a5c, 0xe07a10, 0xf3ece0];
const [VELVET, NIGHT, JET, EBONY] = [0x7a1626, 0x23305e, 0x17151c, 0x2c211c];
const [BRASS, PALE_BRASS, DEEP_BRASS, WALNUT, BLACK_MARBLE] = [0xc9a032, 0xe8c65a, 0x7d5d14, 0x5e3620, 0x1d1a24];
const HONEY = 0xffb23c;
const [FUR, CREAM, DARK] = [0xd4641e, 0xf6e8cc, 0x1a1113];

const TURN = Math.PI * 2;
/** `many` places round the upright, each with the angle it is at. */
const round = <T>(many: number, make: (angle: number, i: number) => T, from = 0): T[] => Array.from({ length: many }, (_, i) => make(from + (i / many) * TURN, i));
const at = (angle: number, radius: number, y: number): Spot => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];

/** The orrery, in what stands still and what goes round, each planet in its own time: `rounds` is how many times a minute. */
const ORRERY = (() => {
  const [y, brass] = [0.3, DEEP_GILT];
  /** One planet out on its arm. */
  const planet = (rounds: number, a: number, far: number, high: number, size: number, colour: number, more: (x: number, py: number, z: number) => Shape[] = () => []) => ({
    rounds,
    make: (): Shape[] => {
      const [x, , z] = at(a, far, 0);
      return [rod([[0, high, 0], [x, high, z]], 0.006, brass, 5), rod([[x, high, z], [x, y - size * 0.9, z]], 0.006, brass, 5), orb([x, y, z], size, colour, [10, 8]), ...more(x, y, z)];
    },
  });
  return {
    still: (): Shape[] => [
      // Three lions' paws of feet, a drum of gears and the ring of the year.
      ...round(3, (a) => orb(at(a, 0.17, 0.02), [0.035, 0.02, 0.035], PALE_GILT, [7, 5]), 0.4), tinted(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 20).translate(0, 0.055, 0), EBONY),
      ...[[0.15, 0.09, PALE_GILT], [0.1, 0.108, GILT], [0.06, 0.126, PALE_GILT]].map(([r, h, colour]) => tinted(new THREE.CylinderGeometry(r, r, 0.018, 16).translate(0, h, 0), colour)),
      ...round(14, (a) => block([0.02, 0.016, 0.018], at(a, 0.154, 0.09), GILT, [0, -a, 0])),
      rod([[0, 0.12, 0], [0, y, 0]], 0.012, brass, 7), ring([0, 0.2, 0], 0.4, 0.011, PALE_GILT, [Math.PI / 2, 0, 0], TURN, [5, 40]), ...round(12, (a, i) => jewel(...at(a, 0.4, 0.214), [RUBY, SAPPHIRE, EMERALD][i % 3], 0.017)),
      ...round(4, (a) => rod([at(a, 0.06, 0.13), at(a, 0.25, 0.165), at(a, 0.4, 0.198)], 0.007, brass, 5), 0.6),
      // The sun, with its rays.
      orb([0, y, 0], 0.075, 0xffb52e, [14, 10]), ...round(12, (a, i) => { const [x, , z] = at(a, 0.078, 0); return tinted(new THREE.ConeGeometry(0.014, i % 2 ? 0.035 : 0.055, 5).rotateZ(-Math.PI / 2).translate(i % 2 ? 0.016 : 0.026, 0, 0).rotateY(-a).translate(x, y, z), PALE_GILT); }),
    ],
    planets: [
      planet(4, 0.5, 0.15, 0.15, 0.018, 0xc9c0b4),
      planet(2.6, 2.7, 0.21, 0.163, 0.027, 0xf0a868),
      planet(1.8, 4.4, 0.285, 0.176, 0.032, SAPPHIRE, (x, py, z) => [orb([x + 0.05, py + 0.016, z], 0.0105, PEARL, [7, 5]), orb([x, py + 0.012, z], [0.0325, 0.012, 0.0325], EMERALD, [10, 4])]),
      planet(1.2, 5.6, 0.34, 0.186, 0.022, RUBY),
      planet(0.7, 1.6, 0.43, 0.19, 0.055, 0xe0a860, (x, py, z) => [0.018, -0.014].map((up) => ring([x, py + up, z], 0.0535, 0.005, 0xb0602c, [Math.PI / 2, 0, 0], TURN, [4, 14]))),
      planet(0.45, 3.5, 0.52, 0.194, 0.044, 0xf0d49a, (x, py, z) => [0.066, 0.079].map((r) => ring([x, py, z], r, 0.0045, PALE_GILT, [Math.PI / 2 - 0.35, 0, 0.1], TURN, [4, 22]))),
    ],
  };
})();

const MADE = {
  // ------------------------------------------------------------- Mousehold
  Sausages: () => {
    // A string of four long fat ones, hung between two posts on a board, as a butcher has them.
    const twists: readonly (readonly [number, number])[] = [[-0.125, 0.245], [-0.096, 0.135], [0, 0.074], [0.096, 0.135], [0.125, 0.245]];
    const [meat, shade, gleam] = [0xb8482a, 0x9a3a20, 0xf09a70];
    return [
      block([0.31, 0.02, 0.1], [0, 0.01, 0], WALNUT), ...[-1, 1].flatMap((x) => [rod([[x * 0.135, 0.018, 0], [x * 0.135, 0.265, 0]], 0.0085, 0x7a4a2c, 6), orb([x * 0.135, 0.27, 0], 0.0135, 0x7a4a2c, [7, 4]), rod([[x * 0.137, 0.254, 0], [x * 0.123, 0.243, 0]], 0.0035, CREAM, 4)]),
      ...twists.slice(1).flatMap(([x1, y1], k) => {
        const [x0, y0] = twists[k];
        const [dx, dy] = [x1 - x0, y1 - y0];
        const long = Math.hypot(dx, dy);
        const on = (along: number, out: number, z = 0): Spot => [x0 + dx * along + (dy / long) * out, y0 + dy * along - (dx / long) * out, z];
        return [
          rod([on(0.04, 0), on(0.13, 0.008), on(0.5, 0.017), on(0.87, 0.008), on(0.96, 0)], [0.006, 0.0225, 0.0235, 0.024, 0.024, 0.0235, 0.0225, 0.006], k % 2 ? shade : meat, 8),
          rod([on(0.24, 0.004, 0.0215), on(0.76, 0.004, 0.0215)], 0.0035, gleam, 4),
          ...(k ? [orb([x0, y0, 0], 0.0085, CREAM, [6, 4]), rod([[x0, y0, 0.004], [x0 + 0.004, y0 - 0.018, 0.012]], 0.0025, CREAM, 3)] : []),
        ];
      }),
    ];
  },
  'Game pie': () => {
    // In its deep clay dish, with a rim that somebody pressed with a thumb, slits for the steam, and leaves of pastry.
    const [clay, crust, gold, dark] = [0x8e3d20, 0xb86c22, 0xd9953c, 0x55280c];
    return [
      lathe([[0, 0], [0.09, 0], [0.095, 0.008], [0.125, 0.072], [0.128, 0.08], [0.1, 0.08]], clay, 18), lathe([[0.1105, 0.034], [0.1165, 0.041], [0.1155, 0.05]], 0xdd9468, 18),
      lathe([[0.122, 0.078], [0.112, 0.104], [0.085, 0.128], [0.05, 0.143], [0, 0.149]], crust, 18),
      ...round(16, (a) => orb(at(a, 0.122, 0.087), [0.0235, 0.0145, 0.0235], gold, [5, 3])),
      ...round(5, (a) => rod([at(a, 0.034, 0.1475), at(a, 0.066, 0.1385), at(a, 0.094, 0.1225)], 0.0068, dark, 4)),
      ...round(5, (a) => orb([0, 0, 0], [0.027, 0.005, 0.0125], gold, [5, 3]).rotateZ(-0.36).translate(0.064, 0.1435, 0).rotateY(-a), Math.PI / 5), orb([0, 0.151, 0], [0.0165, 0.01, 0.0165], gold, [8, 4]),
    ];
  },
  'Honey cake': () => {
    // Three rounds of it with cream between, a slice out, and the honey still going down its sides.
    const [open, turn, wide, foot] = [0.95, 0.25, 0.09, 0.02];
    const [sponge, cream, honey] = [0xb06a2c, 0xfff2d4, 0xf0980c];
    const layer = (low: number, high: number, r: number, colour: number, isTop = false): Shape[] => [
      tinted(new THREE.CylinderGeometry(r, r, high - low, 16, 1, !isTop, open / 2 + turn, TURN - open).translate(0, (low + high) / 2, 0), colour),
      ...[open / 2 + turn, -open / 2 + turn].map((a, way) => tinted(new THREE.PlaneGeometry(r, high - low).rotateY(way ? Math.PI : 0).translate(r / 2, (low + high) / 2, 0).rotateY(a - Math.PI / 2), colour === sponge ? 0xe0a050 : colour)),
    ];
    const drip = (a: number, long: number): Shape => rod([[Math.sin(a) * 0.08, 0.2, Math.cos(a) * 0.08], [Math.sin(a) * 0.093, 0.196, Math.cos(a) * 0.093], [Math.sin(a) * 0.0945, 0.176 - long, Math.cos(a) * 0.0945]], [0.008, 0.009, 0.0105], honey, 5);
    return [
      lathe([[0, 0], [0.122, 0], [0.124, 0.008], [0.12, foot - 0.002], [0, foot - 0.002]], WALNUT, 16),
      ...layer(foot, 0.067, wide, sponge), ...layer(0.067, 0.08, wide + 0.003, cream), ...layer(0.08, 0.127, wide, sponge), ...layer(0.127, 0.14, wide + 0.003, cream), ...layer(0.14, 0.19, wide, sponge), ...layer(0.19, 0.202, wide + 0.003, honey, true),
      ...[[1.05, 0.03], [1.7, 0.075], [2.4, 0.02], [3.1, 0.055], [3.8, 0.03], [4.5, 0.08], [5.2, 0.025], [5.8, 0.055]].map(([a, long]) => drip(a, long)),
      // Walnuts on top.
      ...[1.2, 2.3, 3.4, 4.5, 5.6].map((a) => orb([Math.sin(a) * 0.06, 0.206, Math.cos(a) * 0.06], [0.0135, 0.009, 0.0115], 0x7a4520, [6, 4])),
    ];
  },
  'Vintage cheese': () => {
    // A whole wheel but for a wedge, which lies before it: forty years of rind, and holes all round it, or from behind it is a cake.
    const [open, high, wide, foot] = [1.15, 0.12, 0.14, 0.018];
    const [rind, paste, hole] = [0xd08a2a, 0xffdf70, 0xc07c12];
    const wedge = (from: number, arc: number, x: number, z: number): Shape[] => [
      tinted(new THREE.CylinderGeometry(wide, wide, high, Math.ceil(arc * 4.4), 1, true, from, arc).translate(x, foot + high / 2, z), rind),
      tinted(new THREE.CylinderGeometry(wide * 0.985, wide, high * 0.06, Math.ceil(arc * 4.4), 1, false, from, arc).translate(x, foot + high * 1.03, z), 0xe0a040),
      // Where it was cut, both ways.
      ...[[from + arc, 1], [from, -1]].map(([a, way]) => tinted(new THREE.PlaneGeometry(wide, high * 1.06).rotateY(way > 0 ? 0 : Math.PI).translate(wide / 2, foot + high * 0.53, 0).rotateY(a - Math.PI / 2).translate(x, 0, z), paste)),
      ...[[0.3, 0.7, 0.012], [0.55, 0.35, 0.016], [0.8, 0.72, 0.013], [0.82, 0.22, 0.009], [0.22, 0.28, 0.008]].flatMap(([out, up, r], i) => [[from + arc, 1], [from, -1]].map(([a, way]) => {
        const far = wide * (way > 0 ? out : 1.02 - out);
        return orb([0, 0, 0], [r, r, 0.0016], hole, [9, 5]).rotateY(a - Math.PI / 2).translate(x + Math.sin(a) * far, foot + high * (i % 2 && way < 0 ? 1 - up : up), z + Math.cos(a) * far);
      })),
    ];
    return [
      // Its board.
      lathe([[0, 0], [0.165, 0], [0.17, 0.008], [0.165, foot], [0, foot]], 0x5d3b20, 26),
      ...wedge(open / 2 + 0.35, TURN - open, -0.012, -0.012), ...wedge(0.2, 0.5, 0.012, 0.03),
      // Holes in its rind, all round and on top, of every size; and the blue of its age here and there.
      ...[[1.75, 0.08, 0.02], [2.15, 0.04, 0.013], [2.6, 0.082, 0.015], [3.0, 0.045, 0.021], [3.5, 0.09, 0.013], [3.9, 0.05, 0.017], [4.35, 0.085, 0.02], [4.8, 0.04, 0.014], [5.2, 0.088, 0.013], [5.65, 0.055, 0.02], [6.1, 0.09, 0.014]].map(([a, y, r]) => orb([0, 0, 0], [r, r, 0.003], 0x7a430c, [10, 6]).rotateY(a).translate(Math.sin(a) * wide * 0.99 - 0.012, foot + y, Math.cos(a) * wide * 0.99 - 0.012)),
      ...[[2.3, 0.09, 0.017], [3.3, 0.06, 0.012], [4.1, 0.1, 0.019], [5.1, 0.055, 0.015], [5.9, 0.105, 0.013]].map(([a, out, r]) => orb([Math.sin(a) * out - 0.012, foot + high * 1.06, Math.cos(a) * out - 0.012], [r, 0.0025, r], 0x7a430c, [10, 6])),
      ...[[1.95, 0.102, 0.012], [3.25, 0.1, 0.011], [4.6, 0.02, 0.013], [5.4, 0.022, 0.012]].map(([a, y, r]) => orb([0, 0, 0], [r * 1.5, r * 0.6, 0.002], 0x8d9a86, [8, 5]).rotateY(a).translate(Math.sin(a) * wide * 0.992 - 0.012, foot + y, Math.cos(a) * wide * 0.992 - 0.012)),
    ];
  },
  // ------------------------------------------------------------- Belfry Crag
  'Music box': () => [
    // Open, with its dancer up, and the handle that turns her.
    block([0.17, 0.06, 0.12], [0, 0.036, 0], WALNUT), block([0.18, 0.008, 0.13], [0, 0.004, 0], GILT), block([0.176, 0.006, 0.126], [0, 0.067, 0], GILT), block([0.156, 0.002, 0.106], [0, 0.0705, 0], VELVET),
    block([0.17, 0.118, 0.014], [0, 0.13, -0.073], WALNUT, [-0.22, 0, 0]), block([0.146, 0.096, 0.004], [0, 0.132, -0.0645], 0xbfe0ee, [-0.22, 0, 0]), ...[-1, 1].map((x) => block([0.006, 0.1, 0.006], [x * 0.076, 0.132, -0.0635], GILT, [-0.22, 0, 0])),
    // A quaver in gold on its front.
    ...[-0.016, 0.018].flatMap((x) => [orb([x, 0.026, 0.0615], [0.0085, 0.0065, 0.002], PALE_GILT, [8, 4]), block([0.0035, 0.032, 0.003], [x + 0.007, 0.041, 0.0615], PALE_GILT)]), block([0.0375, 0.007, 0.003], [0.008, 0.055, 0.0615], PALE_GILT),
    rod([[0.085, 0.036, 0.01], [0.108, 0.036, 0.01]], 0.005, GILT), rod([[0.108, 0.036, 0.01], [0.108, 0.075, 0.01]], 0.005, GILT), rod([[0.106, 0.075, 0.01], [0.13, 0.075, 0.01]], 0.008, EBONY, 7),
    tinted(new THREE.CylinderGeometry(0.026, 0.028, 0.009, 14).translate(0, 0.076, 0), PALE_GILT),
    // The dancer, on the point of one foot.
    rod([[0, 0.08, 0], [0, 0.112, 0]], [0.0028, 0.005], CREAM), rod([[0.002, 0.108, 0], [0.018, 0.1, 0], [0.004, 0.092, 0.002]], 0.0036, CREAM),
    tinted(new THREE.ConeGeometry(0.036, 0.014, 14).translate(0, 0.121, 0), 0xf7a9c4), tinted(new THREE.ConeGeometry(0.026, 0.012, 12).translate(0, 0.127, 0), 0xffd3e2), rod([[0, 0.122, 0], [0, 0.15, 0]], [0.006, 0.0088], 0xf7a9c4, 7),
    ...[-1, 1].map((x) => rod([[x * 0.007, 0.148, 0], [x * 0.024, 0.165, 0], [x * 0.006, 0.187, 0.002]], [0.0042, 0.0028], CREAM)), orb([0, 0.163, 0], 0.0095, CREAM), orb([0, 0.1725, -0.002], [0.0055, 0.005, 0.0055], DARK, [6, 5]), orb([0, 0.166, -0.003], [0.0098, 0.008, 0.0088], DARK, [7, 5]),
  ],
  'Brass hand bell': () => [
    lathe([[0.05, 0.006], [0.066, 0], [0.069, 0.006], [0.054, 0.028], [0.045, 0.062], [0.036, 0.086], [0.018, 0.099], [0, 0.101]], BRASS, 18),
    lathe([[0.0585, 0.0215], [0.0625, 0.0245], [0.0555, 0.0285]], DEEP_BRASS, 18), lathe([[0.041, 0.074], [0.0435, 0.0765], [0.038, 0.081]], DEEP_BRASS, 18),
    lathe([[0, 0.098], [0.014, 0.098], [0.015, 0.105], [0.008, 0.113], [0.0125, 0.145], [0.015, 0.168], [0.012, 0.19], [0.006, 0.199], [0, 0.2]], EBONY, 10),
    lathe([[0.0135, 0.1], [0.0165, 0.104], [0.0125, 0.109]], BRASS, 10), orb([0, 0.012, 0], 0.014, DEEP_BRASS, [7, 5]),
  ],
  'Jewelled hat': () => {
    // A mitre, two peaks and the dip between them, standing by itself.
    const [many, side, peak] = [28, 0.135, 0.27];
    const edge = (a: number): Spot => { const front = Math.abs(Math.sin(a)); return [Math.cos(a) * 0.1, side + (peak - side) * front ** 2.2, Math.sin(a) * (0.066 - 0.038 * front ** 3)]; };
    const foot = (a: number, out = 1): Spot => [Math.cos(a) * 0.078 * out, 0, Math.sin(a) * 0.066 * out];
    const part = (a: number, up: number, out = 1): Spot => { const [low, high] = [foot(a), edge(a)]; const belly = 1 + 0.12 * Math.sin(up * Math.PI); return [(low[0] + (high[0] - low[0]) * up) * belly * out, high[1] * up, (low[2] + (high[2] - low[2]) * up) * belly * out]; };
    /** So much of it, from one height to another, seen from without or within. */
    const cloth = (from: number, to: number, out: number, colour: number, isWithin = false, arc: readonly [number, number] = [0, TURN]): Shape => {
      const at: number[] = [];
      const steps = Math.max(2, Math.round((many * (arc[1] - arc[0])) / TURN));
      for (let i = 0; i < steps; i++) for (const [low, high] of [0, 1, 2, 3].map((k) => [k, k + 1].map((n) => from + ((to - from) * n) / 4))) {
        const [a, b] = [i, i + 1].map((n) => arc[0] + ((arc[1] - arc[0]) * n) / steps);
        const [p, q, r, s] = [part(a, low, out), part(b, low, out), part(b, high, out), part(a, high, out)];
        at.push(...(isWithin ? [p, q, r, p, r, s] : [p, r, q, p, s, r]).flat());
      }
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      shape.computeVertexNormals();
      return tinted(shape, colour);
    };
    const [front, back] = [Math.PI / 2, -Math.PI / 2];
    return [
      cloth(0, 1, 1, 0xfbf3df), cloth(0, 1, 0.95, VELVET, true), cloth(0.0, 0.16, 1.02, GILT),
      ...[front, back].map((a) => cloth(0.14, 0.99, 1.025, GILT, false, [a - 0.16, a + 0.16])),
      ...[0, Math.PI].map((from) => rod(Array.from({ length: 9 }, (_, i) => edge(from + (i / 8) * Math.PI)), 0.0055, PALE_GILT, 4)),
      // Its jewels: one great one, and a row of them round the band.
      ...[1, -1].flatMap((z) => { const a = (z * Math.PI) / 2; const [x, y, out] = part(a, 0.52, 1.06); return [jewel(x, y, out, RUBY, 0.021), ...[0.3, 0.76].map((up) => { const [, high, far] = part(a, up, 1.05); return jewel(0, high, far, SAPPHIRE, 0.011); })]; }),
      ...[1, -1].flatMap((z) => [-1, 1].map((x) => { const [px, py, pz] = part((z * Math.PI) / 2 - x * z * 0.62, 0.5, 1.03); return jewel(px, py, pz, EMERALD, 0.014); })),
      ...round(12, (a, i) => { const [x, , z] = foot(a, 1.05); return jewel(x, 0.013, z, [RUBY, EMERALD, SAPPHIRE][i % 3], 0.0095); }),
    ];
  },
  'Jewelled bell': () => [
    // Silver, in a frame of its own, with stones all round its rim and a great blue one for its clapper.
    block([0.3, 0.022, 0.14], [0, 0.011, 0], EBONY), block([0.27, 0.01, 0.115], [0, 0.027, 0], GILT),
    ...[-1, 1].flatMap((side) => [rod([[side * 0.125, 0.03, 0], [side * 0.13, 0.18, 0], [side * 0.105, 0.31, 0], [0, 0.365, 0]], [0.012, 0.009, 0.009, 0.01], DEEP_GILT, 6), orb([side * 0.126, 0.04, 0], 0.018, PALE_GILT)]),
    orb([0, 0.378, 0], 0.017, PALE_GILT), jewel(0, 0.402, 0, SAPPHIRE, 0.013),
    lathe([[0.06, 0.112], [0.098, 0.104], [0.104, 0.112], [0.076, 0.145], [0.066, 0.205], [0.06, 0.255], [0.036, 0.29], [0, 0.297]], PALE_SILVER, 18),
    lathe([[0.0835, 0.13], [0.0915, 0.137], [0.0755, 0.147]], GILT, 18), lathe([[0.0645, 0.222], [0.068, 0.228], [0.0635, 0.234]], GILT, 18),
    ...round(12, (a, i) => jewel(...at(a, 0.1, 0.118), [RUBY, EMERALD, SAPPHIRE, AMBER][i % 4], 0.0135)),
    rod([[0, 0.29, 0], [0, 0.345, 0]], 0.009, DEEP_GILT), rod([[0, 0.19, 0], [0, 0.1, 0]], 0.006, DEEP_GILT),
    tinted(new THREE.IcosahedronGeometry(0.036).translate(0, 0.076, 0), SAPPHIRE),
  ],
  // ------------------------------------------------------------- Houndsmoor
  'Silver dog bowl': () => {
    // Wide at its foot, so that nobody of whatever size can tip it up, with a bone on its side and a great one across it.
    const lie = (x: number, y: number, z: number): Spot => [x, y, z * (0.122 - (y - 0.02) * 0.3)];
    const bone = (from: Spot, to: Spot, thick: number, knob: number): Shape[] => {
      const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
      const across = new THREE.Vector3(0, 0, 1).cross(b.clone().sub(a)).normalize().multiplyScalar(knob * 0.8);
      return [rod([from, to], thick, CREAM, 7), ...[a, b].flatMap((end) => [-1, 1].map((side) => orb(end.clone().addScaledVector(across, side).toArray(), knob, CREAM, [8, 6])))];
    };
    return [
      lathe([[0, 0.004], [0.12, 0], [0.124, 0.007], [0.1, 0.084], [0.102, 0.09], [0.092, 0.091], [0.08, 0.05], [0, 0.044]], 0x8d97a4, 20),
      lathe([[0.1195, 0.0115], [0.1235, 0.013], [0.1165, 0.0245]], DEEP_SILVER, 20),
      ...[1, -1].flatMap((z) => [rod([lie(-0.034, 0.047, z), lie(0.034, 0.047, z)], 0.0085, JET, 6), ...[-1, 1].flatMap((x) => [0.037, 0.058].map((y) => orb(lie(x * 0.04, y, z), 0.0125, JET, [7, 5])))]),
      ...bone([-0.074, 0.092, 0.022], [0.076, 0.128, -0.022], 0.0165, 0.025),
    ];
  },
  'Hunting horn': () => {
    // A cow's horn, tipped and mouthed with silver, on its red cord.
    const way = Array.from({ length: 11 }, (_, i): Spot => { const a = Math.PI * (1.14 + (i / 10) * 0.8); return [Math.cos(a) * 0.12 - 0.01, 0.17 + Math.sin(a) * 0.125, 0]; });
    const wide = [0.008, 0.012, 0.017, 0.023, 0.031, 0.042];
    const at01 = (share: number) => { const k = share * (wide.length - 1); const j = Math.min(Math.floor(k), wide.length - 2); return wide[j] + (wide[j + 1] - wide[j]) * (k - j); };
    const [mouth, lip] = [way[10], way[0]];
    return [
      rod(way.slice(0, 5), [at01(0), at01(0.2), at01(0.4)], 0x4a2c18, 8), rod(way.slice(4), [at01(0.4), at01(0.7), at01(1)], 0xb98246, 8),
      ...[4, 8].map((i) => { const [x, y] = way[i]; const [px, py] = way[i - 1]; return ring([x, y, 0], at01(i / 10) + 0.001, 0.0055, PALE_SILVER, [Math.PI / 2, 0, Math.atan2(y - py, x - px) - Math.PI / 2], TURN, [5, 14]); }),
      ring([mouth[0], mouth[1], 0], 0.043, 0.007, PALE_SILVER, [Math.PI / 2, 0, -0.18], TURN, [6, 16]), orb([mouth[0], mouth[1] - 0.001, 0], [0.041, 0.004, 0.041], JET, [12, 4]),
      rod([lip, [lip[0] - 0.006, lip[1] + 0.022, 0]], [0.009, 0.006], PALE_SILVER, 7), orb([lip[0] - 0.0065, lip[1] + 0.025, 0], [0.011, 0.005, 0.011], PALE_SILVER, [8, 5]),
      block([0.13, 0.014, 0.06], [-0.01, 0.007, 0], EBONY), ...[-0.055, 0.035].map((x) => rod([[x, 0.012, 0], [x * 1.02, 0.056, 0]], 0.007, EBONY)),
      rod([way[2], [-0.07, 0.2, 0.012], [-0.005, 0.232, 0.016], [0.06, 0.205, 0.012], way[8]], 0.0042, RUBY, 4), orb([-0.005, 0.233, 0.016], 0.01, RUBY, [6, 4]), rod([[-0.005, 0.228, 0.018], [-0.003, 0.19, 0.024]], [0.004, 0.0095], RUBY, 6),
    ];
  },
  'Ruby collar': () => {
    // By itself, held up by a post at each side: a broad band done up at the top, and at the bottom somebody's tag, a bone in gold.
    // On a carved dog everybody saw the dog.
    const [wide, deep, up] = [0.075, 0.052, 0.2];
    const [red, gold] = [0xb81228, 0xe8a02c];
    const upright = (shape: Shape): Shape => shape.rotateX(Math.PI / 2).translate(0, up, 0);
    return [
      block([0.17, 0.014, 0.08], [0, 0.007, 0], EBONY), ...[-1, 1].map((x) => rod([[x * 0.079, 0.012, 0], [x * 0.076, up - 0.01, 0]], 0.0065, EBONY, 6)),
      ...[tinted(new THREE.CylinderGeometry(wide, wide, deep, 24, 1, true), red), tinted(new THREE.CylinderGeometry(wide - 0.011, wide - 0.011, deep, 24, 1, true).scale(-1, 1, 1), 0x6a0f1c), ...[-1, 1].map((side) => tinted(new THREE.RingGeometry(wide - 0.011, wide, 24, 1).rotateX((-side * Math.PI) / 2).translate(0, (side * deep) / 2, 0), red))].map(upright),
      // Rubies as large as studs, on it all round and on both its edges.
      ...round(10, (a) => jewel(Math.cos(a) * (wide + 0.003), up + Math.sin(a) * (wide + 0.003), 0, 0xff3a54, 0.0155), Math.PI / 2 + Math.PI / 10),
      ...[-1, 1].flatMap((side) => round(10, (a) => jewel(Math.cos(a) * (wide - 0.005), up + Math.sin(a) * (wide - 0.005), side * (deep / 2 + 0.001), 0xff8090, 0.0068), Math.PI / 2 + Math.PI / 10)),
      ...[-1, 1].flatMap((side) => [block([0.05, 0.012, 0.009], [0, up + wide + 0.003, side * 0.031], gold), block([0.009, 0.012, 0.07], [side * 0.0215, up + wide + 0.004, 0], gold)]),
      ring([0, up - wide - 0.006, 0], 0.011, 0.0038, gold, [0, 0, 0], TURN, [4, 10]),
      rod([[-0.034, up - wide - 0.043, 0.004], [0.034, up - wide - 0.043, 0.004]], 0.0135, DEEP_GILT, 7), ...[-1, 1].flatMap((x) => [-0.0155, 0.0155].map((off) => orb([x * 0.039, up - wide - 0.043 + off, 0.004], [0.0195, 0.0195, 0.013], DEEP_GILT, [9, 6]))),
    ];
  },
  'Hunting cup': () => {
    /** A hound that has leapt up at the cup's lip: its paws on it, its tail curled at the stem. */
    const hound = (side: number): Shape[] => [
      rod([[side * 0.06, 0.135, 0], [side * 0.115, 0.15, 0], [side * 0.142, 0.21, 0], [side * 0.132, 0.275, 0], [side * 0.137, 0.312, 0]], [0.012, 0.02, 0.026, 0.022, 0.015], GILT, 7),
      orb([side * 0.137, 0.33, 0], [0.021, 0.019, 0.017], GILT), rod([[side * 0.128, 0.332, 0], [side * 0.098, 0.338, 0]], [0.012, 0.007], GILT), orb([side * 0.095, 0.34, 0], 0.006, JET, [5, 4]),
      ...[-1, 1].flatMap((z) => [
        rod([[side * 0.133, 0.27, z * 0.014], [side * 0.106, 0.268, z * 0.018], [side * 0.092, 0.292, z * 0.018]], 0.0065, GILT),
        orb([side * 0.148, 0.326, z * 0.017], [0.009, 0.02, 0.005], EBONY, [5, 5]), orb([side * 0.128, 0.338, z * 0.013], 0.0035, RUBY, [4, 3]),
      ]),
      rod([[side * 0.062, 0.135, 0], [side * 0.075, 0.108, 0], [side * 0.105, 0.104, 0], [side * 0.112, 0.122, 0]], [0.009, 0.006, 0.005, 0.003], GILT),
    ];
    return [
      lathe([[0, 0], [0.085, 0], [0.085, 0.014], [0.066, 0.022], [0.03, 0.04], [0.02, 0.075], [0.033, 0.09], [0.02, 0.105], [0.026, 0.125], [0.07, 0.16], [0.088, 0.22], [0.092, 0.292], [0.098, 0.3], [0.09, 0.3], [0.082, 0.22], [0, 0.17]], PALE_SILVER, 18),
      lathe([[0.088, 0.206], [0.093, 0.214], [0.0895, 0.222]], RUBY, 18), ...jewels(0.034, 0.09, 6, RUBY, 0.011), ...jewels(0.093, 0.262, 10, EMERALD, 0.009),
      // Its lid, with the moor's one tree on it.
      lathe([[0.094, 0.3], [0.09, 0.312], [0.05, 0.335], [0.016, 0.345], [0, 0.346]], PALE_SILVER, 18), rod([[0, 0.343, 0], [0.006, 0.375, 0], [0.018, 0.395, 0]], [0.008, 0.006, 0.004], GILT), orb([0.02, 0.402, 0], [0.028, 0.013, 0.018], EMERALD),
      ...hound(1), ...hound(-1),
    ];
  },
  // ------------------------------------------------------------- Goosemere
  'Jewelled book': () => {
    // Leant on its rest, so that its cover is seen, with a cross on it.
    const [lean, up, out] = [-0.36, 0.024, 0.012];
    const on = (shape: Shape): Shape => shape.rotateX(lean).translate(0, up, out);
    const [w, h, t] = [0.15, 0.2, 0.046];
    return [
      block([0.16, 0.018, 0.12], [0, 0.009, -0.01], EBONY), block([0.16, 0.022, 0.014], [0, 0.026, 0.044], EBONY), rod([[0, 0.012, -0.062], [0, 0.13, -0.066]], 0.008, EBONY),
      ...[
        block([w, h, t], [0, h / 2, 0], NIGHT), block([w * 0.95, h * 0.95, t * 0.7], [0.007, h / 2, 0], 0xeee4c8), block([0.014, h, t * 1.04], [-w / 2, h / 2, 0], 0x182344),
        ...[-1, 1].flatMap((x) => [0.012, h - 0.012].map((y) => block([0.034, 0.03, 0.004], [x * (w / 2 - 0.016), y + (y < 0.1 ? 0.002 : -0.002), t / 2 + 0.0005], GILT))),
        block([0.016, 0.13, 0.005], [0, h / 2, t / 2 + 0.001], PALE_GILT), block([0.08, 0.016, 0.005], [0, h / 2 + 0.024, t / 2 + 0.001], PALE_GILT),
        jewel(0, h / 2 + 0.024, t / 2 + 0.005, RUBY, 0.017), ...[-1, 1].flatMap((x) => [0.016, h - 0.016].map((y) => jewel(x * (w / 2 - 0.016), y, t / 2 + 0.004, EMERALD, 0.011))),
        ...[0.05, 0.15].map((y) => block([0.012, 0.012, t * 1.08], [w / 2 + 0.001, y, 0], GILT)),
      ].map(on),
    ];
  },
  'Silver frog': () => [
    lathe([[0, 0], [0.056, 0], [0.054, 0.012], [0, 0.014]], EMERALD, 9),
    orb([0, 0.038, -0.006], [0.034, 0.027, 0.036], PALE_SILVER, [9, 7]), orb([0, 0.06, 0.018], [0.029, 0.018, 0.024], PALE_SILVER, [9, 6]),
    ...[-1, 1].flatMap((x) => [
      orb([x * 0.018, 0.079, 0.016], 0.0105, PALE_SILVER, [7, 5]), jewel(x * 0.02, 0.081, 0.023, EMERALD, 0.0085),
      orb([x * 0.036, 0.03, -0.014], [0.015, 0.018, 0.027], DEEP_SILVER, [7, 5]), rod([[x * 0.026, 0.036, 0.022], [x * 0.034, 0.018, 0.03]], [0.008, 0.005], DEEP_SILVER), orb([x * 0.036, 0.016, 0.036], [0.013, 0.004, 0.012], PALE_SILVER, [6, 4]),
    ]),
    plate([[-0.015, 0], [-0.017, 0.012], [-0.007, 0.006], [0, 0.017], [0.007, 0.006], [0.017, 0.012], [0.015, 0]], 0.004, [0, 0.077, -0.004], PALE_GILT),
  ].map((part) => part.scale(1.45, 1.45, 1.45)),
  'Pearl fan': () => {
    const blades = Array.from({ length: 9 }, (_, i) => (i / 8 - 0.5) * 2.3);
    return [
      block([0.09, 0.014, 0.05], [0, 0.007, 0], EBONY), rod([[0, 0.012, 0], [0, 0.04, 0]], 0.007, GILT),
      ...blades.map((a, i) => plate([[-0.004, 0], [-0.018, 0.13], [0, 0.146], [0.018, 0.13], [0.004, 0]], 0.0025, [0, 0.036, (i - 4) * 0.0022], i % 2 ? 0xd9c7e6 : PEARL, [0, 0, -a])),
      ...blades.map((a, i) => orb([Math.sin(a) * 0.146, 0.036 + Math.cos(a) * 0.146, (i - 4) * 0.0022 + 0.001], 0.008, i % 2 ? PALE_GILT : PEARL, [6, 5])),
      ring([0, 0.036, 0.004], 0.088, 0.003, PALE_GILT, [0, 0, Math.PI / 2 - 1.15], 2.3, [4, 14]), jewel(0, 0.038, 0.013, SAPPHIRE, 0.013),
    ];
  },
  'Golden egg': () => [
    // In a nest of silver twigs, which is all the wear it has ever had.
    lathe([[0, 0], [0.1, 0], [0.096, 0.012], [0.05, 0.026], [0, 0.03]], DEEP_SILVER, 14),
    ...round(3, (a, i) => ring([Math.cos(a) * 0.006, 0.05 + i * 0.013, Math.sin(a) * 0.006], 0.112 + i * 0.008, 0.012, i % 2 ? SILVER : PALE_SILVER, [Math.PI / 2 + 0.07 * Math.cos(a * 2), 0, 0.07 * Math.sin(a * 2 + 1)], TURN, [5, 16])),
    ...round(9, (a, i) => rod([at(a, 0.092, 0.03), at(a + 0.35, 0.13, 0.07), at(a + 0.6, 0.142, 0.098 + (i % 3) * 0.01)], [0.007, 0.006, 0.002], i % 2 ? DEEP_SILVER : PALE_SILVER, 4)),
    lathe([[0, 0.04], [0.05, 0.05], [0.086, 0.09], [0.098, 0.14], [0.094, 0.19], [0.076, 0.243], [0.046, 0.283], [0.02, 0.299], [0, 0.302]], PALE_GILT, 20),
    ...[[0.0985, 0.15], [0.0805, 0.235]].map(([r, y]) => lathe([[r - 0.003, y - 0.006], [r + 0.0035, y], [r - 0.004, y + 0.006]], DEEP_GILT, 20)),
    ...jewels(0.0935, 0.192, 8, SAPPHIRE, 0.012), ...round(8, (a) => orb(at(a, 0.0945, 0.192), 0.0065, PEARL, [5, 4]), Math.PI / 8), jewel(0, 0.307, 0, SAPPHIRE, 0.012),
  ].map((part) => part.scale(1.32, 1.32, 1.32)),
  // ------------------------------------------------------------- Bearbridge
  'Marble king': () => [
    // Black marble, with the white in it that marble has.
    lathe([[0, 0], [0.056, 0], [0.058, 0.01], [0.05, 0.022], [0.052, 0.03], [0.036, 0.044], [0.025, 0.07], [0.021, 0.13], [0.026, 0.146], [0.04, 0.152], [0.04, 0.16], [0.026, 0.166], [0.024, 0.174], [0.04, 0.212], [0.036, 0.22], [0.016, 0.23], [0, 0.232]], BLACK_MARBLE, 20),
    ...([[0.026, 0.0505], [0.156, 0.04]] as const).map(([y, r]) => ring([0, y, 0], r, 0.003, 0xcfcad8, [Math.PI / 2, 0, 0], TURN, [4, 20])),
    block([0.013, 0.05, 0.013], [0, 0.254, 0], BLACK_MARBLE), block([0.038, 0.013, 0.013], [0, 0.26, 0], BLACK_MARBLE),
    ...[0.5, 2.3, 4.2].flatMap((a) => [rod([at(a, 0.031, 0.052), at(a + 0.35, 0.0248, 0.085), at(a + 0.2, 0.0225, 0.118)], 0.0015, 0xa8a2b4, 3), rod([at(a + 1, 0.0285, 0.184), at(a + 1.3, 0.0365, 0.206)], 0.0014, 0xa8a2b4, 3)]),
  ],
  'Silver fish': () => {
    // As one is mounted: side on, its mouth a little open, with rubies all along it.
    const [x, y] = [0.008, 0.1];
    const both = (make: (z: number) => Shape[]) => [-1, 1].flatMap(make);
    return [
      lathe([[0, 0], [0.056, 0], [0.054, 0.012], [0, 0.014]], EBONY, 12), rod([[0, 0.012, 0], [0, 0.07, 0]], 0.0065, GILT),
      orb([x, y, 0], [0.084, 0.043, 0.023], PALE_SILVER, [16, 10]), orb([x + 0.062, y - 0.002, 0], [0.032, 0.03, 0.0185], SILVER, [10, 8]), ...[0.008, -0.009].map((up) => orb([x + 0.091, y + up - 0.002, 0], [0.0085, 0.0058, 0.009], PALE_SILVER, [7, 5])),
      plate([[0.004, 0.01], [-0.052, 0.05], [-0.036, 0], [-0.052, -0.05], [0.004, -0.01]], 0.008, [x - 0.072, y, -0.004], DEEP_SILVER),
      plate([[-0.034, 0], [-0.046, 0.032], [-0.012, 0.03], [0.034, 0]], 0.007, [x, y + 0.037, -0.0035], DEEP_SILVER), plate([[-0.022, 0], [-0.036, -0.026], [0.012, 0]], 0.007, [x + 0.026, y - 0.037, -0.0035], DEEP_SILVER),
      ...both((z) => [
        orb([x + 0.066, y + 0.011, z * 0.0165], [0.0088, 0.0088, 0.004], 0xffffff, [8, 6]), orb([x + 0.067, y + 0.011, z * 0.02], [0.0048, 0.0048, 0.0025], JET, [6, 5]),
        rod([[x + 0.046, y + 0.027, z * 0.0145], [x + 0.037, y, z * 0.0225], [x + 0.046, y - 0.027, z * 0.0145]], 0.0028, DEEP_SILVER, 4), plate([[0, 0.008], [-0.032, 0.014], [-0.026, -0.012], [0, -0.006]], 0.003, [x + 0.028, y - 0.013, z * 0.0235 - 0.0015], DEEP_SILVER),
        ...[-0.05, -0.028, -0.006, 0.016].map((along) => jewel(x + along, y + 0.009, z * 0.0235 * Math.sqrt(1 - (along / 0.084) ** 2), RUBY, 0.0075)),
      ]),
    ];
  },
  'Amber necklace': () => [
    lathe([[0, 0], [0.066, 0], [0.064, 0.01], [0.05, 0.02], [0.036, 0.066], [0.032, 0.125], [0.027, 0.142], [0, 0.148]], EBONY, 12),
    ...round(16, (a) => { const [x, , z] = at(a, 1, 0); const low = Math.max(0, z); return orb([x * (0.041 + low * 0.012), 0.088 - low * 0.048, z * (0.041 + low * 0.018)], 0.0082 + low * 0.0055, low > 0.5 ? 0xf09a28 : AMBER, [6, 5]); }),
    // In the largest of them there is a bee, which has been there for longer than any castle.
    orb([0, 0.022, 0.0665], [0.0165, 0.021, 0.012], 0xffb040, [7, 6]), orb([0, 0.02, 0.077], [0.0045, 0.0085, 0.004], JET, [6, 5]), ...[-1, 1].map((x) => orb([x * 0.0065, 0.024, 0.0765], [0.0055, 0.003, 0.002], PEARL, [6, 4])), ring([0, 0.033, 0.0645], 0.009, 0.003, PALE_GILT, [Math.PI / 2, 0, 0], TURN, [4, 8]),
  ],
  'Little beehive': () => [
    // Of gold wire, coiled as a hive of straw is, with a door and three of its bees at home.
    lathe([[0, 0], [0.08, 0], [0.078, 0.013], [0, 0.015]], EBONY, 14),
    ...[[0.061, 0.026], [0.066, 0.047], [0.066, 0.068], [0.061, 0.089], [0.052, 0.109], [0.039, 0.127], [0.022, 0.142]].map(([r, y], i) => ring([0, y, 0], r - 0.011, 0.0125, i % 2 ? GILT : PALE_GILT, [Math.PI / 2, 0, 0], TURN, [3, 13])),
    orb([0, 0.146, 0], [0.018, 0.012, 0.018], PALE_GILT, [9, 5]), ring([0, 0.165, 0], 0.01, 0.004, GILT, [0, 0, 0], TURN, [4, 9]),
    orb([0, 0.035, 0.058], [0.018, 0.021, 0.0095], JET, [9, 6]), block([0.05, 0.005, 0.024], [0, 0.0165, 0.068], GILT),
    ...([[0.045, 0.092, 0.053, 0.5], [-0.05, 0.112, 0.036, -0.6], [-0.034, 0.062, 0.068, 0.2]] as const).flatMap(([x, y, z, turn]) => [
      orb([0, 0, 0], [0.0145, 0.0098, 0.0098], 0xffc02c, [6, 3]), ...[-0.0045, 0.0045].map((along) => orb([along, 0, 0], [0.0024, 0.0102, 0.0102], JET, [3, 4])), orb([0.0135, 0.001, 0], 0.0062, JET, [5, 3]), ...[-1, 1].map((side) => orb([-0.001, 0.0125, side * 0.007], [0.0065, 0.002, 0.0098], 0xffffff, [5, 2])),
    ].map((bit) => bit.rotateY(turn).translate(x, y, z))),
  ],
  'Amber bear': () => [
    // Sitting up, and clear enough to see the light in.
    lathe([[0, 0], [0.068, 0], [0.066, 0.012], [0, 0.014]], EBONY, 14),
    orb([0, 0.068, -0.004], [0.047, 0.056, 0.042], AMBER, [11, 8]), orb([0, 0.064, 0.024], [0.03, 0.038, 0.02], HONEY, [8, 5]),
    orb([0, 0.143, 0.004], [0.04, 0.036, 0.036], AMBER, [11, 7]), orb([0, 0.132, 0.036], [0.02, 0.0155, 0.017], HONEY, [6, 4]), orb([0, 0.139, 0.052], [0.008, 0.0058, 0.005], JET, [6, 4]),
    ...[-1, 1].flatMap((x) => [
      orb([x * 0.032, 0.174, -0.002], [0.0155, 0.0155, 0.009], AMBER, [7, 4]), orb([x * 0.032, 0.174, 0.006], [0.009, 0.009, 0.004], HONEY, [6, 4]), orb([x * 0.0155, 0.151, 0.036], 0.0052, JET, [6, 5]),
      rod([[x * 0.04, 0.1, 0.004], [x * 0.062, 0.076, 0.022], [x * 0.044, 0.056, 0.044]], [0.016, 0.015, 0.0145], 0xcf6a0c, 6), orb([x * 0.043, 0.054, 0.046], 0.0155, 0xcf6a0c, [6, 4]),
      rod([[x * 0.032, 0.032, 0.008], [x * 0.044, 0.03, 0.056]], [0.022, 0.018], 0xcf6a0c, 6), orb([x * 0.045, 0.034, 0.061], [0.0175, 0.021, 0.0115], AMBER, [7, 5]), orb([x * 0.045, 0.034, 0.071], [0.009, 0.0105, 0.003], HONEY, [6, 4]),
    ]),
  ],
  'Honey pot': () => {
    const drip = (a: number, long: number): Shape => rod([at(a, 0.19, 0.5), at(a, 0.232, 0.485), at(a, 0.262, 0.44 - long * 0.3), at(a, 0.276, 0.43 - long)], [0.03, 0.028, 0.02, 0.027], AMBER, 6);
    return [
      lathe([[0, 0], [0.18, 0], [0.19, 0.02], [0.24, 0.08], [0.272, 0.19], [0.268, 0.31], [0.23, 0.41], [0.19, 0.45], [0.186, 0.475], [0.212, 0.49], [0.208, 0.508], [0.176, 0.508], [0, 0.5]], PALE_GILT, 24),
      ...[0.13, 0.35].map((y) => lathe([[y < 0.2 ? 0.255 : 0.255, y - 0.016], [y < 0.2 ? 0.274 : 0.272, y], [y < 0.2 ? 0.266 : 0.247, y + 0.016]], DEEP_GILT, 24)),
      // Six-sided cells round its middle, every other one of them full.
      ...round(12, (a, i) => tinted(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - a).translate(...at(a, 0.268, 0.24)), i % 2 ? AMBER : GILT)),
      orb([0, 0.5, 0], [0.186, 0.022, 0.186], AMBER, [16, 5]), drip(1.2, 0.13), drip(1.75, 0.05), drip(4.4, 0.09), drip(5.5, 0.03),
      // The dipper left in it.
      rod([[0.03, 0.47, -0.02], [0.13, 0.68, -0.09]], 0.012, EBONY), ...[0, 1, 2].map((i) => orb([0.13 + i * 0.012, 0.68 + i * 0.026, -0.09 - i * 0.008], [0.034 - Math.abs(i - 1) * 0.007, 0.0125, 0.034 - Math.abs(i - 1) * 0.007], GILT, [9, 5])),
      ...round(8, (a) => jewel(...at(a, 0.2, 0.463), RUBY, 0.017)),
    ];
  },
  // ------------------------------------------------------------- Owlscar
  'Emerald spectacles': () => [
    // On a stand with a nose, as they were left.
    lathe([[0, 0], [0.05, 0], [0.048, 0.012], [0.013, 0.02], [0.01, 0.06], [0, 0.06]], EBONY, 12), orb([0, 0.068, 0.012], [0.014, 0.018, 0.024], EBONY, [8, 6]),
    ...[-1, 1].flatMap((x) => [
      ring([x * 0.052, 0.092, 0.03], 0.04, 0.0062, PALE_GILT, [-0.1, 0, 0], TURN, [6, 20]), tinted(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 18).rotateX(Math.PI / 2 - 0.1).translate(x * 0.052, 0.092, 0.03), 0x35c47a),
      rod([[x * 0.092, 0.1, 0.028], [x * 0.1, 0.1, -0.03], [x * 0.092, 0.082, -0.075]], 0.0046, PALE_GILT, 5), jewel(x * 0.093, 0.108, 0.03, EMERALD, 0.012),
      // The gleam across each glass.
      block([0.007, 0.04, 0.002], [x * 0.052 - 0.01, 0.096, 0.033], 0xd4ffe6, [-0.1, 0, -0.6]),
    ]),
    ring([0, 0.093, 0.03], 0.0125, 0.0055, PALE_GILT, [0, 0, 0], Math.PI, [5, 8]),
  ],
  'Jet owl': () => [
    lathe([[0, 0], [0.036, 0], [0.034, 0.012], [0, 0.014]], PALE_GILT, 10),
    orb([0, 0.06, 0], [0.036, 0.048, 0.032], JET, [10, 8]), orb([0, 0.11, 0.003], [0.033, 0.028, 0.029], JET, [10, 7]),
    ...[-1, 1].flatMap((x) => [
      rod([[x * 0.018, 0.125, 0.004], [x * 0.028, 0.153, 0.002]], [0.011, 0.002], JET), orb([x * 0.035, 0.062, -0.002], [0.01, 0.036, 0.022], 0x34303c, [6, 6]),
      ring([x * 0.0145, 0.112, 0.0275], 0.012, 0.0032, PALE_GILT, [0, x * 0.25, 0], TURN, [4, 11]), orb([x * 0.0145, 0.112, 0.0265], [0.0095, 0.0095, 0.005], 0xffc93c, [7, 5]), orb([x * 0.0145, 0.112, 0.031], 0.0042, JET, [5, 4]),
      orb([x * 0.013, 0.018, 0.026], [0.009, 0.006, 0.011], PALE_GILT, [5, 4]),
    ]),
    tinted(new THREE.ConeGeometry(0.007, 0.016, 5).rotateX(Math.PI - 0.35).translate(0, 0.1, 0.033), PALE_GILT), ...[0, 1, 2].map((i) => jewel(0, 0.078 - i * 0.017, 0.032 - i * 0.0005, 0xffc93c, 0.006)),
  ].map((part) => part.scale(1.25, 1.25, 1.25)),
  'Star globe': () => {
    const y = 0.13;
    const stars = Array.from({ length: 16 }, (_, i) => { const up = 1 - (2 * (i + 0.5)) / 16; const a = i * 2.4; const r = Math.sqrt(1 - up * up); return jewel(Math.cos(a) * r * 0.061, y + up * 0.061, Math.sin(a) * r * 0.061, i % 4 ? PALE_GILT : 0xffffff, i % 4 ? 0.006 : 0.009); });
    return [
      lathe([[0, 0], [0.052, 0], [0.048, 0.012], [0.012, 0.024], [0.009, 0.05], [0, 0.05]], SILVER), orb([0, y, 0], 0.06, NIGHT, [14, 10]), ...stars,
      ring([0, y, 0], 0.073, 0.0045, PALE_SILVER, [0, 0, 0], TURN, [5, 22]), ring([0, y, 0], 0.073, 0.0045, SILVER, [Math.PI / 2 - 0.4, 0, 0], TURN, [5, 22]), orb([0, y + 0.083, 0], 0.009, PALE_SILVER),
    ];
  },
  'Diamond hourglass': () => [
    ...[0.006, 0.174].map((y) => tinted(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 10).translate(0, y, 0), PALE_GILT)),
    ...round(3, (a) => rod([at(a, 0.039, 0.01), at(a, 0.039, 0.17)], 0.0045, GILT), 0.5), ...round(3, (a) => orb(at(a, 0.039, 0.09), 0.008, PALE_GILT, [6, 4]), 0.5),
    lathe([[0, 0.013], [0.031, 0.013], [0.031, 0.045], [0.006, 0.09], [0.031, 0.135], [0.031, 0.167], [0, 0.167]], 0xa9cfe0, 11),
    // What has run, and what has still to: it shines through.
    ...Array.from({ length: 9 }, (_, i) => jewel(...at(i * 2.4, 0.032, 0.02 + (i % 3) * 0.009), 0xffffff, 0.0065)), ...Array.from({ length: 6 }, (_, i) => jewel(...at(i * 2.4 + 1, 0.0315, 0.138 + (i % 2) * 0.009), 0xffffff, 0.0065)),
    ...[0, 0.18].map((y) => jewel(0, y ? 0.19 : 0.004, 0, SAPPHIRE, y ? 0.013 : 0.004)),
  ],
  Telescope: () => {
    // In three draws on three legs, looking up, its wide end to the sky.
    const along = (share: number, off = 0): Spot => [-0.125 + share * 0.25, 0.135 + share * 0.115 + off, 0];
    return [
      rod([along(0), along(0.32)], 0.0135, PALE_BRASS, 12), rod([along(0.3), along(0.62)], 0.019, BRASS, 12), rod([along(0.6), along(1)], 0.0255, NIGHT, 14),
      ...([[0.0, 0.018], [0.32, 0.0215], [0.62, 0.028], [0.98, 0.0305]] as const).map(([share, r]) => rod([along(share - 0.02), along(share + 0.03)], r, PALE_GILT, 14)),
      orb(along(1.012), [0.004, 0.0265, 0.0265], 0xbfe6f5, [6, 12]), orb(along(-0.022), [0.003, 0.013, 0.013], JET, [5, 10]),
      orb([0, 0.158, 0], [0.013, 0.018, 0.013], GILT), ...round(3, (a) => rod([[0, 0.154, 0], at(a, 0.075, 0.006)], [0.0085, 0.006], EBONY, 6), Math.PI / 6 + Math.PI / 3), ...round(3, (a) => orb(at(a, 0.075, 0.007), 0.0075, GILT, [6, 4]), Math.PI / 6 + Math.PI / 3),
      ...round(3, (a) => rod([at(a, 0.036, 0.083), at(a + TURN / 3, 0.036, 0.083)], 0.0028, GILT, 4), Math.PI / 6 + Math.PI / 3),
    ];
  },
  Orrery: () => [...ORRERY.still(), ...ORRERY.planets.flatMap(({ make }) => make())],
  // ------------------------------------------------------------- Foxhall
  'Ruby goblet': () => [
    lathe([[0, 0], [0.044, 0], [0.042, 0.009], [0.009, 0.022], [0.008, 0.05], [0.018, 0.06], [0.008, 0.07], [0.01, 0.084], [0, 0.084]], PALE_GILT, 12),
    // Cut out of one stone, so it has flat sides.
    tinted(new THREE.CylinderGeometry(0.044, 0.019, 0.08, 8, 1).translate(0, 0.122, 0), RUBY), tinted(new THREE.CylinderGeometry(0.046, 0.044, 0.01, 12, 1, true).translate(0, 0.166, 0), PALE_GILT), orb([0, 0.166, 0], [0.042, 0.003, 0.042], 0x5a0c18, [10, 4]),
    ...round(4, (a) => rod([at(a, 0.012, 0.08), at(a, 0.03, 0.1), at(a, 0.044, 0.165)], 0.003, PALE_GILT, 4), 0.4), ...jewels(0.0185, 0.06, 5, SAPPHIRE, 0.008),
  ],
  'Golden hen': () => [
    ring([0, 0.018, 0], 0.052, 0.015, DEEP_GILT, [Math.PI / 2, 0, 0], TURN, [5, 14]), ...[-1, 1].map((x) => orb([x * 0.026, 0.02, 0.046], [0.012, 0.012, 0.014], PEARL, [7, 5])), orb([0, 0.02, 0], [0.05, 0.014, 0.05], DEEP_GILT, [9, 4]),
    orb([-0.004, 0.066, 0], [0.056, 0.04, 0.04], PALE_GILT, [11, 8]), rod([[0.032, 0.075, 0], [0.052, 0.105, 0], [0.054, 0.132, 0]], [0.03, 0.021, 0.016], PALE_GILT, 8), orb([0.056, 0.138, 0], 0.0185, PALE_GILT, [8, 6]),
    ...[-0.35, 0, 0.35].map((a) => rod([[-0.045, 0.078, a * 0.03], [-0.075, 0.112, a * 0.05], [-0.082, 0.138 - Math.abs(a) * 0.03, a * 0.07]], [0.016, 0.013, 0.003], GILT, 5)),
    ...[0, 1, 2].map((i) => orb([0.066 - i * 0.012, 0.159 - Math.abs(i - 1) * 0.004, 0], [0.007, 0.009, 0.004], RUBY, [5, 5])), orb([0.071, 0.121, 0], [0.005, 0.009, 0.004], RUBY, [5, 4]),
    tinted(new THREE.ConeGeometry(0.0065, 0.017, 5).rotateZ(-Math.PI / 2).translate(0.08, 0.137, 0), AMBER),
    ...[-1, 1].flatMap((z) => [orb([0.062, 0.143, z * 0.0155], 0.0038, JET, [5, 4]), orb([-0.01, 0.07, z * 0.034], [0.032, 0.022, 0.012], GILT, [7, 5])]),
  ],
  'Jewel box': () => [
    // Too full to shut.
    block([0.2, 0.07, 0.13], [0, 0.041, 0], WALNUT), block([0.21, 0.01, 0.14], [0, 0.005, 0], GILT), block([0.206, 0.008, 0.136], [0, 0.074, 0], GILT), ...[-0.075, 0.075].map((x) => block([0.014, 0.07, 0.137], [x, 0.041, 0], GILT)),
    tinted(new THREE.CylinderGeometry(0.066, 0.066, 0.2, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.62, 1).rotateX(-1.05).translate(0, 0.128, -0.048), WALNUT), ...[-0.075, 0.075].map((x) => tinted(new THREE.CylinderGeometry(0.0685, 0.0685, 0.014, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.62, 1).rotateX(-1.05).translate(x, 0.128, -0.048), GILT)),
    block([0.198, 0.126, 0.004], [0, 0.1295, -0.047], VELVET, [-1.05 + Math.PI / 2 - 0.52, 0, 0]),
    orb([0, 0.076, 0.002], [0.09, 0.02, 0.055], 0xffb52e, [12, 5]),
    ...([[-0.05, 0.1, 0.02, RUBY, 0.021], [0.005, 0.105, 0.012, EMERALD, 0.024], [0.055, 0.098, 0.022, SAPPHIRE, 0.021], [-0.025, 0.097, 0.044, SAPPHIRE, 0.013], [0.032, 0.095, 0.046, RUBY, 0.014], [0.072, 0.092, -0.012, EMERALD, 0.014], [-0.075, 0.094, -0.008, AMBER, 0.015]] as const).map(([x, y, z, colour, size]) => jewel(x, y, z, colour, size)),
    // A string of pearls that has got half way out.
    ...[[-0.062, 0.09, 0.05], [-0.058, 0.086, 0.067], [-0.052, 0.07, 0.074], [-0.043, 0.055, 0.075], [-0.032, 0.044, 0.075], [-0.019, 0.038, 0.075], [-0.006, 0.041, 0.075], [0.005, 0.051, 0.075], [0.012, 0.065, 0.075], [0.016, 0.081, 0.07], [0.018, 0.091, 0.055]].map((spot) => orb(spot as unknown as Spot, 0.0078, PEARL, [7, 5])),
    orb([0.05, 0.05, 0.068], [0.013, 0.016, 0.005], PALE_GILT, [8, 5]), orb([0.05, 0.048, 0.0725], [0.003, 0.006, 0.002], JET, [5, 4]),
  ],
  'Fox cub portrait': () => {
    // A small one on a stand of its own, leaning back: all ears, and pleased with himself.
    const tilt = (y: number, z: number): [number, number] => [0.012 + y * Math.cos(0.2) + z * Math.sin(0.2), 0.02 - y * Math.sin(0.2) + z * Math.cos(0.2)];
    const on = (outline: readonly (readonly [number, number])[], out: number, colour: number) => { const [y, z] = tilt(0, out); return plate(outline, 0.002, [0, y, z], colour, [-0.2, 0, 0]); };
    const [w, h] = [0.075, 0.19];
    const both = (outline: readonly (readonly [number, number])[], out: number, colour: number) => [on(outline, out, colour), on(outline.map(([x, y]) => [-x, y] as const).reverse(), out, colour)];
    return [
      on([[-w, 0], [w, 0], [w, h], [-w, h]], -0.008, EBONY), on([[-w, 0], [w, 0], [w, 0.016], [-w, 0.016]], 0, PALE_GILT), on([[-w, h - 0.016], [w, h - 0.016], [w, h], [-w, h]], 0, PALE_GILT),
      on([[-w, 0.016], [-w + 0.016, 0.016], [-w + 0.016, h - 0.016], [-w, h - 0.016]], 0, PALE_GILT), on([[w - 0.016, 0.016], [w, 0.016], [w, h - 0.016], [w - 0.016, h - 0.016]], 0, PALE_GILT),
      on([[-w + 0.014, 0.014], [w - 0.014, 0.014], [w - 0.014, h - 0.014], [-w + 0.014, h - 0.014]], -0.005, 0x4f7f86),
      on([[-0.034, 0.016], [0.034, 0.016], [0.022, 0.05], [-0.022, 0.05]], -0.0025, FUR), on([[-0.012, 0.016], [0.012, 0.016], [0, 0.048]], -0.0005, CREAM),
      ...both([[0.012, 0.1], [0.05, 0.1], [0.048, 0.162]], -0.0028, FUR), ...both([[0.022, 0.108], [0.042, 0.106], [0.042, 0.146]], -0.0008, DARK),
      on([[0, 0.042], [0.045, 0.082], [0.036, 0.116], [-0.036, 0.116], [-0.045, 0.082]], -0.001, FUR), ...both([[0, 0.042], [0.045, 0.082], [0.02, 0.08], [0, 0.066]], 0.001, CREAM),
      ...both([[0.012, 0.086], [0.026, 0.086], [0.024, 0.1], [0.014, 0.1]], 0.0015, DARK), on([[-0.007, 0.054], [0, 0.046], [0.007, 0.054]], 0.0035, DARK),
      rod([[0, 0.13, -0.022], [0, 0.004, -0.075]], 0.005, GILT), jewel(0, ...tilt(h + 0.006, 0), RUBY, 0.011),
    ];
  },
} satisfies Partial<Record<ThingKind, () => Shape[]>>;

export type LootThing = keyof typeof MADE;
export const LOOT_THINGS = Object.keys(MADE) as LootThing[];
export const isLootThing = (kind: string): kind is LootThing => kind in MADE;
/** Those with a front, along +z, by which alone they are known. */
export const FACED: ReadonlySet<ThingKind> = new Set(['Music box', 'Jewelled book', 'Amber bear', 'Jet owl', 'Jewel box', 'Fox cub portrait'] satisfies LootThing[]);
/** One of them, in the scene's own units. */
export const lootThing = (kind: LootThing): Shape => { const size = metres(1); return joined(MADE[kind]()).scale(size, size, size); };

/** The orrery to be seen going: its own shapes, each with how many times a minute it goes round. */
export const orreryParts = (): { shape: Shape; rounds: number }[] => {
  const size = metres(1);
  return [{ rounds: 0, make: ORRERY.still }, ...ORRERY.planets].map(({ rounds, make }) => ({ rounds, shape: joined(make()).scale(size, size, size) }));
};
