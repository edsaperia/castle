// The castles on the map, one drawing for each: castles and nothing but, each plainly larger than the one before it (Ed, #207:
// "They should just look like progressively larger castles"), with its house's colours on its roofs and its tallest tower. Whose
// it is, its arms beside its stars say, and one small thing to find nearby. The middle of each one's foot, where its gate is, is
// at 0,0. They follow the castles' recipes by eye, not by rule: `castles.ts` says what each is, and `wideOf` and `tall` in
// `drawMap.ts` how large.
import { HOUSE_ARMS } from '../materials/houseArms';
import type { HouseName } from '../houses';
import { filled } from './pen';
import { at, bend, blob, dome, faint, faintBend, gate, hatch, keep, line, lit, path, ring, roof, shade, shape, slits, smoke, tower, wall, wash, waves } from './shapes';

/** The house's colours, flying: its field, and a stripe of its metal. */
function flag(house: HouseName, x: number, y: number, size = 1): string {
  const colour = (rgb: readonly number[]) => `rgb(${rgb.join(' ')})`;
  const { field, metal } = HOUSE_ARMS[house];
  return at(x, y, `${line(0, 0, 0, -20)}<path class="flag" style="fill:${colour(field)}" d="M0-20Q7-24 13-20T25-20L21-15L25-9Q19-6 13-9T0-9Z"/><path class="stripe" style="stroke:${colour(metal)}" d="M1-14.500Q7-18 13-14.500T22-14.500"/>`, size);
}
const grass = (...on: readonly number[]) => Array.from({ length: on.length / 2 }, (_, i) => at(on[i * 2], on[i * 2 + 1], faint(-4, 0, -6, -6) + faint(0, 0, 0, -8) + faint(4, 0, 6, -6))).join('');

/** Towers with pointed roofs, one after another: where, how wide, how high, and how high the roof is. */
const towers = (...all: readonly (readonly [x: number, wide: number, high: number, roof: number])[]) => all.map(([x, wide, high, tall]) => tower(x, 0, wide, high, tall)).join('');
/** A pair of the same, left and right. */
const pair = (x: number, wide: number, high: number, tall: number) => towers([-x, wide, high, tall], [x, wide, high, tall]);
/** A hall end on, under its gable. */
const hall = (x: number, wide: number, high: number, tall: number) => { const [l, r] = [x - wide / 2, x + wide / 2]; return shape(l, 0, l, -high, r, -high, r, 0) + shade(r, 0, wide * 0.3, high) + roof(l - 3, -high, x, -high - tall, r + 3, -high) + wash('shade', x + 2, -high, x, -high - tall, r + 3, -high); };
/** The rock that a castle on a crag stands on, so far to each side. */
const crag = (half: number) => faint(-half - 34, 46, -half - 19, 22, -half - 24, 8, -half - 6, 4, -half - 1, 0, half + 1, 0, half + 10, 9, half + 6, 20, half + 22, 28, half + 34, 46)
  + Array.from({ length: Math.round(half / 8) }, (_, i) => (i + 0.5) * 16 - half).filter((x) => Math.abs(x) > 14).map((x, i) => hatch(15 + (i % 3) * 7, -6, x, 7 + (i % 2) * 5, x + 5, 8 + (i % 2) * 6)).join('');

/** One small square wall, a gatehouse and a modest keep, in a meadow. */
const mousehold = () => flag('crumb', 0, -76, 0.75)
  + towers([0, 25, 54, 23]) + slits(-5, -45) + lit(5, -40, 5, 7) + smoke(17, -30, 0.7)
  + wall(0, -40, -17, 40, -17) + pair(11, 10, 23, 10) + gate(0, 0, 6, 16)
  + grass(-56, 6, 54, 8, -30, 12);
/** A haystack, or what a mouse would have for one: a wedge of cheese. */
const cheese = () => shape(-19, 0, -19, -14, 16, -20, 19, -8, 19, 0) + line(-19, -14, 19, -8) + ring(-8, -5, 3) + ring(4, -4, 2.2) + ring(12, -10, 1.8) + faint(-21, 2, 23, 2);

/** Small and square, up on its crag: a tower with a bell in it, and a porch at the head of its steps. */
const belfry = () => crag(51)
  + flag('dangle', 9, -82, 0.75)
  + towers([-19, 15, 46, 18], [9, 24, 62, 21]) + slits(-19, -38)
  // The bell, in its arch.
  + shape(3, -43, 3, -53, 9, -58, 15, -53, 15, -43) + blob(5, -45, 7, -49, 7, -53, 11, -53, 11, -49, 13, -45)
  + wall(0, -51, -19, 51, -19) + pair(45, 12, 29, 14)
  + shape(-12, 0, -12, -17, 0, -28, 12, -17, 12, 0) + gate(0, 0, 6, 16) + [0, 1, 2].map((n) => line(-9 - n * 2.5, 3 + n * 4, 9 + n * 2.5, 3 + n * 4)).join('');
/** What hangs on the line here hangs by its feet. */
const hanging = () => line(-24, 0, -24, -30) + line(24, 0, 24, -30) + bend(-26, -29, 0, -25, 26, -29)
  + [-13, 0, 13].map((x) => blob(x - 4, -25, x - 4, -14, x, -9, x + 4, -14, x + 4, -25) + line(x - 3, -9, x - 1, -13) + line(x + 3, -9, x + 1, -13)).join('');

/** Low and broad on its moor: a wall that goes up and down with the ground, square towers with nothing on top, a hall and a gatehouse. */
const houndsmoor = () => faintBend(-92, 6, -66, -2, -40, 3, 0, 1, 34, 4, 62, -2, 94, 7)
  + flag('drool', 25, -83)
  + keep(-37, 0, 16, 56) + keep(25, 0, 28, 78) + slits(-37, -46, 18, -66, 32, -66) + lit(25, -46, 6, 9)
  + hall(-10, 36, 38, 21) + ring(-10, -45, 4)
  + wall(0, -62, -21, -34, -28, -12, -19, 14, -20, 38, -31, 62, -23) + keep(-55, 0, 14, 37, 2) + keep(55, 0, 14, 42, 2) + slits(-55, -28, 55, -33)
  + keep(-13, 0, 11, 30, 2) + keep(13, 0, 11, 30, 2) + gate(0, 0, 7, 19)
  + grass(-76, 8, 78, 9, -56, 14, 60, 15);
/** Somebody's larder. */
const bone = () => faintBend(-24, 2, -12, -8, 6, -9, 24, 2) + at(1, -8, blob(-4, 0, -3, -14, -8, -17, -7, -23, -1, -22, 1, -23, 7, -24, 9, -18, 4, -14, 5, 0)) + faint(-14, -2, -10, -4) + faint(12, -4, 15, -2);

/** Eight sides in its own water, a bridge to the gate, and the towers of the middle over all of it. */
const goosemere = () => {
  const goose = (x: number, y: number, size = 1) => at(x, y, blob(-11, -3, -6, -9, 4, -8, 10, -12, 11, -6, 6, -1, -6, 0) + bend(-9, -6, -13, -13, -10, -20) + blob(-11, -23, -7, -22, -8, -17, -12, -18) + line(-12, -21, -17, -19), size);
  return wash('sea', -112, 4, -96, -10, -66, -16, 66, -16, 96, -10, 112, 4, 78, 19, 18, 27, -18, 27, -78, 19)
    + faintBend(-112, 4, -96, -10, -66, -16) + faintBend(112, 4, 96, -10, 66, -16) + faintBend(-112, 4, -78, 19, -14, 27) + faintBend(112, 4, 78, 19, 16, 27)
    + flag('honk', 0, -113)
    + towers([-38, 17, 60, 23], [38, 17, 68, 23], [-19, 16, 74, 24], [0, 28, 86, 29]) + slits(-38, -50, 38, -58, -19, -66, 0, -58) + lit(-6, -76, 5, 8) + lit(6, -76, 5, 8)
    + wall(0, -73, -21, -34, -29, 34, -29, 73, -21) + pair(67, 13, 34, 18) + pair(33, 14, 42, 19) + pair(12, 9, 34, 12) + gate(0, 0, 6, 20)
    + shape(-7, 0, 7, 0, 10, 26, -8, 26) + line(-7, 9, 8, 9) + line(-8, 18, 9, 18)
    + waves(-86, 4, -46, 11, 46, 11, 86, 4, -30, 20) + goose(-94, 0, 0.7) + goose(-65, 14, 0.55);
};
/** A sign that means what it says. */
const crossing = () => line(0, 1, 0, -18) + shape(-15, -18, 0, -44, 15, -18) + at(1, -20, blob(-6, -2, -3, -6, 3, -5, 6, -8, 6, -3, 3, 0, -4, 0) + bend(-5, -4, -6, -9, -4, -13) + line(-4, -13, -8, -12) + line(-1, 0, -1, 2) + line(2, 0, 2, 2)) + faint(-9, 2, 9, 2);

/** Long, and all of it on a bridge, with the river through the arches. */
const bearbridge = () => {
  /** The piers' middles, and the crowns of the arches between them. */
  const piers = [-88, -53, -18, 18, 53, 88];
  const under = piers.flatMap((x, i) => [...(i ? [x - 27, 9, x - 17.5, 1, x - 8, 9] : []), x - 6, 24, x + 6, 24]);
  return flag('scratch', 22, -125)
    + hall(0, 64, 56, 26) + lit(-12, -42, 6, 10) + lit(0, -42, 6, 10) + lit(12, -42, 6, 10)
    + towers([-56, 18, 66, 24], [58, 18, 58, 24], [-31, 18, 88, 25], [22, 24, 98, 28]) + slits(-56, -56, 58, -48, -31, -78, 16, -86, 28, -86)
    + wall(0, -95, -30, 95, -30) + pair(87, 15, 46, 20) + pair(46, 15, 40, 19) + slits(-87, -38, 87, -38)
    + shape(-95, -6, 95, -6, 94, 24, ...Array.from({ length: under.length / 2 }, (_, i) => under.length / 2 - 1 - i).flatMap((i) => [under[i * 2], under[i * 2 + 1]]), -94, 24)
    + pair(13, 11, 38, 14) + gate(0, 0, 7, 23);
};
/** Somebody's favourite tree. */
const scratched = () => shape(-7, 0, -6, -34, 6, -34, 7, 0, 12, 3, -12, 3) + dome(-20, -32, -23, -44, -12, -56, 3, -59, 18, -52, 22, -40, 15, -31, 0, -28) + line(-4, -26, -2, -14) + line(0, -27, 2, -14) + line(4, -26, 5, -15) + bend(12, -12, 17, -9, 13, -5) + faint(15, 3, 24, 1);

/** Tall and thin across its gorge, with snow on every roof and a walled court before the gate. */
const owlscar = () => {
  const snow = [-118, -120, -104, -78, -80, -148, 80, -140, 104, -100, 122, -124, -126, -56, 126, -66, -66, -122, 72, -112];
  /** What lies on a roof, from its point down. */
  const cap = ([x, wide, high, tall]: readonly [number, number, number, number]) => path(filled([[x, -high - tall], [x - wide * 0.38, -high - tall * 0.4], [x - wide * 0.16, -high - tall * 0.52], [x, -high - tall * 0.34], [x + wide * 0.18, -high - tall * 0.5], [x + wide * 0.38, -high - tall * 0.4]]), 'snow');
  const all = [[-60, 18, 84, 32], [60, 18, 76, 32], [-37, 18, 104, 33], [36, 19, 98, 33], [0, 34, 116, 34]] as const;
  const low = [[-86, 15, 50, 23], [86, 15, 50, 23]] as const;
  return faint(-118, 0, -30, 0, -20, 16, -26, 34, -16, 62) + faint(148, 0, 30, 0, 19, 20, 24, 38, 14, 62) + [-98, -72, -46, 46, 72, 98].map((x, i) => faint(x, 7, x - Math.sign(x) * 4, 20 + (i % 3) * 7)).join('')
    + Array.from({ length: snow.length / 2 }, (_, i) => at(snow[i * 2], snow[i * 2 + 1], faint(-3, 0, 3, 0) + faint(0, -3, 0, 3))).join('')
    + flag('hoot', 0, -149) + towers(...all) + all.map((one) => cap(one)).join('')
    + slits(-60, -72, 60, -64, -37, -92, 36, -86, -8, -76, 8, -76) + lit(-7, -101, 6, 10) + lit(7, -101, 6, 10)
    + wall(0, -95, -31, 95, -31) + towers(...low) + low.map((one) => cap(one)).join('') + slits(-86, -40, 86, -40)
    // The bridge under its middle, and the barbican.
    + shape(-32, 0, 32, 0, 21, 9, 11, 5, 0, 4, -11, 5, -21, 9)
    + wall(0, -31, -20, 31, -20) + keep(-28, 0, 14, 32, 2) + keep(28, 0, 14, 32, 2) + gate(0, 0, 7, 18);
};
/** Somebody made it look over their shoulder. */
const snowOwl = () => blob(-13, 0, -14, -12, -8, -20, 0, -21, 8, -20, 14, -12, 13, 0) + blob(-9, -20, -12, -35, -4, -31, 4, -31, 12, -35, 9, -20, 0, -17) + ring(-4, -26, 2.2) + ring(4, -26, 2.2) + line(-2, -23, 0, -19, 2, -23) + line(-13, -11, -23, -17) + line(13, -11, 23, -17) + faint(-19, 2, 19, 2);

/** Two rings of walls on a crag, towers behind towers, and the tallest of them over everything. */
const foxhall = () => crag(117)
  // Bad weather, over this one alone.
  + faintBend(138, -160, 136, -174, 120, -178, 110, -190, 92, -184, 78, -188, 70, -172, 76, -162, 138, -160) + faint(112, -158, 104, -144, 113, -144, 104, -126)
  + flag('swank', 0, -209)
  + towers([-60, 19, 108, 32], [61, 19, 118, 32], [-24, 18, 150, 32], [27, 18, 142, 32], [-42, 20, 128, 33], [44, 18, 96, 28], [0, 32, 172, 38])
  + slits(-60, -96, 61, -106, -42, -116, -24, -138, 27, -130, 0, -126) + lit(-7, -156, 6, 11) + lit(7, -156, 6, 11) + lit(-42, -96, 5, 8)
  + hall(4, 52, 78, 26) + lit(-8, -66, 6, 10) + lit(4, -66, 6, 10) + lit(16, -66, 6, 10)
  + wall(0, -88, -56, 88, -56) + pair(82, 18, 78, 27) + pair(50, 17, 70, 25) + slits(-82, -68, 82, -68, -50, -60, 50, -60)
  + wall(0, -117, -27, 117, -27) + pair(109, 16, 42, 22) + pair(75, 15, 38, 20) + pair(42, 15, 38, 20) + slits(-109, -33, 109, -33)
  + pair(15, 14, 44, 19) + gate(0, 0, 8, 26);
/** A henhouse. The door is open, and nobody is at home. */
const henhouse = () => line(-13, -7, -15, 2) + line(13, -7, 15, 2) + shape(-16, -7, -16, -22, 16, -22, 16, -7) + shape(-20, -21, 0, -36, 20, -21) + shape(-5, -7, -5, -18, 4, -18, 4, -7) + line(4, -18, 12, -20, 12, -8, 4, -7) + line(-5, -7, -17, 3) + bend(20, 1, 24, -4, 30, -6) + line(22, -1, 27, 0) + faint(-24, 3, 32, 3);

interface Picture { readonly castle: () => string; readonly find: () => string; /** Where the small thing stands, from the castle's foot. */ readonly findAt: readonly [x: number, y: number] }
export const CASTLE_PICTURES: Readonly<Record<string, Picture>> = {
  mousehold: { castle: mousehold, find: cheese, findAt: [-86, -14] },
  'belfry-crag': { castle: belfry, find: hanging, findAt: [100, -52] },
  houndsmoor: { castle: houndsmoor, find: bone, findAt: [20, 142] },
  goosemere: { castle: goosemere, find: crossing, findAt: [-136, -30] },
  'peacock-bridge': { castle: bearbridge, find: scratched, findAt: [-112, -118] },
  owlscar: { castle: owlscar, find: snowOwl, findAt: [126, 0] },
  foxhall: { castle: foxhall, find: henhouse, findAt: [95, 170] },
};
