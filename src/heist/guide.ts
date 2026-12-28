// The way to a beat's place, told as the plan (Ed, 2026-12-27: "it was in the plan all along"), by one who can see where the
// player is ("I don't know even when I'm on the right track"): no orders, and nobody spoken to. The brief is on issue #94.
// One line for the room the player is in: which way out, as they face ("the door on the left, into the guard room"), how
// many floors a stair has still to go, and, the moment they go wrong, that they have and how to put it right. Each step
// done is ticked; help grows when they hesitate. Still no arrows, markers, distances or maps. Plain data: the page asks it
// each picture.
import type { Storeys } from '../castle/storeys';
import { isRoom } from '../castle/storeys';
import type { NavGraph } from '../guards/navigation';
import type { PlanRoute } from './plan';
import { called, floorName, type Mark, type NamedRoom } from './places';
import { routeTo } from './route';
import { GONE_ALONG } from './ways';

/** One room of a way: the floor it is entered and left on, and the door it is left by, in plan. */
export interface Segment { room: string; floor: number; out: number; door?: { x: number; y: number }; /** The passage it is left by, if by no door, and where that comes out; and one that is gone along within it, and where that begins. */ by?: { passage: string; out: { x: number; y: number } }; within?: { passage: string; at: { x: number; y: number } } }

/** A way out of a room on a floor: the room beyond, where its door is, and what kind of opening. */
export interface Exit { to: string; x: number; y: number; kind: 'doorway' | 'arcade' | 'open' }

/** What the guide knows of the castle. */
export interface Guide {
  graph: NavGraph;
  storeys: Storeys;
  names: ReadonlyMap<string, NamedRoom>;
  /** What can be seen in each room, to tell a way out by (places.ts). */
  marks?: ReadonlyMap<string, readonly Mark[]>;
  /** The rooms with a mousehole that leads nowhere for the heist: Mouse is sent to no door of her own from there. */
  holes?: ReadonlySet<string>;
  /** The way on from a place to where the beat ends, for one that has to go by somewhere: else the shortest (goingOn.ts). */
  onward?: (from: number) => PlanRoute | undefined;
}

/** Where the player is: their room (undefined outside or in a doorway), their floor, plan x and y, and the way they look. */
export interface Spot {
  room: string | undefined; floor: number; x: number; y: number; yaw: number;
  /** The height the player stands at, in the drawing: on a stair, a floor is reached only at its landing. */
  height?: number;
}

/** Something worth a sound (#103): a step done, a wrong turn, a beat's place reached. */
export type Cue = 'right' | 'wrong' | 'arrived';

/** What the line is about, for the page to show it so: going on, gone wrong, on a stair, or arrived. */
export type Mood = 'go' | 'wrong' | 'climb' | 'arrived';

export interface Guiding {
  readonly beat: number;
  /** The way from where the player was put on it to the beat's place, room by room. */
  readonly segments: readonly Segment[];
  /** The segment the player is in. */
  readonly at: number;
  /** The room they were last in, and the one before it. */
  readonly room?: string;
  readonly cameFrom?: string;
  /** The way the words' left and right are as: the way they came in, or, once they stand still or turn about, they face. */
  readonly facing: number;
  /** Where they were last seen, to tell whether they move. */
  readonly last: { x: number; y: number };
  /** Seconds stood still in this room; times each room has been entered on this beat. */
  readonly still: number;
  readonly visits: Readonly<Record<string, number>>;
  /** Gone wrong: the way was found again from where they went. */
  readonly isWrong: boolean;
  /** The room they went into by mistake, if they did: its way out is not offered again without saying so. */
  readonly tried?: string;
  /** The step just done, shown ticked for a moment. */
  readonly ticked?: { words: string; left: number };
  readonly words: string;
  readonly mood: Mood;
}

const STAIRS: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell']);
const isStair = (names: ReadonlyMap<string, NamedRoom>, room: string) => STAIRS.has(names.get(room)?.kind ?? '');
/** How long a step done stays ticked, in seconds. */
const TICKED = 2.5;
/** Seconds stood still before the line says more, and more again. */
const HESITANT = [4, 10];
/** The longest a line is made by adding to it, in letters: a glance on a phone held sideways. */
const LONGEST = 110;
/** Within this, in grid units, of the door into a room, its way out is just inside. */
const JUST_INSIDE = 2.5;
/** Within this, in grid units, a thing stands beside a way out. */
const BESIDE = 2;
/** A sign's mark is at the way out it hangs by: within this, in grid units, it is the same way out. */
const SAME = 0.1;
/** Something in the next room this near its door, in grid units, is seen through it. */
const IN_SIGHT = 5;
/** Seen within about 27° of its own wall, a way out is edge-on: the sine of that. */
const EDGE_ON = 0.45;
/** Within so many radians of straight ahead a way out is in the picture, on a phone held sideways: it shows 0.9 to each side. */
const IN_VIEW = 0.8;
/** Nearer than this, in grid units, a way out is just here. */
const CLOSE = 1.6;
/** How far from a spiral stair's middle its first steps are walked, in grid units; and how far up or down them the player is on them. */
const FIRST_STEPS = 0.8;
const ON_STEPS = 0.25;
/** Faster than this, in grid units a second, the player is walking: the walking pace is about 0.7. */
const MOVING = 0.15;
/** Within so many radians of straight ahead, a way out to one side is still ahead of the player: "ahead on the left". */
const HALF_LEFT = 1.1;
/** Within so many radians of straight ahead is straight on; beyond so many, behind. */
const STRAIGHT = 0.5;
const BEHIND = 2.5;

/** The rooms of a way, each with the floors it is entered and left on, and the door it is left by. */
export function segmentsOf(graph: NavGraph, { path }: PlanRoute): Segment[] {
  const segments: Segment[] = [];
  let door: { x: number; y: number } | undefined;
  let doorFloor: number | undefined;
  const passageOf = new Map((graph.passages ?? []).flatMap(({ id, places }) => places.map((place) => [place, id] as const)));
  for (const id of path) {
    const room = graph.room[id];
    const last = segments.at(-1);
    const passage = passageOf.get(id);
    if (passage !== undefined) {
      // It is left by the passage's near end, and the next is come to by its far one.
      const at = { x: graph.x[id], y: graph.y[id] };
      if (last?.by?.passage !== passage) door = at;
      if (last) last.by = { passage, out: at };
      continue;
    }
    if (!room) {
      // A doorway between two rooms: the last one passed is the door the room before is left by, and its floor the floor
      // that room is left on (a stair's own places all have the floor it is entered on).
      door = { x: graph.x[id], y: graph.y[id] };
      doorFloor = graph.floor[id];
      if (last) last.out = graph.floor[id];
      continue;
    }
    if (last?.room === room) {
      if (last.by) [last.within, last.by, door] = [{ passage: last.by.passage, at: door! }, undefined, undefined];
      last.out = graph.floor[id];
      continue;
    }
    if (last) last.door = door ?? { x: (graph.x[id] + graph.x[path[path.indexOf(id) - 1]]) / 2, y: (graph.y[id] + graph.y[path[path.indexOf(id) - 1]]) / 2 };
    // Entered on the floor of the door it is entered by, if any.
    const floor = doorFloor ?? graph.floor[id];
    segments.push({ room, floor, out: floor });
    door = undefined;
    doorFloor = undefined;
  }
  return segments;
}

/** The ways out of a room on a floor, one for each door: openings to the same room close together are one. */
export function exitsOf(storeys: Storeys, room: string, floor: number, graph?: NavGraph): Exit[] {
  const exits: (Exit & { count: number })[] = [];
  for (const opening of storeys.plan.openings) {
    if (opening.floor !== floor) continue;
    const [a, b] = opening.between.map((cell) => storeys.at(floor, cell));
    if (!isRoom(a) || !isRoom(b) || a.id === b.id) continue;
    const to = a.id === room ? b.id : b.id === room ? a.id : undefined;
    if (!to) continue;
    const [[x1, y1], [x2, y2]] = opening.edge;
    const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2];
    const near = exits.find((exit) => exit.to === to && Math.hypot(exit.x - x, exit.y - y) < 2.5);
    if (near) {
      near.x = (near.x * near.count + x) / (near.count + 1);
      near.y = (near.y * near.count + y) / (near.count + 1);
      near.count++;
    } else exits.push({ to, x, y, kind: opening.kind, count: 1 });
  }
  // The graph's own ways between this room and another that are none of the plan's openings: a walkway's stair onto a
  // gallery, the head of a flight. Without them a way could lead where no way out is told.
  if (graph) {
    const known = (to: string, x: number, y: number) => exits.some((exit) => exit.to === to && Math.hypot(exit.x - x, exit.y - y) < 2.5);
    for (let id = 0; id < graph.x.length; id++) {
      if (graph.room[id] !== room || graph.floor[id] !== floor) continue;
      for (const next of graph.next[id]) {
        // Through a doorway place, or straight to a place in another room.
        const beyond = graph.room[next] ? [next] : graph.next[next].filter((other) => graph.room[other] && graph.room[other] !== room);
        for (const other of beyond) {
          const to = graph.room[other];
          if (!to || to === room) continue;
          const [x, y] = graph.room[next] ? [(graph.x[id] + graph.x[other]) / 2, (graph.y[id] + graph.y[other]) / 2] : [graph.x[next], graph.y[next]];
          if (!known(to, x, y)) exits.push({ to, x, y, kind: 'open', count: 1 });
        }
      }
    }
  }
  return exits.map(({ to, x, y, kind }) => ({ to, x, y, kind }));
}

/** The angle from the way the player faces to a point, turning left being positive. Plan y is north; yaw 0 faces north. */
export function bearing(from: { x: number; y: number }, facing: number, to: { x: number; y: number }): number {
  // Facing `yaw`, the player looks along (-sin yaw, cos yaw) in plan: the drawing's forward, its z being plan -y.
  const angle = Math.atan2(to.y - from.y, to.x - from.x) - Math.atan2(Math.cos(facing), -Math.sin(facing));
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Which side of the player an angle is on, in words. */
export const sideWords = (angle: number): string => ({ straight: 'straight ahead', left: 'on the left', right: 'on the right', behind: 'behind us' }[sideOf(angle)]);

/** The yaw that faces along a step in plan. */
export const yawAlong = (dx: number, dy: number): number => Math.atan2(-dx, dy);

type Side = 'straight' | 'left' | 'right' | 'behind';
export const sideOf = (angle: number): Side => (Math.abs(angle) <= STRAIGHT ? 'straight' : Math.abs(angle) >= BEHIND ? 'behind' : angle > 0 ? 'left' : 'right');
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const floors = (n: number) => `${NUMBERS[n] ?? n} floor${n === 1 ? '' : 's'}`;
const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** What a way into a room is called: a stair, a way out to the open, or a door, an arch or an opening. */
function noun(exit: Exit, beyond: NamedRoom | undefined): string {
  if (beyond && STAIRS.has(beyond.kind)) return 'stair';
  return exit.kind === 'doorway' ? 'door' : exit.kind === 'arcade' ? 'arch' : 'way through';
}

/**
 * "into the guard room", "out into the court", "onto the wall-walk"; or "into a room with a bed", by something that none
 * of the `others` has and that is in sight from the door on the way in, or the nearest to that there is.
 */
function into(guide: Guide, room: string, others: readonly string[] = [], door?: { x: number; y: number; floor: number }): string {
  const beyond = guide.names.get(room);
  const ofOthers = new Set(others.flatMap((other) => (other === room ? [] : guide.names.get(other)?.sights.map(({ words }) => words) ?? [])));
  const isSeen = (at: readonly { x: number; y: number }[]) => !door || !at.length || at.some((one) => Math.hypot(one.x - door.x, one.y - door.y) < IN_SIGHT && canSee(guide.storeys, room, door.floor, door, one));
  const rank = ({ words, at }: NamedRoom['sights'][number]) => (isSeen(at) ? 0 : 2) + (ofOthers.has(words) ? 1 : 0);
  const [sight] = [...beyond?.sights ?? []].sort((a, b) => rank(a) - rank(b));
  const name = sight?.words ?? (beyond ? called(beyond, true) : room);
  const verb = beyond?.kind === 'courtyard' ? 'out into' : beyond?.kind === 'bridge' || beyond?.kind === 'wallWalk' ? 'onto' : 'into';
  return `${verb} ${name}`;
}

/** `into`, for a way out of a room, by the door it is taken through. The same words before the step and when it is ticked. */
function intoFrom(guide: Guide, here: { room: string; floor: number }, to: string, door?: { x: number; y: number }): string {
  const exits = exitsOf(guide.storeys, here.room, here.floor, guide.graph);
  const toNext = exits.filter((exit) => exit.to === to);
  const words = into(guide, to, exits.map((exit) => exit.to), toNext.length ? { ...nearestTo(toNext, door), floor: here.floor } : undefined);
  // Two of a sort side by side: said the same twice, the second reads as if one had not got into the first.
  const own = guide.names.get(here.room);
  const isLikeThis = own !== undefined && [called(own, true), ...own.sights.map(({ words: seen }) => seen)].some((like) => words.endsWith(` ${like}`));
  return isLikeThis ? words.replace(/ an? /, ' another ') : words;
}

/** Whether a straight line in plan stays inside a room on a floor, so that its far end can be seen: sampled along it. */
export function canSee(storeys: Storeys, room: string, floor: number, from: { x: number; y: number }, to: { x: number; y: number }): boolean {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  // The last little way is the doorway itself, on the room's edge.
  const steps = Math.ceil(length / 0.25);
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    if (length * (1 - t) < 0.4) break;
    // Nor the first, if the line starts in a doorway.
    if (length * t < 0.4) continue;
    const here = storeys.at(floor, storeys.cellAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t));
    if (!isRoom(here) || here.id !== room) return false;
  }
  return true;
}

/** The walk to a way out that cannot be seen from where the player stands: the farthest point on the way that can, and which way to turn there. */
interface Bend { first: { x: number; y: number }; turn: 'left' | 'right'; /** Whether the way out is in sight once round it, with no corner more. */ isLast: boolean }
/** For each castle, the bends found; and the one last told for each way out, held while its turn is in sight and not yet reached, so that it does not flicker. */
const known = new WeakMap<NavGraph, { bends: Map<string, Bend | null>; held: Map<string, Bend> }>();
function bendsOf(graph: NavGraph) {
  if (!known.has(graph)) known.set(graph, { bends: new Map(), held: new Map() });
  return known.get(graph)!;
}

/**
 * How the walk inside a room to a way out goes, when the way out cannot be seen in a straight line (round a corner, or
 * past bars that can be seen through): the graph's way through the room, from the place nearest the player, to the
 * farthest point of it in sight, and the turn there. Remembered by place, for a phone asks each picture.
 */
export function bendTo(guide: Guide, here: { room: string; floor: number }, spot: { x: number; y: number }, door: { x: number; y: number }): Bend | undefined {
  const { graph, storeys } = guide;
  if (canSee(storeys, here.room, here.floor, spot, door)) return undefined;
  const { bends, held } = bendsOf(graph);
  const inRoom = (id: number) => graph.kind[id] !== 'passage' && graph.floor[id] === here.floor && (graph.room[id] === here.room || graph.room[id] === '');
  let from = -1;
  let end = -1;
  for (let id = 0; id < graph.x.length; id++) {
    if (!inRoom(id)) continue;
    if (graph.room[id] === here.room && graph.kind[id] === 'cell' && (from < 0 || Math.hypot(graph.x[id] - spot.x, graph.y[id] - spot.y) < Math.hypot(graph.x[from] - spot.x, graph.y[from] - spot.y))) from = id;
    if (graph.room[id] === '' && (end < 0 || Math.hypot(graph.x[id] - door.x, graph.y[id] - door.y) < Math.hypot(graph.x[end] - door.x, graph.y[end] - door.y))) end = id;
  }
  if (from < 0 || end < 0) return undefined;
  const last = held.get(`${here.room} ${end}`);
  if (last && Math.hypot(last.first.x - spot.x, last.first.y - spot.y) > 1.5 && canSee(storeys, here.room, here.floor, spot, last.first)) return last;
  const key = `${from} ${end}`;
  if (bends.has(key)) {
    const found = bends.get(key);
    if (found) held.set(`${here.room} ${end}`, found);
    return found ?? undefined;
  }
  // The fewest-steps way, by breadth, through the room's own places and the doorways between them.
  const back = new Map<number, number>([[from, from]]);
  const queue = [from];
  while (queue.length && !back.has(end)) {
    const id = queue.shift()!;
    for (const next of graph.next[id]) {
      // The room's own places, the doorways between its own cells, and the way out.
      const isOwn = graph.room[next] === here.room || next === end || (graph.room[next] === '' && graph.next[next].every((other) => graph.room[other] === here.room));
      if (!back.has(next) && inRoom(next) && isOwn) { back.set(next, id); queue.push(next); }
    }
  }
  let found: Bend | null = null;
  if (back.has(end)) {
    const path = [end];
    while (path[0] !== from) path.unshift(back.get(path[0])!);
    const points = path.map((id) => ({ x: graph.x[id], y: graph.y[id] }));
    const origin = points[0];
    // The farthest point of the way that can be seen from the place nearest the player, and the turn after it.
    let k = 0;
    for (let i = 1; i < points.length; i++) if (canSee(storeys, here.room, here.floor, origin, points[i])) k = i;
    if (k < points.length - 1) {
      const [at, onward] = [points[k], points[k + 1]];
      const heading = k > 0 ? Math.atan2(at.y - origin.y, at.x - origin.x) : Math.atan2(onward.y - at.y, onward.x - at.x);
      const turning = Math.atan2(onward.y - at.y, onward.x - at.x) - heading;
      found = { first: at, turn: Math.sin(turning) > 0 ? 'left' : 'right', isLast: [at, onward].some((from) => canSee(storeys, here.room, here.floor, from, door)) };
    }
  }
  if (bends.size > 500) bends.clear();
  if (held.size > 200) held.clear();
  bends.set(key, found);
  if (found) held.set(`${here.room} ${end}`, found);
  return found ?? undefined;
}

/**
 * A way out straight ahead, but in a wall to one side, seen so nearly edge-on that there is no telling it from the wall:
 * which side that is. Six strangers of six looked straight ahead for a stair whose door was round the tower's corner (#357).
 */
function sideOfEdgeOn(storeys: Storeys, here: { room: string; floor: number }, spot: { x: number; y: number }, facing: number, exit: Exit): 'left' | 'right' | undefined {
  const own = storeys.plan.openings.filter(({ floor, between }) => floor === here.floor && between.some((cell) => { const room = storeys.at(floor, cell); return isRoom(room) && room.id === exit.to; }) && between.some((cell) => { const room = storeys.at(floor, cell); return isRoom(room) && room.id === here.room; }))
    .map(({ edge: [[x1, y1], [x2, y2]], between }) => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, along: [x2 - x1, y2 - y1], between }))
    .sort((a, b) => Math.hypot(a.x - exit.x, a.y - exit.y) - Math.hypot(b.x - exit.x, b.y - exit.y))[0];
  if (!own || Math.hypot(own.x - exit.x, own.y - exit.y) > 0.5) return undefined;
  const [lx, ly] = [exit.x - spot.x, exit.y - spot.y];
  const { along: [ex, ey] } = own;
  if (Math.abs(lx * ey - ly * ex) > EDGE_ON * Math.hypot(lx, ly) * Math.hypot(ex, ey)) return undefined;
  const beyond = own.between.find((cell) => { const room = storeys.at(here.floor, cell); return isRoom(room) && room.id === exit.to; })!;
  const [cx, cy] = storeys.cells.get(beyond)!.centre;
  return bearing(exit, facing, { x: cx, y: cy }) > 0 ? 'left' : 'right';
}

/**
 * Which way out of where the player is leads to `next`, in words: "On the left, into the guard room." When other ways
 * out are on the same side, which of them: "The second door on the left". Whether the words pick out one way only, for
 * the walker that counts guesses.
 */
export function wayOut(guide: Guide, here: { room: string; floor: number }, spot: { x: number; y: number }, facing: number, next: string, door: { x: number; y: number } | undefined, cameFrom?: string, tried?: string): { words: string; isOne: boolean; isPlain: boolean } {
  const { storeys, names } = guide;
  const exits = exitsOf(storeys, here.room, here.floor, guide.graph);
  const toNext = exits.filter(({ to }) => to === next);
  const beyond = names.get(next);
  const inside = intoFrom(guide, here, next, door);
  if (!toNext.length) return { words: `${capital(inside)}.`, isOne: false, isPlain: false };
  const exit = nearestTo(toNext, door);
  const kind = noun(exit, beyond);
  // Back the way they came: said so, which is what they will know it by.
  if (next === cameFrom && toNext.length === 1) {
    if (kind === 'stair') return { words: 'Back to the same stair.', isOne: true, isPlain: true };
    return { words: beyond?.kind === 'courtyard' ? `Back ${inside}.` : `Back through the same ${kind}, ${inside}.`, isOne: true, isPlain: true };
  }
  const side = sideOf(bearing(spot, facing, exit));
  const distance = (one: Exit) => Math.hypot(one.x - spot.x, one.y - spot.y);
  const nounOf = (one: Exit) => noun(one, names.get(one.to));
  // A sign that hangs by it is always named, and then nothing else need tell it from the rest.
  const sign = (guide.marks?.get(here.room) ?? []).find((mark) => mark.isSign && mark.to === next && mark.floor === here.floor && Math.hypot(mark.x - exit.x, mark.y - exit.y) < SAME);
  const what = `${kind === 'stair' ? beyond!.short : kind}${sign ? ` by ${sign.words}` : ''}`;
  // Not far off straight ahead, a side is "ahead on the left": a quarter turn would face past it.
  const slant = Math.abs(bearing(spot, facing, exit)) < HALF_LEFT ? 'ahead ' : '';
  const edgeOn = side === 'straight' ? sideOfEdgeOn(storeys, here, spot, facing, exit) : undefined;
  const where = edgeOn ? `ahead on the ${edgeOn}` : { straight: 'straight ahead', left: `${slant}on the left`, right: `${slant}on the right`, behind: 'behind us' }[side];
  // After a wrong turn, the way out they tried is not offered again without saying so.
  const notTried = tried && exits.some((one) => one.to === tried && sideOf(bearing(spot, facing, one)) === side) ? 'Not the one we tried: ' : '';
  // Round a corner, or past bars that can be seen through: which way to set off, and which way to turn.
  // The opening the way goes through, where a way out has several close together.
  const through = door && Math.hypot(door.x - exit.x, door.y - exit.y) < 2.5 ? door : exit;
  const bend = distance(exit) >= CLOSE ? bendTo(guide, here, spot, through) : undefined;
  if (bend) {
    const setOff = sideOf(bearing(spot, facing, bend.first));
    // Some way off, the turn is at the end of what can be seen: "to the end". The turn before it is a step of its own, for
    // "right to the end" was read as going all the way on.
    const isFar = Math.hypot(bend.first.x - spot.x, bend.first.y - spot.y) > 3;
    const go = isFar
      ? { straight: 'Straight on to the end', left: 'Left, and on to the end', right: 'Right, and on to the end', behind: 'Back the other way, to the end' }[setOff]
      : { straight: 'Straight on', left: 'Left', right: 'Right', behind: 'Back the other way' }[setOff];
    return { words: `${notTried}${go}, then ${bend.turn}${bend.isLast ? '' : ' and round the next corner'}: the ${what}${kind === 'stair' ? '' : `, ${inside}`}.`, isOne: true, isPlain: sign !== undefined };
  }
  // Told apart from ways out of the same kind on the same side that can be seen: by the room beyond, if that is named
  // otherwise, or by something to see beside it, or else by how near. Never counted among things of other kinds.
  const isOfKind = (one: Exit) => one === exit || (nounOf(one) === kind && (kind !== 'stair' || names.get(one.to)?.short === beyond?.short));
  const isAlike = (one: Exit) => one === exit || (isOfKind(one) && sideOf(bearing(spot, facing, one)) === side && canSee(storeys, here.room, here.floor, spot, one));
  const markBy = (one: Exit) => (guide.marks?.get(here.room) ?? []).filter((mark) => !mark.isSign && Math.hypot(mark.x - one.x, mark.y - one.y) < BESIDE).sort((a, b) => Math.hypot(a.x - one.x, a.y - one.y) - Math.hypot(b.x - one.x, b.y - one.y));
  /** What tells the way out from others like it: a word before what it is, or something beside it after. */
  const tellApart = (alike: readonly Exit[]): { which: string; by: string } => {
    if (sign || alike.length === 1) return { which: '', by: '' };
    const mark = markBy(exit).find(({ words }) => alike.every((one) => one === exit || !markBy(one).some((other) => other.words === words)));
    if (mark) return { which: '', by: ` by ${mark.words},` };
    const nth = alike.indexOf(exit);
    if (alike.length > 2) return { which: nth === 0 ? 'nearest ' : nth === alike.length - 1 ? 'far ' : `${ORDINALS[nth] ?? 'last'} `, by: '' };
    // Two in view: the left-hand one and the right-hand one. By the angle between them from where the player stands, and not
    // by the way they face, so that turning never changes one into the other; and not by how near, which changes on the walk.
    const other = alike[1 - nth];
    const isInView = alike.every((one) => Math.abs(bearing(spot, facing, one)) < IN_VIEW && canSee(storeys, here.room, here.floor, spot, one));
    const handFrom = (one: Exit) => bearing(spot, yawAlong(one.x - spot.x, one.y - spot.y), exit);
    // One with others like it to both sides is on neither hand, or it would change hands as they turn from one to the other.
    const isBetween = exits.some((one) => one !== exit && one !== other && isOfKind(one) && names.get(one.to)?.short === beyond?.short && Math.abs(handFrom(one)) < 2 * IN_VIEW && Math.sign(handFrom(one)) !== Math.sign(handFrom(other)) && canSee(storeys, here.room, here.floor, spot, one));
    if (isInView && !isBetween) return { which: handFrom(other) > 0 ? 'left-hand ' : 'right-hand ', by: '' };
    return { which: nth === 0 ? 'nearer ' : 'farther ', by: '' };
  };
  // Right beside the player: just here.
  if (distance(exit) < CLOSE && side !== 'behind') {
    const near = side === 'straight' && !edgeOn ? 'ahead' : where;
    const { which, by } = tellApart(exits.filter((one) => isAlike(one) && distance(one) < CLOSE + 1.5).sort((a, b) => distance(a) - distance(b)));
    return { words: `${notTried}Just here ${near}: the ${which}${what}${by.replace(/,$/, '')}${kind === 'stair' ? '' : `, ${inside}`}.`, isOne: true, isPlain: sign !== undefined || !exits.some((one) => one !== exit && isOfKind(one) && distance(one) < CLOSE + 1.5) };
  }
  const sameName = exits.filter((one) => isAlike(one) && (one === exit || (names.get(one.to) && beyond && called(names.get(one.to)!, true) === called(beyond, true)))).sort((a, b) => distance(a) - distance(b));
  const { which, by } = tellApart(sameName);
  // Plain only if no other could be meant, whether it can be seen from here or not: the rest get signs (signs.ts).
  const isPlain = sign !== undefined || !exits.some((one) => one !== exit && isOfKind(one) && sideOf(bearing(spot, facing, one)) === side && names.get(one.to) && beyond && called(names.get(one.to)!, true) === called(beyond, true));
  // A nearer way out of another kind on the same side, which the eye goes to first: past it.
  const before = exits.filter((one) => one !== exit && nounOf(one) !== kind && sideOf(bearing(spot, facing, one)) === side && distance(one) < distance(exit) - 1).sort((a, b) => distance(a) - distance(b))[0];
  const past = before ? `, past the ${nounOf(before) === 'stair' ? names.get(before.to)!.short : nounOf(before)}` : '';
  // The last way out straight ahead, a long way off: at the far end.
  const isFarEnd = side === 'straight' && !edgeOn && !which && distance(exit) > 8 && exits.every((one) => one === exit || sideOf(bearing(spot, facing, one)) !== 'straight' || distance(one) < distance(exit));
  const lead = side === 'behind' ? `The ${which}${what}${by} behind us` : isFarEnd ? `The ${what}${by} at the far end, straight ahead` : `The ${which}${what}${by} ${where}${past}`;
  return { words: `${notTried}${kind === 'stair' ? `${lead}.` : `${lead}, ${inside}.`}`, isOne: true, isPlain };
}

/**
 * How a spiral stair goes from the landing it is got on at, as the player stands: every one winds up anticlockwise from
 * its door (src/architecture/stairs.ts), so up it goes round to the left with the doors on the right, and down the other way.
 */
function spiralFrom(guide: Guide, segment: Segment, spot: { x: number; y: number }, facing: number): { begin: string; winds: 'left' | 'right'; door: 'left' | 'right' } | undefined {
  const room = guide.storeys.plan.rooms.find(({ id }) => id === segment.room);
  const door = room?.kind === 'stairTower' ? exitsOf(guide.storeys, room.id, segment.floor)[0] : undefined;
  if (!room || !door) return undefined;
  const isUp = segment.out > segment.floor;
  const [x, y] = guide.storeys.cells.get(room.cells[0])!.centre;
  // The first of its steps, an eighth of the way round from the door.
  const angle = Math.atan2(door.y - y, door.x - x) + (isUp ? 1 : -1) * (Math.PI / 4);
  const first = { x: x + FIRST_STEPS * Math.cos(angle), y: y + FIRST_STEPS * Math.sin(angle) };
  const begin = sideWords(bearing(spot, facing, first));
  return { begin, winds: isUp ? 'left' : 'right', door: isUp ? 'right' : 'left' };
}

/** The words of a stair: up or down, how many floors more, and to which. */
function stairWords(guide: Guide, segment: Segment, floor: number, entered: number, spot: Spot, facing: number): { words: string; mood: Mood } {
  const stair = guide.names.get(segment.room);
  const spiral = spiralFrom(guide, segment, spot, facing);
  const togo = segment.out - floor;
  const up = segment.out > segment.floor;
  // Gone past the floor to leave by.
  if ((up && togo < 0) || (!up && togo > 0)) return { words: `Too far, for the plan: ${togo < 0 ? 'down' : 'up'} ${floors(Math.abs(togo))}, to the ${floorName(segment.out)}.`, mood: 'wrong' };
  // Gone the other way from where they got on.
  if ((up && floor < entered) || (!up && floor > entered)) return { words: `The plan goes ${up ? 'up' : 'down'} this stair, not ${up ? 'down' : 'up'}.`, mood: 'wrong' };
  // Between the last landing and the floor's own.
  if (togo === 0) return { words: `The next landing is ours, on the ${floorName(segment.out)}${spiral ? `, by the door on the ${spiral.door} as we come to it` : ''}.`, mood: 'climb' };
  if (floor !== entered) return { words: `${Math.abs(togo) === 1 ? 'One more floor' : `${capital(NUMBERS[Math.abs(togo)] ?? `${Math.abs(togo)}`)} more floors`}, to the ${floorName(segment.out)}.`, mood: 'climb' };
  // On its steps, and no longer where they begin.
  if (spiral && spot.height !== undefined && Math.abs(spot.height - (floor - 1) * 2) > ON_STEPS) return { words: `On ${up ? 'up' : 'down'}, round to the ${spiral.winds}: ${floors(Math.abs(togo))}, to the ${floorName(segment.out)}.`, mood: 'climb' };
  return { words: `${up ? 'Up' : 'Down'} ${stair ? called(stair, true) : 'the stair'}: ${floors(Math.abs(togo))}, to the ${floorName(segment.out)}.${spiral ? ` The steps begin ${spiral.begin}, and wind ${up ? 'up' : 'down'} to the ${spiral.winds}.` : ''}`, mood: 'climb' };
}

/** More, for a player who hesitates: what to look for beyond the way out, and where it leads after. */
function more(guide: Guide, segments: readonly Segment[], at: number, help: number): string {
  if (help <= 0) return '';
  const next = guide.names.get(segments[at + 1]?.room ?? '');
  const after = guide.names.get(segments[at + 2]?.room ?? '');
  const parts: string[] = [];
  // What to look for, unless the name says it already, or it is a stair, which the line names.
  if (next?.landmark && next.isNotable && !next.name.includes(next.landmark.replace(/^the /, '')) && !STAIRS.has(next.kind) && next.kind !== 'courtyard') parts.push(`The one with ${next.landmark}.`);
  // Only what is worth naming: "a room" tells nobody anything.
  if (help > 1 && after?.isNotable) parts.push(`After it, ${called(after, true)}.`);
  return parts.length ? ` ${parts.join(' ')}` : '';
}

/** The line for where the player is now on a way. */
export function lineFor(guide: Guide, state: Pick<Guiding, 'segments' | 'at' | 'facing' | 'cameFrom' | 'isWrong' | 'still' | 'visits'> & { tried?: string }, spot: Spot, act: string): { words: string; mood: Mood } {
  const { segments, at } = state;
  const segment = segments[at];
  if (at === segments.length - 1) return { words: `${capital(called(guide.names.get(segment.room)!))}: ${act}.`, mood: 'arrived' };
  const help = Math.max(state.still >= HESITANT[1] ? 2 : state.still >= HESITANT[0] ? 1 : 0, (state.visits[segment.room] ?? 0) > 1 ? 1 : 0);
  const next = segments[at + 1];
  // On a stair that climbs: up or down until the floor to leave by.
  const climbing = isStair(guide.names, segment.room) && segment.out !== segment.floor;
  // On a stair: which floor the player is nearest, and whether they stand at the landing of the floor to leave by.
  const level = spot.height === undefined ? spot.floor : Math.round(spot.height / 2) + 1;
  const isLanded = spot.height === undefined ? spot.floor === segment.out : Math.abs(spot.height - (segment.out - 1) * 2) < 0.4;
  if (climbing && !isLanded) return stairWords(guide, segment, level, segment.floor, spot, state.facing);
  const out = wayOut(guide, { room: segment.room, floor: climbing ? segment.out : spot.floor }, spot, state.facing, next.room, next.room === state.cameFrom ? undefined : segment.door, state.cameFrom, state.tried);
  // By a passage: what to do, and which side it is on, whatever doors there are.
  if (segment.by) return { words: `${climbing ? `This is our floor, the ${floorName(segment.out)}. ` : ''}${along(guide, segment.by.passage, segment.door!, spot, state.facing)}, ${into(guide, next.room)}.`, mood: 'go' };
  const offHere = climbing ? `This is our floor, the ${floorName(segment.out)}. ` : '';
  const wrong = state.isWrong && next.room === state.cameFrom ? 'That’s not the plan. ' : '';
  if (segment.within) return { words: `${wrong}${along(guide, segment.within.passage, segment.within.at, spot, state.facing)}. Then: ${out.words[0].toLowerCase()}${out.words.slice(1)}`, mood: wrong ? 'wrong' : 'go' };
  // To a stair that climbs: how far, said before it is taken.
  // Down the climbing tower there is one door out, on to the wall-walk.
  const tower = guide.storeys.plan.climbingTower;
  const isTowersWay = tower !== undefined && next.room === tower.stair && next.out === tower.entry && next.out < next.floor;
  const climb = isStair(guide.names, next.room) && next.out !== next.floor ? `: ${next.out > next.floor ? 'up' : 'down'} ${floors(Math.abs(next.out - next.floor))}, to the ${floorName(next.out)}${isTowersWay ? ', then along the wall' : ''}.` : '';
  const told = climb ? out.words.replace(/\.$/, out.words.includes(':') ? climb.replace(/^:/, ',') : climb) : out.words;
  // The turn just inside, if the line stays short enough to take in at a glance.
  const inside = justInside(guide, segments, at, spot);
  const said = `${offHere}${told}${inside}`.length < LONGEST ? told + inside : told;
  return { words: `${wrong}${offHere}${said}${more(guide, segments, at, help)}`, mood: wrong ? 'wrong' : 'go' };
}

/** What is done at a passage, and which side its near end is on: "We balance along the beam ahead on the left". */
function along({ storeys }: Guide, passage: string, at: { x: number; y: number }, spot: Spot, facing: number): string {
  const { kind, called: own, past } = storeys.plan.passages!.find(({ id }) => id === passage)!;
  const angle = bearing(spot, facing, at);
  const slant = sideOf(angle) !== 'straight' && Math.abs(angle) < HALF_LEFT ? 'ahead ' : '';
  // Round a barred door: what is to be seen there is the window.
  if (past) return `The far door is barred. Out by the window ${slant}${sideWords(angle)}, and along the ledge`;
  return `We ${GONE_ALONG[kind]} ${own} ${slant}${sideWords(angle)}`;
}

/**
 * The way out after the next, when it is only a step or two inside the next room: said now, so that the player does not
 * walk on past it. "Then just inside, on the right, into a corridor."
 */
function justInside(guide: Guide, segments: readonly Segment[], at: number, spot: { x: number; y: number }): string {
  const [next, after] = [segments[at + 1], segments[at + 2]];
  const door = segments[at].door;
  if (!next?.door || !after || !door || isStair(guide.names, next.room) || isStair(guide.names, after.room)) return '';
  if (Math.hypot(next.door.x - door.x, next.door.y - door.y) > JUST_INSIDE) return '';
  // As they will face, coming through the door from where they stand.
  const facing = yawAlong(door.x - spot.x, door.y - spot.y);
  const side = sideOf(bearing(door, facing, next.door));
  // Straight on needs no saying: only a turn is walked past.
  if (side === 'straight') return '';
  const where = { straight: 'straight on', left: 'on the left', right: 'on the right', behind: 'back the other way' }[side];
  return ` Then just inside, ${where}, ${intoFrom(guide, { room: next.room, floor: next.out }, after.room, next.door)}.`;
}

/** The way from where the player stands to where the beat's way ends, room by room. */
function wayFrom(guide: Guide, spot: Spot, end: number): Segment[] | undefined {
  const { graph } = guide;
  const own = graph.room.flatMap((id, k) => (id === spot.room && graph.floor[k] === spot.floor && graph.next[k].length ? [k] : []));
  const anyFloor = own.length ? own : graph.room.flatMap((id, k) => (id === spot.room && graph.next[k].length ? [k] : []));
  // The nearest that there is a way from: a table or a bed can cut one off, that a player is right beside.
  for (const from of anyFloor.sort((a, b) => Math.hypot(graph.x[a] - spot.x, graph.y[a] - spot.y) - Math.hypot(graph.x[b] - spot.x, graph.y[b] - spot.y))) {
    const route = (guide.onward ?? ((at) => routeTo(graph, at, [end])))(from);
    if (route) return segmentsOf(graph, route);
  }
  return undefined;
}

/**
 * The guide a moment later, `seconds` on, for beat `beat` (its way `route`, and what to do at its place `act`), the player
 * being at `spot`. Gives the cues for sounds, as well.
 */
export function guideOn(guide: Guide, state: Guiding | undefined, beat: number, route: PlanRoute, act: string, spot: Spot, seconds: number): { state: Guiding; cues: Cue[] } {
  const cues: Cue[] = [];
  const own = state?.beat === beat ? undefined : segmentsOf(guide.graph, route);
  // Begun, or begun again after a minigame, from where they stand, which need not be where the way begins.
  const begun = own && spot.room !== undefined && own[0] && own[0].room !== spot.room ? wayFrom(guide, spot, route.path.at(-1)!) ?? own.slice(Math.max(0, own.findIndex(({ room }) => room === spot.room))) : own;
  let now: Guiding = !begun ? state! : {
    beat, segments: begun, at: 0, room: spot.room, facing: spot.yaw, last: { x: spot.x, y: spot.y },
    still: 0, visits: spot.room ? { [spot.room]: 1 } : {}, isWrong: false, words: '', mood: 'go',
  };
  const moved = Math.hypot(spot.x - now.last.x, spot.y - now.last.y);
  // Moving: by speed, for a slow phone's pictures are far apart. Held still (no time passing), by any step at all.
  const isMoving = seconds > 0 ? moved / seconds > MOVING : moved > 0.01;
  let { facing, still } = now;
  if (isMoving) {
    // Turned about while walking: left and right go by the way they now face.
    if (Math.abs(Math.atan2(Math.sin(spot.yaw - facing), Math.cos(spot.yaw - facing))) > 2) facing = spot.yaw;
    still = 0;
  } else {
    still += seconds;
    // Standing, and perhaps turning on the spot: as they face now.
    facing = spot.yaw;
  }
  now = { ...now, facing, still, last: { x: spot.x, y: spot.y }, ticked: now.ticked && now.ticked.left > seconds ? { ...now.ticked, left: now.ticked.left - seconds } : undefined };

  if (spot.room !== undefined && spot.room !== now.room) {
    const before = now.room;
    const visits = { ...now.visits, [spot.room]: (now.visits[spot.room] ?? 0) + 1 };
    // Coming in: left and right as they walk in.
    const walked = yawAlong(spot.x - (state?.last.x ?? spot.x), spot.y - (state?.last.y ?? spot.y));
    const entering = { ...now, room: spot.room, cameFrom: before, visits, still: 0, facing: isMoving ? walked : spot.yaw };
    const ahead = now.segments.findIndex((segment, i) => i > now.at && segment.room === spot.room);
    if (ahead >= 0) {
      // Ticked: where they went, which they saw, whatever the line last said as they turned.
      now = { ...entering, at: ahead, isWrong: false, tried: undefined, ticked: { words: `${capital(before ? intoFrom(guide, { room: before, floor: now.segments[ahead - 1].out }, spot.room, now.segments[ahead - 1].door) : into(guide, spot.room))}.`, left: TICKED } };
      cues.push(ahead === now.segments.length - 1 ? 'arrived' : 'right');
    } else if (now.segments[now.at].room !== spot.room) {
      // Off the way: found again from here. Most often that is back the way they came, and the line says so.
      // If the graph has no way from here (furniture can cut a part of it off that a player can still walk out of), back
      // into the room they came from, and on along the way from there.
      const onward = before ? now.segments.slice(Math.max(0, now.segments.findIndex(({ room }) => room === before))) : now.segments;
      const back: Segment[] = [{ room: spot.room, floor: spot.floor, out: spot.floor }, ...(onward[0]?.room === before ? onward : [{ room: before!, floor: spot.floor, out: spot.floor }, ...onward])];
      const segments = wayFrom(guide, spot, route.path.at(-1)!) ?? (before ? back : now.segments);
      const isBack = segments[1]?.room === before;
      now = { ...entering, segments, at: 0, isWrong: isBack, tried: isBack ? spot.room : now.tried };
      if (isBack) cues.push('wrong');
    } else now = entering;
  }
  const line = lineFor(guide, now, spot, act);
  if (line.mood === 'wrong' && now.mood !== 'wrong' && !cues.includes('wrong')) cues.push('wrong');
  return { state: { ...now, words: line.words, mood: line.mood }, cues };
}

/** The middle of a room's cells, in plan. */
function middleOf(storeys: Storeys, room: string): { x: number; y: number } | undefined {
  const own = storeys.plan.rooms.find(({ id }) => id === room);
  if (!own?.cells.length) return undefined;
  const centres = own.cells.map((cell) => storeys.cells.get(cell)!.centre);
  return { x: centres.reduce((sum, [x]) => sum + x, 0) / centres.length, y: centres.reduce((sum, [, y]) => sum + y, 0) / centres.length };
}

/** Of some ways out, the one at a door, or the first if no door is known. */
function nearestTo(exits: readonly Exit[], door: { x: number; y: number } | undefined): Exit {
  return door ? [...exits].sort((a, b) => Math.hypot(a.x - door.x, a.y - door.y) - Math.hypot(b.x - door.x, b.y - door.y))[0] : exits[0];
}

/** A room of a way with other ways out, as the player comes into it: the way out to take, and whether the words can tell it plainly. */
export interface Turning { room: string; floor: number; next: string; /** That way out. */ way: Exit; cameFrom?: string; spot: Spot; isPlain: boolean }

/**
 * The turnings of a way: each of its rooms that has more than one way on. One is told plainly if the side it is on and
 * the room beyond tell it from all the rest, with no counting, no "nearer" or "farther", and no bend before it is in sight.
 */
export function turningsOf(guide: Guide, route: PlanRoute): Turning[] {
  const segments = segmentsOf(guide.graph, route);
  return standsAlong(guide, route).slice(0, -1).flatMap(({ spot, facing }, i): Turning[] => {
    const [segment, next, before] = [segments[i], segments[i + 1], segments[i - 1]];
    const others = exitsOf(guide.storeys, segment.room, segment.out, guide.graph).filter(({ to }) => to !== next.room && to !== before?.room);
    const toNext = exitsOf(guide.storeys, segment.room, segment.out, guide.graph).filter(({ to }) => to === next.room);
    if (!others.length || !toNext.length) return [];
    const { isPlain } = wayOut(guide, { room: segment.room, floor: segment.out }, spot, facing, next.room, segment.door, before?.room);
    return [{ room: segment.room, floor: segment.out, next: next.room, way: nearestTo(toNext, segment.door), ...(before ? { cameFrom: before.room } : {}), spot, isPlain }];
  });
}

/** Where the player stands in each room of a way as they come into it, and the way they are walking then. */
function standsAlong(guide: Guide, route: PlanRoute): { spot: Spot; facing: number }[] {
  const { graph } = guide;
  const segments = segmentsOf(graph, route);
  let at = { x: graph.x[route.path[0]], y: graph.y[route.path[0]] };
  const firstStep = route.path[1] ?? route.path[0];
  let facing = yawAlong(graph.x[firstStep] - at.x, graph.y[firstStep] - at.y);
  return segments.map((segment, i) => {
    const stand = { spot: { room: segment.room, floor: segment.out, ...at, yaw: facing }, facing };
    // Through the door into the next room, facing into it: towards its middle.
    if (segment.door && segments[i + 1]) {
      at = segment.by?.out ?? segment.door;
      const middle = middleOf(guide.storeys, segments[i + 1].room);
      if (middle) facing = yawAlong(middle.x - at.x, middle.y - at.y);
    }
    return stand;
  });
}

/**
 * The lines a player who follows them is given along a way, room by room, as they come into each facing the way they
 * walk: for the timeline page and the checks. Each is the room it sends them to, and its words.
 */
export function linesAlong(guide: Guide, route: PlanRoute, act: string): { room: string; words: string; isOne: boolean }[] {
  const segments = segmentsOf(guide.graph, route);
  return standsAlong(guide, route).map(({ spot, facing }, i) => {
    const segment = segments[i];
    const { words } = lineFor(guide, { segments, at: i, facing, cameFrom: segments[i - 1]?.room, isWrong: false, still: 0, visits: {} }, spot, act);
    if (i === segments.length - 1) return { room: segment.room, words, isOne: true };
    // On a stair, what is said once on the floor to leave by: its climb was said before it.
    const { isOne } = wayOut(guide, { room: segment.room, floor: segment.out }, spot, facing, segments[i + 1].room, segment.door);
    return { room: segments[i + 1].room, words, isOne };
  });
}

/**
 * Tells the page's sounds (#103) of a moment worth one: `heist-cue` on the window, its detail the cue: 'right' for a step
 * done, 'wrong' for a wrong turn, 'arrived' for a beat's place reached.
 */
export const cue = (kind: Cue) => globalThis.dispatchEvent?.(new CustomEvent('heist-cue', { detail: kind }));
