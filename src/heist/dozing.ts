// A guard has nodded off on the floor: beside a long walk with nothing else on it for a minute, so that there is somebody to
// creep by; and by the last round, for it has got late, in a room that somebody has walked already and that the way goes
// back through, for want of another (freshWay.ts), so that it is not the same room twice (#414). How he sleeps and wakes is
// the gaoler's (src/guards/gaoler.ts, lightSleeper.ts), and the `dozers` feature draws him. Plain data.
import { heightOf, stepLength, type NavGraph } from '../guards/navigation';
import type { Dozer } from '../guards/live';
import type { Level } from '../player/level';
import { BODY_RADIUS } from '../player/measures';
import { metres } from '../scale';
import { HOUSE_NAMES, houseOf, type HouseName } from '../houses';
import type { DressedCastle } from '../castle/dressCastle';
import { EMPTY, emptyStretches, type Asleep } from './emptyWalks';
import { oldOf, roomsWalked } from './freshWay';
import { SLEEPER } from './lightSleeper';
import type { Beat, Plan, PlanDozer } from './plan';

export const DOZING = {
  /** So many at the most as a round begins, for its long walks, and so many in all as the last one does, for its old rooms: each of these in a room that so much of the way is through again. */
  most: { round: 6, old: 2 }, least: metres(5),
  /** By a long walk he lies so near the way, where a walk past him within a metre or so stirs him, and is so far off the middle of the stretch at the most, as a share of its half. */
  close: metres(2.2), offMiddle: 0.85,
  /** How sharp his ears are there, for a gaoler's 1: a walk straight past stirs him and never wakes him, however slow, and one who goes gently does not even stir him. */
  ears: 2.2,
  /** How far to each side of him he takes up; the room to go by between that and a body on any way; and how near a way he is, to be seen, and heard. */
  aside: metres(0.42), room: metres(0.15), near: metres(5),
  /** In a whole heist there are no more than so many: of two strangers the first was something to both, and the third "a chore" (#414). */
  inAll: 2,
  /** From so far off, in plain sight, Fox says that he sleeps lightly: a stranger ran in at three of them before the words came. */
  warns: metres(8),
  /** Each has a post, as a guard has: so near a door or a stair, and with a wall so near behind him. */
  post: { door: metres(3.5), wall: metres(0.8) },
  /** And from anybody else who sleeps on that floor, in whichever room. */
  apart: metres(12),
  /** How far he is from a doorway, for nobody to come in upon him. */
  door: metres(1.3),
} as const;
/** How each house's guards lie on a floor, or sit there: how far they reach before their place and behind it, in metres, as their model files have it (`asleep`). */
export const LIES: Readonly<Partial<Record<HouseName, readonly [before: number, behind: number]>>> = {
  crumb: [0.3, 0.9], dangle: [0.25, 1], drool: [1.15, 0.6], honk: [0.4, 0.35], scratch: [1, 0.5], hoot: [0.3, 0.45], swank: [0.6, 0.4],
};
/** Tried so many ways round each place on the way, and so far out. */
const ROUND = 16;
const OUT = [metres(1), metres(1.5), metres(2), metres(2.6), metres(3.4), metres(4.4)] as const;
/** So near a wall is near enough. */
const SNUG = metres(0.5);
/** How high they look from, and he lies. */
const [EYES, LYING] = [metres(1.2), metres(0.35)];
/** Heights at which there is to be nothing where he lies. */
const LOW = 0.03;

export interface Dozed {
  readonly plan: Pick<Plan, 'beats' | 'signs' | 'seed' | 'darks' | 'doors' | 'starts'>;
  readonly graph: NavGraph;
  readonly level: Pick<Level, 'nearest' | 'surfaceBelow' | 'cast'>;
  readonly house: HouseName | undefined;
  /** The round that begins. */
  readonly round: number;
  /** The rooms where nobody else is to be: somebody sleeps or is played in them. */
  readonly taken: ReadonlySet<string>;
  readonly jail?: string;
  /** Who sleeps in the house already, those who nodded off in an earlier round too. */
  readonly asleep?: readonly Asleep[];
  /** Only at a post. */
  readonly isPosted?: boolean;
}
/** One of them, and how many seconds the empty stretch was that he lies by: 0 in an old room. */
interface Found extends Dozer { readonly breaks: number }
/**
 * Who nods off as a round begins: by a stretch of its walks that has nothing for a minute and more, so that there is
 * somebody to creep by (emptyWalks.ts), and as the last one does, in the rooms that are the most of what is walked again.
 * None where a game is still to come or a scene ends, nor where there are others, nor in a house whose guards are the plain ones.
 */
export function dozersFor({ plan, graph, level, house, round, taken, jail, asleep = [], isPosted = false }: Dozed): Found[] {
  const { beats, signs = [], seed } = plan;
  const lies = house && LIES[house];
  if (!lies) return [];
  const [before, behind] = lies.map(metres);
  const roundOf = ({ round = 1 }: Beat) => round;
  const last = Math.max(...beats.map(roundOf));
  const own = beats.filter((beat) => beat.kind !== 'out' && roundOf(beat) === round);
  // Nor where one of the crew stands as it begins: they would wake up beside him.
  const stands = [...new Set([...(plan.starts ?? []).map(({ who }) => who), ...beats.map(({ who }) => who)])].flatMap((who) => beats.filter((beat) => beat.who === who && roundOf(beat) < round).at(-1)?.where.room ?? plan.starts?.find((one) => one.who === who)?.where.room ?? []);
  const kept = new Set([...taken, ...stands, ...beats.filter((beat) => roundOf(beat) >= round).flatMap(({ game, onStairs, where }) => [...(game ? [game.room] : []), ...(onStairs ? [onStairs.room] : []), where.room])]);
  const things = [...beats.flatMap(({ item }) => (item ? [item.at] : [])), ...signs.map(({ at }) => at)];
  const found: Found[] = [];
  byLongWalks();
  if (round === last && last > 1) inOldRooms();
  return found;

  /** The longest stretch first, each time as near its middle as there is a place for him. */
  function byLongWalks() {
    const given = new Set<string>();
    for (let k = 0; k < DOZING.most.round; k++) {
      const stretch = emptyStretches(plan, graph, jail, [...asleep, ...found])
        .filter(({ beat, seconds, from }) => own.includes(beats[beat]) && seconds > EMPTY.most && !given.has(`${beat} ${from}`)).sort((a, b) => b.seconds - a.seconds)[0];
      if (!stretch) return;
      const { path } = beats[stretch.beat].route;
      const along = path.slice(stretch.from, stretch.to + 1);
      const far = along.reduce<number[]>((all, id, i) => [...all, i ? all[i - 1] + stepLength(graph, along[i - 1], id) : 0], []);
      const middle = far.at(-1)! / 2;
      // Only where that leaves the longer part well shorter.
      const tries = along.map((id, i) => ({ id, off: Math.abs(far[i] - middle) })).filter(({ id, off }) => off < middle * DOZING.offMiddle && graph.room[id] && !kept.has(graph.room[id])).sort((a, b) => a.off - b.off);
      const missed = new Set<string>();
      let at: Dozer['at'] | undefined;
      for (const { id } of tries) {
        const room = graph.room[id];
        // A room is looked over once, from where the way is nearest the middle.
        if (missed.has(room)) continue;
        at = placeIn(room, tries.filter((one) => graph.room[one.id] === room).map((one) => one.id), DOZING.close);
        if (at) { found.push({ room, at, breaks: stretch.seconds }); kept.add(room); break; }
        missed.add(room);
      }
      if (!at) given.add(`${stretch.beat} ${stretch.from}`);
    }
  }
  function inOldRooms() {
    const walked = roomsWalked(graph, beats.filter((beat) => roundOf(beat) < last).flatMap(({ route }) => route.path));
    const again = [...walked].filter((room) => !kept.has(room)).map((room) => ({ room, much: own.reduce((sum, { route }) => sum + oldOf(graph, route.path, new Set([room])), 0) }))
      .filter(({ much }) => much >= DOZING.least).sort((a, b) => b.much - a.much || (a.room < b.room ? -1 : 1));
    for (const { room } of again) {
      if (found.length >= DOZING.most.old) break;
      const at = placeIn(room, own.flatMap(({ route: { path } }) => path.filter((id) => graph.room[id] === room)), DOZING.near);
      if (at) found.push({ room, at, breaks: 0 });
    }
  }

  function placeIn(room: string, along: readonly number[], near: number): Dozer['at'] | undefined {
    const floorOf = (id: number) => graph.height[id];
    const inRoom = graph.room.flatMap((one, id) => (one === room && graph.kind[id] === 'cell' && !Number.isNaN(floorOf(id)) ? [id] : []));
    const [first] = inRoom;
    if (first === undefined || ['stairTower', 'straightStair', 'stairwell', 'wallWalk', 'courtyard', 'bridge'].includes(graph.roomKind[first])) return undefined;
    const floor = floorOf(first);
    /** Every join near the room, and the doorways. */
    const joins = graph.next.flatMap((next, a) => next.flatMap((b) => (a < b && Math.abs((Number.isNaN(floorOf(a)) ? heightOf(graph.floor[a]) : floorOf(a)) - floor) < 1 && inRoom.some((id) => Math.hypot(graph.x[id] - graph.x[a], graph.y[id] - graph.y[a]) < 4) ? [[a, b] as const] : [])));
    const doors = [...new Set(joins.flat())].filter((id) => graph.kind[id] === 'way');
    const posts = [...new Set(joins.flat())].filter((id) => graph.kind[id] !== 'cell');
    const nearest = (x: number, y: number) => Math.min(...joins.map(([a, b]) => {
      const [dx, dy] = [graph.x[b] - graph.x[a], graph.y[b] - graph.y[a]];
      const t = Math.max(0, Math.min(1, ((x - graph.x[a]) * dx + (y - graph.y[a]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(graph.x[a] + dx * t - x, graph.y[a] + dy * t - y);
    }));
    /** Whether a round of the floor, as wide as he is, has nothing on it, and nobody's way over it. */
    const isClear = (x: number, y: number) => nearest(x, y) >= DOZING.aside + BODY_RADIUS + DOZING.room
      && !level.nearest(x, -y, floor + LOW, floor + metres(1.2), DOZING.aside)
      && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => Math.abs((level.surfaceBelow(x + i * DOZING.aside, -y + j * DOZING.aside, floor + 0.1, floor - 0.2) ?? 9) - floor) <= LOW)
      && !doors.some((door) => Math.hypot(graph.x[door] - x, graph.y[door] - y) < DOZING.door)
      && ![...asleep, ...found].some(({ at }) => Math.abs(at.y - floor) < 1 && Math.hypot(at.x - x, at.z + y) < DOZING.apart)
      && !things.some((one) => Math.abs(one.y - floor) < 1.5 && Math.hypot(one.x - x, one.z + y) < DOZING.door);
    /** So far along him, from what is before him to what is behind. */
    const body = [-before + DOZING.aside, (behind - before) / 2, behind - DOZING.aside];
    let best: { x: number; y: number; yaw: number; wall: number } | undefined;
    const tried = new Set<string>();
    for (const id of along) {
      // With a wall at his back there is no better place.
      if (best && best.wall < behind + SNUG) break;
      for (const out of OUT) for (let k = 0; k < ROUND; k++) {
        const angle = ((k + (seed % 7) / 7) / ROUND) * 2 * Math.PI;
        const [x, y] = [graph.x[id] + Math.cos(angle) * out, graph.y[id] + Math.sin(angle) * out];
        const spot = `${Math.round(x * 10)} ${Math.round(y * 10)}`;
        if (tried.has(spot)) continue;
        tried.add(spot);
        if (nearest(x, y) > near || (isPosted && !posts.some((id) => Math.hypot(graph.x[id] - x, graph.y[id] - y) < DOZING.post.door)) || !isClear(x, y)) continue;
        // In plain sight from the way, down on the floor as he is: not behind a table.
        const [dx, dy, dz] = [x - graph.x[id], LYING - EYES, -(y - graph.y[id])];
        const far = Math.hypot(dx, dy, dz);
        if (level.cast?.(graph.x[id], floor + EYES, -graph.y[id], dx / far, dy / far, dz / far, far)) continue;
        // As near to a wall as can be, his back to it.
        for (let w = 0; w < 8; w++) {
          const [cos, sin] = [Math.cos((w * Math.PI) / 4), Math.sin((w * Math.PI) / 4)];
          const wall = level.cast?.(x, floor + 0.5, -y, cos, 0, sin, 3)?.distance ?? 3;
          if ((best && wall >= best.wall - 0.02) || (isPosted && wall > behind + DOZING.post.wall)) continue;
          // What is behind him is that way: a yaw of 0 looks to -z.
          if (wall > behind && body.every((far) => isClear(x + cos * far, y - sin * far))) best = { x, y, yaw: Math.atan2(cos, sin), wall };
        }
      }
    }
    return best && { x: best.x, y: floor, z: -best.y, yaw: best.yaw };
  }
}

/** Everybody there is a place for, for each round of a plan. */
function dozersOf(plan: Plan, graph: NavGraph, dressed: DressedCastle, level: Dozed['level'], house: HouseName | undefined, isPosted: boolean): (Found & PlanDozer)[] {
  const jail = dressed.dungeon?.places.room;
  const dozers: (Found & PlanDozer)[] = [];
  for (const round of [...new Set(plan.beats.map(({ round = 1 }) => round))].sort((a, b) => a - b)) {
    const asleep = [...sleepersOf(dressed), ...dozers];
    const taken = new Set([...asleep.map(({ room }) => room), ...(jail ? [jail] : [])]);
    dozers.push(...dozersFor({ plan, graph, level, house, round, taken, ...(jail && { jail }), asleep, isPosted }).map((one) => ({ ...one, round })));
  }
  return dozers;
}
/** Where a guard could have nodded off, all through the plan: what a walk is not cut for (cutShort.ts). */
export const placesToDoze = (plan: Plan, graph: NavGraph, dressed: DressedCastle, level: Dozed['level'], house = houseIn(dressed)): PlanDozer[] => dozersOf(plan, graph, dressed, level, house, false);
/** The plan with the few who have: by its longest empty stretches, each at a post. */
export function withDozers(plan: Plan, graph: NavGraph, dressed: DressedCastle, level: Dozed['level'], house = houseIn(dressed)): Plan {
  const dozers = dozersOf(plan, graph, dressed, level, house, true).sort((a, b) => b.breaks - a.breaks).slice(0, DOZING.inAll).sort((a, b) => a.round - b.round).map(({ room, round, at }) => ({ room, round, at }));
  return { ...plan, dozers };
}
/** Those whom the house has asleep (docs/ASLEEP.md), in the drawing's coordinates. */
export const sleepersOf = ({ sleepers }: Pick<DressedCastle, 'sleepers'>): Asleep[] => sleepers.asleep.map(({ room, at: [x, y, z] }) => ({ room, at: { x, y: z, z: -y } }));
const houseIn = ({ plan: { seed, recipe } }: DressedCastle): HouseName | undefined => houseOf(seed) ?? HOUSE_NAMES.find((one) => one === recipe.house);

/** Whether the house is out, and whoever sleeps on its floors was left behind to mind it. */
export const isHouseOut = ({ plan: { recipe: { household } } }: DressedCastle): boolean => household === 'on the lake' || household === 'out hunting';

/** How soundly: he can be woken where the gaoler can. */
export const soundnessOf = (isLight: boolean | undefined): number => (isLight ? SLEEPER.soundness : 1);
