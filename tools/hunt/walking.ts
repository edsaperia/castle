// The hunter's walks: up every route from the road, and from the gate to every room (docs/HUNTER.md).
import type { Approach } from '../../src/castle/approach';
import type { FloorPlan, Route, Spot } from '../../src/floorplan/floorPlan';
import type { Level } from '../../src/player/level';
import type { Player } from '../../src/player/movement';
import { walkTo, waypointsOf, wayUp, type Waypoint } from '../../test/helpers/walkRoutes';
import { spotKey, spotsOf, walkable, walks } from '../../test/helpers/floorPlans';
import type { Finding } from './finding';

export interface Walkable { plan: FloorPlan; level: Level; start: Player; approach: Approach | null; props?: readonly { kind: string; at: readonly [number, number, number] }[] }

/** What solid prop stands nearest a place, within reach of a player stuck there. */
function blockedBy(props: Walkable['props'], [x, y, z]: readonly [number, number, number]): string {
  const near = (props ?? []).filter(({ at }) => Math.abs(at[2] - z) < 0.5 && Math.hypot(at[0] - x, at[1] - y) < 1).sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) - Math.hypot(b.at[0] - x, b.at[1] - y));
  return near.length ? ` (the nearest prop: ${near[0].kind} at ${near[0].at[0].toFixed(2)}, ${near[0].at[1].toFixed(2)})` : ' (no prop near)';
}

/** Where a walk's error says it stuck, or else the place it was going to. */
function placeOf(message: string, places: readonly Waypoint[], plan: FloorPlan): [number, number, number] {
  const stuck = /stuck at (-?[\d.]+), (-?[\d.]+), (-?[\d.]+) up/.exec(message);
  if (stuck) return [Number(stuck[1]), Number(stuck[2]), Number(stuck[3])];
  const at = /^at (.*) the feet are/.exec(message);
  const place = at && places.find(({ name }) => name === at[1]);
  return place ? [place.at[0], place.at[1], Number.isNaN(place.height) ? 0 : place.height] : [plan.gate.edge[0][0], plan.gate.edge[0][1], 0];
}

/** Up the road and every route to the top room, as `walkEveryRoute` in test/helpers walks them. */
export function routeFindings({ plan, level, start, approach, props }: Walkable): Finding[] {
  const found: Finding[] = [];
  plan.routes.forEach((route, i) => {
    const places = [...wayUp(plan, approach), ...waypointsOf(plan, route)];
    try {
      const { player } = walkTo(level, start, places);
      const top = (plan.recipe.floors - 1) * 2;
      if (Math.abs(player.y - top) > 0.01) found.push({ kind: 'stuck on a route', at: [player.x, -player.z, player.y], detail: `route ${i + 1} ends ${player.y.toFixed(2)} up, not ${top}`, size: 1 });
    } catch (error) {
      const at = placeOf((error as Error).message, places, plan);
      found.push({ kind: 'stuck on a route', at, detail: `route ${i + 1}: ${(error as Error).message}${blockedBy(props, at)}`, size: 1 });
    }
  });
  return found;
}

/** The player's body (`src/player/measures.ts`): 25 cm round, 1.75 m tall, and up a 40 cm step. */
const BODY = { radius: 0.125, height: 0.875, step: 0.2 };
/** A way round is looked for on squares this big, this far round the two places. */
const DETOUR = { square: 0.08, round: 2 };

/**
 * A way on the level from where the player stands to a place on the same floor, round whatever stands between, as
 * places close together; or null. It is looked for on small squares, each free if the body fits there with a floor under it.
 */
function wayRound(level: Level, player: Player, [tx, ty]: readonly [number, number]): Waypoint[] | null {
  const [px, py, feet] = [player.x, -player.z, player.y];
  const [left, bottom] = [Math.min(px, tx) - DETOUR.round, Math.min(py, ty) - DETOUR.round];
  const [columns, rows] = [Math.ceil((Math.abs(tx - px) + 2 * DETOUR.round) / DETOUR.square), Math.ceil((Math.abs(ty - py) + 2 * DETOUR.round) / DETOUR.square)];
  const placeOf = (i: number): [number, number] => [left + (i % columns) * DETOUR.square, bottom + Math.floor(i / columns) * DETOUR.square];
  const indexOf = (x: number, y: number) => Math.round((y - bottom) / DETOUR.square) * columns + Math.round((x - left) / DETOUR.square);
  const free = new Map<number, boolean>();
  const isFree = (i: number) => {
    if (!free.has(i)) {
      const [x, y] = placeOf(i);
      free.set(i, level.nearest(x, -y, feet + BODY.step + 0.01, feet + BODY.height, BODY.radius + 0.02) === undefined && level.surfaceBelow(x, -y, feet + BODY.step, feet - BODY.step) !== undefined);
    }
    return free.get(i)!;
  };
  const [from, to] = [indexOf(px, py), indexOf(tx, ty)];
  const back = new Map<number, number>([[from, -1]]);
  const queue = [from];
  for (let head = 0; head < queue.length && !back.has(to); head++) {
    const here = queue[head];
    const [column, row] = [here % columns, Math.floor(here / columns)];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [c, r] = [column + dc, row + dr];
      const there = r * columns + c;
      if (c < 0 || r < 0 || c >= columns || r >= rows || back.has(there) || (there !== to && !isFree(there))) continue;
      back.set(there, here);
      queue.push(there);
    }
  }
  if (!back.has(to)) return null;
  const path: number[] = [];
  for (let at = to; at !== -1; at = back.get(at)!) path.unshift(at);
  return path.filter((_, i) => i % 3 === 0 && i > 0).map((i) => ({ at: placeOf(i), height: NaN, name: 'a way round' }));
}

/** Walks to a place as `walkTo` does, and where that sticks on the same floor, round whatever is in the way. */
function walkRound(level: Level, player: Player, place: Waypoint): Player {
  try {
    return walkTo(level, player, [place]).player;
  } catch (error) {
    const isLevel = Number.isNaN(place.height) ? false : Math.abs(place.height - player.y) < 0.3;
    const way = isLevel ? wayRound(level, player, place.at) : null;
    if (!way) throw error;
    try {
      return walkTo(level, player, [...way, place]).player;
    } catch {
      throw error;
    }
  }
}

const keyOf = ({ floor, cell }: Spot) => `${floor} ${cell}`;
/** Going on from a cell of a chamber counts as going through this many others. */
const CHAMBER_COST = 30;

/**
 * The shortest way, by `CHAMBER_COST`, through the plan from the front gate to every place, as a route that `waypointsOf` can walk: through
 * the plan's openings, up any stair, and down spiral stairs only (it walks no other kind down). A route never ends on a
 * stair, which it walks only from the cell before to the cell after. Also every place reached, stairs and all, by `floor cell`.
 */
export function routesToAll(plan: FloorPlan): { routes: Map<string, Route>; reached: ReadonlySet<string> } {
  const next = new Map<string, Spot[]>();
  const add = (from: Spot, to: Spot) => {
    const list = next.get(keyOf(from)) ?? [];
    list.push(to);
    next.set(keyOf(from), list);
  };
  for (const { floor, between: [one, other] } of plan.openings) {
    add({ floor, cell: one }, { floor, cell: other });
    add({ floor, cell: other }, { floor, cell: one });
  }
  const stairEnds = new Set<string>();
  for (const { kind, bottom, top } of plan.stairs) {
    add(bottom, top);
    if (kind === 'spiral') add(top, bottom);
    stairEnds.add(keyOf(bottom));
    stairEnds.add(keyOf(top));
  }
  // Chambers' furniture keeps clear only of the plan's own routes, so a way through one is taken last.
  const chamberCells = new Set(plan.rooms.filter(({ kind }) => kind === 'chamber').flatMap(({ floor, floorsHigh, cells }) =>
    Array.from({ length: floorsHigh }, (_, k) => cells.map((cell) => `${floor + k} ${cell}`)).flat()));
  const first: Spot = { floor: plan.gate.floor, cell: plan.gate.cell };
  const back = new Map<string, Spot | null>([[keyOf(first), null]]);
  const cost = new Map<string, number>([[keyOf(first), 0]]);
  const done = new Set<string>();
  const queue: Spot[] = [first];
  while (queue.length) {
    queue.sort((a, b) => cost.get(keyOf(b))! - cost.get(keyOf(a))!);
    const here = queue.pop()!;
    if (done.has(keyOf(here))) continue;
    done.add(keyOf(here));
    for (const there of next.get(keyOf(here)) ?? []) {
      // A stair is climbed from the cell before it, which must not itself be the top of another.
      const isClimb = there.floor !== here.floor;
      if (isClimb && back.get(keyOf(here)) === null) continue;
      if (isClimb && back.get(keyOf(here)) && back.get(keyOf(here))!.floor !== here.floor) continue;
      const through = cost.get(keyOf(here))! + (chamberCells.has(keyOf(here)) ? CHAMBER_COST : 1);
      if (done.has(keyOf(there)) || through >= (cost.get(keyOf(there)) ?? Infinity)) continue;
      cost.set(keyOf(there), through);
      back.set(keyOf(there), here);
      queue.push(there);
    }
  }
  const routes = new Map<string, Route>();
  for (const key of back.keys()) {
    if (stairEnds.has(key)) continue;
    const route: Spot[] = [];
    for (let at: Spot | null | undefined = { floor: Number(key.split(' ')[0]), cell: key.split(' ')[1] }; at; at = back.get(keyOf(at))) route.unshift(at);
    routes.set(key, route);
  }
  return { routes, reached: new Set(back.keys()) };
}

/** Kinds of room walked to: the rest are walked through on the way to these. */
const NOT_WALKED_TO: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell']);

/**
 * Every place that the plan joins to the front gate, by its openings, its stairs either way and its walkways. The walker
 * takes neither walkways nor straight stairs down, so it does not get to all of these.
 */
export function joinedToGate(plan: FloorPlan): ReadonlySet<string> {
  const byWalkways = plan.walkways.flatMap(({ id, doors, kind, over }) => [
    ...doors.map(({ floor, between: [behind] }) => [spotKey({ floor, cell: behind }), id] as const),
    // An outside stair stands in its court.
    ...(kind === 'outsideStair' ? plan.rooms.filter((room) => room.id === over).flatMap(spotsOf).map((spot) => [spot, id] as const) : []),
  ]);
  return walkable([...walks(plan), ...byWalkways], spotKey(plan.gate));
}

/** Walks from the gate to one cell of every room, by `routesToAll`: the nearest one. */
export function roomFindings({ plan, level, start, approach, props }: Walkable): Finding[] {
  const found: Finding[] = [];
  const { routes, reached } = routesToAll(plan);
  const joined = joinedToGate(plan);
  let atGate: Player;
  try {
    atGate = walkTo(level, start, [...wayUp(plan, approach), ...waypointsOf(plan, [{ floor: plan.gate.floor, cell: plan.gate.cell }])]).player;
  } catch (error) {
    return [{ kind: 'room unreachable', at: placeOf((error as Error).message, [], plan), detail: `the gate itself: ${(error as Error).message}`, size: 1 }];
  }
  // From one cell of a room to the next there is open floor, on which a table may stand in the very middle. Then one goes
  // on to the next place from beside it; but the foot of the steps into a sunken hall has to be gone through.
  const roomAt = new Map(plan.rooms.flatMap((room) => spotsOf(room).map((spot) => [spot, room.id] as const)));
  const steps = new Set((plan.underground?.sunkenHalls ?? []).flatMap((hall) => hall.steps.map(({ cell }) => cell)));
  const onFloor = (route: Route) => new Set(route.flatMap((spot, i) => {
    const next = route[i + 1];
    const isOneRoom = next && next.floor === spot.floor && roomAt.get(spotKey(spot)) === roomAt.get(spotKey(next));
    return isOneRoom && !(spot.floor === 1 && (steps.has(spot.cell) || steps.has(next.cell))) ? [`the way on from ${spot.cell} on floor ${spot.floor}`] : [];
  }));
  // Routes from the gate share their beginnings: where the player got to after each place is kept, by the places so far.
  const after = new Map<string, Player>();
  for (const room of plan.rooms) {
    if (NOT_WALKED_TO.has(room.kind)) continue;
    const route = room.cells.map((cell) => routes.get(`${room.floor} ${cell}`)).filter((r) => r !== undefined).sort((a, b) => a.length - b.length)[0];
    if (!route) {
      // A landing at the top or the foot of a stair is walked through.
      if (room.cells.some((cell) => reached.has(`${room.floor} ${cell}`)) || spotsOf(room).some((spot) => joined.has(spot))) continue;
      const [x, y] = plan.gate.edge[0];
      found.push({ kind: 'room unreachable', at: [x, y, (room.floor - 1) * 2], room: room.id, detail: `no way leads to ${room.id} in the plan`, size: 1 });
      continue;
    }
    // From way through to way through, round what stands between, and only as far as one step in through its door:
    // furniture may stand in the middle of cells. The middle of a cell is kept before a stair, to set off up it from.
    const every = waypointsOf(plan, route).slice(1);
    const open = onFloor(route);
    const all = every.filter(({ name }, i) => i === every.length - 1 || name.startsWith('the ') || /^the (stair|flight)/.test(every[i + 1].name));
    const last = all.length - 1;
    const [[dx, dy], [cx, cy]] = [all[Math.max(0, last - 1)].at, all[last].at];
    const step = Math.min(0.35, Math.hypot(cx - dx, cy - dy)) / (Math.hypot(cx - dx, cy - dy) || 1);
    const places = last < 1 ? all : [...all.slice(0, last), { ...all[last], at: [dx + (cx - dx) * step, dy + (cy - dy) * step] as const, name: `just inside ${room.id}` }];
    const keys: string[] = [];
    places.forEach(({ at, height, name }, i) => keys.push(`${i ? keys[i - 1] : ''}|${name} ${at[0].toFixed(3)} ${at[1].toFixed(3)} ${height}`));
    let done = keys.length;
    while (done > 0 && !after.has(keys[done - 1])) done--;
    let player = done ? after.get(keys[done - 1])! : atGate;
    try {
      for (let i = done; i < places.length; i++) {
        try {
          player = walkRound(level, player, places[i]);
        } catch (error) {
          if (i === places.length - 1 || !open.has(places[i].name)) throw error;
        }
        after.set(keys[i], player);
      }
    } catch (error) {
      const at = placeOf((error as Error).message, places, plan);
      found.push({ kind: 'room unreachable', at, room: room.id, detail: `to ${room.id}: ${(error as Error).message}${blockedBy(props, at)}`, size: 1 });
    }
  }
  return found;
}
