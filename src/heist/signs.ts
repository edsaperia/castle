// Signs at the forks of a heist's ways: a shield of one plain colour by each way out, where the words alone can't tell
// plainly which to take. The words name the colour of the right one ("the door by the green shield"). The others are no
// less shields: nothing about the right one says that it is right, and its colour is any, so that a sign is never an arrow.
import type { DressedCastle } from '../castle/dressCastle';
import { propsOf } from '../castle/features';
import { AGAINST_WALLS } from '../castle/furnish';
import { isRoom } from '../castle/storeys';
import { HALF_WALL, wayThrough } from '../castle/measures';
import type { Point } from '../grid/grid';
import type { Level } from '../player/level';
import { EYE_HEIGHT } from '../player/measures';
import { createRng } from '../rng';
import { exitsOf, turningsOf, type Exit, type Guide, type Spot, type Turning } from './guide';
import type { PlanRoute } from './plan';
import { areUnlike, signColoursFor, type SignColour } from './signColours';
import { houseOf } from '../houses';

/** How large a sign is, in grid units: 68 by 84 cm, to be read from across a room. */
export const SIGN = { width: 0.34, height: 0.42 } as const;

export interface Sign {
  /** The room and the floor it hangs on, and the room beyond the way out it hangs by. */
  room: string;
  floor: number;
  to: string;
  colour: SignColour;
  /** The middle of that way out, in plan. */
  door: { x: number; y: number };
  /** Its own middle, in the drawing's coordinates, and how far round it is turned from facing +z. */
  at: { x: number; y: number; z: number };
  turn: number;
  /** Its share of the full size, where the wall has no room for that. */
  share?: number;
}

/** The share of its size that one is of on a narrow wall: 48 by 60 cm. */
const SMALL = 0.71;

/** How high over the floor its middle may be, the likeliest first: at the eyes, or over a low door. */
const HEIGHTS = [0.92, 1.05, 0.8, 1.3, 1.45, 1.75, 2.1];
/**
 * For one that the words name: how far from the middle of its way out it may hang, and how much nearer to that than to
 * any other way out, so that nobody can take it for another's. It was 4.4 m until three players of three looked for the way out by a shield that hung well before it (#414).
 */
const NAMED = { furthest: 1.7, nearer: 0.5 };
/** For one by a wrong way out, which the words never name: nearest to its own is enough. */
const UNNAMED = { furthest: 2.4, nearer: 0.05 };
/** Where no wrong way out has a place, the other shield hangs on any wall of the room so far from the right one: there to be read, and by nothing. */
const ELSEWHERE = { furthest: 6, nearer: 0, off: 2.8 };
/** A lamp lights a sign this near to it, enough for a black one to be seen: 5 m. */
const LIT = 2.5;
/** Signs hang this far apart. */
const APART = 0.9;
/** It hangs this far clear of what else is on the walls, and further from the castle's own arms, which have shields too. */
const CLEAR = 0.36;
const FROM_ARMS = 0.9;
/** And this far from the middle of what stands loose before a wall. */
const BEHIND_LOOSE = 0.5;
/** And 1 m from these heights over a mousehole, all the way up. Twice that would cost three times as many lines their shield. */
const BY_HOLE = { up: [0.8, 1.3, 1.8, 2.2], clear: 0.5 };
/** So wide to each side is what stands loose. */
const LOOSE_WIDE = 0.15;
type Loose = { readonly x: number; readonly y: number; readonly z: number };
const WITH_SHIELDS: ReadonlySet<string> = new Set(['Shield', 'Trophy', 'Crossed weapons']);
/** Places along a wall are tried this far apart, and so many more once there is one, for one that can be seen on coming in. */
const STEP = 0.06;
const BETTER = 100;
/** Seen without looking up or down: no further off the level than so much of how far away it is. */
const OFF_LEVEL = 0.5;
/** A step or two into a room. */
const A_STEP = 0.8;
/** Rays set out this far from a wall. */
const BEFORE = 0.45;
/** Between a sign and its way out nothing stands, but for so much by the way out, where its jamb and its open door are. */
const TO_DOOR = 0.5;
const JAMBS = [0, 0.35, -0.35];
/** Flat wall goes on this far to each side of it, for the capital of a shaft by it stands out further than its shaft. */
const MARGIN = 0.05;
/** A wall is flat if rays find it no more than so much nearer or further than each other. */
const FLAT = 0.012;

/** Round the edge of a sign, as shares of half its size, and its middle. */
const CORNERS = [[0, 0], [-1, 1], [1, 1], [-1, 0], [1, 0], [-0.7, -0.6], [0.7, -0.6], [0, -1]] as const;

type Rays = Required<Pick<Level, 'cast'>>;

/** Something on a wall, and how far from it a sign may hang. */
interface Hung { x: number; y: number; z: number; clear: number }

/** Where a sign can hang by a way out so that the player sees it, coming in or before the way out itself. */
function placeBy(guide: Guide, rays: Rays, hung: readonly Hung[], signs: readonly Sign[], room: string, floor: number, exit: Exit, others: readonly Exit[], loose: readonly Loose[], from: Spot, within: { furthest: number; nearer: number; off?: number }, share: number): Pick<Sign, 'at' | 'turn'> | undefined {
  const size = { width: SIGN.width * share, height: SIGN.height * share };
  const { storeys } = guide;
  const ground = (floor - 1) * 2;
  const near = hung.filter(({ x, y, z }) => y > ground && y < ground + 2.6 && Math.hypot(x - exit.x, z + exit.y) < within.furthest + 1.5);
  const places: { at: Sign['at']; turn: number; score: number }[] = [];
  const own = storeys.plan.rooms.find(({ id }) => id === room)!;
  // Best seen on coming in; or a step inside; or else, for a way out round a corner, from the floor before it, or a cell or two before that.
  const eyeAt = (x: number, y: number) => ({ x, y: ground + EYE_HEIGHT, z: -y });
  const [before, ...rest] = own.cells.map((id) => storeys.cells.get(id)!.centre).sort((a, b) => Math.hypot(a[0] - exit.x, a[1] - exit.y) - Math.hypot(b[0] - exit.x, b[1] - exit.y));
  const eyes = [eyeAt(from.x, from.y), eyeAt(from.x - Math.sin(from.yaw) * A_STEP, from.y + Math.cos(from.yaw) * A_STEP), eyeAt(before[0], before[1]), ...rest.slice(0, 2).map(([x, y]) => eyeAt(x, y))];
  for (const id of own.cells) {
    const cell = storeys.cells.get(id)!;
    if (Math.hypot(cell.centre[0] - exit.x, cell.centre[1] - exit.y) > within.furthest + 1.5) continue;
    cell.sides.forEach((side) => {
      const stand = storeys.standing(floor, id, side);
      if (stand.kind !== 'wall') return;
      // Not across a doorway, though what shuts it is as flat as a wall.
      const open = stand.opening ? wayThrough(stand.opening, side.length).width / 2 + size.width / 2 : -1;
      const run: Point = [(side.to[0] - side.from[0]) / side.length, (side.to[1] - side.from[1]) / side.length];
      const inward: Point = [-run[1], run[0]];
      for (let along = size.width / 2 + 0.06; along <= side.length - size.width / 2 - 0.06; along += STEP) {
        if (Math.abs(along - side.length / 2) < open) continue;
        const [x, y] = [side.from[0] + run[0] * along, side.from[1] + run[1] * along];
        const far = Math.hypot(x - exit.x, y - exit.y);
        // Nearer to it than to any other from where it hangs, on the wall's face.
        const [fx, fy] = [x + inward[0] * HALF_WALL, y + inward[1] * HALF_WALL];
        if (within.off !== undefined ? far > within.furthest || far < within.off || signs.some(({ at }) => Math.hypot(at.x - x, at.z + y) < APART) : far > within.furthest || others.some((other) => Math.hypot(fx - other.x, fy - other.y) < Math.hypot(fx - exit.x, fy - exit.y) + within.nearer) || signs.some(({ at }) => Math.hypot(at.x - x, at.z + y) < APART)) continue;
        HEIGHTS.forEach((height, k) => {
          const score = far + k * 0.12;
          places.push({ at: { x: x + inward[0] * BEFORE, y: ground + height, z: -(y + inward[1] * BEFORE) }, turn: Math.atan2(inward[0], -inward[1]), score });
        });
      }
    });
  }
  places.sort((a, b) => a.score - b.score);
  let best: { place: Pick<Sign, 'at' | 'turn'>; rank: number } | undefined;
  let left = BETTER;
  for (const { at, turn } of places) {
    if (best && left-- <= 0) break;
    const [nx, nz] = [Math.sin(turn), Math.cos(turn)];
    if (near.some((other) => Math.hypot(other.x - at.x + nx * BEFORE, other.y - at.y, other.z - at.z + nz * BEFORE) < other.clear)) continue;
    // Flat wall behind all of it, and nothing before it.
    let deep: number | undefined;
    const isFlat = CORNERS.every(([across, up]) => {
      const [side, lift] = [across * (size.width / 2 + MARGIN), up * size.height / 2];
      const hit = rays.cast(at.x + nz * side, at.y + lift, at.z - nx * side, -nx, 0, -nz, BEFORE + 0.1);
      // The wall itself, and not a door that stands open against it or a bookcase, which are flat too.
      if (!hit || Math.abs(hit.distance - (BEFORE - HALF_WALL)) > FLAT * 2 || Math.abs(hit.nx * nx + hit.nz * nz) < 0.99) return false;
      deep ??= hit.distance;
      return Math.abs(hit.distance - deep) < FLAT;
    });
    if (!isFlat) continue;
    const place = { at: { x: at.x - nx * deep!, y: at.y, z: at.z - nz * deep! }, turn };
    // In plain view of its door: not round a corner from it, where the shield is seen and the door is not.
    const eye = { x: place.at.x + nx * BEFORE, z: place.at.z + nz * BEFORE };
    const isByDoor = within.off !== undefined || JAMBS.some((aside) => {
      const [dx, dz] = [exit.x - eye.x, -exit.y - eye.z];
      const off = Math.hypot(dx, dz) || 1;
      // To its middle, and to a little on either side.
      const [tx, tz] = [dx - (dz / off) * aside, dz + (dx / off) * aside];
      const far = Math.hypot(tx, tz) || 1;
      return far < TO_DOOR || !rays.cast(eye.x, ground + EYE_HEIGHT, eye.z, tx / far, 0, tz / far, far - TO_DOOR);
    });
    if (!isByDoor) continue;
    // Seen whole, past the pillars, and not only edge on.
    // Nor past a suit of armour or a tall vase, which is not in the stone: a white one stood half behind one (#429).
    const isPastLoose = (eye: Sign['at']) => loose.every((thing) => {
      if (thing.y < ground - 0.5 || thing.y > ground + 1) return true;
      const [dx, dz] = [place.at.x - eye.x, place.at.z - eye.z];
      const along = ((thing.x - eye.x) * dx + (thing.z - eye.z) * dz) / (dx * dx + dz * dz || 1);
      return along < 0.1 || along > 1 || Math.hypot(eye.x + dx * along - thing.x, eye.z + dz * along - thing.z) > LOOSE_WIDE + size.width * 0.4 * along;
    });
    const isSeen = (eye: Sign['at']) => isPastLoose(eye) && CORNERS.every(([across, up]) => {
      const [side, lift] = [across * size.width * 0.42, up * size.height * 0.42];
      const [dx, dy, dz] = [place.at.x + nx * 0.08 + nz * side - eye.x, at.y + lift - eye.y, place.at.z + nz * 0.08 - nx * side - eye.z];
      const away = Math.hypot(dx, dy, dz) || 1;
      return (-dx * nx - dz * nz) / away > 0.17 && Math.abs(dy) / away < OFF_LEVEL && !rays.cast(eye.x, eye.y, eye.z, dx / away, dy / away, dz / away, away);
    });
    const seen = eyes.slice(0, best?.rank ?? eyes.length).findIndex(isSeen);
    if (seen === 0) return place;
    if (seen > 0) best = { place, rank: seen };
  }
  return best?.place;
}

/** The signs for the ways of a heist's plan. The same castle and ways always give the same ones. A fork where none can be seen by the right way out has none. */
export const signsFor = (dressed: DressedCastle, guide: Guide, level: Partial<Rays>, routes: readonly PlanRoute[], seed: number): Sign[] =>
  signsAt(dressed, guide, level, routes.flatMap((route) => turningsOf(guide, route)).filter(({ isPlain }) => !isPlain), seed);

/** The signs for some forks, with those that hang already, which stay as they are. */
export function signsAt(dressed: DressedCastle, guide: Guide, level: Partial<Rays>, turnings: readonly Turning[], seed: number, had: readonly Sign[] = []): Sign[] {
  if (!level.cast) return [...had];
  const rays = level as Rays;
  const signs: Sign[] = [...had];
  const hung: Hung[] = [
    ...propsOf(dressed).flatMap(({ props: { models, pieces } }) => pieces.filter(({ model }) => AGAINST_WALLS.has(models[model].kind)).map(({ at: [x, y, z], model }) => ({ x, y: z + models[model].length / 2, z: -y, clear: WITH_SHIELDS.has(models[model].kind) ? FROM_ARMS : Math.max(CLEAR, (models[model].width + SIGN.width) / 2 + 0.05) }))),
    // A suit of armour that can be knocked over is not in the stone, and would hide what hangs behind it: its breast and its helm.
    ...propsOf(dressed).flatMap(({ props: { pieces } }) => pieces.filter(({ isLoose }) => isLoose).flatMap(({ at: [x, y, z] }) => [0.45, 0.85].map((up) => ({ x, y: z + up, z: -y, clear: BEHIND_LOOSE })))),
    ...had.map(({ at }) => ({ ...at, clear: CLEAR })),
    // A mousehole that leads nowhere for the heist: Mouse, told of the green shield that hung over one, took it for her way and stood there for 35 s (#429).
    ...dressed.mouseholes.holes.flatMap(({ floor, at: [x, y] }) => BY_HOLE.up.map((up) => ({ x, y: (floor - 1) * 2 + up, z: -y, clear: BY_HOLE.clear }))),
    ...dressed.lamps.filter(({ kind }) => kind === 'Wall torch').map(({ at: [x, y, z] }) => ({ x, y: z, z: -y, clear: CLEAR })),
  ];
  const loose: Loose[] = propsOf(dressed).flatMap(({ props: { pieces } }) => pieces.filter(({ isLoose }) => isLoose).map(({ at: [x, y, z] }) => ({ x, y: z, z: -y })));
  const forks = turnings.filter(({ room }) => isRoom(guide.storeys.plan.rooms.find(({ id }) => id === room)));
  const isSame = (a: Pick<Exit, 'x' | 'y' | 'to'>, b: Exit) => a.to === b.to && Math.hypot(a.x - b.x, a.y - b.y) < 0.1;
  /** Near a lamp of the room's own. A black shield in the dark was named to a stranger who never saw it (#414), so it hangs in the light or not at all, by whichever way out. */
  const isLit = (room: string, at: { x: number; y: number; z: number }) => dressed.lamps.some(({ room: own, light: [x, y, z] }) => own === room && Math.hypot(x - at.x, z - at.y, -y - at.z) < LIT);
  const hang = ({ room, floor, spot }: Turning, exit: Exit, isNamed: boolean, isElsewhere = false) => {
    const here = signs.filter((sign) => sign.room === room && sign.floor === floor);
    if (!isElsewhere && here.some(({ to, door }) => isSame({ to, ...door }, exit))) return;
    const rng = createRng([...`${seed} ${room} ${floor}`].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0, 7));
    const others = exitsOf(guide.storeys, room, floor, guide.graph).filter((other) => !isSame(other, exit));
    const by = (share: number) => placeBy(guide, rays, hung, here, room, floor, exit, others, loose, spot, isElsewhere ? ELSEWHERE : isNamed ? NAMED : UNNAMED, share);
    const large = by(1);
    const place = large ?? by(SMALL);
    const colours = place && signColoursFor(houseOf(dressed.plan.seed)).map((one) => ({ one, by: rng() })).sort((a, b) => a.by - b.by).map(({ one }) => one);
    // Not one that hangs in a room next door either, if there is another: two of one colour in one picture left a player to guess (#429).
    const can = colours && colours.filter((one) => (one !== 'black' || isLit(room, place.at)) && here.every((sign) => areUnlike(sign.colour, one)));
    const nextDoor = new Set(exitsOf(guide.storeys, room, floor, guide.graph).map(({ to }) => to));
    const colour = can && (can.find((one) => !signs.some((sign) => sign.colour === one && sign.floor === floor && nextDoor.has(sign.room))) ?? can[0]);
    if (!place || !colour) return;
    hung.push({ ...place.at, clear: CLEAR });
    // By nothing: no way out is told by it.
    signs.push({ room, floor, to: isElsewhere ? '' : exit.to, colour, door: isElsewhere ? { x: place.at.x, y: -place.at.z } : { x: exit.x, y: exit.y }, ...place, ...(!large && { share: SMALL }) });
  };
  // The right ways out of every fork first, for the words will name those; then the wrong ones of the forks that have one.
  for (const fork of forks) hang(fork, fork.way, true);
  for (const fork of forks) {
    const isHere = ({ room, floor }: { room: string; floor: number }) => room === fork.room && floor === fork.floor;
    if (!signs.some(isHere)) continue;
    for (const exit of exitsOf(guide.storeys, fork.room, fork.floor, guide.graph)) {
      // The way they came in by too: that is the one most often taken for the way on, once they have turned round.
      if (!forks.some((one) => isHere(one) && isSame(one.way, exit))) hang(fork, exit, false);
    }
  }
  // One alone would be an arrow: by the only door with a shield, nobody need read which colour. So another hangs elsewhere, if it can.
  for (const fork of forks) {
    const here = signs.filter((sign) => sign.room === fork.room && sign.floor === fork.floor);
    if (here.length === 1 && isSame({ to: here[0].to, ...here[0].door }, fork.way)) hang(fork, fork.way, false, true);
  }
  return signs.filter((sign) => signs.some((other) => other !== sign && other.room === sign.room && other.floor === sign.floor));
}
