// The way to a beat's place, told as the plan (Ed, 2026-12-27: "it was in the plan all along"), by one who can see where the
// player is ("I don't know even when I'm on the right track"): no orders, and nobody spoken to. The brief is on issue #94.
// One line for the room the player is in: which way out, as they face ("the door on the left, into the guard room"), how
// many floors a stair has still to go, and, the moment they go wrong, that they have and how to put it right. Each step
// done is ticked; help grows when they hesitate. Still no arrows, markers, distances or maps. Plain data: the page asks it
// each picture.
import type { Storeys } from '../castle/storeys';
import { isRoom } from '../castle/storeys';
import { withStoodOn, type NavGraph } from '../guards/navigation';
import type { PlanRoute } from './plan';
import { called, floorName, type Mark, type NamedRoom } from './places';
import { routeTo } from './route';
import { GONE_ALONG } from './ways';
import { clamp } from '../sums';

/** One room of a way: the floor it is entered and left on, and the door it is left by, in plan. */
export interface Segment { room: string; floor: number; out: number; door?: { x: number; y: number }; /** The passage it is left by, if by no door, and where that comes out; and one that is gone along within it, and where that begins. */ by?: { passage: string; out: { x: number; y: number } }; within?: { passage: string; at: { x: number; y: number } }; /** They went into it by mistake, and the way was found again from there. */ readonly isStray?: true }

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
  /** A room that they are to come to first, as for a key that is to be brought on: the beat's own place is not come to before it, though they walk back into it. */
  first?: string;
  /** The way on from a place to where the beat ends, for one that has to go by somewhere: else the shortest (goingOn.ts). */
  onward?: (from: number, graph?: NavGraph) => PlanRoute | undefined;
  /** The door that whoever is played came into this room by, before a minigame there: the way on is told from it again. */
  cameIn?: { readonly room: string; readonly door: { readonly x: number; readonly y: number } };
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

/**
 * What a side is told from: where one is, and the way one faces. It stays as it is while they turn and walk, and is taken anew
 * once they have turned and rest (`rested`): told from each picture, three players had 4.5 to 5 lines in every room (#366);
 * told from the door they had come in by, it was no use to seven of seven once they had turned round twice (#414).
 */
export interface From {
  readonly x: number;
  readonly y: number;
  readonly facing: number;
  /** The door they came in by, if by one: that is not the way on. */
  readonly door?: { readonly x: number; readonly y: number };
  /** Off the steps of a stair, on the landing to leave by. */
  readonly isOff?: true;
}

export interface Guiding {
  readonly beat: number;
  /** The way from where the player was put on it to the beat's place, room by room. */
  readonly segments: readonly Segment[];
  /** The segment the player is in. */
  readonly at: number;
  /** The room they were last in, and the one before it. */
  readonly room?: string;
  readonly cameFrom?: string;
  /** What the words' left and right are told from: it stays as it is for as long as they are in the room, whichever way they turn. */
  readonly from: From;
  /** The floor they are counted on, on a stair: past half way to the next by some way, or not yet (`levelAt`). */
  readonly level?: number;
  /** Where they were last seen, to tell whether they move. */
  readonly last: { x: number; y: number; yaw?: number };
  /** Seconds since they last turned. */
  readonly steady?: number;
  /** Seconds stood still in this room; times each room has been entered on this beat. */
  readonly still: number;
  /** The longest they have stood in this room: what that had said more of stays said. */
  readonly stood?: number;
  readonly visits: Readonly<Record<string, number>>;
  /** The way as it was told, and at which step. */
  readonly wayOf?: { readonly step: string; readonly way: string };
  /** Gone wrong: the way was found again from where they went. */
  readonly isWrong: boolean;
  /** The room they went into by mistake, if they did: its way out is not offered again without saying so. */
  readonly tried?: string;
  /** The step just done, shown ticked for a moment. */
  readonly ticked?: { words: string; left: number };
  readonly words: string;
  readonly mood: Mood;
  /** For the screen: the way itself, word for word whichever way they turn, and under it, its side from where they are and face now. */
  readonly way?: string;
  readonly side?: string;
}

const STAIRS: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell']);
const isStair = (names: ReadonlyMap<string, NamedRoom>, room: string) => STAIRS.has(names.get(room)?.kind ?? '');
/** How long a step done stays ticked, in seconds. */
const TICKED = 2.5;
/** Seconds stood still before the line says more, and more again. */
const HESITANT = [4, 10];
/** The longest a line is made by adding to it, in letters: a glance on a phone held sideways. */
const LONGEST = 110;
/** Another way out is nearer by so much at least, in grid units, to be told of. */
const NEARER = 0.5;
/** Nobody tells left from right of two ways out so near to one line, in radians. */
const IN_LINE = 0.05;
/** Of a way out that is straight on and round a corner: `wayOut` begins its line with that. */
const ONWARDS = ' straight on, round the corner';
/** Within this, in grid units, of the door into a room, its way out is just inside. */
const JUST_INSIDE = 2.5;
/** Within this, in grid units, of where one came in is the door one came in by. */
const BESIDE_DOOR = 0.8;
/** Within this, in grid units, a thing stands beside a way out; and within this of another, a thing like it would do for that one. */
const BESIDE = 2;
const NEAR_ANOTHER = 3;
/** Two whose distances differ by less are as far off as each other. */
const AS_FAR = 0.5;
/** So little farther in than the door one comes in by, a way out is in the same wall. */
const SAME_WALL = 0.25;
/** So far through a wrong way out it is no wrong turn yet, in grid units: a metre and a half. */
const THRESHOLD = 0.75;
/** A sign's mark is at the way out it hangs by: within this, in grid units, it is the same way out. */
const SAME = 0.1;
/** Something in the next room this near its door, in grid units, is seen through it. */
const IN_SIGHT = 5;
/** Seen within about 27° of its own wall, a way out is edge-on: the sine of that. */
const EDGE_ON = 0.45;
/** How far from a spiral stair's middle its first steps are walked, in grid units; and how far up or down them the player is on them. */
const FIRST_STEPS = 0.8;
const ON_STEPS = 0.12;
/** Faster than this, in grid units a second, the player is walking: the walking pace is about 0.7. */
const MOVING = 0.15;
/** So much of a floor away from one, they are on the next. */
const PAST_HALF = 0.7;
/** Within so many radians of straight ahead is straight on; beyond so many, behind. */
const STRAIGHT = 0.5;
/** The picture reaches so far to each side of the way one faces, on a phone held sideways. */
const IN_PICTURE = 0.9;
const BEHIND = 2.5;
/** And one by a shield from here on, for that has no side said: 115 degrees. */
const SIGN_BEHIND = 2;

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

/** The yaw that faces along a step in plan. */
export const yawAlong = (dx: number, dy: number): number => Math.atan2(-dx, dy);

type Side = 'straight' | 'left' | 'right' | 'behind';
export const sideOf = (angle: number): Side => (Math.abs(angle) <= STRAIGHT ? 'straight' : Math.abs(angle) >= BEHIND ? 'behind' : angle > 0 ? 'left' : 'right');
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const floors = (n: number) => `${NUMBERS[n] ?? n} floor${n === 1 ? '' : 's'}`;
const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** What the passage along the rope between two windows is called (src/castle/ropeway.ts). */
const ROPE = 'our rope';

/** A doorway walled up until the dog breaks it (docs/WAYS.md, *The weak wall*), and what is left of the wall after: nobody takes it for an arch, or an arch for it. */
const LOOSE = 'doorway of loose stones';

/** What a way into a room is called: a stair, or by what is seen there: a door, an iron gate, or an arch, which is all that a doorway with nothing hung in it is. */
function noun(exit: Exit, beyond: NamedRoom | undefined, floor: number, marks?: readonly Mark[]): string {
  if (beyond && STAIRS.has(beyond.kind)) return 'stair';
  if (exit.kind === 'doorway' && marks?.some((mark) => mark.isWalledUp && mark.to === exit.to && mark.floor === floor && Math.hypot(mark.x - exit.x, mark.y - exit.y) < SAME)) return LOOSE;
  if (exit.kind === 'doorway') return marks ? marks.filter((mark) => mark.hangs && mark.to === exit.to && mark.floor === floor && Math.hypot(mark.x - exit.x, mark.y - exit.y) < 2.5).sort((a, b) => Math.hypot(a.x - exit.x, a.y - exit.y) - Math.hypot(b.x - exit.x, b.y - exit.y))[0]?.hangs ?? 'arch' : 'door';
  return exit.kind === 'arcade' ? 'arch' : 'way through';
}

/**
 * "into the guard room", "out into the court", "onto the walk along the wall"; or "into a room with a bed", by something that
 * is in sight from the door on the way in. Empty where all there is to call it by would do for a room next to it as well, one of
 * the `others`: "a room with a torch" sent players into the wrong one.
 */
function into(guide: Guide, room: string, others: readonly string[] = [], door?: { x: number; y: number; floor: number }): string {
  const beyond = guide.names.get(room);
  if (!beyond) return `into ${room}`;
  // "A corridor with the long rug" is no telling from "a room with a long rug": by the thing, and not by what the thing is in.
  const thingIn = (words: string) => words.replace(/^.*? (?:with|of) (?:an? |the )?/, '');
  const ofOthers = new Set(others.flatMap((other) => { const own = other === room ? undefined : guide.names.get(other); return own ? [called(own, true), ...own.sights.map(({ words }) => words)].map(thingIn) : []; }));
  const isSeen = (at: readonly { x: number; y: number }[]) => !door || !at.length || at.some((one) => Math.hypot(one.x - door.x, one.y - door.y) < IN_SIGHT && canSee(guide.storeys, room, door.floor, door, one));
  const own = beyond.sights.filter(({ words, isCommon }) => !isCommon && !ofOthers.has(thingIn(words)));
  const name = beyond.sights.length ? own.find(({ at }) => isSeen(at))?.words : ofOthers.has(thingIn(called(beyond, true))) ? undefined : called(beyond, true);
  const verb = beyond.kind === 'courtyard' ? 'out into' : beyond.kind === 'bridge' || beyond.kind === 'wallWalk' ? 'onto' : 'into';
  return name ? `${verb} ${name}` : '';
}

/** `into`, for a way out of a room, by the door it is taken through. The same words before the step and when it is ticked. */
function intoFrom(guide: Guide, here: { room: string; floor: number }, to: string, door?: { x: number; y: number }): string {
  const exits = exitsOf(guide.storeys, here.room, here.floor, guide.graph);
  const toNext = exits.filter((exit) => exit.to === to);
  return into(guide, to, [here.room, ...exits.map((exit) => exit.to)], toNext.length ? { ...nearestTo(toNext, door), floor: here.floor } : undefined);
}
/** The same after a comma, if there is anything to say. */
const after = (words: string) => (words ? `, ${words}` : '');

/** A side from there: "straight ahead", "ahead on the left" while it is in the picture, "on the left" where one has to turn, "behind us". */
export function sideFrom(from: From, to: { x: number; y: number }): string {
  const off = bearing(from, from.facing, to);
  return onSide(sideOf(off), Math.abs(off) < IN_PICTURE);
}

const onSide = (side: ReturnType<typeof sideOf>, isInPicture = false): string => (side === 'behind' ? 'behind us' : side === 'straight' ? 'straight ahead' : `${isInPicture ? 'ahead ' : ''}on the ${side}`);

/** Each of those there is, for whoever records them. */
export const everySide = (): string[] => (['straight', 'left', 'right', 'behind'] as const).flatMap((side) => [...new Set([onSide(side), onSide(side, true)])]);

/** What is told from a door one comes in by, facing straight in: square to its wall. */
export function comingIn({ graph, storeys }: Pick<Guide, 'graph' | 'storeys'>, room: string, floor: number, door: { x: number; y: number }): From {
  const isOwn = (cell: string) => { const own = storeys.at(floor, cell); return isRoom(own) && own.id === room; };
  const middle = ({ edge: [[x1, y1], [x2, y2]] }: { edge: readonly [readonly [number, number], readonly [number, number]] }) => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 });
  const away = (one: { x: number; y: number }) => Math.hypot(one.x - door.x, one.y - door.y);
  const opening = storeys.plan.openings.filter((one) => one.floor === floor && one.between.filter(isOwn).length === 1).sort((a, b) => away(middle(a)) - away(middle(b)))[0];
  if (opening && away(middle(opening)) < BESIDE_DOOR) {
    const [[x1, y1], [x2, y2]] = opening.edge;
    const [cx, cy] = storeys.cells.get(opening.between.find(isOwn)!)!.centre;
    const [nx, ny] = [y2 - y1, x1 - x2];
    const inward = nx * (cx - middle(opening).x) + ny * (cy - middle(opening).y) > 0 ? 1 : -1;
    return { x: door.x, y: door.y, door: { x: door.x, y: door.y }, facing: yawAlong(nx * inward, ny * inward) };
  }
  let way = -1;
  for (let id = 0; id < graph.x.length; id++) {
    if (graph.floor[id] !== floor || graph.room[id] || !graph.next[id].some((next) => graph.room[next] === room)) continue;
    if (way < 0 || Math.hypot(graph.x[id] - door.x, graph.y[id] - door.y) < Math.hypot(graph.x[way] - door.x, graph.y[way] - door.y)) way = id;
  }
  const inside = way < 0 ? undefined : graph.next[way].filter((next) => graph.room[next] === room).sort((a, b) => Math.hypot(graph.x[a] - door.x, graph.y[a] - door.y) - Math.hypot(graph.x[b] - door.x, graph.y[b] - door.y))[0];
  return { x: door.x, y: door.y, door: { x: door.x, y: door.y }, facing: inside === undefined ? 0 : yawAlong(graph.x[inside] - graph.x[way], graph.y[inside] - graph.y[way]) };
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

/** The walk to a way out that cannot be seen from a place: the farthest point on the way that can. */
interface Bend { first: { x: number; y: number } }
/** For each castle, the bends found, by the places they are between: a phone asks each picture. */
const known = new WeakMap<NavGraph, Map<string, Bend | null>>();

/**
 * How the walk inside a room to a way out goes, when the way out cannot be seen in a straight line (round a corner, or
 * past bars that can be seen through): the graph's way through the room, from the place nearest the player, to the
 * farthest point of it in sight.
 */
export function bendTo(guide: Guide, here: { room: string; floor: number }, spot: { x: number; y: number }, door: { x: number; y: number }): Bend | undefined {
  const { graph, storeys } = guide;
  if (canSee(storeys, here.room, here.floor, spot, door)) return undefined;
  const bends = known.get(graph) ?? new Map<string, Bend | null>();
  known.set(graph, bends);
  const inRoom = (id: number) => graph.kind[id] !== 'passage' && graph.floor[id] === here.floor && (graph.room[id] === here.room || graph.room[id] === '');
  let from = -1;
  let end = -1;
  for (let id = 0; id < graph.x.length; id++) {
    if (!inRoom(id)) continue;
    if (graph.room[id] === here.room && graph.kind[id] === 'cell' && (from < 0 || Math.hypot(graph.x[id] - spot.x, graph.y[id] - spot.y) < Math.hypot(graph.x[from] - spot.x, graph.y[from] - spot.y))) from = id;
    if (graph.room[id] === '' && (end < 0 || Math.hypot(graph.x[id] - door.x, graph.y[id] - door.y) < Math.hypot(graph.x[end] - door.x, graph.y[end] - door.y))) end = id;
  }
  if (from < 0 || end < 0) return undefined;
  const key = `${from} ${end} ${spot.x.toFixed(2)} ${spot.y.toFixed(2)}`;
  if (bends.has(key)) return bends.get(key) ?? undefined;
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
    const origin = spot;
    // The farthest point of the way that can be seen from where they are.
    let k = 0;
    for (let i = 1; i < points.length; i++) if (canSee(storeys, here.room, here.floor, origin, points[i])) k = i;
    if (k < points.length - 1) found = { first: points[k] };
  }
  if (bends.size > 500) bends.clear();
  bends.set(key, found);
  return found ?? undefined;
}

/**
 * A way out straight ahead, but in a wall to one side, seen so nearly edge-on that there is no telling it from the wall:
 * which side that is. Six strangers of six looked straight ahead for a stair whose door was round the tower's corner (#357).
 */
export function sideOfEdgeOn(storeys: Storeys, here: { room: string; floor: number }, spot: { x: number; y: number }, facing: number, exit: Exit): 'left' | 'right' | undefined {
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

/** In words, whole; and apart, the way itself, which stays word for word whichever way one turns, and its side from where one is and faces. */
export interface WayOut { words: string; isOne: boolean; isPlain: boolean; way?: string; side?: string }

/**
 * Which way out of a room leads to `next`, in words that are right wherever in the room one stands and however one turns. By
 * the first of these that tells it from all the rest: the sign that hangs by it; that there is no other; what it is (*the
 * arch*); a thing beside it (*the door by the fire*); or its side, told from where one is and faces (`From`), and which
 * there (*the second door on the left*), the nearest first. `isPlain` where it takes no side: two strangers of two could do nothing with "as we come in" once they had turned round, and named the shields as the best directions there are (#462), so the rest get signs (signs.ts).
 */
export function wayOut(guide: Guide, here: { room: string; floor: number }, from: From, next: string, door: { x: number; y: number } | undefined, cameFrom?: string, tried?: string): WayOut {
  const { storeys, names } = guide;
  const exits = exitsOf(storeys, here.room, here.floor, guide.graph);
  const toNext = exits.filter(({ to }) => to === next);
  const beyond = names.get(next);
  const inside = intoFrom(guide, here, next, door);
  if (!toNext.length) return { words: `${capital(inside || 'on to the next room')}.`, isOne: false, isPlain: false };
  const exit = nearestTo(toNext, door);
  const marks = guide.marks?.get(here.room) ?? [];
  const nounOf = (one: Exit) => noun(one, names.get(one.to), here.floor, guide.marks && marks);
  const kind = nounOf(exit);
  // Back the way they came: said so, which is what they will know it by.
  if (next === cameFrom && toNext.length === 1) {
    const side = sideFrom(from, bendTo(guide, here, from, door && Math.hypot(door.x - exit.x, door.y - exit.y) < 2.5 ? door : exit)?.first ?? exit);
    if (kind === 'stair') return { words: 'Back to the same stair.', isOne: true, isPlain: true, side };
    return { words: beyond?.kind === 'courtyard' ? `Back ${inside || 'out'}.` : `Back through the same ${kind}${after(inside)}.`, isOne: true, isPlain: true, side };
  }
  const nameOf = (one: Exit) => { const own = nounOf(one); return own === 'stair' ? names.get(one.to)!.short : own; };
  const what = nameOf(exit);
  /** The one they came in by, which is not to be taken for it. */
  const nearest = from.door && nearestTo(exits, from.door);
  const entry = nearest && nearest !== exit && Math.hypot(nearest.x - from.door!.x, nearest.y - from.door!.y) < BESIDE_DOOR ? nearest : undefined;
  // With the doors that lead nowhere, which nobody can tell from the rest until they have tried them.
  const blind = marks.filter(({ isNoWay, floor }) => isNoWay && floor === here.floor).map(({ x, y }): Exit => ({ to: '', x, y, kind: 'doorway' }));
  const others = [...exits, ...blind].filter((one) => one !== exit && one !== entry);
  // A stair is known for one, and loose stones. But nobody takes "the door" for a word against "the arch" beside it: all other ways out are alike.
  const isKnown = (one: Exit) => one.to !== '' && (nounOf(one) === 'stair' || nounOf(one) === LOOSE);
  const alike = others.filter((one) => (isKnown(exit) ? isKnown(one) && nameOf(one) === what : !isKnown(one)));
  /** One in a side wall, seen edge-on from there, is on that side and not straight ahead. */
  const sideAt = (one: { x: number; y: number }) => {
    const side = sideOf(bearing(from, from.facing, one));
    const way = side === 'straight' ? exits.find((other) => other === one) : undefined;
    return (way && sideOfEdgeOn(storeys, here, from, from.facing, way)) ?? side;
  };
  // The opening the way goes through, where a way out has several close together.
  const through = door && Math.hypot(door.x - exit.x, door.y - exit.y) < 2.5 ? door : exit;
  const bend = bendTo(guide, here, from, through);
  const notTried = tried && exits.some((one) => one.to === tried && one !== exit && nameOf(one) === what) ? 'Not the one we tried: ' : '';
  const onward = (own: string) => (kind === 'stair' ? '' : after(own === 'way out' ? inside.replace(/^out /, '') : inside));
  /** The way itself, with neither which there nor on what side: the line under it says those, as they turn. */
  const lasting = (which: string, by: string, own: string): string => {
    const beside = by.match(/^ by .*?(?= straight ahead| ahead on | on the (?:left|right)| behind us|,|$)/)?.[0] ?? '';
    return `${notTried}${notTried ? 'the' : 'The'} ${/only/.test(which) ? which : ''}${own}${beside}${onward(own)}.`;
  };
  const sideNow = (which: string): string => `${!which || /only|other/.test(which) ? '' : `the ${which.trim()} one, `}${where === ONWARDS ? 'straight on and round the corner' : where.trim()}`;
  const tell = (which: string, by: string, isPlain: boolean, own = what) => ({ way: lasting(which, by, own), side: sideNow(which), words: by === ONWARDS ? `${notTried}${notTried ? 'straight' : 'Straight'} on and round the corner, the ${which}${own}${onward(own)}.` : `${notTried}${notTried ? 'the' : 'The'} ${which}${own}${by}${onward(own)}.`, isOne: true, isPlain });
  const corner = bend ? ', round the corner' : '';
  const sign = marks.find((mark) => mark.isSign && mark.to === next && mark.floor === here.floor && Math.hypot(mark.x - exit.x, mark.y - exit.y) < SAME);
  // Round a corner, the side one sets off to.
  const aims = new Map([exit, ...alike].map((one) => [one, one === exit ? bend?.first ?? exit : bendTo(guide, here, from, one)?.first ?? one] as const));
  const side = sideAt(aims.get(exit)!);
  const isRound = (one: Exit) => aims.get(one) !== one && (one !== exit || bend !== undefined);
  // In the wall that one comes in by, a way out can't be seen from there: one has to look along it.
  const isAtDoor = from.door !== undefined && Math.hypot(from.x - from.door.x, from.y - from.door.y) < SAME_WALL;
  const isAlong = (one: Exit) => isAtDoor && one !== entry && !isRound(one) && Math.abs((one.x - from.x) * -Math.sin(from.facing) + (one.y - from.y) * Math.cos(from.facing)) < SAME_WALL;
  // Straight on and then round a corner, in the order that it is walked: nobody could follow "the right-hand way out straight on, then round the corner" (#414).
  const where = bend && side === 'straight' ? ONWARDS : ` ${onSide(side, Math.abs(bearing(from, from.facing, aims.get(exit)!)) < IN_PICTURE)}${corner || (isAlong(exit) ? ', along this wall' : '')}`;
  // One behind them is looked for in vain: a player had 13 s of it, before two dead ends (#414).
  const isBehind = Math.abs(bearing(from, from.facing, bend?.first ?? exit)) > SIGN_BEHIND;
  if (sign) return tell('', ` by ${sign.words}${isBehind ? ', behind us' : ''}${corner}`, true);
  const isInSight = !bend && !isAlong(exit);
  if (!alike.length) {
    // No other way to go at all: what it is called need not be told right by the player. Its side, unless it is before their eyes.
    // Nor is one off a stair's landing, where all others are the steps.
    const isSeen = side === 'straight' && isInSight || from.isOff === true;
    if (!others.length && kind === 'stair') return tell(entry && nameOf(entry) === what ? 'other ' : '', isSeen ? corner : where, true);
    if (!others.length) { return tell(entry ? 'only other ' : 'only ', isSeen ? corner : where === ONWARDS ? where : `,${where}`, isSeen, 'way out'); }
    // Seen at a glance for what it is, whichever way one has turned.
    if (what === LOOSE) return tell('', corner, true);
    return tell(entry && nameOf(entry) === what ? 'other ' : '', where, false);
  }
  // A thing beside it: seen on the way in as the way out is, right by it, and nothing like it near any other.
  const things = marks.filter((mark) => mark.words && !mark.isSign && !mark.isSmall && (mark.floor === undefined || mark.floor === here.floor));
  const far = (one: { x: number; y: number }, mark: Mark) => Math.hypot(mark.x - one.x, mark.y - one.y);
  const thing = !isInSight ? undefined : things.filter((mark) => far(exit, mark) < BESIDE && canSee(storeys, here.room, here.floor, from, mark)
    && [...others, ...(entry ? [entry] : [])].every((one) => far(one, mark) > far(exit, mark) + 0.5 && !things.some((other) => other.words === mark.words && far(one, other) < NEAR_ANOTHER))).sort((a, b) => far(exit, a) - far(exit, b))[0];
  // With its side: "the door by a tapestry" was a player's last four seconds (#414).
  if (thing) return tell('', ` by ${thing.words}${where}`, false);
  // Only with those that are in sight as it is, or round the corner as it is: nobody counts what they cannot see.
  const beside = alike.filter((one) => sideAt(aims.get(one)!) === side && isRound(one) === (bend !== undefined) && isAlong(one) === isAlong(exit));
  const awayTo = (one: Exit) => Math.hypot(one.x - from.x, one.y - from.y);
  if (!beside.length) {
    // But one nearer that is in the same picture is what is taken for it: "the arch straight ahead", 7 m off, sent a player through the one a step away beside it (#414).
    const nearer = isInSight && Math.abs(bearing(from, from.facing, exit)) < IN_PICTURE ? alike.filter((one) => !isRound(one) && Math.abs(bearing(from, from.facing, one)) < IN_PICTURE && awayTo(one) < awayTo(exit) - NEARER) : [];
    return tell(nearer.length > 1 ? 'farthest ' : nearer.length ? 'farther ' : '', where, false, nearer.every((one) => (one.to ? nameOf(one) : 'door') === what) ? what : 'way out');
  }
  // Two or three straight ahead, or as far off as each other, by hand; and else the nearest first, as one comes to them.
  // Two in one line from here, behind one corner, are neither to the left of the other: both were "the left-hand door".
  const isInLine = beside.some((one) => Math.abs(bearing(from, from.facing, aims.get(one)!) - bearing(from, from.facing, aims.get(exit)!)) < IN_LINE && Math.abs(bearing(from, from.facing, one) - bearing(from, from.facing, exit)) < IN_LINE);
  const isByHand = !isInLine && beside.length < 3 && (side === 'straight' || beside.some((one) => Math.abs(awayTo(one) - awayTo(exit)) < AS_FAR));
  const place = (one: Exit) => (isByHand ? -bearing(from, from.facing, aims.get(one)!) : awayTo(one));
  const inOrder = [exit, ...beside].sort((a, b) => place(a) - place(b) || bearing(from, from.facing, b) - bearing(from, from.facing, a));
  const nth = inOrder.indexOf(exit);
  const isLast = nth === inOrder.length - 1;
  const which = isByHand ? (nth === 0 ? 'left-hand' : isLast ? 'right-hand' : 'middle') : isLast && nth > 1 ? 'last' : ORDINALS[nth] ?? 'farthest';
  // Of a door and an arch, neither is "the second door".
  return tell(`${which} `, where, false, beside.every((one) => (one.to ? nameOf(one) : 'door') === what) ? what : 'way out');
}

/**
 * How a spiral stair goes from the landing it is got on at, told from its door: every one winds up anticlockwise from
 * its door (src/architecture/stairs.ts), so up it goes round to the left with the doors on the right, and down the other way.
 */
function spiralFrom(guide: Guide, segment: Segment, from: From): { begin: string; winds: 'left' | 'right'; door: 'left' | 'right' } | undefined {
  const room = guide.storeys.plan.rooms.find(({ id }) => id === segment.room);
  const door = room?.kind === 'stairTower' ? exitsOf(guide.storeys, room.id, segment.floor)[0] : undefined;
  if (!room || !door) return undefined;
  const isUp = segment.out > segment.floor;
  const [x, y] = guide.storeys.cells.get(room.cells[0])!.centre;
  // The first of its steps, an eighth of the way round from the door.
  const angle = Math.atan2(door.y - y, door.x - x) + (isUp ? 1 : -1) * (Math.PI / 4);
  const first = { x: x + FIRST_STEPS * Math.cos(angle), y: y + FIRST_STEPS * Math.sin(angle) };
  const begin = sideFrom(from, first);
  return { begin, winds: isUp ? 'left' : 'right', door: isUp ? 'right' : 'left' };
}

/**
 * To which floor a stair is taken, and, where that is not the goal's, which one it is on the way to: *to the fourth floor, on the way
 * to the third*. "Down one floor, to the fourth floor", with the goal on the third, read as a mistake (#534).
 */
function toFloor(out: number, goal: number): string {
  const name = floorName(goal);
  return `to the ${floorName(out)}${goal === out ? '' : `, on the way to the ${goal > 1 ? name.replace(/ floor$/, '') : name}`}`;
}

/** The words of a stair: up or down, how many floors more, and to which. */
function stairWords(guide: Guide, segment: Segment, goal: number, floor: number, entered: number, spot: Spot, from: From): { words: string; mood: Mood } {
  const stair = guide.names.get(segment.room);
  const spiral = spiralFrom(guide, segment, from);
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
  if (spiral && spot.height !== undefined && Math.abs(spot.height - (floor - 1) * 2) > ON_STEPS) return { words: `On ${up ? 'up' : 'down'}, round to the ${spiral.winds}: ${floors(Math.abs(togo))}, ${toFloor(segment.out, goal)}.`, mood: 'climb' };
  return { words: `${up ? 'Up' : 'Down'} ${stair ? called(stair, true) : 'the stair'}: ${floors(Math.abs(togo))}, ${toFloor(segment.out, goal)}.${spiral ? ` The steps begin ${spiral.begin}, and wind ${up ? 'up' : 'down'} to the ${spiral.winds}.` : ''}`, mood: 'climb' };
}

/** More, for a player who hesitates: what to look for beyond the way out, and where it leads after. */
function more(guide: Guide, segments: readonly Segment[], at: number, help: number): string {
  if (help <= 0) return '';
  const next = guide.names.get(segments[at + 1]?.room ?? '');
  const after = guide.names.get(segments[at + 2]?.room ?? '');
  const parts: string[] = [];
  // What to look for, unless the name says it already, or it is a stair, which the line names.
  // Nor where another way out leads to one like it: two arches of one room both had "the battlements".
  const { room, floor, out } = segments[at];
  const isOnlyOne = !exitsOf(guide.storeys, room, out ?? floor, guide.graph).some(({ to }) => to !== segments[at + 1]?.room && guide.names.get(to)?.landmark === next?.landmark);
  if (next?.landmark && isOnlyOne && next.isNotable && !next.name.includes(next.landmark.replace(/^the /, '')) && !STAIRS.has(next.kind) && next.kind !== 'courtyard') parts.push(`The one with ${next.landmark}.`);
  // Only what is worth naming: "a room" tells nobody anything.
  if (help > 1 && after?.isNotable) parts.push(`After it, ${called(after, true)}.`);
  return parts.length ? ` ${parts.join(' ')}` : '';
}

/**
 * The floor whose landing they are nearest; but half way up or down, where many a stair has a landing too, the last they were
 * on: there the count tipped to and fro, *one more floor* and *two floors*, while three players stood still (#419).
 */
function levelAt({ floor, height }: Spot, last?: number): number {
  if (height === undefined) return floor;
  return last !== undefined && Math.abs(height / 2 + 1 - last) < PAST_HALF ? last : Math.round(height / 2) + 1;
}

/** Whether they stand at the landing of the floor that a stair is left on. */
const isLandedOn = (segment: Segment, spot: Spot): boolean => (spot.height === undefined ? spot.floor === segment.out : Math.abs(spot.height - (segment.out - 1) * 2) < 0.4);

/** The line for where the player is now on a way. */
export function lineFor(guide: Guide, state: Pick<Guiding, 'segments' | 'at' | 'from' | 'cameFrom' | 'isWrong' | 'still' | 'stood' | 'visits' | 'level'> & { tried?: string }, spot: Spot, act: string): { words: string; mood: Mood; way?: string; more?: string; side?: string } {
  const { segments, at } = state;
  const segment = segments[at];
  if (at === segments.length - 1) return { words: `${capital(called(guide.names.get(segment.room)!))}: ${act}.`, mood: 'arrived' };
  const stood = Math.max(state.stood ?? 0, state.still);
  const help = Math.max(stood >= HESITANT[1] ? 2 : stood >= HESITANT[0] ? 1 : 0, (state.visits[segment.room] ?? 0) > 1 ? 1 : 0);
  const next = segments[at + 1];
  // On a stair that climbs: up or down until the floor to leave by.
  const climbing = isStair(guide.names, segment.room) && segment.out !== segment.floor;
  // On a stair: which floor the player is nearest, and whether they stand at the landing of the floor to leave by.
  const level = state.level ?? levelAt(spot);
  const isLanded = isLandedOn(segment, spot);
  if (climbing && !isLanded) return stairWords(guide, segment, segments.at(-1)!.out, level, segment.floor, spot, state.from);
  // Off a stair's steps, never by the door one got on to it at, which is on another floor.
  const from: From = climbing && state.from.door ? { ...state.from, door: undefined, isOff: true } : state.from;
  const out = wayOut(guide, { room: segment.room, floor: climbing ? segment.out : spot.floor }, from, next.room, next.room === state.cameFrom ? undefined : segment.door, state.cameFrom, state.tried);
  // By a passage: what to do, and which side it is on, whatever doors there are.
  if (segment.by) return { words: `${climbing ? `This is our floor, the ${floorName(segment.out)}. ` : ''}${along(guide, { room: segment.room, floor: segment.out }, segment.by.passage, segment.door!, state.from)}${after(into(guide, next.room))}.`, mood: 'go' };
  const offHere = climbing ? `This is our floor, the ${floorName(segment.out)}. ` : '';
  // Off the stair on another floor than it is for, they are told which one they are on: "up one floor, to the ground floor" made no sense to one who had just been told that they were there (#414).
  const isOtherFloor = isStair(guide.names, next.room) && next.out !== next.floor;
  const wrong = state.isWrong && next.room === state.cameFrom ? `That’s not the plan. ${isOtherFloor ? `This is the ${floorName(next.floor)}. ` : ''}` : '';
  if (segment.within) return { words: `${wrong}${along(guide, { room: segment.room, floor: segment.out }, segment.within.passage, segment.within.at, state.from)}. Then: ${out.words[0].toLowerCase()}${out.words.slice(1)}`, mood: wrong ? 'wrong' : 'go' };
  // To a stair that climbs: how far, said before it is taken.
  // Down the climbing tower there is one door out, on to the wall-walk.
  const tower = guide.storeys.plan.climbingTower;
  const isTowersWay = tower !== undefined && next.room === tower.stair && next.out === tower.entry && next.out < next.floor;
  const climb = isStair(guide.names, next.room) && next.out !== next.floor ? `: ${next.out > next.floor ? 'up' : 'down'} ${floors(Math.abs(next.out - next.floor))}, ${isTowersWay ? `to the ${floorName(next.out)}, then along the wall` : toFloor(next.out, segments.at(-1)!.out)}.` : '';
  const withClimb = (words: string) => (climb ? words.replace(/\.$/, words.includes(':') ? climb.replace(/^:/, ',') : climb) : words);
  const told = withClimb(out.words);
  // The turn just inside, if the line stays short enough to take in at a glance.
  const inside = justInside(guide, segments, at);
  const said = `${offHere}${told}${inside}`.length < LONGEST ? told + inside : told;
  // Which floor it is was said on the way up: left out where the line would be too long.
  const off = `${offHere}${said}`.length < LONGEST ? offHere : offHere.replace(/, the [^.]*\./, '.');
  const extra = more(guide, segments, at, help);
  return { words: `${wrong}${off}${said}${extra}`, mood: wrong ? 'wrong' : 'go', way: `${wrong}${off}${withClimb(out.way ?? out.words)}`, more: extra, ...(out.side && { side: out.side }) };
}

/**
 * What is done at a passage, and where its near end is: by the shield that hangs there, or on which side it is. Of one outside,
 * what one goes to first is its window, and that is told first: two players of two looked for a rope that hangs outside (#477).
 */
function along(guide: Guide, { room, floor }: { room: string; floor: number }, passage: string, at: { x: number; y: number }, from: From): string {
  const { storeys, marks } = guide;
  const flown = guide.graph.passages?.find(({ id, over }) => id === passage && over);
  if (flown) {
    const side = sideFrom(from, at);
    return `${flown.over === 'balcony' || flown.over === 'gallery' ? `Out on ${flown.called} ${side}, over the rail` : `Over ${flown.called} ${side}`}, and our bat glides down`;
  }
  const { kind, called: own, past } = storeys.plan.passages!.find(({ id }) => id === passage)!;
  const sign = marks?.get(room)?.find((mark) => mark.isSign && mark.to === passage && mark.floor === floor);
  const where = sign ? `by ${sign.words}` : sideFrom(from, at);
  if (kind === 'balanced' && (past || own === ROPE)) return `${past ? 'The far door is barred. ' : ''}Out by the open window ${where}, and along ${past ? 'the ledge' : own}`;
  return `We ${GONE_ALONG[kind]} ${own} ${where}`;
}

/**
 * The way out after the next, when it is only a step or two inside the next room: said now, so that the player does not
 * walk on past it. "Then just inside, on the right, into a corridor."
 */
function justInside(guide: Guide, segments: readonly Segment[], at: number): string {
  const [next, beyond] = [segments[at + 1], segments[at + 2]];
  const door = segments[at].door;
  if (!next?.door || !beyond || !door || isStair(guide.names, next.room) || isStair(guide.names, beyond.room)) return '';
  if (Math.hypot(next.door.x - door.x, next.door.y - door.y) > JUST_INSIDE) return '';
  // As they will come in.
  const from = comingIn(guide, next.room, next.floor, door);
  const side = sideOf(bearing(from, from.facing, next.door));
  // Straight on needs no saying: only a turn is walked past.
  if (side === 'straight') return '';
  const where = { straight: 'straight on', left: 'on the left', right: 'on the right', behind: 'back the other way' }[side];
  return ` Then just inside, ${where}${after(intoFrom(guide, { room: next.room, floor: next.out }, beyond.room, next.door))}.`;
}

/**
 * The way from where the player stands to where the beat's way ends, room by room. Where nothing leads on from there, as from
 * a court that somebody fell into, with a table on the line through its one way out: by the joins that things stand on, for
 * they walk round those.
 */
export function wayFrom(guide: Guide, spot: Spot, end: number): Segment[] | undefined {
  const over = (graph: NavGraph): Segment[] | undefined => {
    const own = graph.room.flatMap((id, k) => (id === spot.room && graph.floor[k] === spot.floor && graph.next[k].length ? [k] : []));
    const anyFloor = own.length ? own : graph.room.flatMap((id, k) => (id === spot.room && graph.next[k].length ? [k] : []));
    // The nearest that there is a way from: a table or a bed can cut one off, that a player is right beside.
    for (const from of anyFloor.sort((a, b) => Math.hypot(graph.x[a] - spot.x, graph.y[a] - spot.y) - Math.hypot(graph.x[b] - spot.x, graph.y[b] - spot.y))) {
      const route = (guide.onward ?? ((at, by = graph) => routeTo(by, at, [end])))(from, graph);
      if (route) return fromFloor(guide, segmentsOf(graph, route), spot);
    }
    return undefined;
  };
  return over(guide.graph) ?? (guide.graph.stoodOn?.length ? over(withStoodOn(guide.graph)) : undefined);
}

/**
 * A way that begins on a stair begins on the floor they are on there. A graph's places on a stair have the floor that it is left
 * on: a fox who had climbed in at a stair's window a floor over that was told "On to the next room", and no way down (#429).
 */
function fromFloor(guide: Guide, segments: Segment[], spot: Spot): Segment[] {
  const [first, ...rest] = segments;
  if (!first || first.room !== spot.room || first.by || !isStair(guide.names, first.room) || first.floor !== first.out || spot.floor === first.out) return segments;
  return [{ ...first, floor: spot.floor }, ...rest];
}

const isEdge = (graph: NavGraph, { by }: Segment): boolean => by !== undefined && graph.passages?.some(({ id, over }) => id === by.passage && over) === true;
/** The rest of a way from a room of it, if Bat has still to go over an edge by it (glides.ts): found again on foot, it would go by the stairs. */
function toEdge(graph: NavGraph, segments: readonly Segment[], { room, floor }: Spot): readonly Segment[] | undefined {
  const at = segments.findIndex((segment) => segment.room === room && (segment.floor === floor || segment.out === floor));
  return at >= 0 && segments.slice(at).some((segment) => isEdge(graph, segment)) ? segments.slice(at) : undefined;
}

/**
 * The guide a moment later, `seconds` on, for beat `beat` (its way `route`, and what to do at its place `act`), the player
 * being at `spot`. Gives the cues for sounds, as well.
 */
export function guideOn(guide: Guide, state: Guiding | undefined, beat: number, route: PlanRoute, act: string, spot: Spot, seconds: number): { state: Guiding; cues: Cue[] } {
  const cues: Cue[] = [];
  const own = state?.beat === beat ? undefined : fromFloor(guide, segmentsOf(guide.graph, route), spot);
  // Begun, or begun again after a minigame, from where they stand, which need not be where the way begins.
  const begun = own && spot.room !== undefined && own[0] && own[0].room !== spot.room ? toEdge(guide.graph, own, spot) ?? wayFrom(guide, spot, route.path.at(-1)!) ?? own.slice(Math.max(0, own.findIndex(({ room }) => room === spot.room))) : own;
  let now: Guiding = !begun ? state! : {
    beat, segments: begun, at: 0, room: spot.room, from: { x: spot.x, y: spot.y, facing: spot.yaw, ...(guide.cameIn && guide.cameIn.room === spot.room && { door: guide.cameIn.door }) }, last: { x: spot.x, y: spot.y, yaw: spot.yaw },
    still: 0, visits: spot.room ? { [spot.room]: 1 } : {}, isWrong: false, words: '', mood: 'go',
  };
  const moved = Math.hypot(spot.x - now.last.x, spot.y - now.last.y);
  // Moving: by speed, for a slow phone's pictures are far apart. Held still (no time passing), by any step at all.
  const isMoving = seconds > 0 ? moved / seconds > MOVING : moved > 0.01;
  const still = isMoving ? 0 : now.still + seconds;
  const isTurning = Math.abs(turnBy(spot.yaw, now.last.yaw ?? spot.yaw)) > (seconds > 0 ? TURNING * seconds : 0.01);
  now = { ...now, still, steady: isTurning ? 0 : (now.steady ?? 0) + seconds, stood: Math.max(now.stood ?? 0, still), level: levelAt(spot, now.level), last: { x: spot.x, y: spot.y, yaw: spot.yaw }, ticked: now.ticked && now.ticked.left > seconds ? { ...now.ticked, left: now.ticked.left - seconds } : undefined };

  // Come back to where the edge is still before them, that way is told again, and not the one that was found on foot.
  const isElsewhere = spot.room !== undefined && spot.room !== now.room;
  const again = isElsewhere && !now.segments.slice(now.at).some((segment) => isEdge(guide.graph, segment)) ? toEdge(guide.graph, segmentsOf(guide.graph, route), spot) : undefined;
  if (again) now = { ...now, segments: again, at: -1 };
  if (isElsewhere && spot.room !== undefined && (again || !isOnThreshold(guide, now, spot))) {
    const before = now.room;
    const visits = { ...now.visits, [spot.room]: (now.visits[spot.room] ?? 0) + 1 };
    // Left and right are from the door they have come in by, which is the nearest of those from the room before.
    const doors = before ? exitsOf(guide.storeys, spot.room, spot.floor, guide.graph).filter(({ to }) => to === before) : [];
    const from: From = doors.length ? comingIn(guide, spot.room, spot.floor, nearestTo(doors, spot)) : { x: spot.x, y: spot.y, facing: spot.yaw };
    const entering = { ...now, room: spot.room, cameFrom: before, visits, still: 0, stood: 0, from };
    const toCome = guide.first === undefined ? -1 : now.segments.findIndex((segment, i) => i > now.at && segment.room === guide.first);
    const ahead = now.segments.findIndex((segment, i) => i > now.at && segment.room === spot.room && (toCome < 0 || i <= toCome));
    if (ahead >= 0) {
      // Ticked: where they went, which they saw, whatever the line last said as they turned.
      now = { ...entering, at: ahead, isWrong: false, tried: undefined, ticked: { words: `${capital((before ? intoFrom(guide, { room: before, floor: now.segments[ahead - 1]?.out ?? spot.floor }, spot.room, now.segments[ahead - 1]?.door) : into(guide, spot.room)) || 'that’s the one')}.`, left: TICKED } };
      cues.push(ahead === now.segments.length - 1 ? 'arrived' : 'right');
    } else if (now.segments[now.at].room !== spot.room) {
      // Off the way: found again from here. Most often that is back the way they came, and the line says so.
      // If the graph has no way from here (furniture can cut a part of it off that a player can still walk out of), back
      // into the room they came from, and on along the way from there.
      const onward = before ? now.segments.slice(Math.max(0, now.segments.findIndex(({ room }) => room === before))) : now.segments;
      const back: Segment[] = [{ room: spot.room, floor: spot.floor, out: spot.floor }, ...(onward[0]?.room === before ? onward : [{ room: before!, floor: spot.floor, out: spot.floor }, ...onward])];
      const segments = wayFrom(guide, spot, route.path.at(-1)!) ?? (before ? back : now.segments);
      // Back in a room that the way has come through is no mistake, only a step back to look: told "That's not the plan" there,
      // of the room they had just been sent through, a player took the right one for the wrong one, four times (#536).
      const wasOnWay = now.segments.slice(0, now.at).some(({ room, isStray }) => room === spot.room && !isStray);
      const isWrong = segments[1]?.room === before && !wasOnWay;
      now = { ...entering, segments: isWrong ? [{ ...segments[0], isStray: true }, ...segments.slice(1)] : segments, at: 0, isWrong, tried: isWrong ? spot.room : now.tried };
      if (isWrong) cues.push('wrong');
    } else now = entering;
  }
  // Off a stair's steps at the landing to leave by: from there on, by where they step off.
  const stair = now.segments[now.at];
  if (stair && !now.from.isOff && isStair(guide.names, stair.room) && stair.out !== stair.floor && stair.room === spot.room && isLandedOn(stair, spot)) now = { ...now, from: { x: spot.x, y: spot.y, facing: isMoving ? yawAlong(spot.x - (state?.last.x ?? spot.x), spot.y - (state?.last.y ?? spot.y)) : spot.yaw, isOff: true } };
  now = { ...now, from: rested(now, spot) };
  const line = lineFor(guide, now, spot, act);
  if (line.mood === 'wrong' && now.mood !== 'wrong' && !cues.includes('wrong')) cues.push('wrong');
  // The way as it was first told in this room, for as long as it is the same step; its side from here, now.
  const step = `${now.at} ${now.room} ${line.mood} ${now.isWrong} ${now.segments[now.at]?.door?.x}`;
  const way = now.wayOf?.step === step && line.way ? now.wayOf.way : line.way;
  const { side } = line.side === undefined ? line : lineFor(guide, { ...now, from: { ...now.from, x: spot.x, y: spot.y, facing: spot.yaw } }, spot, act);
  const { way: _, side: __, wayOf: ___, ...rest } = now;
  return { state: { ...rest, words: line.words, mood: line.mood, ...(way && { way: way + (line.more ?? ''), wayOf: { step, way } }), ...(side && { side: `${capital(side)}.` }) }, cues };
}

/** So far round from the way they faced as the line was told, or so far from there, a side may be another: in radians, and grid units. */
const TURNED = 0.6;
const WALKED = 1.5;
/** Turning, faster than this in radians a second; and at rest, once they have not for so many seconds. */
const TURNING = 0.35;
const RESTS = 0.5;
const turnBy = (to: number, from: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** What sides are told from now: from where they are and the way they face, once they have turned and rest from it, or have walked on and stopped. */
function rested({ from, steady = 0, still }: Guiding, { x, y, yaw }: Spot): From {
  const hasTurned = Math.abs(turnBy(yaw, from.facing)) >= TURNED;
  // Walking straight on is what they were told to do: the line that changed every few steps was read as five (#414).
  const hasStopped = still >= RESTS && Math.hypot(x - from.x, y - from.y) >= WALKED;
  if (steady < RESTS || !(hasTurned || hasStopped)) return from;
  return { ...from, x, y, facing: yaw };
}

/**
 * Not yet well through a way out that is not on the way: they still see the room they were in, and a step at a wrong arch
 * is how one looks through it. One player was twice told "That's not the plan" for one, and would have stopped there (#419).
 */
function isOnThreshold({ storeys, graph }: Guide, { room: before, segments, at }: Guiding, spot: Spot): boolean {
  if (!before || !spot.room || segments.some((segment, i) => i >= at && segment.room === spot.room)) return false;
  // Down some steps already, they are through.
  if (spot.height !== undefined && Math.abs(spot.height - (spot.floor - 1) * 2) > ON_STEPS * 2) return false;
  const isOf = (cell: string, room: string) => { const own = storeys.at(spot.floor, cell); return isRoom(own) && own.id === room; };
  const isNear = storeys.plan.openings.some(({ floor, between, edge: [[x1, y1], [x2, y2]] }) => {
    if (floor !== spot.floor || !between.some((cell) => isOf(cell, before)) || !between.some((cell) => isOf(cell, spot.room!))) return false;
    const along = clamp(((spot.x - x1) * (x2 - x1) + (spot.y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2), 0, 1);
    return Math.hypot(spot.x - x1 - (x2 - x1) * along, spot.y - y1 - (y2 - y1) * along) < THRESHOLD;
  });
  return isNear || exitsOf(storeys, spot.room, spot.floor, graph).some(({ to, x, y }) => to === before && Math.hypot(x - spot.x, y - spot.y) < THRESHOLD);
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

/** Seen in one picture, on a phone held sideways, if no further apart than this in radians. */
const ONE_PICTURE = 1.1;

/**
 * Where one looks as a scene begins: at their first way out, or as far on the way to it as can be seen; and so that its shield is
 * in the picture with it, or that alone if they are too far apart. A thing already in the picture as a scene begins was "the best
 * instruction of all" to one player, and a stair beside the window that two came in by took them 23 and 16 seconds (#414).
 */
export function firstLook(guide: Guide, route: PlanRoute, at: { x: number; y: number }): { x: number; y: number } | undefined {
  const [segment, next] = segmentsOf(guide.graph, route);
  if (!segment?.door || !next || Math.hypot(segment.door.x - at.x, segment.door.y - at.y) < SAME) return undefined;
  const to = segment.by?.passage ?? next.room;
  const door = bendTo(guide, { room: segment.room, floor: segment.out }, at, segment.door)?.first ?? segment.door;
  const sign = guide.marks?.get(segment.room)?.find((mark) => mark.isSign && mark.to === to && mark.floor === segment.out && canSee(guide.storeys, segment.room, segment.out, at, mark));
  if (!sign?.at) return door;
  const yaw = yawAlong(door.x - at.x, door.y - at.y);
  const off = bearing(at, yaw, sign.at);
  if (Math.abs(off) > ONE_PICTURE) return sign.at;
  return { x: at.x - Math.sin(yaw + off / 2), y: at.y + Math.cos(yaw + off / 2) };
}

/** A room of a way with other ways out, as the player comes into it: the way out to take, and whether the words can tell it plainly. */
export interface Turning { room: string; floor: number; next: string; /** That way out. */ way: Exit; cameFrom?: string; spot: Spot; from: From; isPlain: boolean }

/**
 * The turnings of a way: each of its rooms that has more than one way on. One is told plainly if the side it is on and
 * the room beyond tell it from all the rest, with no counting, no "nearer" or "farther", and no bend before it is in sight.
 */
export function turningsOf(guide: Guide, route: PlanRoute): Turning[] {
  const segments = segmentsOf(guide.graph, route);
  return standsAlong(guide, route).slice(0, -1).flatMap(({ spot, from }, i): Turning[] => {
    const [segment, next, before] = [segments[i], segments[i + 1], segments[i - 1]];
    const others = exitsOf(guide.storeys, segment.room, segment.out, guide.graph).filter(({ to }) => to !== next.room && to !== before?.room);
    const toNext = exitsOf(guide.storeys, segment.room, segment.out, guide.graph).filter(({ to }) => to === next.room);
    // The near end of a passage is a way out like any other, to be found by its shield.
    const stand = { room: segment.room, floor: segment.out, next: next.room, ...(before ? { cameFrom: before.room } : {}), spot, from, isPlain: false };
    const passage = segment.by ? { id: segment.by.passage, at: segment.door! } : segment.within && { id: segment.within.passage, at: segment.within.at };
    const byPassage: Turning[] = passage ? [{ ...stand, way: { to: passage.id, ...passage.at, kind: 'open' } }] : [];
    if (segment.by || !toNext.length) return byPassage;
    const { isPlain } = wayOut(guide, { room: segment.room, floor: segment.out }, from, next.room, segment.door, before?.room);
    if (!others.length && isPlain) return byPassage;
    return [...byPassage, { room: segment.room, floor: segment.out, next: next.room, way: nearestTo(toNext, segment.door), ...(before ? { cameFrom: before.room } : {}), spot, from, isPlain }];
  });
}

/** Where the player stands in each room of a way as they come into it, and the way they are walking then. */
function standsAlong(guide: Guide, route: PlanRoute): { spot: Spot; from: From }[] {
  const { graph } = guide;
  const segments = segmentsOf(graph, route);
  let at = { x: graph.x[route.path[0]], y: graph.y[route.path[0]] };
  const firstStep = route.path[1] ?? route.path[0];
  let facing = yawAlong(graph.x[firstStep] - at.x, graph.y[firstStep] - at.y);
  return segments.map((segment, i) => {
    const from: From = i === 0 || segments[i - 1].by || !segments[i - 1].door ? { ...at, facing } : comingIn(guide, segment.room, segment.floor, segments[i - 1].door!);
    const stand = { spot: { room: segment.room, floor: segment.out, ...at, yaw: from.facing }, from };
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
  return standsAlong(guide, route).map(({ spot, from }, i) => {
    const segment = segments[i];
    const { words } = lineFor(guide, { segments, at: i, from, cameFrom: segments[i - 1]?.room, isWrong: false, still: 0, visits: {} }, spot, act);
    if (i === segments.length - 1) return { room: segment.room, words, isOne: true };
    // On a stair, what is said once on the floor to leave by: its climb was said before it.
    const { isOne } = wayOut(guide, { room: segment.room, floor: segment.out }, from, segments[i + 1].room, segment.door);
    return { room: segments[i + 1].room, words, isOne };
  });
}

/**
 * Tells the page's sounds (#103) of a moment worth one: `heist-cue` on the window, its detail the cue: 'right' for a step
 * done, 'wrong' for a wrong turn, 'arrived' for a beat's place reached.
 */
export const cue = (kind: Cue) => globalThis.dispatchEvent?.(new CustomEvent('heist-cue', { detail: kind }));
