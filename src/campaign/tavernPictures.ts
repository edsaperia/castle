// The taverns on the map, one for each castle, each nicer than the last (Ed, #161): "Each castle has a nicer and nicer tavern
// nearby where the heist is planned." They are the outsides of the rooms in `src/tavern/`. About 50 wide and 60 high, the
// middle of each one's foot at 0,0, and to be known by its outline on a phone, so few lines and large ones.
import { at, bend, blob, dome, faint, faintBend, line, lit, litRound, ring, roof, shape, smoke, waves } from './shapes';

/** A leaking barn, patched, with the cow whose barn it is. */
const barn = () => shape(-23, 0, -21, -21, 20, -19, 23, 0)
  + roof(-27, -18, -19, -36, 1, -46, 18, -33, 27, -15)
  // Boards where the rain came in, and where it still does.
  + line(-14, -26, -3, -31) + line(-13, -21, -2, -26) + line(-15, -27, -12, -20) + shape(6, -35, 13, -31, 9, -26, 4, -29)
  + line(-6, 0, -6, -15, 10, -15, 10, 0) + line(-6, -15, 10, 0) + line(10, -15, -6, 0)
  + lit(-14, -10, 7, 7)
  + at(33, 0, blob(-9, -13, 6, -14, 9, -10, 7, -5, -8, -5, -11, -9) + line(-7, -5, -7, 1) + line(-3, -5, -3, 1) + line(4, -5, 4, 1) + line(7, -5, 7, 1)
    + blob(8, -17, 13, -18, 17, -11, 14, -7, 9, -10) + line(9, -17, 6, -20) + line(14, -18, 17, -21) + ring(0, -10, 2.4) + bend(-10, -12, -14, -8, -13, -3));

/** The smoky corner's alehouse: thin, crooked, and leaning on nothing. */
const alehouse = () => shape(-15, 0, -13, -22, 13, -20, 15, 0)
  + shape(-19, -21, -14, -41, 18, -38, 17, -19)
  + shape(8, -44, 11, -60, 19, -59, 17, -40) + roof(-19, -40, -3, -60, 23, -36)
  + line(-6, -40, -8, -21) + line(8, -39, 7, -20)
  + smoke(14, -61, 1.1) + smoke(18, -63, 1.2) + smoke(9, -62, 0.9)
  + line(-9, 0, -8, -13, 1, -13, 1, 0) + lit(-13, -31) + lit(1, -30, 8, 8) + lit(8, -8, 7, 7)
  // Its sign is a mug.
  + line(-18, -29, -31, -28) + shape(-31, -24, -23, -24, -24, -14, -30, -14) + bend(-31, -22, -35, -21, -34, -17, -30, -16);

const sheep = (x: number, y: number, size = 1) => at(x, y, line(-4, -3, -4, 2) + line(4, -3, 4, 2) + blob(-8, -6, -5, -11, 0, -12, 5, -11, 8, -7, 5, -3, -4, -2) + shape(7, -11, 12, -9, 11, -5, 7, -5), size);
/** The shepherds' inn: long and low under its thatch, with half of the flock outside. */
const shepherds = () => shape(-28, 0, -28, -15, 27, -15, 27, 0)
  + shape(14, -36, 14, -47, 21, -47, 21, -34) + smoke(18, -49)
  + dome(-34, -12, -29, -28, -18, -38, 16, -38, 28, -29, 33, -12, 20, -15, 8, -12, -6, -15, -20, -12)
  + line(-22, -31, -25, -23) + line(-9, -33, -11, -24) + line(5, -33, 4, -24) + line(18, -32, 20, -23)
  + line(-5, 0, -5, -11, 4, -11, 4, 0) + lit(-16, -6, 9, 7) + lit(15, -6, 9, 7)
  + sheep(37, 4) + sheep(53, 0, 0.8)
  // A crook by the door.
  + bend(9, 1, 9, -15, 11, -20, 14, -18);

/** The fishermen's inn, on its stilts over the water. */
const harbour = () => waves(-30, 5, -9, 9, 13, 6, 38, 12)
  + line(-20, -13, -21, 7) + line(-8, -13, -8, 5) + line(6, -13, 6, 5) + line(19, -13, 20, 7) + line(-20, -2, -8, -11) + line(19, -2, 6, -11)
  + shape(-29, -13, 29, -13, 29, -17, -29, -17)
  + shape(-20, -17, -20, -35, 19, -35, 19, -17) + roof(-25, -33, -12, -50, 13, -50, 25, -33)
  + shape(-7, -48, -7, -58, 5, -58, 5, -48) + roof(-10, -57, -1, -65, 8, -57) + litRound(-1, -52, 2.6)
  + litRound(-11, -26, 5) + litRound(11, -26, 5) + line(-3.5, -17, -3.5, -29, 4, -29, 4, -17)
  // A fish for its sign, and a boat tied up.
  + line(-20, -32, -34, -32, -34, -28) + blob(-28, -25, -33, -28, -38, -25, -33, -22) + line(-38, -25, -42, -28, -42, -22, -38, -25)
  + shape(28, -1, 48, -1, 44, 6, 32, 6) + line(38, -1, 38, -19) + line(38, -19, 28, -4, 38, -4);

/** The coaching inn: two storeys and a gateway, with its coach before the door. */
const coaching = () => shape(-20, -50, -20, -61, -13, -61, -13, -46) + smoke(-17, -62) + shape(15, -48, 15, -59, 22, -59, 22, -44)
  + shape(-29, 0, -29, -34, 29, -34, 29, 0) + roof(-34, -33, -25, -51, 25, -51, 34, -33)
  + shape(-11, -34, 0, -46, 11, -34) + line(-29, -18, 29, -18)
  + bend(-8, 0, -8, -9, -5, -14, 0, -15, 5, -14, 8, -9, 8, 0)
  + lit(-21, -26) + lit(-8, -26) + lit(8, -26) + lit(21, -26) + lit(-19, -9, 9, 7)
  + at(33, 2, shape(-13, -5, -15, -16, -11, -19, 9, -19, 13, -16, 11, -5) + line(-5, -5, -5, -15, 4, -15, 4, -5) + ring(-9, -2, 4.5, 'paper') + ring(-9, -2, 4.5) + ring(9, -2, 4.5, 'paper') + ring(9, -2, 4.5) + line(13, -15, 19, -20));

/** The mountain lodge: logs, hearts in its shutters, and a yard of snow. */
const lodge = () => shape(13, -40, 13, -60, 21, -60, 21, -34) + blob(11, -60, 13, -64, 21, -64, 23, -60) + smoke(18, -66)
  + shape(-24, 0, -24, -22, 0, -44, 24, -22, 24, 0)
  + line(-24, -6, 24, -6) + line(-24, -20, 24, -20) + line(-21, -20, -21, -16, 21, -16, 21, -20)
  // The snow on its roof, as thick as a bolster.
  + blob(-39, -14, -37, -20, -2, -54, 2, -54, 37, -20, 39, -14, 34, -14, 0, -43, -34, -14)
  + litRound(0, -31, 4) + lit(-13, -11, 8, 7) + lit(13, -11, 8, 7) + line(-4, 0, -4, -13, 4, -13, 4, 0)
  + line(-20, -14, -20, -7) + line(20, -14, 20, -7)
  // Skis, and a drift.
  + line(31, 2, 37, -27, 36, -30) + line(40, 2, 34, -27, 35, -30) + faintBend(-46, 2, -36, -4, -27, 1, -16, -1) + faintBend(25, 3, 36, -1, 48, 3);

/** The grand hotel: five storeys, every window lit, an awning, and a flag on each corner. */
const hotel = () => {
  const windows = [-52, -41, -30, -19].flatMap((y) => [-24, -12, 0, 12, 24].map((x) => lit(x, y, 5, 6))).join('');
  const flag = (x: number, y: number) => line(x, y, x, y - 14) + shape(x, y - 14, x + 9, y - 11, x, y - 8);
  // Drawn a little larger than it stands, for its windows to be whole ones.
  return at(0, 0, shape(-32, 0, -32, -58, 32, -58, 32, 0) + roof(-36, -57, -30, -72, 30, -72, 36, -57) + shape(-9, -58, -9, -74, 0, -81, 9, -74, 9, -58)
    + flag(-28, -72) + flag(26, -72) + litRound(0, -67, 4) + windows
    + line(-32, -13, 32, -13) + shape(-13, -5, -9, -14, 9, -14, 13, -5) + line(-4, -14, -4, -5) + line(4, -14, 4, -5) + line(-7, 0, -7, -5) + line(7, 0, 7, -5)
    + lit(-22, -6, 11, 7) + lit(22, -6, 11, 7)
    // Two palms in pots that nobody asked for.
    + [-40, 40].map((x) => at(x, 1, shape(-4, 0, -5, -7, 5, -7, 4, 0) + line(0, -7, 0, -15) + bend(0, -15, -5, -21, -9, -15) + bend(0, -15, 5, -21, 9, -15) + bend(0, -15, 0, -21, 1, -24))).join('') + faint(-46, 2, 46, 2), 0.86);
};

export const TAVERN_PICTURES: Readonly<Record<string, () => string>> = {
  mousehold: barn, 'belfry-crag': alehouse, houndsmoor: shepherds, goosemere: harbour, 'peacock-bridge': coaching, owlscar: lodge, foxhall: hotel,
};
