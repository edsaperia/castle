import { PANEL_TALL } from '../fitting';
import { createRng, type Rng } from '../rng';
import { glaze, PALE_GLASS, PEARL, SCHEMES, type GlassScheme } from './glass';
import type { Arms } from './flags';
import { figureAt, hare, hound, stag, tree, walker, type Part } from './figures';
import { cross, fleurDeLis, quatrefoil, star, tower } from './heraldry';
import { deriveSeed } from './noise';
import { sheetOf, type Sheet } from './sheet';
import { mix, pick, type Colour, type Surface } from './surface';

/** What the lights of a window are glazed with. All but the first two are mostly pale, to let the daylight in. */
export const GLAZING_DESIGNS = ['Medallions', 'Figures', 'Shields', 'Grisaille', 'Pale quarries', 'Scene roundels', 'House arms', 'Vine borders', 'Plain quarries'] as const;
export type GlazingDesign = (typeof GLAZING_DESIGNS)[number];

/**
 * How rich each design is: the richest for halls, the top room and chapels, the middle for chambers and gate halls, the
 * plainest for passages and stairs (Ed, 2026-12-26: "More stained glass designs"; the coordinator: "chapel and great hall
 * the richest").
 */
export const GLAZING_TIERS: readonly (readonly GlazingDesign[])[] = [
  ['Figures', 'Medallions', 'Scene roundels', 'House arms'],
  ['Shields', 'Grisaille', 'Vine borders'],
  ['Pale quarries', 'Plain quarries'],
];

/** One panel, in pixels. */
const WIDTH = 192;
const HEIGHT = WIDTH * PANEL_TALL;
const ACROSS = 4;
export const GLAZING_VERSIONS = 8;

/** The round part of each design that a round opening shows: how far up the panel its middle is and its radius, in panel widths. */
export const GLAZING_HEART: Record<GlazingDesign, { up: number; radius: number }> = {
  Medallions: { up: 0.75, radius: 0.36 },
  Figures: { up: 1.05, radius: 0.24 },
  Shields: { up: 0.7, radius: 0.4 },
  Grisaille: { up: 0.75, radius: 0.33 },
  'Pale quarries': { up: 0.75, radius: 0.3 },
  'Scene roundels': { up: 0.75, radius: 0.38 },
  'House arms': { up: 0.72, radius: 0.4 },
  'Vine borders': { up: 0.75, radius: 0.3 },
  'Plain quarries': { up: 0.75, radius: 0.3 },
};

/** Names a piece of glass and says its colour, or how to choose it, which is then done once. The two sides of a panel mirror each other, in shape and colour. */
type Glass = (name: string, colour: Colour | (() => Colour)) => number;
/** Draws one version of a panel: `x` is from -0.5 to 0.5 and `y` from 0 to `PANEL_TALL`, both in panel widths. */
type Painter = (glass: Glass, scheme: GlassScheme, rng: Rng, salt: number, arms: Arms | undefined, version: number) => (x: number, y: number) => number;

const ROUNDEL_SCENES = ['walker', 'stag', 'hound', 'tree', 'ship'] as const;
/** The scene in a version's roundel: each in turn, so that a window's panels show all five. */
export const roundelSceneOf = (version: number): (typeof ROUNDEL_SCENES)[number] => ROUNDEL_SCENES[version % ROUNDEL_SCENES.length];

/** Lozenge panes, their rows running on from one panel into the next. */
function quarry(x: number, y: number, rows: number): string {
  const [across, up] = [Math.abs(x) / (PANEL_TALL / rows / 1.55), (y / PANEL_TALL) * rows];
  return `quarry ${Math.floor(up + across)} ${Math.floor(up - across)}`;
}
const chanceOf = (name: string, salt: number): number => deriveSeed(salt, name) / 2 ** 32;

/** The coloured blocks up both sides, and the pale line inside them, or nothing within. */
function sideBorder(glass: Glass, x: number, y: number, a: Colour, b: Colour): number | undefined {
  const ax = Math.abs(x);
  if (ax > 0.43) {
    const block = Math.floor((y / PANEL_TALL) * 10);
    return glass(`border ${block}`, block % 2 ? a : b);
  }
  return ax > 0.405 ? glass('fillet', PEARL) : undefined;
}

/** A flower whose petals reach 1. */
const petalled = (x: number, y: number, petals: number, turn: number) => Math.hypot(x, y) / (0.76 + 0.24 * Math.cos((Math.atan2(y, x) + turn) * petals));

const GREY_GREEN: readonly Colour[] = [[226, 234, 222], [216, 228, 214], [236, 236, 218], [222, 230, 230]];
const FLESH: Colour = [240, 206, 170];
const CHARGES = [fleurDeLis, tower, star, cross, quatrefoil];

const PAINTERS: Record<GlazingDesign, Painter> = {
  Medallions(glass, scheme, rng, salt) {
    const petals = pick([4, 5, 6, 8], rng());
    const ring = rng() < 0.7 ? scheme.ring : scheme.figure[1];
    const [flower, ground, eye] = [pick(scheme.figure, rng()), pick(scheme.ground, rng()), rng() < 0.6 ? scheme.figure[0] : scheme.ring];
    return (x, y) => {
      const side = sideBorder(glass, x, y, scheme.borderA, scheme.borderB);
      if (side !== undefined) return side;
      const [dy, sector] = [y - 0.75, Math.floor(((Math.atan2(y - 0.75, Math.abs(x)) / Math.PI) + 0.5) * 8)];
      const r = Math.hypot(x, dy);
      if (r < 0.36) {
        if (r > 0.335) return glass(`rim ${sector >> 2}`, PEARL);
        if (r > 0.275) return glass(`ring ${sector}`, sector % 2 ? ring : scheme.borderB);
        if (r < 0.06) return glass('eye', eye);
        return petalled(x / 0.24, dy / 0.24, petals, Math.PI / 2) < 1 ? glass(`flower ${sector >> 1}`, flower) : glass(`in ring ${sector >> 1}`, ground);
      }
      // Half a rosette above and below, which the next panel completes.
      const end = Math.hypot(x, Math.min(y, PANEL_TALL - y));
      if (end < 0.15) return end < 0.06 ? glass(`boss ${y < 1}`, scheme.figure[0]) : glass(`rosette ${y < 1} ${Math.floor(Math.atan2(Math.min(y, PANEL_TALL - y), Math.abs(x)) * 1.9)}`, scheme.ring);
      const name = quarry(x, y, 8);
      return glass(name, () => pick(scheme.ground, chanceOf(name, salt)));
    };
  },

  Figures(glass, scheme, rng, salt) {
    const [robe, cloak] = [pick(scheme.figure, rng()), pick([scheme.ring, scheme.borderA, scheme.borderB], rng())];
    const lining = mix(cloak, [255, 255, 255], 0.55);
    const halo = rng() < 0.6 ? scheme.figure[0] : scheme.ring;
    const hat = pick(['crown', 'mitre', 'hood'] as const, rng());
    const holds = pick(['staff', 'book', 'sword'] as const, rng());
    const hand = rng() < 0.5 ? -1 : 1;
    const gold: Colour = [250, 206, 92];
    return (x, y) => {
      const side = sideBorder(glass, x, y, scheme.borderA, scheme.borderB);
      if (side !== undefined) return side;
      const ax = Math.abs(x);
      // The step the figure stands on.
      if (y < 0.15) return y < 0.11 ? glass(`step ${Math.floor(ax / 0.1)}`, Math.floor(ax / 0.1) % 2 ? scheme.ring : PEARL) : glass('step top', gold);
      // A canopy on two slim posts, its arch pointed.
      if (ax > 0.365) return glass(`post ${Math.floor(y / 0.3)}`, PEARL);
      const arch = 1.12 + Math.sqrt(Math.max(0, 0.73 ** 2 - (ax + 0.365) ** 2)) * 0.42;
      if (y > arch) {
        if (y < arch + 0.045) return glass(`arch ${Math.floor(ax / 0.13)}`, gold);
        if (Math.hypot(ax - 0.24, y - 1.4) < 0.06) return glass('canopy light', scheme.ring);
        return glass(`canopy ${Math.floor(ax / 0.13)}`, PEARL);
      }
      const hy = y - 1.03;
      if (holds !== 'book' && Math.abs(x * hand - 0.21) < 0.014 && y > (holds === 'sword' ? 0.62 : 0.17) && y < 1.16) return glass(`shaft ${hand}`, gold);
      if (holds === 'sword' && Math.abs(y - 0.7) < 0.014 && Math.abs(x * hand - 0.21) < 0.06) return glass(`guard ${hand}`, gold);
      if (Math.hypot(x / 0.062, hy / 0.082) < 1) return glass('face', FLESH);
      if (hat === 'crown' && hy > 0.05 && hy < 0.12 + 0.03 * Math.abs(Math.cos(ax * 42)) && ax < 0.075) return glass('crown', gold);
      if (hat === 'mitre' && hy > 0.05 && ax < 0.075 - Math.max(0, hy - 0.09) * 0.6 && hy < 0.21) return glass(ax < 0.014 ? 'mitre band' : 'mitre', ax < 0.014 ? scheme.ring : PEARL);
      if (Math.hypot(x / 0.085, (hy - 0.005) / 0.108) < 1 && hy > -0.06) return glass('hair', hat === 'hood' ? cloak : [150, 96, 50]);
      if (Math.hypot(x, hy) < 0.16 && hy > -0.075) return Math.hypot(x, hy) > 0.137 ? glass('halo rim', PEARL) : glass('halo', halo);
      // From the shoulders down: the robe in front, the cloak falling open over it, and its hem.
      const wide = y > 0.86 ? 0.15 + 0.08 * Math.sqrt(Math.max(0, 1 - ((y - 0.86) / 0.11) ** 2)) - (y > 0.97 ? 1 : 0) : 0.23 + (0.86 - y) * 0.07;
      if (y > 0.17 && ax < wide) {
        for (const at of [-1, 1]) if (Math.hypot(x - at * (holds === 'book' ? 0.075 : at === hand ? 0.19 : 0.05), y - (at === hand ? 0.68 : 0.64)) < 0.032) return glass(`hand ${at}`, FLESH);
        if (holds === 'book' && ax < 0.07 && Math.abs(y - 0.66) < 0.06) return glass('book', scheme.ring);
        const open = 0.05 + (0.94 - y) * 0.16;
        if (ax < open) return y < 0.24 ? glass('hem', gold) : Math.abs(y - 0.52) < 0.018 ? glass('belt', gold) : glass(`robe ${y > 0.52} ${Math.floor(ax / 0.06)}`, robe);
        if (ax < open + 0.028) return glass(`lining ${Math.floor(y / 0.25)}`, lining);
        return glass(`cloak ${Math.floor((y + ax * 0.6) / 0.22)}`, cloak);
      }
      const name = quarry(x, y, 9);
      return glass(name, () => pick(scheme.ground, chanceOf(name, salt)));
    };
  },

  Shields(glass, scheme, rng, salt, arms) {
    const rolledField = pick([scheme.ring, scheme.ground[0]], rng());
    const rolledSecond = pick([scheme.borderA, scheme.borderB, PEARL], rng());
    const division = pick(['plain', 'halves', 'quarters', 'chief'] as const, rng());
    const rolledCharge = pick(CHARGES, rng());
    const rolledMetal: Colour = rolledSecond === PEARL || rng() < 0.6 ? [252, 208, 84] : PEARL;
    // In a castle that is somebody's, the shields are theirs, in its colours and with its beast, divided as rolled (#213).
    const lit = (colour: Colour): Colour => mix(colour, [255, 255, 255], 0.18);
    const [field, second, metal, charge] = arms ? [lit(arms.field), lit(arms.second), lit(arms.metal), arms.figure] : [rolledField, rolledSecond, rolledMetal, rolledCharge];
    return (x, y) => {
      const ax = Math.abs(x);
      const side = sideBorder(glass, x, y, scheme.ring, pick(PALE_GLASS, 0.5));
      if (side !== undefined) return side;
      // Flat-topped, its sides curving in to a point.
      const down = 0.76 - y;
      const isShield = y < 0.98 && (down < 0 ? ax < 0.25 : Math.hypot(ax + 0.25, down) < 0.5);
      if (isShield) {
        if (charge(x / 0.17, (y - 0.74) / 0.17)) return glass(`charge ${Math.floor((y - 0.74) / 0.12)}`, metal);
        const isSecond = { plain: false, halves: x > 0, quarters: x > 0 !== y > 0.74, chief: y > 0.88 }[division];
        return isSecond ? glass(`second ${y > 0.74} ${x > 0}`, second) : glass(`field ${y > 0.74} ${x > 0}`, field);
      }
      const r = Math.hypot(x, y - 0.7);
      if (r < 0.4 && r > 0.36) return glass(`hoop ${Math.floor((Math.atan2(y - 0.7, ax) / Math.PI + 0.5) * 6)}`, [250, 206, 92]);
      if (r < 0.36) return glass(`behind ${y > 0.7}`, scheme.ground[1]);
      const name = quarry(x, y, 7);
      return glass(name, () => pick(PALE_GLASS, chanceOf(name, salt)));
    };
  },

  Grisaille(glass, scheme, rng, salt) {
    const petals = pick([4, 6, 8], rng());
    const [eye, strap] = [pick([scheme.ring, scheme.figure[0], scheme.borderB], rng()), pick([scheme.figure[0], scheme.ground[1], scheme.ring], rng())];
    return (x, y) => {
      const side = sideBorder(glass, x, y, scheme.ground[1], pick(GREY_GREEN, 0.3));
      if (side !== undefined) return side;
      const [ax, dy] = [Math.abs(x), y - 0.75];
      const r = Math.hypot(x, dy);
      const sector = Math.floor((Math.atan2(dy, ax) / Math.PI + 0.5) * 6);
      // A hoop, and a long lozenge whose points meet those of the panels above and below, woven over and under each other.
      const lozenge = Math.abs(ax / 0.39 + Math.abs(dy) / 0.75 - 1);
      const [isHoop, isLozenge] = [Math.abs(r - 0.3) < 0.02, lozenge < 0.05];
      if (isHoop && !(isLozenge && dy > 0)) return glass(`hoop ${sector}`, strap);
      if (isLozenge) return glass(`strap ${dy > 0}`, scheme.ring);
      if (r < 0.28) {
        if (r < 0.055) return glass('eye', scheme.figure[0]);
        const flower = petalled(x / 0.2, dy / 0.2, petals, Math.PI / 2);
        if (flower < 1) return glass(`flower ${sector}`, eye);
      }
      const name = quarry(x, y, 9);
      return glass(`${name} ${r < 0.3} ${ax / 0.39 + Math.abs(dy) / 0.75 < 1}`, () => pick(GREY_GREEN, chanceOf(name, salt)));
    };
  },

  'Pale quarries'(glass, scheme, rng, salt) {
    // One panel in three has a small roundel; the rest are plain.
    const roundel = rng() < 0.36 ? pick(CHARGES, rng()) : undefined;
    const [paint, ground] = [scheme.figure[0], pick([scheme.ring, scheme.ground[1]], rng())];
    const bright = [...scheme.ground, ...scheme.figure];
    return (x, y) => {
      const ax = Math.abs(x);
      if (ax > 0.45) return glass(`edge ${Math.floor(y / 0.25)}`, () => pick(PALE_GLASS, chanceOf(`edge ${Math.floor(y / 0.25)}`, salt)));
      const r = Math.hypot(x, y - 0.75);
      if (roundel && r < 0.2) return r > 0.175 ? glass('rim', PEARL) : roundel(x / 0.13, (y - 0.75) / 0.13) ? glass('charge', paint) : glass(`roundel ${y > 0.75}`, ground);
      const name = quarry(x, y, 7);
      return glass(name, () => {
        const chance = chanceOf(name, salt + 1);
        // One pane in twelve is coloured.
        return chance * 12 < 1 ? pick(bright, chance * 12) : pick(PALE_GLASS, chanceOf(name, salt));
      });
    };
  },
  'Scene roundels'(glass, scheme, rng, salt, _arms, version) {
    // A roundel with a small scene in it, the versions taking turns: a walker, a stag, a hound after a hare, a tree, a ship.
    const scene = roundelSceneOf(version);
    const [robe, coat] = [pick(scheme.figure, rng()), pick<Colour>([[250, 226, 170], [196, 120, 60], [150, 96, 60]], rng())];
    const flip = rng() < 0.5 ? -1 : 1;
    const ground: Colour = [90, 170, 80];
    const sky = pick(scheme.ground, rng());
    const parts: Part[] = {
      walker: walker(robe, scheme.ring, FLESH, rng() < 0.5),
      stag: stag(coat, PEARL),
      hound: [...hound(coat, scheme.ring), ...hare([226, 200, 150], PEARL).map((part) => ({ ...part, limbs: part.limbs.map(([x1, y1, x2, y2, r1, r2]) => [x1 * 0.5 + 0.55, y1 * 0.5 + 0.1, x2 * 0.5 + 0.55, y2 * 0.5 + 0.1, r1 * 0.5, r2 * 0.5] as const) }))],
      tree: tree([60, 150, 70], [140, 200, 90], [130, 80, 40], scheme.figure[0]),
      ship: [],
    }[scene];
    const scale = scene === 'walker' || scene === 'tree' ? 0.5 : 0.42;
    const footY = scene === 'walker' || scene === 'tree' ? 0.5 : 0.7;
    return (x, y) => {
      const side = sideBorder(glass, x, y, scheme.borderA, scheme.borderB);
      if (side !== undefined) return side;
      const dy = y - 0.75;
      const r = Math.hypot(x, dy);
      if (r < 0.38) {
        if (r > 0.35) return glass(`rim ${Math.floor((Math.atan2(dy, x) / Math.PI + 1) * 4)}`, [250, 206, 92]);
        if (dy < -0.18 + 0.03 * Math.sin(x * 9)) return glass('meadow', ground);
        if (scene === 'ship') {
          // A hull on the waves and a sail on its mast.
          if (dy < -0.12) return glass('sea', [40, 90, 200]);
          if (dy < -0.06 && Math.abs(x) < 0.2 - (-0.06 - dy) * 1.2) return glass('hull', [150, 90, 40]);
          if (Math.abs(x) < 0.012 && dy < 0.22) return glass('mast', [150, 90, 40]);
          if (dy > -0.02 && dy < 0.18 && Math.abs(x - 0.01 * flip) < 0.12 - dy * 0.15) return glass('sail', PEARL);
          return glass('sky', sky);
        }
        const colour = figureAt(parts, (x / scale) * flip, (y - footY) / scale - (scene === 'walker' || scene === 'tree' ? 0 : 0.0), 0, [0, 0, 0]);
        if (colour) return glass(`scene ${colour.join(',')} ${Math.floor(y / 0.18)}`, colour);
        return glass(`sky ${dy > 0.12}`, sky);
      }
      // Quatrefoils in the corners, which the next panel completes.
      const end = Math.hypot(x, Math.min(y, PANEL_TALL - y));
      if (end < 0.13) return glass(`corner ${y < 1}`, scheme.ring);
      const name = quarry(x, y, 8);
      return glass(name, () => pick(scheme.ground, chanceOf(name, salt)));
    };
  },

  'House arms'(glass, scheme, rng, salt, arms) {
    // The castle's own arms, crowned with a helm and mantling, on a ground of coloured diamonds.
    const own = arms ?? { field: scheme.ring, second: scheme.borderB, metal: [252, 208, 84] as Colour, figure: pick(CHARGES, rng()), division: 'plain' as const, tail: 'forked' as const };
    // Glass is lit from behind: a dark field is still a deep colour, never black.
    const bright = (colour: Colour): Colour => mix(colour, [255, 255, 255], Math.max(0.18, 0.45 - (colour[0] + colour[1] + colour[2]) / 765));
    const [field, second, metal] = [bright(own.field), bright(own.second), bright(own.metal)];
    return (x, y) => {
      const ax = Math.abs(x);
      const side = sideBorder(glass, x, y, scheme.borderA, scheme.borderB);
      if (side !== undefined) return side;
      const down = 0.68 - y;
      const isShield = y < 0.9 && y > 0.24 && (down < 0 ? ax < 0.24 : Math.hypot(ax + 0.24, down) < 0.48);
      if (isShield) {
        if (own.figure(x / 0.15, (y - 0.64) / 0.15)) return glass(`charge ${Math.floor((y - 0.64) / 0.1)}`, metal);
        const isSecond = { plain: false, halves: x > 0, stripe: ax < 0.08, sides: ax > 0.16 }[own.division];
        return isSecond ? glass(`second ${y > 0.64}`, second) : glass(`field ${y > 0.64} ${x > 0}`, field);
      }
      // A helm above, and mantling falling either side of it in the house's colours.
      const helm = Math.hypot(x / 0.1, (y - 1.02) / 0.11);
      if (helm < 1) return Math.abs(y - 1.02) < 0.015 ? glass('visor', [60, 60, 80]) : glass(`helm ${y > 1.02}`, [200, 206, 220]);
      if (y > 0.86 && y < 1.15 && ax < 0.36 && Math.sin(ax * 26 - y * 14) > 0.1) return glass(`mantle ${Math.floor(ax / 0.09)} ${Math.floor(y / 0.1)}`, ax > 0.2 ? metal : field);
      const name = quarry(x, y, 9);
      return glass(name, () => pick(scheme.ground, chanceOf(name, salt)));
    };
  },

  'Vine borders'(glass, scheme, rng, salt) {
    // A wide border of a vine scrolling up both sides, its leaves green on a ruby or blue ground, and pale glass within.
    const [behind, grapes] = [pick([scheme.borderA, scheme.borderB, scheme.ring], rng()), pick(scheme.figure, rng())];
    const leaf: Colour = [70, 170, 70];
    const turn = rng() * PANEL_TALL;
    return (x, y) => {
      const ax = Math.abs(x);
      if (ax > 0.3) {
        if (ax > 0.47) return glass('outer fillet', PEARL);
        // The stem waves up the border; a leaf on each bend, a bunch of grapes between.
        const stem = 0.385 + 0.045 * Math.sin(((y + turn) / PANEL_TALL) * Math.PI * 4);
        if (Math.abs(ax - stem) < 0.012) return glass(`stem ${Math.floor(y / 0.3)}`, [130, 190, 70]);
        const bend = Math.round(((y + turn) / PANEL_TALL) * 4 - 0.25) / 4 * PANEL_TALL - turn + PANEL_TALL / 8;
        if (petalled((ax - 0.385) / 0.065, (y - bend) / 0.065, 3, 0.3) < 1) return glass(`leaf ${Math.round(bend * 10)}`, leaf);
        if (Math.hypot(ax - 0.385, y - bend - PANEL_TALL / 8) < 0.04) return glass(`grapes ${Math.round(bend * 10)}`, grapes);
        return glass(`vine ground ${Math.floor(y / 0.5)}`, behind);
      }
      if (ax > 0.285) return glass('inner fillet', PEARL);
      const name = quarry(x, y, 9);
      return glass(name, () => pick(GREY_GREEN, chanceOf(name, salt)));
    };
  },

  'Plain quarries'(glass, _scheme, _rng, salt) {
    // Small diamond panes of pale glass, each its own faint tint: for humble windows.
    return (x, y) => {
      const name = quarry(x, y, 10);
      return glass(name, () => pick(PALE_GLASS, chanceOf(name, salt)));
    };
  },
};

/** A panel that repeats up a window's lights, one light wide, in several versions. Each is leaded all round, as real panels are. */
export function glazingSheet(design: GlazingDesign, seed: number, arms?: Arms): Sheet {
  const scheme = pick(SCHEMES, createRng(deriveSeed(seed, 'scheme'))());
  const panel = (k: number): Surface => {
    const own = deriveSeed(seed, `${design} ${k}`);
    const names = new Map<string, number>();
    const colours: Colour[] = [];
    let isRight = false;
    const glass: Glass = (name, colour) => {
      let at = names.get(name);
      if (at === undefined) {
        at = colours.length;
        names.set(name, at);
        colours.push(typeof colour === 'function' ? colour() : colour);
      }
      // From 2, since 0 is stone, and a pane and its mirror image are a pair.
      return at * 2 + (isRight ? 3 : 2);
    };
    const paint = PAINTERS[design](glass, scheme, createRng(own), own, arms, k);
    return glaze(own, WIDTH, HEIGHT, 1, (x, y) => {
      isRight = x >= 0;
      return paint(x, y);
    }, { colourOf: (id) => colours[(id >> 1) - 1], lead: 0.9, isFramed: true });
  };
  return sheetOf(Array.from({ length: GLAZING_VERSIONS }, (_, k) => panel(k)), ACROSS);
}
