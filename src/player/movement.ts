// How the player moves: plain numbers in, plain numbers out, with no browser and no drawing. Everything happens in ticks
// of one fixed length, so the same inputs always give the same path.
//
// The body is an upright cylinder that starts one step's height above the feet. Whatever is lower than that passes under
// it and is stepped on to; whatever is higher pushes it away, level, which is what makes it slide along walls.
import type { Level, Pieces } from './level';
import {
  ACCELERATION, BODY_HEIGHT, BODY_RADIUS, CROUCH_SPEED, FAST_SPEED, HOP_HEIGHT, JUMP_SPEED, FASTEST_FALL, GLIDE_FALL, GRAVITY, STEEPEST_LOOK, STEP_HEIGHT, TICKS_PER_SECOND, WALK_SPEED,
} from './measures';

/** How far the search for a way out has got, for one who is wedged (`squeezeOut`): the ways looked in, the best of them so far, and the one it goes. */
interface Wedged { readonly looked: number; readonly best?: readonly [number, number]; readonly least: number; readonly out?: readonly [number, number] }

export interface Player {
  /** Where the feet are, in the drawing's coordinates: y is up. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** The way the player faces, in radians: 0 is along -z, and it grows to the left. */
  readonly yaw: number;
  /** How far the player looks up (or down, below 0), in radians. */
  readonly pitch: number;
  /** The pace, before anything gets in the way. */
  readonly vx: number;
  readonly vz: number;
  /** How fast the player is falling: 0 or less. */
  readonly vy: number;
  readonly standing: boolean;
  /** Whether it is crouched: slower, lower, and harder to see and hear. The body it collides with is the same. */
  readonly crouching?: boolean;
  /** Only while the body does not fit where it is. */
  readonly wedged?: Wedged;
}

/** What the player wants to do. It holds until it changes. */
export interface Wish {
  /** From -1 (left) to 1 (right), as a share of the pace. */
  readonly right: number;
  /** From -1 (back) to 1 (forward). */
  readonly forward: number;
  readonly fast: boolean;
  /** Crouched, at the crouching pace. */
  readonly crouch?: boolean;
  /** A jump, for the tick in which it is pressed: taken only from the ground. */
  readonly jump?: boolean;
  /** With a jump, how fast it leaves the ground, for one who leaps higher there than a jump goes. */
  readonly leap?: number;
  /** Wings held open, by one who has them: in the air it glides, and comes down slowly. */
  readonly wings?: boolean;
}

export const STAND_STILL: Wish = { right: 0, forward: 0, fast: false };

const TICK = 1 / TICKS_PER_SECOND;
/** Far smaller than anything that shows, and far bigger than the rounding of 32-bit geometry. */
const HAIR = 1e-4;
/** How far out from the middle the feet still hold the player up at the edge of a drop. */
const FOOTING = BODY_RADIUS * 0.8;
const FOOTING_POINTS = Array.from({ length: 8 }, (_, i) =>
  [FOOTING * Math.cos((i * Math.PI) / 4), FOOTING * Math.sin((i * Math.PI) / 4)] as const);

export function placePlayer(x: number, y: number, z: number, yaw = 0): Player {
  return { x, y, z, yaw, pitch: 0, vx: 0, vz: 0, vy: 0, standing: false };
}

/** Turns the head, by radians to the left and up. */
export function look(player: Player, left: number, up: number): Player {
  return {
    ...player,
    yaw: (player.yaw + left) % (2 * Math.PI),
    pitch: Math.min(STEEPEST_LOOK, Math.max(-STEEPEST_LOOK, player.pitch + up)),
  };
}

/** The nearest thing touching a body whose feet are at (x, y, z). */
const touching = (level: Level, x: number, y: number, z: number) =>
  level.nearest(x, z, y + STEP_HEIGHT + HAIR, y + BODY_HEIGHT, BODY_RADIUS);

/** Moves the body level until it touches nothing, or gives up where it cannot fit. */
export function pushOut(level: Level, x: number, y: number, z: number): { x: number; z: number } | undefined {
  for (let tries = 0; tries < 8; tries++) {
    const contact = touching(level, x, y, z);
    if (!contact) return { x, z };
    if (contact.distance < HAIR) return undefined;
    const push = (BODY_RADIUS + HAIR - contact.distance) / contact.distance;
    x -= contact.dx * push;
    z -= contact.dz * push;
  }
  return undefined;
}

/** What the feet find between one step up and `reach` down: under the middle, or else under the feet's edge. */
function groundUnder(level: Level, x: number, y: number, z: number, reach: number): number | undefined {
  const [top, bottom] = [y + STEP_HEIGHT + HAIR, y - reach];
  const middle = level.surfaceBelow(x, z, top, bottom);
  if (middle !== undefined) return middle;
  return FOOTING_POINTS.reduce<number | undefined>((highest, [dx, dz]) => {
    const height = level.surfaceBelow(x + dx, z + dz, top, bottom);
    return height !== undefined && (highest === undefined || height > highest) ? height : highest;
  }, undefined);
}

/**
 * The place reached by a level move, and the ground there if there is any; undefined if the body can't fit. `reach` is
 * how far down the feet may go this tick (less than 0 on the way up a jump, which finds no ground).
 */
function tryMove(level: Level, player: Player, dx: number, dz: number, reach: number, isStanding: boolean) {
  let [x, y, z] = [player.x + dx, player.y, player.z + dz];
  // A step up can bring the head against something, and a step down the feet: go round it at the new height.
  for (let tries = 0; tries < 3; tries++) {
    const free = pushOut(level, x, y, z);
    if (!free) return undefined;
    ({ x, z } = free);
    const ground = reach < 0 ? undefined : groundUnder(level, x, player.y, z, reach);
    // Past the edge of a drop, the feet stay at their height for this tick and start to fall in the next.
    y = ground ?? (isStanding ? player.y : player.y - reach);
    if (!touching(level, x, y, z)) return { x, y, z, standing: ground !== undefined };
  }
  return undefined;
}

/**
 * Going round. A body that walks at a jamb, a door's leaf or a pillar would stop dead there with an opening beside it. So
 * where something holds it up, it looks for a way that its whole body can walk, and takes that: on through a doorway that
 * it is in already, or round to an opening close by, with the least turn. It is only ever moved as walking moves it, so
 * it still goes through nothing.
 */
const ROUND = {
  /** It is held up when it gets on by less than this share of its pace, the way it wants to go. */
  heldUp: 0.7,
  /**
   * How far off an opening may be: to the side it slides to already, a little more the more it heads that way, and back the
   * other way. The first is for one who walks square on: up to 38 cm past the opening's side. It was 23 cm,
   * and a player pushed on at the pier beside an arch that the picture, from beside the shoulder, showed straight ahead (#536).
   */
  onwards: 0.32, more: 0.16, back: 0.2,
  /** It feels its way in steps of this. */
  step: 0.08,
  /** An opening is clear if the body can go on for this far: further than any recess in a wall is deep. */
  clear: 0.32,
  /** The sides of a doorway: one is this near, and the other no further off than the last of these. */
  near: 0.05, across: [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05],
  /** An opening is told from a wall this far in. */
  deep: 0.16,
  /** It looks from the nearest place on a grid this fine, 1 cm, and what only brushes the body there does not count. */
  grid: 0.005, brush: 0.008,
} as const;
const turned = (x: number, z: number, by: number) => [x * Math.cos(by) - z * Math.sin(by), x * Math.sin(by) + z * Math.cos(by)] as const;
/** Where to look for one, to each side of the body. */
const ASIDE = [0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.32];
/** Least first. */
const TURNS = [25, 50, 75, 100].map((by) => (by * Math.PI) / 180);
/** The castle's walls run in eight ways: a doorway's two sides are across one of these four. */
const ACROSS = [0, 1, 2, 3].map((k) => turned(1, 0, (k * Math.PI) / 4));

/** The level way, of length 1, that goes round what holds the body up, and the share of its pace; undefined if there is none close by. */
type Round = readonly [x: number, z: number, share: number] | undefined;
/**
 * Looking is slow, and someone who holds on against a wall trembles there by less than a hair. So it is asked from the
 * nearest place on a fine grid, and the answer kept: it still depends on nothing but where the body is and where it wants to go.
 */
const known = new WeakMap<Level, Map<string, { round: Round }>>();
const MOST_KNOWN = 500;
function wayRound(level: Level, { x, y, z }: Player, wantX: number, wantZ: number): Round {
  if (!known.has(level)) known.set(level, new Map());
  const answers = known.get(level)!;
  const [i, j, k] = [x, y, z].map((v) => Math.round(v / ROUND.grid));
  const key = `${i} ${j} ${k} ${wantX.toFixed(3)} ${wantZ.toFixed(3)}`;
  let answer = answers.get(key);
  if (!answer) {
    if (answers.size >= MOST_KNOWN) answers.clear();
    const [aimX, aimZ] = [Number(wantX.toFixed(3)), Number(wantZ.toFixed(3))];
    answers.set(key, answer = { round: findRound(level, i * ROUND.grid, j * ROUND.grid, k * ROUND.grid, aimX, aimZ) });
  }
  return answer.round;
}

function findRound(level: Level, x: number, y: number, z: number, wantX: number, wantZ: number): Round {
  const [bottom, top] = [y + STEP_HEIGHT + HAIR, y + BODY_HEIGHT];
  const isFree = (px: number, pz: number) => level.nearest(px, pz, bottom, top, BODY_RADIUS - ROUND.brush) === undefined;
  const hasGround = (px: number, pz: number) => level.surfaceBelow(px, pz, bottom, y - STEP_HEIGHT) !== undefined;
  /** How far the body can go one way, up to so far. */
  const isClear = (px: number, pz: number, [dx, dz]: readonly [number, number], far: number) => {
    for (let gone = ROUND.step; gone <= far + HAIR; gone += ROUND.step) if (!isFree(px + dx * gone, pz + dz * gone)) return false;
    return hasGround(px + dx * far, pz + dz * far);
  };
  const contact = level.nearest(x, z, bottom, top, BODY_RADIUS + ROUND.near);
  if (!contact || contact.distance < HAIR) return undefined;
  const into = [contact.dx / contact.distance, contact.dz / contact.distance] as const;

  // The side it slides to already comes first. Straight in beside what holds it up only if it walks at that, and not along it.
  const isAt = wantX * into[0] + wantZ * into[1] > 0.5;
  const across = into[0] * wantZ - into[1] * wantX;
  const slides = across < 0 ? -1 : 1;
  const onwards = ROUND.onwards + ROUND.more * Math.abs(across);
  // Walking square on it heads to neither side more than the other.
  const back = Math.abs(across) < 0.1 ? ROUND.onwards : ROUND.back;
  // Along a plain wall there is nowhere to go in, which a few looks tell: most of what holds a body up is one.
  const isPlain = ASIDE.every((aside) => !isFree(x + into[0] * ROUND.deep - into[1] * slides * aside, z + into[1] * ROUND.deep + into[0] * slides * aside));
  for (const by of isPlain ? [] : TURNS) {
    let [best, least]: [Round, number] = [undefined, Infinity];
    for (const side of [slides, -slides]) {
      const way = turned(wantX, wantZ, by * side);
      for (let gone = ROUND.step; gone <= (side === slides ? onwards : back) + HAIR && gone < least; gone += ROUND.step) {
        const [px, pz] = [x + way[0] * gone, z + way[1] * gone];
        if (!isFree(px, pz)) break;
        if ((isClear(px, pz, [wantX, wantZ], ROUND.clear) || (isAt && isClear(px, pz, into, ROUND.clear))) && hasGround(px, pz)) [best, least] = [[...way, 1], gone];
      }
    }
    // The nearer way round of the two.
    if (best) return best;
  }

  for (const [ax, az] of ACROSS) {
    const side = Math.sign(ax * into[0] + az * into[1]) || 1;
    const [sx, sz] = [ax * side, az * side];
    // On through it is the way across this one that the body wants to go.
    const on = -sz * wantX + sx * wantZ < 0 ? -1 : 1;
    const way = [-sz * on, sx * on] as const;
    const heading = way[0] * wantX + way[1] * wantZ;
    if (heading < 0.35 || isFree(x + sx * ROUND.near, z + sz * ROUND.near) || !ROUND.across.some((far) => !isFree(x - sx * far, z - sz * far))) continue;
    // Or a little away from the nearer side, where something stands out from it.
    for (const by of [0, 0.35, 0.7, 1.05, 1.4]) {
      const own = [way[0] * Math.cos(by) - sx * Math.sin(by), way[1] * Math.cos(by) - sz * Math.sin(by)] as const;
      for (const far of [2, 3].map((steps) => steps * ROUND.step)) {
        if (isClear(x, z, own, far) && isClear(x + own[0] * far, z + own[1] * far, way, ROUND.step * 2)) return [...own, Math.min(1, heading * 2)];
      }
    }
  }
  return undefined;
}

/**
 * On past what holds a body up that goes along a wall at a slant: the shaft where a doorway's wall ends, or its moulding (#414: "only
 * straight back frees one"). A bare wall lets it slide on, so here it goes back a little from the wall and along, by the least
 * turn that is clear for a body's length or two. Never for one who walks square at the wall, who is held as by any wall.
 */
function pastTheEnd(level: Level, { x, y, z }: Player, wantX: number, wantZ: number): readonly [number, number] | undefined {
  const [bottom, top] = [y + STEP_HEIGHT + HAIR, y + BODY_HEIGHT];
  const isFree = (px: number, pz: number) => level.nearest(px, pz, bottom, top, BODY_RADIUS - ROUND.brush) === undefined;
  const touched = level.nearest(x, z, bottom, top, BODY_RADIUS + ROUND.near);
  if (!touched || touched.distance < HAIR || (wantX * touched.dx + wantZ * touched.dz) / touched.distance > PAST.square) return undefined;
  for (const by of PAST.turns) {
    const open = [1, -1].map((side) => turned(wantX, wantZ, by * side)).filter(([dx, dz]) => {
      // From there it must be able to go on as it wants: beside whoever walks square at a wall there is only more of it.
      for (let gone = ROUND.step; gone <= PAST.clear + HAIR; gone += ROUND.step) {
        if (!isFree(x + dx * gone, z + dz * gone) || !isFree(x + dx * PAST.clear + wantX * gone, z + dz * PAST.clear + wantZ * gone)) return false;
      }
      return level.surfaceBelow(x + dx * PAST.clear, z + dz * PAST.clear, bottom, y - STEP_HEIGHT) !== undefined;
    });
    // As free to both sides, it walks square at what holds it.
    if (open.length === 1) return open[0];
    if (open.length === 2) return undefined;
  }
  return undefined;
}
/** So far round it may be turned, the least first; what has to be clear that way; walking this straight at what it touches is square at it; and held outright is getting on by less than this share of its pace. */
const PAST = { turns: [40, 55, 70, 85, 100, 115].map((by) => (by * Math.PI) / 180), clear: 0.48, square: 0.97, held: 0.12 } as const;

/**
 * Out of the corner behind a door that stands open (#220). Whoever walks at the doorway from the side the leaf opens to
 * would go into the corner between it and the wall, and be held there by the doorway's moulding, a metre from the way
 * round. So there, where the way it wants meets the leaf, the body is walked out along it to its free end and across, to
 * the doorway's side, from where it goes on as it wants. Only the way changes, not the pace. Undefined where it is not
 * in such a corner.
 */
export function outOfCorner(pieces: Pieces | undefined, { x, y, z }: Player, wantX: number, wantZ: number): readonly [number, number] | undefined {
  if (!pieces) return undefined;
  const want = Math.hypot(wantX, wantZ);
  if (want === 0) return undefined;
  for (const { hinge, run, length, wall, base } of pieces.leavesNear(x, z)) {
    if (Math.abs(base - y) > CORNER.floor) continue;
    const [rx, rz] = [x - hinge[0], z - hinge[1]];
    const [along, behind] = [rx * run[0] + rz * run[1], rx * wall[0] + rz * wall[1]];
    // Behind it, or past its end and not yet a body's width over to the doorway's side.
    const clear = along > length ? -(BODY_RADIUS + CORNER.over) : 0;
    if (behind <= clear || behind > CORNER.deep || along < -BODY_RADIUS || along > length + 2 * BODY_RADIUS) continue;
    // Only where the way it wants meets the leaf: behind it, going over its line on the leaf itself (round its end the going
    // round above does), or not over it but on
    // into the corner towards its hinge; past its end on the doorway's side, coming back over its line round the end.
    const [onwards, over] = [(wantX * run[0] + wantZ * run[1]) / want, -(wantX * wall[0] + wantZ * wall[1]) / want];
    const meets = over > 0 ? along + (behind / over) * onwards : Infinity;
    // Whoever goes by its end, clear of the corner, is let go by: at the slant of their way they are past the corner before they are as far in as the leaf's end.
    const isIntoCorner = (from: number, deep: number) => over >= 0 || from + (deep / -over) * onwards < length;
    const back = along - (behind / over) * onwards;
    const isCaught = behind > 0 ? (over > 0 ? meets <= length : onwards < -CORNER.towards && isIntoCorner(along, CORNER.deep - behind)) : over < 0 && back > length && isIntoCorner(back, CORNER.deep);
    if (!isCaught) continue;
    // Out along it until the body is clear of its end, then across; over its line, only across.
    const out = behind <= 0 ? 0 : Math.min(1, Math.max(0, (length + BODY_RADIUS - along) / BODY_RADIUS));
    const [wx, wz] = [run[0] * out - wall[0] * (1 - out), run[1] * out - wall[1] * (1 - out)];
    const size = Math.hypot(wx, wz);
    return [wx / size, wz / size];
  }
  return undefined;
}
/** Whether the body gets on along a way, a step's length, from where it stands. */
function isOpenWay(level: Level, player: Player, [wx, wz]: readonly [number, number]): boolean {
  const moved = tryMove(level, player, wx * CORNER.probe, wz * CORNER.probe, STEP_HEIGHT, true);
  return moved !== undefined && (moved.x - player.x) * wx + (moved.z - player.z) * wz > CORNER.probe / 2;
}
/** The corner behind an open leaf: its floor so near the feet; going at least so much of the way towards its hinge; over its line by so much more than a body; no further behind it than this, a body and a little; and how far its way out is tried before it is taken. */
const CORNER = { floor: 0.05, towards: 0.2, over: 0.05, deep: 0.3, probe: 0.05 } as const;

/**
 * Up onto something low that stands in a room, a pew, a bed, a chest or a low table, by a hop: from the floor it stands on,
 * walking at it and held by it. Not crouched, nor from on top of something else, so that nothing is climbed by a stack of
 * them; never onto stone, so that no parapet, sill or kerb is crossed; and never onto what can be knocked over. Gives the
 * pace up that lifts the body's foot just over its top, or undefined.
 */
export function hopOnto(pieces: Pieces | undefined, { x, y, z }: Player, wayX: number, wayZ: number): number | undefined {
  if (!pieces) return undefined;
  for (const { at, along, half, base, top } of pieces.hopsNear(x, z)) {
    if (Math.abs(base - y) > CORNER.floor || top - y <= STEP_HEIGHT || top - y > HOP_HEIGHT + HAIR) continue;
    const [rx, rz] = [x - at[0], z - at[1]];
    const [u, v] = [rx * along[0] + rz * along[1], -rx * along[1] + rz * along[0]];
    const [cu, cv] = [Math.max(-half[0], Math.min(half[0], u)), Math.max(-half[1], Math.min(half[1], v))];
    const [du, dv] = [cu - u, cv - v];
    const far = Math.hypot(du, dv);
    if (far > BODY_RADIUS + HOP.reach || far < HAIR) continue;
    // The way to it, back in the drawing's coordinates, must be the way the body walks.
    const [tx, tz] = [(du * along[0] - dv * along[1]) / far, (du * along[1] + dv * along[0]) / far];
    if (tx * wayX + tz * wayZ < HOP.facing) continue;
    return Math.sqrt(2 * GRAVITY * (top - y - STEP_HEIGHT + HOP.over));
  }
  return undefined;
}
/** A hop is begun this near, walking this squarely at it, and clears its top by so much under the body's lowest part. */
const HOP = { reach: 0.03, facing: 0.5, over: 0.03 } as const;

const towards = (from: number, to: number, most: number) => from + Math.min(most, Math.max(-most, to - from));

/**
 * Out from between things that stand so close that the body doesn't fit where it came down: a player was wedged among a room's furniture,
 * between a globe, a dresser and a chest, and no way they pushed got them out. The way out, of length 1, is to the nearest place where
 * it stands freely on the same floor and to which its middle goes through nothing, the way it wants to go before any other. One way is
 * looked in each tick, and all of them take a quarter of a second: all at once took 6 ms of every tick, and a phone stood still.
 */
function squeezeOut(level: Level, { x, y, z, wedged = { looked: 0, least: Infinity } }: Player, wantX: number, wantZ: number): Wedged {
  const [dx, dz] = turned(wantX, wantZ, (wedged.looked * 2 * Math.PI) / SQUEEZE.ways);
  let { best, least } = wedged;
  for (let far = SQUEEZE.step; far <= SQUEEZE.far + HAIR; far += SQUEEZE.step) {
    // Its middle goes through nothing, at whatever height.
    if (level.nearest(x + dx * far, z + dz * far, y + STEP_HEIGHT + HAIR, y + BODY_HEIGHT, SQUEEZE.step)) break;
    const ground = groundUnder(level, x + dx * far, y, z + dz * far, STEP_HEIGHT);
    if (ground === undefined || touching(level, x + dx * far, ground, z + dz * far)) continue;
    const costs = far * (1 + SQUEEZE.aside * (1 - dx * wantX - dz * wantZ));
    if (costs < least) [best, least] = [[dx, dz], costs];
    break;
  }
  const looked = wedged.looked + 1;
  // All looked in: the best of them is the way out until they have been looked in again, from where it has got to.
  return looked < SQUEEZE.ways ? { looked, best, least, out: wedged.out } : { looked: 0, least: Infinity, out: best };
}
/** It looks so many ways, in steps of so much, so far off; and right behind counts as so much further, twice over. */
const SQUEEZE = { ways: 16, step: 0.02, far: 0.4, aside: 1 } as const;

/** One tick of the player's life. */
export function tick(level: Level, player: Player, wish: Wish): Player {
  // The wish is a pace in the direction faced. Two keys at once are no faster than one.
  const size = Math.hypot(wish.right, wish.forward);
  const pace = (wish.crouch ? CROUCH_SPEED : wish.fast ? FAST_SPEED : WALK_SPEED) / Math.max(1, size);
  const [sin, cos] = [Math.sin(player.yaw), Math.cos(player.yaw)];
  const [askedX, askedZ] = [(wish.right * cos - wish.forward * sin) * pace, (-wish.right * sin - wish.forward * cos) * pace];
  // Out of the corner behind an open door, at the same pace.
  // Not crouched: whoever creeps behind a door to hide there goes where they mean to.
  const out = player.standing && !wish.crouch ? outOfCorner(level.pieces, player, askedX, askedZ) : undefined;
  // Only where that way is open: steered into something else, such as the other leaf of a pair, the body would be held
  // where it could have walked on as it wanted.
  const corner = out && isOpenWay(level, player, out) ? out : undefined;
  const asked = Math.hypot(askedX, askedZ);
  const [wantX, wantZ] = corner ? [corner[0] * asked, corner[1] * asked] : [askedX, askedZ];
  const change = Math.hypot(wantX - player.vx, wantZ - player.vz);
  const share = change > 0 ? Math.min(1, (ACCELERATION * TICK) / change) : 0;
  const vx = player.vx + (wantX - player.vx) * share;
  const vz = player.vz + (wantZ - player.vz) * share;

  // On the ground the feet follow it down a step; in the air they fall. A jump leaves the ground.
  const jumps = wish.jump === true && player.standing;
  const standing = player.standing && !jumps;
  const vy = jumps ? wish.leap ?? JUMP_SPEED : standing ? 0 : wish.wings && player.vy <= 0 ? towards(player.vy, -GLIDE_FALL, GRAVITY * TICK) : towards(player.vy, -FASTEST_FALL, GRAVITY * TICK);
  const attempt = (dx: number, dz: number, up: number) => {
    const moved = tryMove(level, player, dx, dz, standing ? STEP_HEIGHT : -up * TICK, standing);
    return moved && { ...player, ...moved, vx, vz, vy: moved.standing ? 0 : up, crouching };
  };
  const crouching = wish.crouch === true;
  // On the way up, a head against something stops rising there, and falls from the next tick.
  const rise = vy > 0 ? (attempt(vx * TICK, vz * TICK, vy) ?? attempt(vx * TICK, vz * TICK, 0) ?? attempt(0, 0, 0)) : undefined;
  // Where the body can't fit at all it stays put, wedged if it was falling, and walks back out.
  const moved = rise ?? attempt(vx * TICK, vz * TICK, vy);
  const want = Math.hypot(wantX, wantZ);
  if (standing && want > 0) {
    const [wayX, wayZ] = [wantX / want, wantZ / want];
    const speed = Math.hypot(vx, vz);
    const gotOn = moved ? (moved.x - player.x) * wayX + (moved.z - player.z) * wayZ : 0;
    if (gotOn < speed * TICK * ROUND.heldUp) {
      // Held by something low that stands in a room: up onto it with a hop.
      const hop = crouching ? undefined : hopOnto(level.pieces, player, wayX, wayZ);
      if (hop !== undefined) return { ...player, vx, vz, vy: hop, standing: false, crouching };
      const way = wayRound(level, moved ?? player, wayX, wayZ);
      const round = way && attempt(way[0] * way[2] * speed * TICK, way[1] * way[2] * speed * TICK, vy);
      if (round) return round;
      if (moved && Math.hypot(moved.x - player.x, moved.z - player.z) < speed * TICK * PAST.held) {
        const past = pastTheEnd(level, moved, wayX, wayZ);
        const on = past && attempt(past[0] * speed * TICK, past[1] * speed * TICK, vy);
        if (on) return on;
      }
    }
  }
  const kept = moved ?? attempt(0, 0, vy);
  if (kept) return kept.wedged ? { ...kept, wedged: undefined } : kept;
  const wedged = want > 0 ? squeezeOut(level, player, wantX / want, wantZ / want) : undefined;
  const [outX, outZ] = wedged?.out ?? [0, 0];
  return { ...player, x: player.x + outX * want * TICK, z: player.z + outZ * want * TICK, vx, vz, vy: 0, standing: true, crouching, wedged };
}
