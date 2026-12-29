// Bat's way down on his wings (docs/WAYS.md, *Over the edge*): where his way goes down, and he comes by a drop with a place
// under it that his way goes on from, he goes over the edge there and glides. It is found in the castle as it stands, once
// the plan's links are in: an edge on his way, or on a balcony or a gallery off a room of it. It is flown there beforehand by
// the movement itself, well and not so well. Whoever comes down where there is no way on is back at the edge (play/gliding.ts).
// Plain data.
import { isRoom } from '../castle/storeys';
import { distancesFrom, pathLength, placeAt, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { BODY_HEIGHT, BODY_RADIUS, FAST_SPEED, GLIDE_FALL, STEP_HEIGHT, TICKS_PER_SECOND } from '../player/measures';
import { placePlayer, STAND_STILL, tick, type Player, type Wish } from '../player/movement';
import { metres } from '../scale';
import { kindOf } from './beats';
import { linesAlong, type Guide } from './guide';
import type { Beat, LinkDoor, Plan, PlanRoute, Stretch } from './plan';
import { routeTo } from './route';
import { wordsFor } from './words';

/** What he goes over: a bridge's balustrade, battlements, or an edge with nothing before it; or first out on to a balcony or a gallery. */
export type EdgeKind = 'rail' | 'battlements' | 'edge' | 'balcony' | 'gallery';

/** A place where Bat goes over and down, in the drawing's coordinates. */
export interface GlideDown {
  /** Its passage in the guards' graph (`NavGraph.passages`), and what he goes over. */
  readonly id: string;
  readonly over: EdgeKind;
  /** The room it is told in and left from. */
  readonly room: string;
  /** Where he leaps, on the floor before the edge, and the level way out over it, of length 1. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly out: readonly [x: number, z: number];
  /** So far out from there he is in the open air. */
  readonly clear: number;
  /** Where he comes down by the plan, and in which room. */
  readonly lands: { readonly x: number; readonly y: number; readonly z: number; readonly room: string };
  /** So much shorter his way is than the walk, in grid units. */
  readonly spares: number;
}

export const GLIDE = {
  /** With his wings he leaps this fast: 1.3 m up, over a balustrade or the battlements. Anywhere else he jumps as they all do, which clears neither. */
  leap: metres(5),
  /** He goes over from as near as this to the place, turned no further from the way out: 70 degrees. */
  within: metres(1.1), turned: (70 * Math.PI) / 180,
  /** A drop is as deep as this at least. */
  least: 1.5,
  /** Going down so has to spare him so much of the walk at least, or he simply walks. */
  spares: metres(8),
  /** An edge is no further than this from where the way goes. */
  reach: 1.7,
  /** He leaps from so far before the open air. */
  before: 0.5,
  /** He flies to no further than this share of what his wings could carry him. */
  far: 0.8,
  /** Aimed so far to either side of where he is to come down, there is a way on all the same: 60 cm. */
  wide: metres(0.6),
  /** Where he comes down is no further round from straight out than this, a cosine: 60 degrees. */
  ahead: 0.5,
  /** So many are flown for a way, each of which takes some milliseconds. */
  tries: 16,
} as const;

/** Said where he came down with no way on, and is put back at the edge. */
export const BACK_UP = 'Not there. Back up, and once more.';

/** An edge that is found on a way: its place, what it is, and from which place of the path one goes there. */
interface Edge extends Pick<GlideDown, 'over' | 'room' | 'at' | 'out' | 'clear'> { from: number; steps: number }

const STEP = 0.05;
const WAYS_OUT = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);
const heightOf = (graph: NavGraph, id: number) => (Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id]);

/** How far it is from a place on a deck to the open air one way, over nothing higher than he can leap; or undefined. */
function toOpenAir(level: Level, [x, y, z]: readonly [number, number, number], [ox, oz]: readonly [number, number]): number | undefined {
  // What is under him where the leap is at its height, and his head.
  const [foot, head] = [y + 0.7, y + 0.5 + BODY_HEIGHT];
  for (let far = STEP; far < GLIDE.reach; far += STEP) {
    if (level.nearest(x + ox * far, z + oz * far, foot, head, BODY_RADIUS)) return undefined;
    if ([-1, 0, 1].every((by) => level.surfaceBelow(x + ox * (far + by * BODY_RADIUS), z + oz * (far + by * BODY_RADIUS), foot, y - GLIDE.least) === undefined)) return far;
  }
  return undefined;
}

/** What stands at the edge: by how high it is, over most of its length. */
function edgeOf(level: Level, { x, y, z }: GlideDown['at'], [ox, oz]: readonly [number, number], clear: number): EdgeKind {
  let [tall, low] = [0, 0];
  for (let aside = -0.5; aside <= 0.5; aside += 0.1) {
    let top = 0;
    for (let far = 0; far <= clear; far += STEP) top = Math.max(top, (level.surfaceBelow(x + ox * far - oz * aside, z + oz * far + ox * aside, y + 1, y - 0.1) ?? y) - y);
    if (top > 0.6) tall++;
    else if (top > 0.3) low++;
  }
  return tall > 3 ? 'battlements' : low + tall > 5 ? 'rail' : 'edge';
}

/** The edges on a way, and on the balconies and galleries off its rooms. */
function edgesOn({ graph, storeys }: Guide, level: Level, path: readonly number[]): Edge[] {
  const lowest = Math.min(...path.map((id) => heightOf(graph, id)));
  const edges: Edge[] = [];
  const add = (stand: readonly [number, number, number], out: readonly [number, number], room: string, from: number, steps: number, over?: EdgeKind) => {
    const far = toOpenAir(level, stand, out);
    if (far === undefined) return;
    const [x, y, z] = stand;
    // Before the stone at the edge, and not in it.
    let before = Math.max(0, far - GLIDE.before);
    while (before > 0 && level.nearest(x + out[0] * before, z + out[1] * before, y + STEP_HEIGHT + 0.01, y + BODY_HEIGHT, BODY_RADIUS)) before = Math.max(0, before - STEP);
    const at = { x: x + out[0] * before, y, z: z + out[1] * before };
    const clear = far - before;
    edges.push({ over: over ?? edgeOf(level, at, out, clear), room, at, out, clear, from, steps: steps + before });
  };
  path.forEach((id, k) => {
    if (graph.kind[id] !== 'cell' || Number.isNaN(graph.height[id]) || graph.height[id] - lowest < GLIDE.least) return;
    // Only towards a side with no floor and no stone beyond it: nearly every cell indoors has none, and looking is slow.
    const { centre: [cx, cy], sides } = storeys.cells.get(graph.cell[id])!;
    const drops = sides.flatMap(({ from: [ax, ay], to: [bx, by], beyond }) => {
      const over = storeys.at(graph.floor[id], beyond);
      const [dx, dy] = [(ax + bx) / 2 - cx, (ay + by) / 2 - cy];
      return over === 'solid' || (isRoom(over) && over.floor === graph.floor[id]) ? [] : [[dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)] as const];
    });
    for (const out of WAYS_OUT) if (drops.some(([dx, dy]) => out[0] * dx - out[1] * dy > 0.7)) add([graph.x[id], graph.height[id], -graph.y[id]], out, graph.room[id], k, 0);
  });
  for (const { kind, floor, doors } of storeys.plan.walkways) {
    if (kind === 'outsideStair') continue;
    for (const { between: [inner, outer], edge: [p, q] } of doors) {
      const own = storeys.at(floor, inner);
      const deck = storeys.cells.get(outer);
      if (!isRoom(own) || !deck || (floor - 1) * 2 - lowest < GLIDE.least) continue;
      const [x, y] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      // From the place of the way in that room that is nearest its door.
      const from = path.reduce((best, id, k) => (graph.room[id] === own.id && graph.floor[id] === floor && (best < 0 || Math.hypot(graph.x[id] - x, graph.y[id] - y) < Math.hypot(graph.x[path[best]] - x, graph.y[path[best]] - y)) ? k : best), -1);
      if (from < 0) continue;
      const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const side = (q[1] - p[1]) * (deck.centre[0] - x) - (q[0] - p[0]) * (deck.centre[1] - y) > 0 ? 1 : -1;
      const [nx, ny] = [((q[1] - p[1]) / wide) * side, (-(q[0] - p[0]) / wide) * side];
      const steps = Math.hypot(graph.x[path[from]] - x, graph.y[path[from]] - y) + 0.35;
      add([x + nx * 0.35, (floor - 1) * 2, -(y + ny * 0.35)], [nx, -ny], own.id, from, steps, kind);
    }
  }
  return edges;
}

/** The wish that goes a level way in the drawing, whichever way he faces. */
const towards = ({ yaw }: Player, x: number, z: number): Pick<Wish, 'right' | 'forward'> => {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { right: x * cos - z * sin, forward: -x * sin - z * cos };
};
/** He is over the edge once he is so far past where the open air begins. */
const PAST = 0.2;
/** And goes out from so high over the floor, where his feet are over the battlements. */
const UP = 0.5;

type Over = Pick<GlideDown, 'at' | 'out' | 'clear'>;
const isPast = ({ at, out: [ox, oz], clear }: Over, { x, z }: Player) => (x - at.x) * ox + (z - at.z) * oz > clear + PAST;
/** Whether he is down. A foot on a merlon is not: from there he leaps again. */
export const hasLanded = (glide: Over, player: Player): boolean => player.standing && (isPast(glide, player) || player.y < glide.at.y - GLIDE.least / 2);

/** What he does in the air, for what the player wishes: from the leap he goes up and straight out until he is clear of the edge, and from there where they steer him, his wings open all the way. */
export function wishInFlight(glide: Over, player: Player, wish: Wish): Wish {
  const { at, out: [ox, oz] } = glide;
  if (isPast(glide, player)) return { ...wish, wings: true };
  if (player.standing) return { ...STAND_STILL, jump: true, leap: GLIDE.leap };
  // Straight up first: pushed at the stone, he would be held between two merlons and rise no further.
  return player.y < at.y + UP && player.vy > 0 ? STAND_STILL : { ...towards(player, ox, oz), fast: true, wings: true };
}

/** How far he is from going over, by where he stands and how he is turned, as a share of what may be: up to 1 he can. */
export function farFromOver({ at, out }: Pick<GlideDown, 'at' | 'out'>, { x, y, z, yaw, standing }: Player): number {
  if (!standing || Math.abs(y - at.y) > 0.2) return Infinity;
  const turned = Math.acos(Math.min(1, Math.max(-1, -Math.sin(yaw) * out[0] - Math.cos(yaw) * out[1])));
  return Math.max(Math.hypot(x - at.x, z - at.z) / GLIDE.within, turned / GLIDE.turned);
}
export const isToGoOver = (glide: Pick<GlideDown, 'at' | 'out'>, player: Player): boolean => farFromOver(glide, player) <= 1;

/** Nobody is in the air longer than this, in seconds. */
const LONGEST = 25;

/** Flies it: from a place on the deck, and steered by `steer` once he is over. Where he comes down, if he got over at all. */
export function fly(level: Level, glide: Over, from: { x: number; z: number }, steer: (player: Player) => Wish): Player | undefined {
  const { at, out } = glide;
  let player: Player = { ...placePlayer(from.x, at.y, from.z, Math.atan2(-out[0], -out[1])), standing: true };
  for (let i = 0; i < LONGEST * TICKS_PER_SECOND; i++) {
    player = tick(level, player, wishInFlight(glide, player, steer(player)));
    if (hasLanded(glide, player)) return player.y < at.y - GLIDE.least / 2 ? player : undefined;
  }
  return undefined;
}

/** To a place, and down on it. */
export const steerTo = ({ x, z }: { x: number; z: number }, fast = true) => (player: Player): Wish => {
  const [dx, dz] = [x - player.x, z - player.z];
  const far = Math.hypot(dx, dz);
  return far < 0.12 ? { right: 0, forward: 0, fast: false } : { ...towards(player, dx / far, dz / far), fast };
};

/** Whether a beat has something else to do, so that its way stays as it is. */
const isTaken = ({ beats }: Plan, i: number): boolean => {
  const { who, kind, route, game, onStairs, dinner, water, draught } = beats[i];
  return who !== 'bat' || kind === 'out' || route.stretches !== undefined || Boolean(game || onStairs || dinner || water || draught);
};

/** What beat `i`'s way has to go by still, whatever way it takes: a door that is opened for it or by it, a room where another comes by, one that is made dark. */
function keepsBy(plan: Plan, i: number, graph: NavGraph): (path: readonly number[]) => boolean {
  const { path: own } = plan.beats[i].route;
  const isOf = (one: { by: number; for: number }) => one.by === i || one.for === i;
  const places = (plan.doors ?? []).filter(isOf).map((door) => doorPlace(graph, door)).filter((id) => own.includes(id));
  const rooms = [...(plan.darks ?? []).filter(isOf), ...(plan.places ?? []).filter(({ by }) => by.some(({ beat }) => beat === i)), ...(plan.keys ?? []).filter(({ hands }) => hands[0]?.beat === i)]
    .map(({ room }) => room).filter((room) => own.some((id) => graph.room[id] === room));
  return (path) => places.every((id) => path.includes(id)) && rooms.every((room) => path.some((id) => graph.room[id] === room));
}
const doorPlace = (graph: NavGraph, { at: [x, y, z] }: LinkDoor) => placeAt(graph, Math.round(z / 2) + 1, x, y);

/** The ways as they are while beat `i` is played: not through a door that a later one opens, nor through the crown's room on the way to another. */
export function waysFor(graph: NavGraph, plan: Plan, storeys: Guide['storeys'], i: number): NavGraph {
  const end = plan.beats[i].where.room;
  const top = new Set(storeys.plan.rooms.flatMap(({ id, kind }) => (kind === 'topRoom' && id !== end ? [id] : [])));
  const shut = new Set((plan.doors ?? []).filter(({ by }) => by > i).map((door) => doorPlace(graph, door)));
  if (graph.strong !== undefined && !plan.beats[i].route.path.includes(graph.strong)) shut.add(graph.strong);
  graph.room.forEach((room, id) => { if (top.has(room)) shut.add(id); });
  return shut.size ? { ...graph, next: graph.next.map((next, id) => (shut.has(id) ? [] : next.some((to) => shut.has(to)) ? next.filter((to) => !shut.has(to)) : next)) } : graph;
}

/** Whether there is open air for him all the way to a place and down on to it, as he would fly there: looked at every half metre, which is much quicker than flying it. */
function isOpenTo(level: Level, { at, out: [ox, oz], clear }: Edge, to: { x: number; y: number; z: number }): boolean {
  const from = { x: at.x + ox * (clear + PAST), z: at.z + oz * (clear + PAST) };
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const far = Math.hypot(dx, dz);
  const isFree = (x: number, z: number, foot: number, head: number) => !level.nearest(x, z, foot, head, BODY_RADIUS);
  for (let gone = 0; gone < far; gone += 0.25) {
    const foot = at.y + UP - (gone / FAST_SPEED) * GLIDE_FALL;
    if (!isFree(from.x + (dx * gone) / far, from.z + (dz * gone) / far, foot, foot + BODY_HEIGHT)) return false;
  }
  return isFree(to.x, to.z, to.y + STEP_HEIGHT, at.y + UP - (far / FAST_SPEED) * GLIDE_FALL);
}

/** Where he can come down by a place of the graph: on it, or beside what stands there. */
function landingIn(level: Level, edge: Edge, { x, y, z }: { x: number; y: number; z: number }): { x: number; y: number; z: number } | undefined {
  return BESIDE.map(([dx, dz]) => ({ x: x + dx, y, z: z + dz })).find((to) => {
    const under = level.surfaceBelow(to.x, to.z, edge.at.y, y - 0.1);
    return under !== undefined && Math.abs(under - y) <= 0.1 && isOpenTo(level, edge, to);
  });
}
const BESIDE = [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]] as const;

/** The places of the graph that he is by, where he has come down: those of the room he stands in, on its floor or on something that stands on it. None on a roof, or out on the land. */
export function placesBy(graph: NavGraph, storeys: Guide['storeys'], { x, y, z }: Pick<Player, 'x' | 'y' | 'z'>): number[] {
  const here = storeys.under(x, y, z);
  if (!isRoom(here)) return [];
  const floor = storeys.floorAt(y, storeys.cellAt(x, -z));
  return graph.room.flatMap((room, id) => (room === here.id && graph.kind[id] === 'cell' && graph.floor[id] === floor && Math.abs(y - heightOf(graph, id)) < STEP_HEIGHT * 3 ? [id] : []));
}

/** The best way down by his wings on beat `i`'s way, and the way with it: the one that gives up the least of the walk, and comes back to a room that he was going through if it can. */
export function glideOn(plan: Plan, i: number, guide: Guide, level: Level): { glide: GlideDown; route: PlanRoute } | undefined {
  const { graph, storeys } = guide;
  const { path } = plan.beats[i].route;
  const edges = edgesOn(guide, level, path);
  if (!edges.length) return undefined;
  const ways = waysFor(graph, plan, storeys, i);
  const keeps = keepsBy(plan, i, graph);
  const end = path.at(-1)!;
  const toEnd = distancesFrom(ways, end);
  const along = [0];
  for (let k = 1; k < path.length; k++) along.push(along[k - 1] + Math.hypot(graph.x[path[k]] - graph.x[path[k - 1]], graph.y[path[k]] - graph.y[path[k - 1]]));

  // Where he may come down, under each edge: on the way he was going first, and of those the longest walk.
  const landings = edges.flatMap((edge) => {
    const { at, out: [ox, oz], clear, from, steps } = edge;
    const later = new Set(path.slice(from + 1).map((id) => graph.room[id]).filter(Boolean));
    return [...toEnd].flatMap(([place, left]) => {
      if (graph.kind[place] !== 'cell' || Number.isNaN(graph.height[place])) return [];
      const deep = at.y - graph.height[place];
      const [dx, dz] = [graph.x[place] - at.x, -graph.y[place] - at.z];
      const far = Math.hypot(dx, dz);
      if (deep < GLIDE.least || dx * ox + dz * oz < Math.max(clear + PAST, far * GLIDE.ahead) || far > (deep / GLIDE_FALL) * FAST_SPEED * GLIDE.far) return [];
      const whole = along[from] + steps + far + left;
      return whole > along.at(-1)! - GLIDE.spares ? [] : [{ edge, place, whole, isOnWay: later.has(graph.room[place]) }];
    });
  }).sort((a, b) => Number(b.isOnWay) - Number(a.isOnWay) || b.whole - a.whole);

  const goesOn = (player: Player | undefined): boolean => player !== undefined && placesBy(graph, storeys, player).some((id) => toEnd.has(id));
  /** The ways on, by where he comes down: several edges are over one place. */
  const onwards = new Map<number, readonly number[] | undefined>();
  const onwardFrom = (place: number) => {
    if (!onwards.has(place)) onwards.set(place, place === end ? [place] : routeTo(ways, place, [end])?.path);
    return onwards.get(place);
  };
  let tried = 0;
  for (const { edge, place } of landings) {
    // The best first, until one will do: with a floor under open air, and a way on from there that never goes up again and has all that his way has to go by.
    const to = landingIn(level, edge, { x: graph.x[place], y: graph.height[place], z: -graph.y[place] });
    const onward = to && onwardFrom(place);
    if (!to || !onward || onward.some((id) => graph.floor[id] > graph.floor[place]) || !keeps([...path.slice(0, edge.from + 1), ...onward])) continue;
    if (++tried > GLIDE.tries) break;
    const { at, out: [ox, oz] } = edge;
    const isThere = (player: Player | undefined) => {
      if (!player || !goesOn(player)) return false;
      const here = storeys.under(player.x, player.y, player.z);
      return isRoom(here) && here.id === graph.room[place] && Math.abs(player.y - graph.height[place]) < 0.1;
    };
    // From a step to either side along the edge as well, if there is a floor there.
    const asides = [-0.35, 0.35].map((by) => ({ x: at.x - oz * by, z: at.z + ox * by })).filter(({ x, z }) => level.surfaceBelow(x, z, at.y + 0.1, at.y - 0.1) !== undefined && !level.nearest(x, z, at.y + STEP_HEIGHT, at.y + BODY_HEIGHT, BODY_RADIUS));
    // Well flown, he is there; and there is a way on if he is not quite steered to it, comes slowly, or leaps from beside the place.
    const wide = [-GLIDE.wide, GLIDE.wide].map((by) => ({ x: to.x - oz * by, z: to.z + ox * by }));
    if (!isThere(fly(level, edge, at, steerTo(to))) || !goesOn(fly(level, edge, at, steerTo(to, false)))) continue;
    if (![...asides.map((from) => ({ from, to })), ...wide.map((aim) => ({ from: at, to: aim }))].every((one) => goesOn(fly(level, edge, one.from, steerTo(one.to))))) continue;
    const glide: GlideDown = { id: `glide ${path[edge.from]} ${place} ${Math.round((Math.atan2(oz, ox) * 180) / Math.PI)}`, over: edge.over, room: edge.room, at, out: edge.out, clear: edge.clear, lands: { ...to, room: graph.room[place] }, spares: along.at(-1)! - along[edge.from] - edge.steps - Math.hypot(to.x - at.x, to.z - at.z) - toEnd.get(place)! };
    const [first, last] = layPassage(graph, glide, path[edge.from], place);
    const whole = [...path.slice(0, edge.from + 1), first, last, ...onward];
    const [down, on] = [edge.from, edge.from + 3];
    const stretches: Stretch[] = [
      ...(down > 0 ? [{ kind: 'walked', from: 0, to: down } as const] : []), { kind: 'over', passage: glide.id, from: down, to: on },
      ...(on < whole.length - 1 ? [{ kind: 'walked', from: on, to: whole.length - 1 } as const] : []),
    ];
    const rooms = whole.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
    return { glide, route: { path: whole, length: pathLength(graph, whole), through: rooms.slice(1, -1), stretches } };
  }
  return undefined;
}

/** What each is called where a way is told. */
const CALLED: Readonly<Record<EdgeKind, string>> = { rail: 'the rail', battlements: 'the battlements', edge: 'the edge', balcony: 'the balcony', gallery: 'the gallery' };

/** Puts it in the graph as one of its passages, once: joined to nothing, as they all are, so that nobody else is ever sent there. Its two places: over the edge, and over where he comes down. */
function layPassage(graph: NavGraph, { id, over, at, out: [ox, oz], clear, lands }: GlideDown, from: number, to: number): readonly number[] {
  const known = graph.passages?.find((one) => one.id === id);
  if (known) return known.places;
  const add = (x: number, z: number, height: number) => {
    graph.x.push(x);
    graph.y.push(-z);
    graph.height.push(height);
    graph.floor.push(Math.max(1, Math.round(height / 2) + 1));
    graph.kind.push('passage');
    graph.cell.push('');
    graph.room.push('');
    graph.roomKind.push('');
    graph.next.push([]);
    return graph.x.length - 1;
  };
  const places = [add(at.x + ox * clear, at.z + oz * clear, at.y), add(lands.x, lands.z, lands.y)];
  const own = graph as { passages?: NavGraph['passages'] };
  own.passages = [...(graph.passages ?? []), { id, kind: 'over', places, ends: [from, to], over, called: CALLED[over] }];
  return places;
}

/**
 * The plan with Bat going down on his wings wherever his way has such a place. The time that a scene is given stays that of
 * the walk: whoever goes by the stairs all the same is no later than they would have been, and whoever glides has won it.
 */
export function withGlides(plan: Plan, guide: Guide, level: Level): Plan {
  let beats: Beat[] | undefined;
  plan.beats.forEach((beat, i) => {
    if (isTaken(plan, i)) return;
    const found = glideOn(plan, i, guide, level);
    const place = guide.names.get(beat.where.room);
    if (!found || !place) return;
    const { glide, route } = found;
    const act = kindOf(beat.kind).act(place, beat.item, beat.friend);
    const { words, named } = wordsFor(guide.graph, route, place, act, guide.names, [{ id: glide.id, kind: 'over', called: CALLED[glide.over] }]);
    beats ??= [...plan.beats];
    // The last steps to its thing are as they were.
    const steps = beat.route.length - pathLength(guide.graph, beat.route.path);
    beats[i] = {
      ...beat, glide, route: { ...route, length: route.length + steps }, words, named: { ...beat.named, rooms: named },
      stages: linesAlong(guide, route, act).map(({ room, words: line }) => ({ room, words: line })),
    };
  });
  return beats ? { ...plan, beats } : plan;
}
