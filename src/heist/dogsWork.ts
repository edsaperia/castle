// Dog's work in a heist, on the castle's own cells (#94): where Dog's way and a later way of another of the crew meet, a
// board of the cells there, with sacks across the other's passage and a crate to push on to a plate, which lifts a grille on
// the other's way. Plain data, laid in the plan as Dog's minigame; the castle draws its things from the heist's start, and
// keeps them where Dog leaves them.
//
// It never spoils the heist: nothing stands at first on the way of anyone who comes before Dog; when Dog is done nothing
// stands on the way of anyone who comes after; and the one it is for has a longer way round, which they take if Dog has
// not done it.
import { wayThrough } from '../castle/measures';
import { isRoom, type Storeys } from '../castle/storeys';
import { heightOf, type NavGraph } from '../guards/navigation';
import type { Doorway, PushGrille } from '../minigames/push/place';
import { distancesToDone, isDone, SIZE, thingMovesOf, type CellBoard, type CellState } from '../minigames/push/cells';
import type { Beat, CrewMember, Plan } from './plan';

/** A thing is 2.3 m wide: it goes only through a way so wide, with a margin, in grid units. */
const THING = 1.2;
/** The board is the cells within so many arches of where the ways meet, and at most so many. */
const AROUND = 2;
const MOST_CELLS = 20;
/** On a crossing, the board reaches so many steps, so that every square of a 4 by 4 room is on it. */
const CROSSING_REACH = 6;
/** The moves of things a board's puzzle should take, at least and at most; and how far the search backwards looks, in steps. */
export const DOG_MOVES: readonly [number, number] = [5, 12];
const SEARCH = 70;
const WHOLE = 10_000;
/** Places of the navigation graph so near a grille's middle are shut while it is down, in grid units. */
const GRILLE_SHUTS = 0.4;
/** Who Dog's work is best for: Mouse first, whose ways keep to Dog's floors, then Bat. */
export const WORKS_FOR: readonly CrewMember[] = ['mouse', 'bat'];

export interface DogsWork {
  /** Dog's beat, and the later beat it is for, by their places in the plan. */
  readonly dogBeat: number;
  readonly forBeat: number;
  readonly forWho: CrewMember;
  readonly floor: number;
  /** The room Dog comes into the board by. */
  readonly room: string;
  readonly board: CellBoard;
  readonly start: CellState;
  /** The cell Dog comes in by. */
  readonly entry: number;
  /** Moves of things in the best way to do it. */
  readonly moves: number;
  /** The grille the plate lifts, on the other's way, if there is one. */
  readonly grille?: PushGrille;
  /** How much longer the other's way round is, in grid units, if Dog has not done it. */
  readonly longer: number;
}

type Place = { floor: number; cell: string };
const keyAt = (floor: number, cell: string) => `${floor} ${cell}`;

/** Where Dog's work best goes in a plan, or undefined if nowhere will do. */
export function dogsWorkIn(plan: Plan, storeys: Storeys, graph: NavGraph): DogsWork | undefined {
  const wide = THING;
  const ways = new Map<string, number>();
  for (const { floor, kind, between: [a, b], edge: [[px, py], [qx, qy]] } of storeys.plan.openings) {
    const length = Math.hypot(qx - px, qy - py);
    const width = kind === 'open' ? length : kind === 'arcade' ? wayThrough('arcade', length).width : kind === 'doorway' ? wayThrough('doorway', length).width : 0;
    ways.set(`${floor} ${a} ${b}`, width);
    ways.set(`${floor} ${b} ${a}`, width);
  }
  const walkable = (floor: number, cell: string) => isRoom(storeys.at(floor, cell));
  const sameRoom = (floor: number, a: string, b: string) => { const r = storeys.at(floor, a); return isRoom(r) && r === storeys.at(floor, b); };
  const widthBetween = (floor: number, a: string, b: string): number => {
    if (sameRoom(floor, a, b)) return storeys.cells.get(a)!.sides.find(({ beyond }) => beyond === b)?.length ?? 0;
    return ways.get(`${floor} ${a} ${b}`) ?? 0;
  };
  const neighbours = (cell: string) => storeys.cells.get(cell)!.sides.flatMap(({ beyond }) => (beyond ? [beyond] : []));
  const cellsOf = (beat: Beat): Place[] => {
    const seen = new Map<string, Place>();
    for (const node of beat.route.path) {
      const cell = storeys.cellAt(graph.x[node], graph.y[node]);
      if (cell && walkable(graph.floor[node], cell) && !seen.has(keyAt(graph.floor[node], cell))) seen.set(keyAt(graph.floor[node], cell), { floor: graph.floor[node], cell });
    }
    return [...seen.values()];
  };
  /** Cells within `steps` of some, on one floor, through ways at least `wide`, nearest first. */
  const around = (from: readonly Place[], steps: number, wide = THING): Place[] => {
    const reached = new Map(from.map((one) => [keyAt(one.floor, one.cell), one]));
    let edge = [...from];
    for (let s = 0; s < steps; s++) {
      const nextEdge: Place[] = [];
      for (const { floor, cell } of edge) for (const other of neighbours(cell)) {
        if (reached.has(keyAt(floor, other)) || !walkable(floor, other) || widthBetween(floor, cell, other) < wide || widthBetween(floor, cell, other) <= 0) continue;
        reached.set(keyAt(floor, other), { floor, cell: other });
        nextEdge.push({ floor, cell: other });
      }
      edge = nextEdge;
    }
    return [...reached.values()];
  };

  const beats = plan.beats.map((beat, index) => ({ beat, index, cells: cellsOf(beat) }));
  const found: DogsWork[] = [];
  // Not a beat that has its game already: a way that she breaks open.
  for (const dog of beats.filter(({ beat }) => beat.who === 'dachshund' && !beat.game)) {
    const near = new Set(around(dog.cells, AROUND).map(({ floor, cell }) => keyAt(floor, cell)));
    for (const other of beats.filter(({ beat, index }) => index > dog.index && WORKS_FOR.includes(beat.who))) {
      // A crossing laid out for these two (#312): only its squares with nothing on them, and the plate on one off every way.
      const crossing = plan.places?.find(({ is, by }) => is === 'crossing' && by[0]?.beat === dog.index && by.some(({ beat }) => beat === other.index));
      // They meet near Dog's way, and anywhere in their crossing, which may be wider than that: Dog may end at one end of it, and the other go through the far one.
      const isInCrossing = ({ floor, cell }: Place) => {
        const room = crossing && floor === crossing.floor ? storeys.at(floor, cell) : undefined;
        return isRoom(room) && room.id === crossing!.room;
      };
      const shared = other.cells.filter((one) => near.has(keyAt(one.floor, one.cell)) || isInCrossing(one));
      if (!shared.length) continue;
      // On the crossing's floor, if there is one, for that is where they meet as the castle was laid out.
      const floor = crossing && shared.some((one) => one.floor === crossing.floor) ? crossing.floor : shared[0].floor;
      const onFloor = shared.filter((one) => one.floor === floor);
      const roomOf = (cell: string) => { const room = storeys.at(floor, cell); return isRoom(room) ? room.id : undefined; };
      const isFree = (cell: string) => !crossing?.clear || roomOf(cell) !== crossing.room || crossing.clear.includes(cell);
      // The cells that the dog can walk to, through any way, round where they meet: the crossing's first.
      const cells = around(onFloor, crossing ? CROSSING_REACH : AROUND + 1, 0).filter(({ cell }) => isFree(cell))
        .sort((a, b) => Number(roomOf(b.cell) === crossing?.room) - Number(roomOf(a.cell) === crossing?.room)).slice(0, MOST_CELLS);
      const work = layWork(storeys, graph, beats, dog, other, floor, cells, onFloor, widthBetween, neighbours, wide, crossing && new Set(crossing.aside))
        // Where the crossing gives none by its own, by the plain rules round where they first meet (#312: 34 castles of 50),
        // still never on a crossing's square that has something on it.
        ?? (crossing ? plainWork() : undefined);
      if (work) found.push(work);
      function plainWork() {
        const at = shared[0].floor;
        const here = shared.filter((one) => one.floor === at);
        const roomHere = (cell: string) => { const room = storeys.at(at, cell); return isRoom(room) ? room.id : undefined; };
        const free = (cell: string) => !crossing?.clear || roomHere(cell) !== crossing.room || crossing.clear.includes(cell);
        return layWork(storeys, graph, beats, dog, other, at, around(here, AROUND + 1, 0).filter(({ cell }) => free(cell)).slice(0, MOST_CELLS), here, widthBetween, neighbours, wide);
      }
    }
  }
  // Only where the other has a longer way round to take: otherwise the sacks were in nobody's way. The one that the other
  // comes to soonest in their scene first (#350: in Bearbridge 12 Mouse came to the sacks 220 m on); then a crossing's room,
  // which the castle was laid out for; then Mouse's; then the one that takes most thought.
  const crossings = new Set((plan.places ?? []).filter(({ is }) => is === 'crossing').map(({ room }) => room));
  const atCrossing = (work: DogsWork) => work.board.cells.some(({ id }) => { const room = storeys.at(work.floor, id); return isRoom(room) && crossings.has(room.id); });
  /** How far into the other's scene they come to the board, in grid units. */
  const intoScene = ({ forBeat, floor, board }: DogsWork) => {
    const { path } = plan.beats[forBeat].route;
    const on = new Set(board.cells.map(({ id }) => id));
    let far = 0;
    for (let k = 0; k < path.length; k++) {
      if (k > 0) far += Math.hypot(graph.x[path[k]] - graph.x[path[k - 1]], graph.y[path[k]] - graph.y[path[k - 1]]);
      if (graph.floor[path[k]] === floor && on.has(storeys.cellAt(graph.x[path[k]], graph.y[path[k]]) ?? '')) return far;
    }
    return far;
  };
  return found.filter(({ longer }) => longer > 0).map((work) => ({ work, far: intoScene(work) }))
    .sort((a, b) => a.far - b.far || Number(atCrossing(b.work)) - Number(atCrossing(a.work)) || WORKS_FOR.indexOf(a.work.forWho) - WORKS_FOR.indexOf(b.work.forWho) || b.work.moves - a.work.moves)[0]?.work;
}

/** Lays the board, its things and its plate at one meeting, or says it will not do. */
function layWork(
  storeys: Storeys, graph: NavGraph,
  beats: readonly { beat: Beat; index: number; cells: Place[] }[],
  dog: { beat: Beat; index: number; cells: Place[] }, other: { beat: Beat; index: number; cells: Place[] },
  floor: number, places: readonly Place[], shared: readonly Place[],
  widthBetween: (floor: number, a: string, b: string) => number, neighbours: (cell: string) => string[], wide: number,
  /** On a crossing: the cells off every way, where the plate goes. */
  aside?: ReadonlySet<string>,
): DogsWork | undefined {
  if (places.length < 6 || places.length > SIZE) return undefined;
  const index = new Map(places.map(({ cell }, i) => [cell, i]));
  const cells: CellBoard['cells'][number][] = places.map(({ cell }) => {
    const { centre: [x, py], sides } = storeys.cells.get(cell)!;
    return { id: cell, x, y: heightOf(floor), z: -py, rim: sides.map(({ from: [rx, ry] }) => [rx, -ry] as const) };
  });
  const walks = places.map(({ cell }) => neighbours(cell).filter((n) => index.has(n) && widthBetween(floor, cell, n) > 0).map((n) => index.get(n)!));
  const next = places.map(({ cell }) => neighbours(cell).filter((n) => index.has(n) && widthBetween(floor, cell, n) >= wide).map((n) => index.get(n)!));
  // Each side of each cell, for the drawing: a way a thing goes through, one only the dog goes through, or a wall.
  places.forEach(({ cell }, i) => {
    const edges = storeys.cells.get(cell)!.sides.map(({ beyond }) => {
      const other = beyond === undefined ? undefined : index.get(beyond);
      return other === undefined ? 'wall' as const : next[i].includes(other) ? 'wide' as const : walks[i].includes(other) ? 'narrow' as const : 'wall' as const;
    });
    cells[i] = { ...cells[i], edges };
  });
  const beyond = new Map<number, number>();
  places.forEach(({ cell: b }, bi) => {
    const [bx, by] = storeys.cells.get(b)!.centre;
    for (const ai of walks[bi]) {
      const [ax, ay] = storeys.cells.get(places[ai].cell)!.centre;
      const c = walks[bi].find((ci) => {
        if (ci === ai) return false;
        const [cx, cy] = storeys.cells.get(places[ci].cell)!.centre;
        const [ux, uy, vx, vy] = [bx - ax, by - ay, cx - bx, cy - by];
        return (ux * vx + uy * vy) / Math.hypot(ux, uy) / Math.hypot(vx, vy) > 0.85;
      });
      if (c !== undefined) beyond.set(ai * SIZE + bi, c);
    }
  });
  const onBoard = (list: readonly Place[]) => list.filter((one) => one.floor === floor && index.has(one.cell)).map(({ cell }) => index.get(cell)!);
  // Dog comes in where its way first reaches the board.
  const entry = onBoard(dog.cells)[0];
  if (entry === undefined) return undefined;
  // Things never start on the way of anyone before Dog, nor where Dog comes in; when done, nothing is on anybody's way after.
  const before = new Set([entry, ...beats.filter(({ index: i }) => i < dog.index).flatMap(({ cells }) => onBoard(cells))]);
  const later = beats.filter(({ index: i }) => i > dog.index).flatMap(({ cells }) => onBoard(cells));
  // And Dog's own way on, from where it comes to anybody else's: it goes on that way when it is done. Where it came in by it
  // need not go again.
  const own = onBoard(dog.cells);
  const joins = own.findIndex((cell) => later.includes(cell));
  const after = new Set([...later, ...(joins < 0 ? own.slice(-1) : own.slice(joins))]);
  // The cells of the other's passage that a sack may stand in: off the way of anybody before, and with a way round it.
  const roundOf = (cells: readonly number[]) => {
    const blocked = new Set(cells.map((cell) => places[cell].cell));
    return wayRound(graph, other.beat.route.path, (node) => graph.floor[node] === floor && blocked.has(storeys.cellAt(graph.x[node], graph.y[node]) ?? ''));
  };
  const passage = onBoard(shared).filter((cell) => !before.has(cell) && roundOf([cell]) !== undefined);
  if (!passage.length) return undefined;
  const sacks = Math.min(2, passage.length);
  // Where Dog goes on its way when done: the last of its cells on the board, which it must be able to walk to then.
  const exit = onBoard(dog.cells).at(-1)!;
  // The plate: a cell off everybody's way; of those, the puzzle that takes most thought.
  const found: { board: CellBoard; start: CellState; moves: number; depth: Map<string, number> }[] = [];
  for (let plate = 0; plate < places.length; plate++) {
    if (after.has(plate) || before.has(plate) || (aside && !aside.has(places[plate].cell))) continue;
    const board: CellBoard = { cells, walks, next, beyond, plates: [plate], clear: [...after], exit };
    // On a crossing's larger board, the whole of it: a start further than SEARCH steps from done is not missed.
    const depth = distancesToDone(board, 1, sacks, aside ? WHOLE : SEARCH);
    for (const [key, steps] of depth) {
      if (steps < DOG_MOVES[0]) continue;
      const [dogCell, crateList, sackList] = key.split('|');
      const start: CellState = { dog: Number(dogCell), crates: crateList.split(',').filter(Boolean).map(Number), sacks: sackList.split(',').filter(Boolean).map(Number) };
      // Dog at its way in; a sack across the other's passage; the crate off the plate; nothing on the way of anybody before.
      if (start.dog !== entry || !start.sacks.some((sack) => passage.includes(sack)) || [...start.crates, ...start.sacks].some((thing) => before.has(thing)) || start.crates.some((crate) => board.plates.includes(crate))) continue;
      if (isDone(board, start)) continue;
      const moves = thingMovesOf(board, depth, start);
      if (moves === undefined || moves < DOG_MOVES[0] || moves > DOG_MOVES[1]) continue;
      found.push({ board, start, moves, depth });
    }
  }
  const best = found.sort((a, b) => b.moves - a.moves)[0];
  if (!best) return undefined;
  // The other's way round the sacks and the grille, if Dog has not done it: it must be there, or this will not do.
  const grille = grilleOn(storeys, other.cells, floor, index);
  const blocked = new Set(best.start.sacks.map((sack) => places[sack].cell));
  const round = wayRound(graph, other.beat.route.path, (node) => graph.floor[node] === floor
    && (blocked.has(storeys.cellAt(graph.x[node], graph.y[node]) ?? '') || (grille !== undefined && Math.hypot(graph.x[node] - grille.at.x, graph.y[node] + grille.at.z) < GRILLE_SHUTS)));
  if (round === undefined) return undefined;
  const room = storeys.at(floor, places[entry].cell);
  return {
    dogBeat: dog.index, forBeat: other.index, forWho: other.beat.who, floor, room: isRoom(room) ? room.id : '',
    board: best.board, start: best.start, entry, moves: best.moves, grille, longer: Math.max(0, round - other.beat.route.length),
  };
}

/** The length of the shortest way between a path's ends that goes through no place `isShut` says is shut, or undefined. */
function wayRound(graph: NavGraph, path: readonly number[], isShut: (node: number) => boolean): number | undefined {
  const [from, to] = [path[0], path.at(-1)!];
  const far = new Map([[from, 0]]);
  // Few places, few joins: the plain way, a step at a time to the nearest not yet settled.
  const open = [from];
  while (open.length) {
    open.sort((a, b) => far.get(a)! - far.get(b)!);
    const at = open.shift()!;
    if (at === to) return far.get(at);
    for (const next of graph.next[at]) {
      if (isShut(next)) continue;
      const d = far.get(at)! + Math.hypot(graph.x[next] - graph.x[at], graph.y[next] - graph.y[at]);
      if (d < (far.get(next) ?? Infinity)) {
        if (!far.has(next)) open.push(next);
        far.set(next, d);
      }
    }
  }
  return undefined;
}

/** A doorway on the other's way, off the board, as near it as there is: where the grille stands that the plate lifts. */
function grilleOn(storeys: Storeys, path: readonly Place[], floor: number, board: ReadonlyMap<string, number>): PushGrille | undefined {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if (a.floor !== floor || b.floor !== floor || (!board.has(a.cell) && !board.has(b.cell))) continue;
    const opening = storeys.plan.openings.find((one) => one.floor === floor && one.kind === 'doorway' && one.between.includes(a.cell) && one.between.includes(b.cell));
    if (!opening) continue;
    const [[px, py], [qx, qy]] = opening.edge;
    const [dx, dz] = [qx - px, -(qy - py)];
    const way = wayThrough('doorway', Math.hypot(dx, dz));
    const doorway: Doorway = { floor, between: opening.between };
    return { doorway, at: { x: (px + qx) / 2, y: heightOf(floor), z: -(py + qy) / 2 }, yaw: Math.atan2(-dz, dx), way: { width: way.width, springing: way.springing, top: way.top } };
  }
  return undefined;
}

