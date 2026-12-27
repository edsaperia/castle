// The castles on the map, one drawing for each, to be known by its outline: its setting, its house's own oddness, its arms on
// the tallest tower, and one small thing to find that says whose land it is. The middle of each one's foot, where its gate is,
// is at 0,0. They follow the castles' recipes by eye, not by rule: `castles.ts` says what each is.
import { HOUSE_ARMS } from '../materials/houseArms';
import type { HouseName } from '../houses';
import { at, bend, blob, dome, faint, faintBend, gate, hatch, keep, line, lit, litRound, ring, roof, shade, shape, slits, smoke, tower, wall, wash, waves } from './shapes';

/** The house's colours, flying: its field, and a stripe of its metal. */
function flag(house: HouseName, x: number, y: number, size = 1): string {
  const colour = (rgb: readonly number[]) => `rgb(${rgb.join(' ')})`;
  const { field, metal } = HOUSE_ARMS[house];
  return at(x, y, `${line(0, 0, 0, -20)}<path class="flag" style="fill:${colour(field)}" d="M0-20Q7-24 13-20T25-20L21-15L25-9Q19-6 13-9T0-9Z"/><path class="stripe" style="stroke:${colour(metal)}" d="M1-14.500Q7-18 13-14.500T22-14.500"/>`, size);
}
const grass = (...on: readonly number[]) => Array.from({ length: on.length / 2 }, (_, i) => at(on[i * 2], on[i * 2 + 1], faint(-4, 0, -6, -6) + faint(0, 0, 0, -8) + faint(4, 0, 6, -6))).join('');

/** Small and homely: a fat tower between two round ones, as ears are, washing on a line, and a gate like a hole in a skirting board. */
const mousehold = () => flag('crumb', 0, -100, 0.8)
  + [-1, 1].map((k) => shape(23 * k - 6, 0, 23 * k - 5, -46, 23 * k + 5, -46, 23 * k + 6, 0) + dome(25 * k - 17, -60, 25 * k - 11, -73, 25 * k + 3, -77, 25 * k + 15, -69, 25 * k + 17, -57, 25 * k + 8, -45, 25 * k - 9, -46) + ring(25 * k, -60, 10, 'paper') + ring(25 * k, -60, 10)).join('')
  + tower(0, 0, 32, 60, 39, 7) + slits(-7, -50, 7, -50) + lit(0, -30, 7, 8)
  + shape(43, -22, 43, -36, 49, -36, 49, -18) + smoke(47, -38, 0.9) + tower(-39, 0, 17, 23, 20, 5) + tower(39, 0, 17, 23, 20, 5)
  + bend(-31, -24, -23, -20, -15, -24) + shape(-27, -21.500, -20, -21, -21, -14, -26, -14.500)
  + wall(0, -47, -13, 47, -13)
  + blob(-11, 0, -11, -10, -7, -17, 0, -19, 7, -17, 11, -10, 11, 0)
  + grass(-60, 6, 58, 8, -30, 12);
/** A haystack, or what a mouse would have for one: a wedge of cheese. */
const cheese = () => shape(-19, 0, -19, -14, 16, -20, 19, -8, 19, 0) + line(-19, -14, 19, -8) + ring(-8, -5, 3) + ring(4, -4, 2.2) + ring(12, -10, 1.8) + faint(-21, 2, 23, 2);

/** Thin and high on its rock, with a bell in an open top, and wings for buttresses. */
const belfry = () => {
  const bat = (x: number, y: number, size = 1) => at(x, y, bend(-11, -3, -7, -6, -3, -1, 0, -3, 3, -1, 7, -6, 11, -3), size);
  return faint(-87, 46, -71, 22, -76, 8, -58, 4, -52, 0, 54, 0, 62, 9, 58, 20, 76, 28, 88, 46)
    + [-44, -29, -13, 6, 24, 42].map((x, i) => hatch(15 + (i % 3) * 7, -6, x, 7 + (i % 2) * 5, x + 5, 8 + (i % 2) * 6)).join('')
    + flag('dangle', 0, -108, 0.65)
    // The belfry: four posts, the bell, and a hat with a bat's ears.
    + shape(-13, 0, -13, -66, 13, -66, 13, 0) + shape(-17, -66, 17, -66, 17, -70, -17, -70) + line(-13, -70, -13, -90) + line(13, -70, 13, -90)
    + blob(-7, -73, -5, -78, -4, -85, 4, -85, 5, -78, 7, -73) + ring(0, -71.500, 1.800) + roof(-20, -90, -14, -102, -9, -96, 0, -110, 9, -96, 14, -102, 20, -90) + wash('shade', 3, -90, 0, -110, 9, -96, 14, -102, 20, -90)
    + slits(0, -56, 0, -40)
    // Buttresses, ribbed as a wing is.
    + [1, -1].map((k) => shape(13 * k, -58, 30 * k, -44, 27 * k, -34, 42 * k, -30, 38 * k, -18, 50 * k, -14, 50 * k, 0, 13 * k, 0) + line(13 * k, -56, 27 * k, -34) + line(13 * k, -55, 38 * k, -18)).join('')
    + tower(-46, 0, 13, 26, 20) + tower(46, 0, 13, 26, 20) + wall(0, -40, -14, 40, -14) + gate()
    + bat(-46, -84) + bat(38, -96, 0.8) + bat(58, -70, 0.65);
};
/** What hangs on the line here hangs by its feet. */
const hanging = () => line(-24, 0, -24, -30) + line(24, 0, 24, -30) + bend(-26, -29, 0, -25, 26, -29)
  + [-13, 0, 13].map((x) => blob(x - 4, -25, x - 4, -14, x, -9, x + 4, -14, x + 4, -25) + line(x - 3, -9, x - 1, -13) + line(x + 3, -9, x + 1, -13)).join('');

/** Low and wide: a wall that goes up and down with the moor, square towers with nothing on top, and a hall like a kennel. */
const houndsmoor = () => faintBend(-92, 6, -66, -2, -40, 3, 0, 1, 34, 4, 62, -2, 94, 7)
  + flag('drool', 29, -88, 0.85)
  + keep(29, 0, 25, 84) + slits(24, -70, 34, -70, 29, -52)
  // The hall, with a round door in its gable.
  + roof(-34, 0, -34, -40, -9, -64, 17, -40, 17, 0) + shape(-28, 0, -28, -39, -9, -57, 11, -39, 11, 0) + line(-39, -36, -9, -66, 22, -36) + ring(-9, -43, 7)
  + keep(-52, 0, 21, 47) + keep(53, 0, 16, 35, 2) + slits(-52, -34)
  + wall(0, -61, -20, -34, -27, -12, -17, 14, -18, 38, -30, 61, -21)
  // The gate has a dog's ears.
  + shape(-13, 0, -13, -19, 0, -31, 13, -19, 13, 0) + dome(-12, -20, -20, -17, -21, -5, -15, -6) + dome(12, -20, 20, -17, 21, -5, 15, -6) + gate(0, 0, 7, 17)
  + grass(-76, 8, 78, 9, -56, 14, 60, 15);
/** Somebody's larder. */
const bone = () => faintBend(-24, 2, -12, -8, 6, -9, 24, 2) + at(1, -8, blob(-4, 0, -3, -14, -8, -17, -7, -23, -1, -22, 1, -23, 7, -24, 9, -18, 4, -14, 5, 0)) + faint(-14, -2, -10, -4) + faint(12, -4, 15, -2);

/** Out in its water: eight sides, a causeway, and one tower with a neck. */
const goosemere = () => {
  const goose = (x: number, y: number, size = 1) => at(x, y, blob(-11, -3, -6, -9, 4, -8, 10, -12, 11, -6, 6, -1, -6, 0) + bend(-9, -6, -13, -13, -10, -20) + blob(-11, -23, -7, -22, -8, -17, -12, -18) + line(-12, -21, -17, -19), size);
  return faintBend(-104, 2, -88, -13, -66, -16) + faintBend(104, 2, 88, -13, 66, -16) + faintBend(-104, 2, -70, 19, -14, 27) + faintBend(104, 2, 70, 19, 16, 27)
    // The tower: a long neck, a head and a beak, all of it stone.
    + flag('honk', 11, -117, 0.8)
    + blob(-14, 0, -11, -46, -4, -76, -8, -98, -2, -114, 12, -118, 22, -110, 22, -99, 12, -92, 13, -70, 18, -46, 22, 0) + shape(21, -110, 40, -103, 21, -99) + litRound(12, -107, 3) + slits(3, -76, 4, -52)
    + tower(-33, 0, 19, 58, 30) + tower(42, 0, 19, 48, 28) + slits(-33, -46, 42, -37)
    + wall(0, -66, -20, -30, -27, 30, -27, 66, -20) + tower(-66, 0, 15, 30, 21) + tower(66, 0, 15, 30, 21) + tower(-30, 0, 15, 36, 21) + tower(30, 0, 15, 36, 21) + gate()
    // The causeway.
    + shape(-7, 0, 7, 0, 10, 26, -8, 26) + line(-7, 9, 8, 9) + line(-8, 18, 9, 18)
    + waves(-78, 3, -46, 11, 46, 11, 80, 3, -30, 20) + goose(-88, -2, 0.7) + goose(-65, 13, 0.55);
};
/** A sign that means what it says. */
const crossing = () => line(0, 1, 0, -18) + shape(-15, -18, 0, -44, 15, -18) + at(1, -20, blob(-6, -2, -3, -6, 3, -5, 6, -8, 6, -3, 3, 0, -4, 0) + bend(-5, -4, -6, -9, -4, -13) + line(-4, -13, -8, -12) + line(-1, 0, -1, 2) + line(2, 0, 2, 2)) + faint(-9, 2, 9, 2);

/** A bridge over the river, and on it something large with round ears, that would rather not be woken. */
const bears = () => {
  /** A tower like a straw beehive. */
  const hive = (x: number, high: number, wide: number) => shape(x - wide / 2, -4, x - wide / 2, -high, x + wide / 2, -high, x + wide / 2, -4) + shade(x + wide / 2, -4, wide * 0.34, high - 4)
    + dome(x - wide * 0.66, -high, x - wide * 0.62, -high - 12, x - wide * 0.36, -high - 24, x, -high - 30, x + wide * 0.36, -high - 24, x + wide * 0.62, -high - 12, x + wide * 0.66, -high)
    + bend(x - wide * 0.62, -high - 10, x, -high - 7, x + wide * 0.62, -high - 10) + bend(x - wide * 0.44, -high - 20, x, -high - 17, x + wide * 0.44, -high - 20);
  return flag('scratch', 0, -112, 0.85)
    + [-1, 1].map((k) => dome(33 * k - 14, -96, 33 * k - 9, -108, 33 * k + 3, -111, 33 * k + 13, -103, 33 * k + 14, -90, 33 * k + 4, -80, 33 * k - 10, -84) + ring(34 * k, -96, 6.5)).join('')
    + blob(-44, -20, -44, -62, -39, -88, -22, -104, 0, -109, 22, -104, 39, -88, 44, -62, 44, -20) + wash('shade', 24, -20, 28, -60, 24, -100, 38, -89, 44, -62, 44, -20)
    // Eyes nearly shut, a snout, and a nose.
    + litRound(-17, -76, 4) + litRound(17, -76, 4) + bend(-25, -81, -17, -84, -10, -80) + bend(10, -80, 17, -84, 25, -81)
    + blob(-19, -44, -17, -57, -8, -65, 8, -65, 17, -57, 19, -44, 10, -35, -10, -35) + ring(0, -59, 6, 'dark', 4.5) + line(0, -55, 0, -47) + bend(-9, -45, -4, -42, 0, -47, 4, -42, 9, -45)
    + slits(-34, -58, 34, -58)
    + hive(-62, 46, 24) + hive(63, 40, 24)
    // The bridge, with the river through it.
    + shape(-92, -4, -92, -24, 92, -24, 92, -4, 86, 22, 78, 22, 72, 6, 58, -3, 44, 6, 38, 22, 28, 22, 22, 0, -22, 0, -28, 22, -38, 22, -44, 6, -58, -3, -72, 6, -78, 22, -86, 22)
    + wall(-18, -92, -25, 92, -25) + hive(-85, 30, 16) + hive(85, 30, 16) + gate(0, 0, 8, 22);
};
/** Somebody's favourite tree. */
const scratched = () => shape(-7, 0, -6, -34, 6, -34, 7, 0, 12, 3, -12, 3) + dome(-20, -32, -23, -44, -12, -56, 3, -59, 18, -52, 22, -40, 15, -31, 0, -28) + line(-4, -26, -2, -14) + line(0, -27, 2, -14) + line(4, -26, 5, -15) + bend(12, -12, 17, -9, 13, -5) + faint(15, 3, 24, 1);

/** Two cliffs, a bridge between, and on the bridge a face that never shuts both eyes. */
const owlscar = () => {
  const snow = [-112, -120, -88, -84, -72, -140, 74, -128, 96, -92, 116, -120, -122, -62, 122, -66, -58, -108, 62, -92, -100, -34, 104, -36];
  return faint(-106, 0, -30, 0, -20, 16, -26, 34, -16, 62) + faint(148, 0, 30, 0, 19, 20, 24, 38, 14, 62) + [-88, -66, -44, 44, 66, 88].map((x, i) => faint(x, 7, x - Math.sign(x) * 4, 20 + (i % 3) * 7)).join('')
    + Array.from({ length: snow.length / 2 }, (_, i) => at(snow[i * 2], snow[i * 2 + 1], faint(-3, 0, 3, 0) + faint(0, -3, 0, 3))).join('')
    + flag('hoot', 0, -136, 0.75)
    + tower(-62, 0, 21, 74, 34) + line(-70, -84, -65, -89, -61, -83, -57, -88, -54, -83) + tower(62, 0, 21, 66, 34) + line(54, -76, 59, -81, 62, -75, 67, -80, 70, -75) + slits(-62, -58, 62, -52)
    // The keep: two tufts, two eyes, a beak.
    + shape(-33, 0, -33, -92, -38, -132, -15, -117, 15, -117, 38, -132, 33, -92, 33, 0) + shade(33, 0, 11, 114)
    + ring(-15, -90, 13) + ring(15, -90, 13) + litRound(-15, -90, 6.500) + litRound(15, -90, 6.500) + shape(-6, -80, 6, -80, 0, -66)
    + bend(-24, -56, -16, -50, -8, -56, 0, -50, 8, -56, 16, -50, 24, -56) + bend(-24, -42, -16, -36, -8, -42, 0, -36, 8, -42, 16, -36, 24, -42)
    + wall(0, -80, -22, 80, -22) + tower(-80, 0, 16, 32, 24) + tower(80, 0, 16, 32, 24) + gate()
    + shape(-30, 0, 30, 0, 21, 8, 11, 4, 0, 3, -11, 4, -21, 8);
};
/** Somebody made it look over their shoulder. */
const snowOwl = () => blob(-13, 0, -14, -12, -8, -20, 0, -21, 8, -20, 14, -12, 13, 0) + blob(-9, -20, -12, -35, -4, -31, 4, -31, 12, -35, 9, -20, 0, -17) + ring(-4, -26, 2.2) + ring(4, -26, 2.2) + line(-2, -23, 0, -19, 2, -23) + line(-13, -11, -23, -17) + line(13, -11, 23, -17) + faint(-19, 2, 19, 2);

/** Two rings of walls, more towers than anybody needs, and the tallest dressed for it. */
const foxhall = () => {
  /** A pair of pointed roofs, as ears are. */
  const eared = (x: number, wide: number, high: number, ears: number) => roof(x - wide / 2, -high, x - wide / 2 - 4, -high - ears, x, -high - ears * 0.42, x + wide / 2 + 4, -high - ears, x + wide / 2, -high) + shape(x - wide / 2, 0, x - wide / 2, -high, x + wide / 2, -high, x + wide / 2, 0) + shade(x + wide / 2, 0, wide * 0.32, high);
  return faint(-128, 46, -112, 24, -116, 9, -99, 0, 99, 0, 107, 12, 120, 22, 130, 46) + [-84, -62, -40, -18, 20, 42, 64, 86].map((x, i) => hatch(16 + (i % 3) * 8, -6, x, 8 + (i % 2) * 4, x + 5, 9 + (i % 2) * 5)).join('')
    // Bad weather, over this one alone.
    + faintBend(-126, -128, -124, -142, -108, -146, -98, -158, -80, -152, -66, -156, -58, -140, -64, -130, -126, -128) + faint(-96, -126, -104, -112, -95, -112, -104, -94)
    + tower(-40, 0, 17, 100, 32, 4) + tower(40, 0, 17, 90, 32, 4) + tower(-22, 0, 15, 84, 28) + tower(23, 0, 15, 114, 28) + slits(-40, -90, 40, -80, 23, -101)
    + eared(0, 32, 128, 40) + line(0, -145, 0, -158) + flag('swank', 0, -156, 1.15) + lit(-7, -109, 6, 9) + lit(7, -109, 6, 9) + slits(0, -90, 0, -72)
    + wall(0, -76, -52, 76, -52) + eared(-76, 22, 72, 26) + eared(76, 22, 66, 26) + slits(-76, -60, 76, -54, -38, -44, 38, -44)
    + wall(0, -97, -24, 97, -24) + tower(-94, 0, 17, 36, 27) + tower(94, 0, 17, 36, 27) + tower(-48, 0, 15, 32, 24) + tower(48, 0, 15, 32, 24)
    + shape(-17, 0, -17, -31, -21, -44, 0, -35, 21, -44, 17, -31, 17, 0) + gate(0, 0, 9, 24);
};
/** A henhouse. The door is open, and nobody is at home. */
const henhouse = () => line(-13, -7, -15, 2) + line(13, -7, 15, 2) + shape(-16, -7, -16, -22, 16, -22, 16, -7) + shape(-20, -21, 0, -36, 20, -21) + shape(-5, -7, -5, -18, 4, -18, 4, -7) + line(4, -18, 12, -20, 12, -8, 4, -7) + line(-5, -7, -17, 3) + bend(20, 1, 24, -4, 30, -6) + line(22, -1, 27, 0) + faint(-24, 3, 32, 3);

interface Picture { readonly castle: () => string; readonly find: () => string; /** Where the small thing stands, from the castle's foot. */ readonly findAt: readonly [x: number, y: number] }
export const CASTLE_PICTURES: Readonly<Record<string, Picture>> = {
  mousehold: { castle: mousehold, find: cheese, findAt: [-86, -14] },
  'belfry-crag': { castle: belfry, find: hanging, findAt: [100, -52] },
  houndsmoor: { castle: houndsmoor, find: bone, findAt: [20, 142] },
  goosemere: { castle: goosemere, find: crossing, findAt: [-112, -26] },
  'peacock-bridge': { castle: bears, find: scratched, findAt: [-112, -118] },
  owlscar: { castle: owlscar, find: snowOwl, findAt: [120, 0] },
  foxhall: { castle: foxhall, find: henhouse, findAt: [-60, 180] },
};
