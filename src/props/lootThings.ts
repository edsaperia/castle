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
const [FUR, CREAM, DARK] = [0xd4641e, 0xf6e8cc, 0x1a1113];

const TURN = Math.PI * 2;
/** `many` places round the upright, each with the angle it is at. */
const round = <T>(many: number, make: (angle: number, i: number) => T, from = 0): T[] => Array.from({ length: many }, (_, i) => make(from + (i / many) * TURN, i));
const at = (angle: number, radius: number, y: number): Spot => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
/** A small cushion with a tassel at each corner, for what would be lost on a table by itself. */
const cushion = (wide: number, high: number, colour = VELVET): Shape[] => [
  orb([0, high * 0.52, 0], [wide * 0.62, high * 0.5, wide * 0.62], colour, [8, 6]),
  ...round(4, (a) => orb(at(a, wide * 0.6, high * 0.42), high * 0.2, PALE_GILT, [5, 4]), Math.PI / 4),
];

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
  'Silver thimble': () => [
    ...cushion(0.07, 0.04),
    lathe([[0.024, 0.036], [0.026, 0.04], [0.023, 0.046], [0.0215, 0.07], [0.017, 0.084], [0, 0.088]], PALE_SILVER),
    lathe([[0.0255, 0.044], [0.0275, 0.0475], [0.0245, 0.051]], GILT),
    orb([0, 0.094, 0], 0.011, PEARL),
    ...jewels(0.0225, 0.066, 6, DEEP_SILVER, 0.004),
  ],
  Bracelet: () => [
    // On a roll of velvet, so that it stands up.
    block([0.09, 0.012, 0.06], [0, 0.006, 0], EBONY),
    tinted(new THREE.CylinderGeometry(0.0145, 0.0145, 0.045, 10).rotateZ(Math.PI / 2).translate(0, 0.022, 0), VELVET),
    ring([0, 0.066, 0], 0.044, 0.008, PALE_GILT, [0, 0, 0], TURN, [5, 18]),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TURN + Math.PI / 2; return jewel(Math.cos(a) * 0.047, 0.066 + Math.sin(a) * 0.047, 0.006, [RUBY, EMERALD, SAPPHIRE][i % 3], i === 0 ? 0.015 : 0.0095); }),
  ],
  'Golden teapot': () => [
    lathe([[0, 0], [0.026, 0], [0.028, 0.008], [0.02, 0.014], [0.046, 0.034], [0.05, 0.052], [0.04, 0.074], [0.024, 0.084], [0.026, 0.088], [0.014, 0.098], [0, 0.1]], PALE_GILT),
    orb([0, 0.106, 0], 0.008, RUBY, [6, 5]),
    rod([[0.044, 0.04, 0], [0.066, 0.05, 0], [0.072, 0.075, 0], [0.086, 0.09, 0]], [0.012, 0.009, 0.007, 0.005], PALE_GILT),
    ring([-0.052, 0.054, 0], 0.022, 0.005, DEEP_GILT, [0, 0, Math.PI / 2], Math.PI, [5, 9]),
    lathe([[0.05, 0.049], [0.052, 0.052], [0.05, 0.055]], RUBY),
  ],
  'Golden cheese': () => {
    // A wheel with a wedge gone, holes and all, on a plate, and over it the ribs of its glass.
    const [open, high, wide] = [0.62, 0.075, 0.095];
    const wheel = new THREE.CylinderGeometry(wide, wide, high, 18, 1, false, open / 2, TURN - open).translate(0, 0.022 + high / 2, 0);
    const cut = (a: number) => tinted(new THREE.PlaneGeometry(wide, high).translate(wide / 2, 0.022 + high / 2, 0).rotateY(a), 0xeeb04a);
    const hole = (a: number, y: number, size: number): Shape => orb([Math.sin(a) * wide * 0.985, y, Math.cos(a) * wide * 0.985], size, DEEP_GILT, [6, 4]);
    return [
      lathe([[0, 0], [0.06, 0], [0.055, 0.01], [0.128, 0.016], [0.132, 0.024], [0.12, 0.022], [0, 0.022]], PALE_SILVER, 20),
      tinted(wheel, PALE_GILT), cut(open / 2 - Math.PI / 2), cut(-open / 2 - Math.PI / 2),
      ...[[1.1, 0.075, 0.014], [1.7, 0.048, 0.01], [2.5, 0.07, 0.015], [3.3, 0.05, 0.012], [4.0, 0.08, 0.01], [4.8, 0.05, 0.015], [5.5, 0.078, 0.011]].map(([a, y, r]) => hole(a, y, r)),
      ...[[0.05, 0.04, 0.012], [-0.045, -0.05, 0.015], [0.02, -0.055, 0.01], [-0.06, 0.03, 0.01]].map(([x, z, r]) => orb([x, 0.097, z], [r, r * 0.35, r], DEEP_GILT, [6, 4])),
      ...round(4, (a) => rod([at(a, 0.118, 0.024), at(a, 0.12, 0.09), at(a, 0.09, 0.155), at(a, 0.012, 0.186)], 0.0025, 0xcfe6ee, 4), Math.PI / 4),
      ring([0, 0.026, 0], 0.118, 0.0035, 0xcfe6ee, [Math.PI / 2, 0, 0], TURN, [4, 20]),
      orb([0, 0.196, 0], 0.013, 0xcfe6ee),
    ];
  },
  // ------------------------------------------------------------- Belfry Crag
  'Moonstone earrings': () => [
    lathe([[0, 0], [0.032, 0], [0.03, 0.008], [0.006, 0.014], [0.0045, 0.12], [0, 0.12]], GILT, 10),
    rod([[-0.042, 0.112, 0], [0.042, 0.112, 0]], 0.0045, GILT), orb([0, 0.126, 0], 0.008, PALE_GILT),
    ...[-1, 1].flatMap((side) => [
      ring([side * 0.034, 0.101, 0], 0.007, 0.002, PALE_GILT, [0, 0, 0], TURN, [4, 8]),
      jewel(side * 0.034, 0.086, 0, PALE_GILT, 0.007), orb([side * 0.034, 0.057, 0], [0.0145, 0.022, 0.0145], 0xcfdcf7, [8, 7]),
      ring([side * 0.034, 0.066, 0], 0.0145, 0.0025, PALE_GILT, [Math.PI / 2, 0, 0], TURN, [4, 9]), jewel(side * 0.034, 0.031, 0, PEARL, 0.006),
    ]),
  ],
  'Silver hand bell': () => [
    lathe([[0.03, 0.004], [0.047, 0], [0.049, 0.004], [0.036, 0.024], [0.03, 0.052], [0.018, 0.068], [0, 0.071]], PALE_SILVER, 14),
    lathe([[0.0385, 0.017], [0.042, 0.02], [0.0365, 0.024]], NIGHT, 14),
    lathe([[0, 0.07], [0.01, 0.07], [0.012, 0.076], [0.006, 0.084], [0.009, 0.11], [0.0065, 0.132], [0, 0.133]], EBONY, 8),
    orb([0, 0.143, 0], 0.012, PALE_SILVER), orb([0, 0.013, 0], 0.012, DEEP_SILVER, [6, 5]),
  ],
  'Jewelled bell': () => [
    // In a frame of its own, with a great blue stone for its clapper.
    block([0.3, 0.022, 0.14], [0, 0.011, 0], EBONY), block([0.27, 0.01, 0.115], [0, 0.027, 0], GILT),
    ...[-1, 1].flatMap((side) => [rod([[side * 0.125, 0.03, 0], [side * 0.13, 0.18, 0], [side * 0.105, 0.31, 0], [0, 0.365, 0]], [0.012, 0.009, 0.009, 0.01], DEEP_GILT, 6), orb([side * 0.126, 0.04, 0], 0.018, PALE_GILT)]),
    orb([0, 0.378, 0], 0.017, PALE_GILT), jewel(0, 0.402, 0, SAPPHIRE, 0.013),
    lathe([[0.06, 0.112], [0.098, 0.104], [0.104, 0.112], [0.076, 0.145], [0.066, 0.205], [0.06, 0.255], [0.036, 0.29], [0, 0.297]], PALE_GILT, 18),
    lathe([[0.0835, 0.13], [0.0885, 0.135], [0.0785, 0.143]], DEEP_GILT, 18), lathe([[0.0645, 0.222], [0.068, 0.228], [0.0635, 0.234]], DEEP_GILT, 18),
    ...jewels(0.07, 0.186, 8, SAPPHIRE, 0.009),
    rod([[0, 0.29, 0], [0, 0.345, 0]], 0.009, DEEP_GILT), rod([[0, 0.19, 0], [0, 0.1, 0]], 0.006, DEEP_GILT),
    tinted(new THREE.IcosahedronGeometry(0.04).translate(0, 0.078, 0), SAPPHIRE),
  ],
  // ------------------------------------------------------------- Houndsmoor
  'Hunting horn': () => {
    const way = Array.from({ length: 9 }, (_, i): Spot => { const a = Math.PI * (1.12 + (i / 8) * 0.88); return [Math.cos(a) * 0.1 - 0.005, 0.128 + Math.sin(a) * 0.085, 0]; });
    return [
      rod(way, [0.006, 0.009, 0.013, 0.018, 0.025, 0.034], PALE_SILVER, 9),
      ...[1, 4, 7].map((i) => orb(way[i], [0.012 + i * 0.0032, 0.011 + i * 0.0032, 0.014 + i * 0.0032], GILT, [8, 5])),
      ring([way[8][0], way[8][1], 0], 0.034, 0.005, GILT, [Math.PI / 2, 0, 0.1], TURN, [4, 12]), orb([way[8][0], way[8][1] - 0.001, 0], [0.031, 0.004, 0.031], JET, [9, 4]),
      orb(way[0], 0.01, GILT, [6, 5]),
      block([0.13, 0.014, 0.06], [0, 0.007, 0], EBONY), ...[-0.045, 0.045].map((x) => rod([[x, 0.012, 0], [x * 0.95, 0.05, 0]], 0.006, EBONY)),
      rod([way[1], [-0.05, 0.142, 0.006], [0.02, 0.146, 0.006], way[7]], 0.003, RUBY, 4),
    ];
  },
  'Ruby collar': () => [
    // About a velvet neck with nobody over it, as a jeweller shows one.
    lathe([[0, 0], [0.07, 0], [0.068, 0.01], [0.052, 0.022], [0.04, 0.06], [0.036, 0.11], [0.03, 0.13], [0, 0.136]], NIGHT, 12),
    ring([0, 0.062, 0.002], 0.047, 0.0085, PALE_GILT, [Math.PI / 2 + 0.22, 0, 0], TURN, [5, 18]),
    ...round(10, (a) => { const [x, , z] = at(a, 0.053, 0); return jewel(x, 0.062 - z * 0.22, z, RUBY, 0.0125); }),
    ring([0, 0.038, 0.058], 0.011, 0.003, PALE_GILT, [0.2, 0, 0], TURN, [4, 9]), jewel(0, 0.021, 0.062, RUBY, 0.017),
  ],
  'Hunting cup': () => {
    /** A hound that has leapt up at the cup's lip: its paws on it, its tail curled at the stem. */
    const hound = (side: number): Shape[] => [
      rod([[side * 0.06, 0.135, 0], [side * 0.115, 0.15, 0], [side * 0.142, 0.21, 0], [side * 0.132, 0.275, 0], [side * 0.137, 0.312, 0]], [0.012, 0.02, 0.026, 0.022, 0.015], DEEP_GILT, 7),
      orb([side * 0.137, 0.33, 0], [0.021, 0.019, 0.017], DEEP_GILT), rod([[side * 0.128, 0.332, 0], [side * 0.098, 0.338, 0]], [0.012, 0.007], DEEP_GILT), orb([side * 0.095, 0.34, 0], 0.006, JET, [5, 4]),
      ...[-1, 1].flatMap((z) => [
        rod([[side * 0.133, 0.27, z * 0.014], [side * 0.106, 0.268, z * 0.018], [side * 0.092, 0.292, z * 0.018]], 0.0065, DEEP_GILT),
        orb([side * 0.148, 0.326, z * 0.017], [0.009, 0.02, 0.005], EBONY, [5, 5]), orb([side * 0.128, 0.338, z * 0.013], 0.0035, RUBY, [4, 3]),
      ]),
      rod([[side * 0.062, 0.135, 0], [side * 0.075, 0.108, 0], [side * 0.105, 0.104, 0], [side * 0.112, 0.122, 0]], [0.009, 0.006, 0.005, 0.003], DEEP_GILT),
    ];
    return [
      lathe([[0, 0], [0.085, 0], [0.085, 0.014], [0.066, 0.022], [0.03, 0.04], [0.02, 0.075], [0.033, 0.09], [0.02, 0.105], [0.026, 0.125], [0.07, 0.16], [0.088, 0.22], [0.092, 0.292], [0.098, 0.3], [0.09, 0.3], [0.082, 0.22], [0, 0.17]], PALE_GILT, 18),
      lathe([[0.088, 0.206], [0.093, 0.214], [0.0895, 0.222]], RUBY, 18), ...jewels(0.034, 0.09, 6, RUBY, 0.011), ...jewels(0.093, 0.262, 10, EMERALD, 0.009),
      // Its lid, with the moor's one tree on it.
      lathe([[0.094, 0.3], [0.09, 0.312], [0.05, 0.335], [0.016, 0.345], [0, 0.346]], PALE_GILT, 18), rod([[0, 0.343, 0], [0.006, 0.375, 0], [0.018, 0.395, 0]], [0.008, 0.006, 0.004], DEEP_GILT), orb([0.02, 0.402, 0], [0.028, 0.013, 0.018], EMERALD),
      ...hound(1), ...hound(-1),
    ];
  },
  // ------------------------------------------------------------- Goosemere
  'Silver frog': () => [
    lathe([[0, 0], [0.056, 0], [0.054, 0.012], [0, 0.014]], EMERALD, 9),
    orb([0, 0.038, -0.006], [0.034, 0.027, 0.036], PALE_SILVER, [9, 7]), orb([0, 0.06, 0.018], [0.029, 0.018, 0.024], PALE_SILVER, [9, 6]),
    ...[-1, 1].flatMap((x) => [
      orb([x * 0.018, 0.079, 0.016], 0.0105, PALE_SILVER, [7, 5]), jewel(x * 0.02, 0.081, 0.023, EMERALD, 0.0085),
      orb([x * 0.036, 0.03, -0.014], [0.015, 0.018, 0.027], DEEP_SILVER, [7, 5]), rod([[x * 0.026, 0.036, 0.022], [x * 0.034, 0.018, 0.03]], [0.008, 0.005], DEEP_SILVER), orb([x * 0.036, 0.016, 0.036], [0.013, 0.004, 0.012], PALE_SILVER, [6, 4]),
    ]),
    plate([[-0.015, 0], [-0.017, 0.012], [-0.007, 0.006], [0, 0.017], [0.007, 0.006], [0.017, 0.012], [0.015, 0]], 0.004, [0, 0.077, -0.004], PALE_GILT),
  ],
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
  'Silver trout': () => [
    // Leaping out of a little sea of its own.
    lathe([[0, 0], [0.06, 0], [0.058, 0.012], [0, 0.014]], EBONY, 12), ...round(5, (a) => rod([at(a, 0.048, 0.02), at(a + 0.5, 0.036, 0.034), at(a + 0.9, 0.05, 0.044)], [0.01, 0.008, 0.002], SAPPHIRE, 5)),
    rod([[-0.05, 0.02, 0], [-0.062, 0.055, 0], [-0.04, 0.1, 0], [0.005, 0.126, 0], [0.05, 0.118, 0], [0.072, 0.1, 0]], [0.006, 0.014, 0.025, 0.028, 0.02, 0.008], PALE_SILVER, 9),
    plate([[0, 0.012], [-0.034, 0.03], [-0.022, 0], [-0.034, -0.03], [0, -0.012]], 0.009, [-0.05, 0.04, -0.0045], DEEP_SILVER, [0, 0, 1.2]),
    plate([[-0.03, 0], [-0.034, 0.03], [0.02, 0.004]], 0.007, [-0.012, 0.142, -0.0035], DEEP_SILVER, [0, 0, 0.35]), plate([[-0.012, 0], [-0.026, -0.026], [0.014, -0.004]], 0.007, [0.012, 0.102, -0.0035], DEEP_SILVER),
    ...[-1, 1].flatMap((z) => [orb([0.05, 0.121, z * 0.016], 0.0065, JET, [6, 5]), rod([[0.032, 0.137, z * 0.012], [0.026, 0.12, z * 0.024], [0.03, 0.102, z * 0.014]], 0.003, DEEP_SILVER, 4), ...[[-0.047, 0.09, 0.02], [-0.03, 0.116, 0.021], [-0.006, 0.131, 0.021], [0.006, 0.112, 0.026]].map(([x, y, out]) => jewel(x, y, z * out, RUBY, 0.0065))]),
  ],
  'Amber necklace': () => [
    lathe([[0, 0], [0.066, 0], [0.064, 0.01], [0.05, 0.02], [0.036, 0.066], [0.032, 0.125], [0.027, 0.142], [0, 0.148]], EBONY, 12),
    ...round(16, (a) => { const [x, , z] = at(a, 1, 0); const low = Math.max(0, z); return orb([x * (0.041 + low * 0.012), 0.088 - low * 0.048, z * (0.041 + low * 0.018)], 0.0082 + low * 0.0055, low > 0.5 ? 0xf09a28 : AMBER, [6, 5]); }),
    // In the largest of them there is a bee, which has been there for longer than any castle.
    orb([0, 0.022, 0.0665], [0.0165, 0.021, 0.012], 0xffb040, [7, 6]), orb([0, 0.02, 0.077], [0.0045, 0.0085, 0.004], JET, [6, 5]), ...[-1, 1].map((x) => orb([x * 0.0065, 0.024, 0.0765], [0.0055, 0.003, 0.002], PEARL, [6, 4])), ring([0, 0.033, 0.0645], 0.009, 0.003, PALE_GILT, [Math.PI / 2, 0, 0], TURN, [4, 8]),
  ],
  'Golden beehive': () => [
    lathe([[0, 0], [0.062, 0], [0.06, 0.012], [0, 0.014]], EBONY, 12),
    ...[[0.05, 0.024], [0.053, 0.044], [0.051, 0.064], [0.044, 0.083], [0.033, 0.1], [0.02, 0.114]].map(([r, y], i) => orb([0, y, 0], [r, 0.0125, r], i % 2 ? GILT : PALE_GILT, [14, 5])),
    ring([0, 0.13, 0], 0.009, 0.0035, PALE_GILT, [0, 0, 0], TURN, [4, 9]), orb([0, 0.029, 0.049], [0.014, 0.013, 0.006], JET, [8, 5]),
    ...([[0.05, 0.068, 0.034], [-0.043, 0.088, 0.026], [-0.03, 0.047, 0.05]] as const).flatMap(([x, y, z]) => [orb([x, y, z], [0.0085, 0.0065, 0.0065], AMBER, [6, 5]), orb([x + 0.005, y, z + 0.001], [0.003, 0.0068, 0.0068], JET, [5, 4]), orb([x - 0.001, y + 0.0075, z + 0.004], [0.005, 0.0015, 0.007], PEARL, [5, 3])]),
  ],
  'Golden scales': () => [
    lathe([[0, 0], [0.05, 0], [0.048, 0.01], [0.012, 0.022], [0.008, 0.05], [0.012, 0.06], [0.007, 0.07], [0.006, 0.2], [0, 0.2]], GILT),
    orb([0, 0.21, 0], 0.013, PALE_GILT), jewel(0, 0.231, 0, EMERALD, 0.01),
    // One pan a little down: somebody has been paid too much.
    rod([[-0.095, 0.186, 0], [-0.05, 0.2, 0], [0.05, 0.194, 0], [0.095, 0.17, 0]], 0.005, PALE_GILT),
    ...([[-0.095, 0.186, 0.082], [0.095, 0.17, 0.062]] as const).flatMap(([x, top, pan]) => [
      ...round(3, (a) => rod([[x, top, 0], [x + Math.cos(a) * 0.032, pan + 0.012, Math.sin(a) * 0.032]], 0.0014, DEEP_GILT, 3), 0.5),
      tinted(new THREE.CylinderGeometry(0.036, 0.018, 0.014, 12, 1).translate(x, pan + 0.006, 0), PALE_GILT), orb([x, top, 0], 0.007, DEEP_GILT, [6, 4]),
    ]),
    orb([0.095, 0.08, 0], [0.016, 0.012, 0.014], AMBER, [6, 5]), orb([0.103, 0.078, 0.013], 0.009, RUBY, [5, 4]),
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
    ...cushion(0.08, 0.03, NIGHT),
    ...[-1, 1].flatMap((x) => [
      ring([x * 0.03, 0.06, 0.02], 0.025, 0.004, PALE_GILT, [-0.15, 0, 0], TURN, [5, 14]), tinted(new THREE.CylinderGeometry(0.023, 0.023, 0.003, 12).rotateX(Math.PI / 2 - 0.15).translate(x * 0.03, 0.06, 0.02), EMERALD),
      rod([[x * 0.055, 0.064, 0.018], [x * 0.06, 0.062, -0.02], [x * 0.052, 0.048, -0.045]], 0.003, PALE_GILT, 4), jewel(x * 0.055, 0.074, 0.018, EMERALD, 0.007),
    ]),
    ring([0, 0.062, 0.02], 0.007, 0.0035, PALE_GILT, [0, 0, 0], Math.PI, [4, 6]),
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
  ],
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
  Orrery: () => [...ORRERY.still(), ...ORRERY.planets.flatMap(({ make }) => make())],
  // ------------------------------------------------------------- Foxhall
  'Gold candlestick': () => [
    lathe([[0, 0], [0.066, 0], [0.066, 0.01], [0.054, 0.018], [0.022, 0.036], [0.016, 0.06], [0.03, 0.076], [0.016, 0.092], [0.013, 0.2], [0.022, 0.215], [0.014, 0.228], [0.044, 0.25], [0.05, 0.258], [0.024, 0.258], [0.024, 0.3], [0.016, 0.3], [0, 0.29]], PALE_GILT, 14),
    // Fox's brush, up round the stem of it.
    rod(Array.from({ length: 9 }, (_, i): Spot => { const a = i * 0.95; return at(a, 0.017, 0.096 + i * 0.0125); }), [0.004, 0.007, 0.008, 0.007, 0.003], DEEP_GILT, 5),
    ...jewels(0.0305, 0.076, 6, RUBY, 0.01), ...jewels(0.058, 0.018, 8, EMERALD, 0.008), ...jewels(0.0485, 0.257, 8, RUBY, 0.0075),
  ],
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
/** One of them, in the scene's own units. */
export const lootThing = (kind: LootThing): Shape => { const size = metres(1); return joined(MADE[kind]()).scale(size, size, size); };

/** The orrery to be seen going: its own shapes, each with how many times a minute it goes round. */
export const orreryParts = (): { shape: Shape; rounds: number }[] => {
  const size = metres(1);
  return [{ rounds: 0, make: ORRERY.still }, ...ORRERY.planets].map(({ rounds, make }) => ({ rounds, shape: joined(make()).scale(size, size, size) }));
};
