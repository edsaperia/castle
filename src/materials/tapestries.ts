import { TAPESTRY_UNIT, type TapestryDesign } from '../fitting';
import { createRng, type Rng } from '../rng';
import { dyesOf, flower, weave, type Dyes, type Weave } from './carpets';
import type { Arms } from './flags';
import { deeper } from './livery';
import { figureAt, hare, hound, rider, stag, tree, walker, type Part } from './figures';
import { shieldOfArms } from './paintings/portraits';
import { cross, fleurDeLis, quatrefoil, star, tower } from './heraldry';
import { deriveSeed } from './noise';
import { sheetOf, withEdgesOf, type Sheet } from './sheet';
import { mix, pick, type Colour, type Surface } from './surface';

/** Finer for flowers and shields than for scenes, which are seen from further off. */
const FINE: Weave = { perUnit: 640, thread: 4 };
const SCENE: Weave = { perUnit: 480, thread: 3 };
export const TAPESTRY_VERSIONS = 6;

/** Paints one version of a unit: `x` and `y` go from 0 to 1. Its number shares the kinds of scene out evenly. Whatever `rng` chooses keeps well inside the unit. */
type Painter = (dyes: Dyes, rng: Rng, version: number) => (x: number, y: number) => Colour;

const WHITE: Colour = [222, 208, 176];
const FLESH: Colour = [222, 178, 142];
const COATS: readonly Colour[] = [WHITE, [150, 96, 56], [96, 66, 48], [176, 140, 96]];
const LEAF: Colour = [58, 88, 62];
const PALE_LEAF: Colour = [112, 136, 84];
const TRUNK: Colour = [92, 66, 44];
const LINE = 0.011;

/** A figure put at a place in a scene, at a size, facing right or left. */
function placed(parts: readonly Part[], at: readonly [number, number], size: number, dark: Colour, flip = false) {
  // Most of a scene is beside it, so its box is looked at first.
  const limbs = parts.flatMap((part) => part.limbs);
  const line = LINE / size;
  const reach = (k: 0 | 1) => limbs.flatMap((limb) => [limb[k] - limb[4], limb[k] + limb[4], limb[k + 2] - limb[5], limb[k + 2] + limb[5]]);
  const [left, right, low, high] = [Math.min(...reach(0)) - line, Math.max(...reach(0)) + line, Math.min(...reach(1)) - line, Math.max(...reach(1)) + line];
  return (px: number, py: number): Colour | undefined => {
    const [x, y] = [((px - at[0]) / size) * (flip ? -1 : 1), (py - at[1]) / size];
    return x < left || x > right || y < low || y > high ? undefined : figureAt(parts, x, y, line, dark);
  };
}

/** Small flowers scattered on a ground: none nearer the edge than `margin`, nor on top of each other. */
function scatter(rng: Rng, count: number, margin: number, apart: number, dyes: Dyes, low = 0, high = 1) {
  const placedAt: { x: number; y: number; petals: number; size: number; turn: number; colour: Colour }[] = [];
  for (let k = 0; k < count * 8 && placedAt.length < count; k++) {
    const [x, y] = [margin + rng() * (1 - margin * 2), low + margin + rng() * (high - low - margin * 2)];
    if (placedAt.some((other) => Math.hypot(other.x - x, other.y - y) < apart)) continue;
    placedAt.push({ x, y, petals: pick([4, 5, 6], rng()), size: apart * (0.26 + rng() * 0.1), turn: rng() * 6, colour: pick([...dyes.accents, dyes.figure, WHITE], rng()) });
  }
  return placedAt;
}
type Flowers = ReturnType<typeof scatter>;

function flowersAt(flowers: Flowers, x: number, y: number, heart: Colour): Colour | undefined {
  for (const { x: fx, y: fy, petals, size, turn, colour } of flowers) {
    const [dx, dy] = [x - fx, y - fy];
    if (Math.abs(dx) > size * 2 || Math.abs(dy) > size * 2.6) continue;
    const bloom = flower(dx / size, dy / size, petals, turn);
    if (bloom < 1) return bloom < 0.32 ? heart : colour;
    // A stalk with two leaves.
    if (dy < 0 && dy > -size * 2.2 && Math.abs(dx) < size * 0.14) return PALE_LEAF;
    if ((((Math.abs(dx) - size * 0.55) / (size * 0.5)) ** 2 + ((dy + size * 1.5) / (size * 0.24)) ** 2) < 1) return PALE_LEAF;
  }
  return undefined;
}

const wave = (x: number, turn: number) => Math.sin((x + turn) * 2 * Math.PI);

/** The land and sky that every scene of a sheet shares: it carries on from scene to scene, with a tree on each joint. */
function setting(dyes: Dyes, rng: Rng) {
  const flowers = scatter(rng, 14, 0.07, 0.085, dyes, 0.0, 0.36);
  const joints = [0, 1].map((x) => placed(tree(LEAF, PALE_LEAF, TRUNK, dyes.figure), [x, 0.29], 0.6, dyes.dark));
  return {
    /** What stands in front of everything: the bands above and below each row, and the trees. */
    front(x: number, y: number): Colour | undefined {
      const end = Math.min(y, 1 - y);
      if (end < 0.012) return dyes.dark;
      if (end < 0.034) return dyes.figure;
      if (end < 0.044) return dyes.dark;
      return joints[0](x, y) ?? joints[1](x, y);
    },
    behind(x: number, y: number): Colour {
      const [near, far] = [0.34 + 0.025 * wave(x, 0.1), 0.5 + 0.045 * wave(x, 0.55)];
      if (y < near) return flowersAt(flowers, x, y, dyes.figure) ?? (y > near - 0.012 ? PALE_LEAF : LEAF);
      if (y < far) return y > far - 0.012 ? dyes.figure : mix(PALE_LEAF, dyes.accents[0], 0.35);
      // A dyed sky, sewn with stars.
      const [column, row] = [Math.floor(x * 10), Math.floor(y * 10)];
      const [sx, sy] = [x * 10 - column - 0.5, y * 10 - row - 0.5];
      return (column + row) % 2 === 0 && Math.abs(sx) + Math.abs(sy) < 0.13 ? dyes.figure : dyes.ground;
    },
  };
}

function scene(dyes: Dyes, rng: Rng, figures: readonly ((x: number, y: number) => Colour | undefined)[]) {
  const { front, behind } = setting(dyes, rng);
  return (x: number, y: number): Colour => {
    const nearest = front(x, y);
    if (nearest) return nearest;
    for (const figure of figures) {
      const colour = figure(x, y);
      if (colour) return colour;
    }
    return behind(x, y);
  };
}

/** A castle on its hill, its foot at `y`: walls, a gate and pointed roofs. */
function castle(x0: number, y0: number, size: number, wall: Colour, roof: Colour, dark: Colour, rng: Rng) {
  const towers = [-0.36, 0.36, pick([-0.12, 0.12], rng())].map((at, k) => ({ at, half: 0.085, top: [0.5, 0.42 + rng() * 0.2, 0.72][k] }));
  return (px: number, py: number): Colour | undefined => {
    const [x, y] = [(px - x0) / size, (py - y0) / size];
    if (y < -0.02 || Math.abs(x) > 0.55 || y > 1.1) return undefined;
    for (const { at, half, top } of towers) {
      const ax = Math.abs(x - at);
      if (y > top && y < top + 0.26) {
        const slope = (half + 0.03) * (1 - (y - top) / 0.26);
        if (ax < slope) return ax > slope - 0.02 ? dark : roof;
      }
      if (y > top + 0.24 && y < top + 0.33 && ax < 0.008) return dark;
      if (y <= top && ax < half) {
        if (ax > half - 0.014) return dark;
        if (ax < 0.018 && Math.abs(y - top + 0.12) < 0.045) return dark;
        return Math.floor(y / 0.055) % 2 && ax < half * 0.6 && Math.abs(((y / 0.055) % 1) - 0.5) < 0.1 ? mix(wall, dark, 0.35) : wall;
      }
    }
    const isMerlon = Math.floor((x + 1) / 0.045) % 2 === 0;
    if (Math.abs(x) < 0.42 && y < (isMerlon ? 0.33 : 0.29)) {
      if (y > 0.25 && y < 0.262) return dark;
      const gate = Math.abs(x) < 0.09 && (y < 0.12 || Math.hypot(x, y - 0.12) < 0.09);
      return gate ? dark : wall;
    }
    return undefined;
  };
}

/** A figure stood up on its hind legs, turned `angle` anticlockwise about its middle: a supporter of a shield. */
function rampant(parts: readonly Part[], at: readonly [number, number], size: number, angle: number, dark: Colour, flip: boolean) {
  const [cos, sin] = [Math.cos(-angle), Math.sin(-angle)];
  const line = LINE / size;
  return (px: number, py: number): Colour | undefined => {
    const [x, y] = [((px - at[0]) / size) * (flip ? -1 : 1), (py - at[1]) / size];
    if (Math.abs(x) > 0.75 || Math.abs(y) > 0.75) return undefined;
    return figureAt(parts, x * cos - y * sin, x * sin + y * cos, line, dark);
  };
}

/** A lion: a body, a maned head, a long tail with a tuft, and four legs. */
const lion = (coat: Colour, mane: Colour): Part[] => [
  { colour: mane, limbs: [[0.3, 0.12, 0.36, 0.18, 0.12, 0.1], [-0.48, 0.24, -0.5, 0.28, 0.04, 0.035]] },
  { colour: coat, limbs: [
    [-0.24, 0, 0.18, 0.04, 0.1, 0.12], [0.36, 0.17, 0.48, 0.13, 0.065, 0.045], [-0.26, 0.04, -0.48, 0.24, 0.02, 0.015],
    [0.2, -0.04, 0.38, -0.2, 0.045, 0.025], [0.38, -0.2, 0.46, -0.24, 0.028, 0.022], [0.14, -0.04, 0.22, -0.3, 0.045, 0.025], [0.22, -0.3, 0.3, -0.36, 0.028, 0.022],
    [-0.24, -0.04, -0.3, -0.24, 0.06, 0.028], [-0.3, -0.24, -0.22, -0.42, 0.028, 0.022], [-0.16, -0.04, -0.12, -0.26, 0.055, 0.028], [-0.12, -0.26, -0.04, -0.42, 0.028, 0.022],
  ] },
];

/** A walled garden: a fountain, an arbour of roses or raised beds, people walking, and the castle over the wall. */
const gardens = (): Painter => (dyes, rng, version) => {
  const { front } = setting(dyes, rng);
  const flowers = scatter(rng, 12, 0.07, 0.08, dyes, 0.0, 0.3);
  const robes = [dyes.second, dyes.accents[1], dyes.accents[2], dyes.figure];
  const kind = (['fountain', 'arbour', 'beds'] as const)[version % 3];
  const flip = rng() < 0.5;
  const people = [0.22, 0.74].slice(0, 1 + Math.floor(rng() * 2)).map((x, k) => placed(walker(pick(robes, rng()), pick(robes, rng()), FLESH, k === 0 && rng() < 0.5), [x, 0.08 + rng() * 0.05], 0.3, dyes.dark, flip !== (k === 1)));
  const dog = rng() < 0.4 ? [placed(hound(pick(COATS, rng()), dyes.second), [0.38 + rng() * 0.2, 0.08], 0.16, dyes.dark, flip)] : [];
  const stone: Colour = [214, 202, 176];
  const keep = rng() < 0.6 ? castle(0.5 + (rng() - 0.5) * 0.2, 0.62, 0.3, stone, pick([dyes.second, dyes.accents[1]], rng()), dyes.dark, rng) : undefined;
  return (x, y) => {
    const near = front(x, y) ?? people.reduce<Colour | undefined>((found, one) => found ?? one(x, y), undefined) ?? dog[0]?.(x, y);
    if (near) return near;
    const dx = x - 0.5;
    if (kind === 'fountain') {
      // A round basin on a stem, a bowl over it, and water falling from the bowl.
      if (Math.abs(dx) < 0.17 && y > 0.18 && y < 0.25) return Math.abs(y - 0.245) < 0.008 ? dyes.dark : stone;
      if (Math.abs(dx) < 0.03 && y >= 0.25 && y < 0.38) return stone;
      if (Math.abs(dx) < 0.08 && y >= 0.38 && y < 0.42) return stone;
      const fall = Math.abs(Math.abs(dx) - 0.08 - (0.4 - y) * 0.35) < 0.009 && y > 0.25 && y < 0.4;
      if (fall || (Math.abs(dx) < 0.008 && y > 0.42 && y < 0.5)) return [176, 200, 214];
    } else if (kind === 'arbour') {
      // A round arch of trellis, roses climbing it.
      const r = Math.hypot(dx / 0.2, (y - 0.32) / 0.2);
      const onArch = (Math.abs(r - 1) < 0.08 && y > 0.32) || (Math.abs(Math.abs(dx) - 0.2) < 0.016 && y < 0.32 && y > 0.12);
      if (onArch) return Math.sin(x * 90) * Math.sin(y * 90) > 0.55 ? pick(dyes.accents, (Math.floor(x * 30) + Math.floor(y * 30)) % 3 / 3) : LEAF;
    } else if (y > 0.14 && y < 0.3 && Math.abs(dx) < 0.4) {
      // Raised beds edged with boards, each sown with a knot of small flowers.
      const bed = Math.floor((dx + 0.4) / 0.27);
      const inBed = Math.abs(((dx + 0.4) % 0.27) - 0.135) < 0.11;
      if (inBed) {
        if (y < 0.16 || y > 0.28) return TRUNK;
        return (Math.floor((x + y) * 40) + Math.floor((x - y) * 40) + bed) % 3 === 0 ? dyes.accents[bed % 3] : PALE_LEAF;
      }
    }
    // A wall round the garden, with the castle over it, and the sky.
    if (y > 0.46 && y < 0.56 + (Math.floor(x * 24) % 2 === 0 ? 0.025 : 0)) return Math.abs(((y - 0.46) / 0.033) % 1 - 0.5) < 0.08 ? mix(stone, dyes.dark, 0.4) : stone;
    if (y >= 0.56) {
      const far = keep?.(x, y);
      if (far) return far;
      const [column, row] = [Math.floor(x * 10), Math.floor(y * 10)];
      const [sx, sy] = [x * 10 - column - 0.5, y * 10 - row - 0.5];
      return (column + row) % 2 === 0 && Math.abs(sx) + Math.abs(sy) < 0.13 ? dyes.figure : dyes.ground;
    }
    return flowersAt(flowers, x, y, dyes.figure) ?? (Math.abs(((x * 5 + y * 5) % 1) - 0.5) < 0.04 ? PALE_LEAF : LEAF);
  };
};

/** The house's arms, a helm and mantling over them, held up by two beasts on a mound in a field of flowers. */
const armsAndSupporters = (shared: Rng, given?: Arms): Painter => {
  const fixed = shared();
  return (dyes, rng, version) => {
    const arms = given ?? { field: dyes.second, second: dyes.accents[2], metal: dyes.figure, figure: fleurDeLis, division: 'plain' as const, tail: 'forked' as const };
    const flowers = scatter(rng, 22, 0.06, 0.1, dyes);
    const joints: Flowers = [[0, 0, 0.04], [0, 0.5, 0.04]].flatMap(([x, y, size], k) => [0, 1].flatMap((dx) => [0, 1].map((dy) =>
      ({ x: x + dx, y: y + dy, petals: 5, size, turn: fixed * 6 + k, colour: [WHITE, dyes.accents[2]][k] }))));
    // Lions, harts or hounds hold up the shield, turning as the versions do.
    const beast = [lion([196, 150, 70], [150, 96, 40]), stag([158, 104, 62], WHITE), hound(WHITE, arms.field)][version % 3];
    const supporters = [false, true].map((flip) => rampant(beast, [flip ? 0.76 : 0.24, 0.42], 0.3, 1.25, dyes.dark, flip));
    const ground = mix(dyes.dark, LEAF, 0.45);
    return (x, y) => {
      for (const one of supporters) {
        const colour = one(x, y);
        if (colour) return colour;
      }
      // The shield, outlined, its arms woven in.
      const [sx, sy] = [(x - 0.5) / 0.15, (y - 0.5) / 0.19];
      const shield = shieldOfArms(arms, sx, sy);
      if (shield) return shieldOfArms(arms, sx * 1.08, sy * 1.06 + 0.04) ? shield : dyes.dark;
      // A helm over it, with mantling in the house's colours.
      const helm = ((x - 0.5) / 0.055) ** 2 + ((y - 0.75) / 0.06) ** 2 < 1 && y > 0.69;
      if (helm) return Math.abs(y - 0.755) < 0.006 ? dyes.dark : [168, 170, 178];
      const mantle = Math.abs(x - 0.5) < 0.18 && y > 0.66 && y < 0.78 && Math.sin((Math.abs(x - 0.5) * 30) + y * 20) > 0.2 && Math.abs(x - 0.5) > 0.05;
      if (mantle) return Math.abs(x - 0.5) > 0.12 ? arms.metal : arms.field;
      // A scroll at its foot, and the green mound the supporters stand on.
      if (Math.abs(x - 0.5) < 0.2 && Math.abs(y - 0.24 - 0.02 * Math.cos((x - 0.5) * 14)) < 0.022) return Math.abs(y - 0.24 - 0.02 * Math.cos((x - 0.5) * 14)) > 0.016 ? dyes.dark : WHITE;
      if (y > 0.05 && y < 0.17 + 0.06 * Math.cos((x - 0.5) * 3.4) && Math.abs(x - 0.5) < 0.4) return flowersAt(flowers, x, y, dyes.figure) ?? PALE_LEAF;
      return flowersAt(joints, x, y, dyes.figure) ?? flowersAt(flowers, x, y, dyes.figure) ?? ground;
    };
  };
};

const PAINTERS: Record<TapestryDesign, (shared: Rng, arms?: Arms) => Painter> = {
  Millefleur: (shared) => {
    const fixed = shared();
    return (dyes, rng) => {
      const flowers = scatter(rng, 17, 0.12, 0.15, dyes);
      // One unit in three has a small animal among its flowers.
      const animal = pick([hare, hound, undefined], rng())?.(pick(COATS, rng()), dyes.figure);
      const creature = animal && placed(animal, [0.42 + rng() * 0.16, 0.42 + rng() * 0.16], 0.46, dyes.dark, rng() < 0.5);
      // A flower on each corner and one across each side, the same in every version, so that no joint shows as a bare line.
      const joints: Flowers = [[0, 0, 0.05], [0.5, 0, 0.043], [0, 0.55, 0.046]].flatMap(([x, y, size], k) => [0, 1].flatMap((dx) => [0, 1].map((dy) =>
        ({ x: x + dx, y: y + dy, petals: 5 + (k % 2), size, turn: fixed * 6 + k, colour: [WHITE, dyes.accents[2], dyes.figure][k] }))));
      const ground = mix(dyes.dark, LEAF, 0.45);
      return (x, y) => creature?.(x, y) ?? flowersAt(joints, x, y, dyes.figure) ?? flowersAt(flowers, x, y, dyes.figure) ?? ground;
    };
  },

  'Hunting scenes': () => (dyes, rng, version) => {
    const [coat, tunic, hose] = [pick(COATS, rng()), pick([dyes.second, dyes.accents[2]], rng()), pick([dyes.accents[1], dyes.figure], rng())];
    const flip = rng() < 0.5;
    const across = (x: number) => (flip ? 1 - x : x);
    const at = (parts: Part[], x: number, y: number, size: number) => placed(parts, [across(x), y], size, dyes.dark, flip);
    const dog = () => hound(pick(COATS, rng()), dyes.second);
    const kind = (['rider', 'stag', 'falconer', 'hounds', 'on foot'] as const)[version % 5];
    return scene(dyes, rng, {
      rider: () => [at(rider(coat, tunic, hose, FLESH, 'spear', dyes.figure), 0.45, 0.42, 0.52), at(dog(), 0.72, 0.17, 0.3), at(dog(), 0.36, 0.13, 0.28)],
      stag: () => [at(stag([158, 104, 62], WHITE), 0.54, 0.4, 0.56), at(dog(), 0.36, 0.15, 0.3)],
      falconer: () => [at(rider(coat, hose, tunic, FLESH, 'bird', dyes.figure), 0.46, 0.42, 0.52), at(hare(pick(COATS, rng()), WHITE), 0.72, 0.15, 0.2)],
      hounds: () => [at(dog(), 0.36, 0.33, 0.38), at(dog(), 0.55, 0.16, 0.36), at(hare([176, 140, 96], WHITE), 0.75, 0.36, 0.2)],
      'on foot': () => [at(walker(tunic, hose, FLESH, true), 0.33, 0.19, 0.48), at(walker(hose, tunic, FLESH, false), 0.56, 0.23, 0.45), at(dog(), 0.72, 0.15, 0.28)],
    }[kind]());
  },

  'Castle scenes': () => (dyes, rng, version) => {
    const wall = pick([WHITE, dyes.accents[0], [196, 170, 134] as Colour], rng());
    const hill = 0.42 + rng() * 0.04;
    const keep = castle(0.5 + (rng() - 0.5) * 0.08, hill, 0.44, wall, pick([dyes.second, dyes.accents[2], dyes.accents[1]], rng()), dyes.dark, rng);
    const mound = (x: number, y: number) => (y < hill + 0.015 - ((x - 0.5) / 0.36) ** 2 * 0.2 && Math.abs(x - 0.5) < 0.4 && y > 0.3 ? PALE_LEAF : undefined);
    const robes = [dyes.second, dyes.accents[1], dyes.accents[2], dyes.figure];
    const kind = (['walkers', 'rider', 'orchard'] as const)[version % 3];
    const flip = rng() < 0.5;
    const people = {
      walkers: () => [0.24, 0.4, 0.57, 0.73].slice(Math.floor(rng() * 2)).map((x) => placed(walker(pick(robes, rng()), pick(robes, rng()), FLESH, rng() < 0.4), [x, 0.09 + rng() * 0.03], 0.27, dyes.dark, flip)),
      rider: () => [placed(rider(pick(COATS, rng()), pick(robes, rng()), pick(robes, rng()), FLESH, 'banner', dyes.figure), [flip ? 0.6 : 0.4, 0.23], 0.36, dyes.dark, flip)],
      orchard: () => [0.24, 0.5, 0.75].map((x) => placed(tree(LEAF, PALE_LEAF, TRUNK, dyes.second), [x, 0.08], 0.3, dyes.dark)),
    }[kind]();
    return scene(dyes, rng, [...people, keep, mound]);
  },

  Heraldic: (_shared, arms) => (dyes, rng) => {
    const rolledPair = rng() < 0.5 ? [dyes.second, dyes.accents[2]] : [dyes.accents[1], dyes.dark];
    const division = pick(['plain', 'halves', 'quarters', 'chief', 'band'] as const, rng());
    const rolledCharge = pick([fleurDeLis, tower, star, cross, quatrefoil], rng());
    const rolledMetal = pick([WHITE, dyes.figure], rng());
    // A house's: its field and the field deeper, divided as rolled, with its beast in its metal (#213). A star and a
    // tower would say somebody else's.
    const [first, second]: Colour[] = arms ? [arms.field, deeper(arms.field, 0.72)] : rolledPair;
    const charge = arms ? arms.figure : rolledCharge;
    const metal: Colour = arms ? arms.metal : rolledMetal;
    return (u, v) => {
      const [x, y] = [u * 2 - 1, v * 2 - 1];
      const down = 0.1 - y;
      // How far inside the shield's edge.
      const depth = Math.min(0.62 - y, down < 0 ? 0.52 - Math.abs(x) : 1.04 - Math.hypot(Math.abs(x) + 0.52, down));
      if (depth > 0) {
        if (depth < 0.045) return dyes.dark;
        if (depth < 0.09) return dyes.figure;
        if (charge(x / 0.36, (y - 0.04) / 0.36)) return metal;
        const isSecond = { plain: false, halves: x > 0, quarters: x > 0 !== y > 0.05, chief: y > 0.34, band: Math.abs(x + y * 0.8) < 0.2 }[division];
        return isSecond ? second : first;
      }
      // A net of stems over the ground, a flower at each crossing.
      const [cx, cy] = [1 - Math.abs(x), 1 - Math.abs(y)];
      if (flower(cx / 0.26, cy / 0.26, 4, 0) < 1) return Math.hypot(cx, cy) < 0.08 ? dyes.accents[2] : dyes.figure;
      if (Math.min(cx, cy) < 0.028 + 0.02 * Math.cos(Math.max(cx, cy) * Math.PI * 4)) return dyes.figure;
      return Math.hypot(((Math.abs(x) + 0.14) % 0.28) - 0.14, ((Math.abs(y) + 0.14) % 0.28) - 0.14) < 0.035 ? dyes.accents[0] : dyes.ground;
    };
  },
  Gardens: gardens,
  'Arms and supporters': armsAndSupporters,
};

/** A tapestry's field: one square unit, `TAPESTRY_UNIT` wide, in several versions with the same edges. */
export function tapestryField(design: TapestryDesign, seed: number, arms?: Arms, dyes: Dyes = dyesOf(seed)): Sheet {
  const cloth = TAPESTRY_UNIT[design] > 0.5 ? SCENE : FINE;
  const size = Math.round(TAPESTRY_UNIT[design] * cloth.perUnit);
  const version = (k: number): Surface => {
    const paint = PAINTERS[design](createRng(deriveSeed(seed, `${design} shared`)), arms)(dyes, createRng(deriveSeed(seed, `${design} design ${k}`)), k);
    return weave(size, size, true, deriveSeed(seed, `${design} cloth ${k}`), (x, y) => paint(x / size, y / size), cloth);
  };
  const edges = version(0);
  return sheetOf(Array.from({ length: TAPESTRY_VERSIONS }, (_, k) => withEdgesOf(edges, version(k + 1), 8)), 3);
}
