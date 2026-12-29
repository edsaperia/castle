// Dog's push on the castle's own cells as the page plays it (#94): the run on the board Dog's work lays where the crew's
// ways meet, turned into the dog's body, a camera that rises from behind the dog to high over the board as the lid comes
// off, and words. What it leaves is where the things stand, for the heist to keep.
import { againAndUndo, againOrUndo } from '../again';
import type { OpenCastle } from '../../castle/createCastle';
import type { DogsWork } from '../../heist/dogsWork';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Playing, Spot } from '../minigame';
import { arrowOn } from './arrows';
import { startCellRun, type CellRun, type StickWays } from './cellRun';
import { FRAME, roomInPicture, type PushGrille } from './place';
import { GRILLE_WAITS, PROUD } from './run';
import { CELL_THING, createCellStandingView, createCellView } from './view';
import { clearedWords, shiftsFor } from './words';
import { standFor, standingFor, type Standing } from '../standing';
import { dogsShutWays, dogsThingsAt } from '../../heist/dogsThings';
import { canWalk, type CellBoard, type CellState } from './cells';
import { ease } from '../../sums';

/**
 * Dog's work as a heist lays it on Dog's beat (src/heist/dogsPlace.ts): the board and its things, how hard, whom it is for,
 * and the rooms the board is in.
 */
export interface LaidCells { readonly work: DogsWork; readonly round: Round; readonly forWho: string; readonly rooms: readonly string[] }

/** The way the things stand square to: along the side of the board's first cell. */
export function thingYaw({ board: { cells } }: Pick<DogsWork, 'board'>): number {
  const rim = cells[0]?.rim;
  return rim && rim.length > 1 ? Math.atan2(-(rim[1][1] - rim[0][1]), rim[1][0] - rim[0][0]) : 0;
}

/** Where the board is, as the drawing has it. */
export interface CellFloor extends StickWays {
  readonly room: string;
  /** The height of the floor at each cell's middle. */
  readonly floors: readonly number[];
  readonly middle: { readonly x: number; readonly y: number; readonly z: number };
  /** The way the things stand square to, as a turn about the upright. */
  readonly yaw: number;
  /** The lid's rectangles, along `right` and `away` from `middle`: the board with a little round it, and with its walls. */
  readonly board: { left: number; right: number; near: number; far: number };
  readonly walls: { left: number; right: number; near: number; far: number };
  /** High over the board, and low behind the dog where it comes in. */
  readonly camera: View;
  readonly close: View;
  readonly grille?: PushGrille;
  /** On the board's side of the grille, facing it, to see it go up at the end. */
  readonly seen?: View;
  /** The cells round the board that are not on it, each its outline in the drawing's x and z: darkened from above. In its own rooms too, for a stranger took the floor there for the board's (#350). */
  readonly beside: readonly (readonly (readonly [number, number])[])[];
}

/** The camera looks down so steeply, sees as narrowly as the square push's, and is no further off than this, in grid units. */
const DOWN = (58 * Math.PI) / 180;
const NARROW = 4;
const FURTHEST = 300;
/** Round each cell's middle, what must be in the picture: so far, and so high, in grid units. Close, for the board filled a third of the screen with Dog a speck on it (#466). */
const CELL_REACH = 0.8;
const TOPS = 0.8;
/** The picture's room for the board: under the words, which lay over its top row (#466). */
const BOARD_FRAME = { ...FRAME, top: 0.42 };
/** How far forward the camera may be moved, as shares of how far off it is. */
const FORWARD_SHARES = [0, 0.05, 0.1, 0.15, 0.2, 0.25];
/** The lid's board reaches so far past the cells' middles, and its room further. */
const BOARD_REACH = 1.3;
const WALLS = 0.6;
/** Low behind the dog as it comes in: so high and so far back. */
const CLOSE = { high: metres(1.6), back: metres(2.4), pitch: -0.35 };
/** Looking at the grille at the end, from in the room with the lid on again: so far back from it on the board's side and so high, in grid units. */
const SEES_GRILLE = { back: 3.2, high: 1.1 };
/** With a grille, the board is looked at so long after all is done, and then the picture cuts to it as it goes up, in seconds. */
const TO_GRILLE = GRILLE_WAITS;
/** How long the camera takes to rise as the lid comes off, and to come down at the end, in seconds; and the lid's share of the rise. */
const RISE = 1.2;
const DOWN_AGAIN = 0.9;
/** What is in sight is worked out from so high over a floor, as from an eye; and the cells round the board so far past it are darkened, in grid units. */
const SIGHT_HIGH = metres(1.5);
export const BESIDE = 8;
const LID_SHARE = 0.6;


/** Within so many degrees of square to the picture, a link between cells goes straight on it. */
const SQUARE_WITHIN = 20;

/**
 * Of the eight ways the camera can face (as eighths of a turn), those that have the board's links straight on the picture
 * most: the four square to the grid where more of them lie along it, the four between where more lie on its diagonals,
 * and all eight where as many lie each way. A link is counted once, whichever way it is gone.
 */
export function squareYaws({ cells, walks }: Pick<CellBoard, 'cells' | 'walks'>): number[] {
  let [along, across] = [0, 0];
  walks.forEach((to, a) => {
    for (const b of to) {
      if (b <= a) continue;
      const turn = (Math.atan2(cells[b].x - cells[a].x, cells[b].z - cells[a].z) * 180) / Math.PI;
      const off = Math.abs((((turn % 90) + 90) % 90) - 45);
      if (off > 45 - SQUARE_WITHIN) along++;
      else if (off < SQUARE_WITHIN) across++;
    }
  });
  const all = [0, 1, 2, 3, 4, 5, 6, 7];
  return along === across ? all : all.filter((k) => k % 2 === (along > across ? 0 : 1));
}

/** Where the board is drawn, and the cameras over it. */
export function cellFloorOf(castle: Pick<OpenCastle, 'level' | 'dressed'>, work: DogsWork): CellFloor {
  const { cells } = work.board;
  const floors = cells.map(({ x, y, z }) => castle.level.surfaceBelow(x, z, y + 0.5, y - 0.5) ?? y);
  const middle = { x: cells.reduce((sum, { x }) => sum + x, 0) / cells.length, y: Math.min(...floors), z: cells.reduce((sum, { z }) => sum + z, 0) / cells.length };
  const points = cells.flatMap(({ x, z }, i) => [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dz]) => [0, TOPS].map((up) => ({ x: x + dx * CELL_REACH, y: floors[i] + up, z: z + dz * CELL_REACH }))));
  // Of the eight ways the grid's cells face, the one from which the board is seen largest; but of those four that have most
  // of its links straight up, down, left or right on the picture, and the stick with them, where it has more one way than
  // the other: on the diagonal, a stranger's stick went down-left for left, and up-right for up (#466).
  const ks = squareYaws(work.board);
  // Moved forward by a share of how far off it is, too, so that the board can sit low in the picture, where there is room
  // for it under the words, and so be larger.
  let best: { view: View; far: number } | undefined;
  for (const k of ks) for (const ahead of FORWARD_SHARES) {
    const yaw = (k * Math.PI) / 4;
    const back = { x: -Math.sin(yaw) * Math.cos(DOWN), y: Math.sin(DOWN), z: -Math.cos(yaw) * Math.cos(DOWN) };
    const forth = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const from = (far: number) => ({ x: middle.x - back.x * far + forth.x * ahead * far, y: middle.y + back.y * far, z: middle.z - back.z * far + forth.z * ahead * far, zoom: NARROW });
    if (roomInPicture(from(FURTHEST), yaw, -DOWN, points, BOARD_FRAME) < 0) continue;
    let [near, far] = [0.5, FURTHEST];
    while (far - near > 0.01) {
      const half = (near + far) / 2;
      if (roomInPicture(from(half), yaw, -DOWN, points, BOARD_FRAME) < 0) near = half;
      else far = half;
    }
    if (!best || far < best.far - 1e-6) best = { view: { ...from(far), yaw, pitch: -DOWN }, far };
  }
  // What is in sight is worked out from inside every room the board reaches into, all round, so that all of them are drawn.
  const { storeys } = castle.dressed;
  const roomOf = (id: string) => { const room = storeys.at(work.floor, id); return room && typeof room === 'object' ? room.id : undefined; };
  const rooms = new Map<string, number>();
  cells.forEach(({ id }, i) => { const room = roomOf(id); if (room && !rooms.has(room)) rooms.set(room, i); });
  const eyeIn = (i: number) => ({ x: cells[i].x, y: floors[i] + SIGHT_HIGH, z: cells[i].z });
  const sightFrom = eyeIn(work.entry);
  const alsoFrom = [...rooms.values()].filter((i) => roomOf(cells[i].id) !== roomOf(cells[work.entry].id)).map(eyeIn);
  const near = Math.max(...cells.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z))) + BESIDE;
  const onBoard = new Set(cells.map(({ id }) => id));
  const beside = [...storeys.cells.values()].filter(({ id, centre: [x, y] }) => Math.hypot(x - middle.x, -y - middle.z) < near && !onBoard.has(id))
    .map(({ sides }) => sides.map(({ from: [x, y] }) => [x, -y] as const));
  const found = best?.view ?? { x: middle.x, y: middle.y + 40, z: middle.z + 20, yaw: 0, pitch: -DOWN, zoom: NARROW };
  const view: View = { ...found, sightFrom, alsoFrom };
  const right = { x: Math.cos(view.yaw), z: -Math.sin(view.yaw) };
  const away = { x: -Math.sin(view.yaw), z: -Math.cos(view.yaw) };
  const along = cells.map(({ x, z }) => (x - middle.x) * right.x + (z - middle.z) * right.z);
  const ahead = cells.map(({ x, z }) => (x - middle.x) * away.x + (z - middle.z) * away.z);
  const board = { left: Math.min(...along) - BOARD_REACH, right: Math.max(...along) + BOARD_REACH, near: Math.min(...ahead) - BOARD_REACH, far: Math.max(...ahead) + BOARD_REACH };
  const walls = { left: board.left - WALLS, right: board.right + WALLS, near: board.near - WALLS, far: board.far + WALLS };
  // Low behind the dog as it comes in, facing the middle of the board.
  const entry = cells[work.entry];
  const [dx, dz] = [middle.x - entry.x, middle.z - entry.z];
  const length = Math.hypot(dx, dz) || 1;
  const close: View = {
    x: entry.x - (dx / length) * CLOSE.back, y: floors[work.entry] + CLOSE.high, z: entry.z - (dz / length) * CLOSE.back,
    yaw: Math.atan2(-dx, -dz), pitch: CLOSE.pitch,
  };
  // On the board's side of the grille, at a head's height, with the lid on again: from over it, with the lid off, it went up
  // into walls that the lid had cut away, and nobody saw it go (#466).
  const seen = work.grille && (() => {
    const { at, yaw, way } = work.grille!;
    const out = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const side = (middle.x - at.x) * out.x + (middle.z - at.z) * out.z >= 0 ? 1 : -1;
    const eye = { x: at.x + out.x * side * SEES_GRILLE.back, y: at.y + SEES_GRILLE.high, z: at.z + out.z * side * SEES_GRILLE.back };
    return { ...eye, yaw: Math.atan2(eye.x - at.x, eye.z - at.z), pitch: Math.atan2(at.y + way.top * 0.5 - eye.y, SEES_GRILLE.back), sightFrom, alsoFrom };
  })();
  return { room: work.room, floors, middle, right, away, yaw: thingYaw(work), board, walls, camera: view, close, grille: work.grille, seen, beside };
}

/** Where a view looks at the floor, and how far off that is. */
const lookedAt = (view: View, floorY: number) => {
  const ahead = { x: -Math.sin(view.yaw) * Math.cos(view.pitch), y: Math.sin(view.pitch), z: -Math.cos(view.yaw) * Math.cos(view.pitch) };
  const far = Math.max(0.3, (floorY - view.y) / Math.min(-0.05, ahead.y));
  return { x: view.x + ahead.x * far, z: view.z + ahead.z * far, far };
};
/** Between two views as a crane moves, as the square push's camera goes. */
const between = (from: View, to: View, k: number, floorY: number): View => {
  const [a, b] = [lookedAt(from, floorY), lookedAt(to, floorY)];
  const turn = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
  const [yaw, pitch] = [from.yaw + turn * k, from.pitch + (to.pitch - from.pitch) * k];
  const far = a.far * (b.far / a.far) ** k;
  const zoom = (from.zoom ?? 1) * ((to.zoom ?? 1) / (from.zoom ?? 1)) ** k;
  const [x, z] = [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
  return {
    x: x + Math.sin(yaw) * Math.cos(pitch) * far, y: floorY - Math.sin(pitch) * far, z: z + Math.cos(yaw) * Math.cos(pitch) * far, yaw, pitch, zoom,
    sightFrom: to.sightFrom ?? from.sightFrom, alsoFrom: to.alsoFrom ?? from.alsoFrom,
  };
};

const first = (words: string) => words[0].toUpperCase() + words.slice(1);
/** What is said: the task, and what matters now. */
/** What the push says, of a run on cells: its task, and what is happening now. */
export function wordsOf(run: CellRun, floor: Pick<CellFloor, 'grille'>, forWho: string) {
  const sacks = run.board.clear.length > 0;
  const plate = run.board.plates.length > 0;
  const way = run.board.exit !== undefined;
  const task = [sacks && `Drag the sacks off ${forWho}’s way, in blue`, plate && `push the crate on to the plate, in gold${floor.grille ? ', to lift the grille' : ''}`, way && 'leave the dog’s way on, dashed white, open'].filter(Boolean)
    .map((part, n, all) => (n === all.length - 1 && n > 0 ? `and ${part}` : part)).join(', ');
  const last = run.happenings.at(-1);
  const recent = last && run.time - last.at < 2.5 ? last.kind : undefined;
  // Every plate held and still not done: what is left, for a stranger waited with the crate on the plate and nothing said,
  // the sack on the dog's own way on, which nothing marks (#466).
  const { board, state } = run;
  const left = run.took < run.time || !board.plates.every((one) => state.crates.includes(one)) ? undefined
    : board.clear.some((cell) => state.crates.includes(cell) || state.sacks.includes(cell)) ? `Something is still on ${forWho}’s way.`
    : board.exit !== undefined && !canWalk(board, state, board.exit) ? 'Something still stands in the dog’s way on, dashed white.'
    : undefined;
  const now = run.took < run.time ? `Done. ${first(forWho)} can come through.`
    : run.isStuck ? 'Stuck now: Undo.'
    : recent === 'wall' ? 'A wall that way.'
    : recent === 'narrow' ? 'Too narrow for that: only the dog goes through there.'
    : recent === 'sack' ? 'Sacks don’t push: pull it.'
    : recent === 'blocked' ? (run.holding !== undefined ? 'No room to drag it that way.' : 'Something in the way beyond it.')
    : recent === 'plate' && floor.grille ? `On the plate: the grille stirs.${left ? ` ${left}` : ''}`
    : left ?? (run.holding !== undefined ? 'It follows wherever you walk.' : undefined);
  return { task: `${first(task)}.`, ...(now && { now }) };
}

/** What Dog's things are as they stand in the castle, for the push to take up and leave as it was played. */
export interface CellStands extends Standing {
  /** Where the things stand now. */
  state: CellState;
  readonly view: ReturnType<typeof createCellStandingView> | undefined;
}

/**
 * Dog's things standing on the board from when the heist's plan has them there, solid, and left as Dog leaves them
 * (src/minigames/standing.ts, as Dog's other games stand). Its way out is the way round, which is always there: opening it
 * moves nothing.
 */
export function standCells(laid: LaidCells): CellStands {
  const { work } = laid;
  const { cells } = work.board;
  const floors = cells.map(({ y }) => y);
  const yaw = thingYaw(work);
  let [state, isPlayed, version] = [work.start, false, 0];
  let view: CellStands['view'];
  const middle = { x: cells.reduce((sum, { x }) => sum + x, 0) / cells.length, z: cells.reduce((sum, { z }) => sum + z, 0) / cells.length };
  const radius = Math.max(...cells.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z))) + 2;
  const things = () => dogsThingsAt(work, floors, yaw, state);
  return standFor(laid, {
    rooms: laid.rooms,
    around: { ...middle, y: Math.min(...floors) + 1, radius },
    shut: () => dogsShutWays(things()),
    open() {},
    show(stage) {
      const own = view = createCellStandingView(stage, things);
      return { idle: () => own.idle(), dispose: () => own.dispose() };
    },
    get view() { return view; },
    get state() { return state; },
    set state(now) { if (now !== state) version++; state = now; },
    get isPlayed() { return isPlayed; },
    set isPlayed(now) {
      if (isPlayed !== now) version++;
      isPlayed = now;
      view?.shown(!now);
    },
    get version() { return version; },
  });
}

export function cellPushing(castle: Pick<OpenCastle, 'level' | 'dressed'>, laid: LaidCells): Playing & { run: CellRun; floor: CellFloor } {
  const { work, round, forWho } = laid;
  const standing = standingFor(laid) as CellStands | undefined;
  const floor = cellFloorOf(castle, work);
  const run = startCellRun(work.board, work.start, floor, round);
  const { cells } = work.board;
  let view: ReturnType<typeof createCellView> | undefined;
  let off = 0;
  const spotOf = (cell: number) => ({ x: cells[cell].x, y: floor.floors[cell], z: cells[cell].z });
  const spot = (): Spot => {
    const { moving, state, yaw } = run;
    const [from, to] = [moving ? moving.from.dog : state.dog, moving ? moving.to.dog : state.dog];
    const k = moving ? Math.min(1, moving.done) : 0;
    const [a, b] = [cells[from], cells[to]];
    return { x: a.x + (b.x - a.x) * k, y: floor.floors[from] + (floor.floors[to] - floor.floors[from]) * k, z: a.z + (b.z - a.z) * k, yaw };
  };
  return {
    round, who: 'dachshund',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { moving, holding } = run;
      const isDone = run.took < run.time;
      const last = run.happenings.at(-1);
      const isLeaning = !moving && (last?.kind === 'blocked' || last?.kind === 'sack') && run.time - last.at < 0.7;
      return {
        ...spot(), standing: true, vy: 0,
        doing: isDone ? { feels: 'delighted' as const, play: 'proud' }
          : moving && moving.what !== 'walk' ? { feels: 'straining' as const, play: moving.what }
          : isLeaning ? { feels: 'straining' as const, play: 'lean on it' }
          : holding !== undefined ? { feels: 'straining' as const, isCarrying: true } : {},
      };
    },
    camera() {
      const done = run.took < run.time ? run.time - run.took : 0;
      const { seen } = floor;
      // With a grille, a cut to it as it begins to go up; without, the board is looked at a while first, and then down.
      if (done > 0 && seen) {
        off = done < TO_GRILLE ? 1 : 0;
        return done < TO_GRILLE ? floor.camera : seen;
      }
      const lift = done > 0 ? 1 - ease((done - (PROUD - DOWN_AGAIN)) / DOWN_AGAIN) : ease(run.time / RISE);
      off = ease(lift / LID_SHARE);
      if (lift >= 1) return floor.camera;
      const { x, y, z } = spot();
      const [dx, dz] = [floor.close.x - cells[work.entry].x, floor.close.z - cells[work.entry].z];
      const low = done > 0 ? { ...floor.close, x: x + dx, y: y + (floor.close.y - floor.floors[work.entry]), z: z + dz } : floor.close;
      return between(low, floor.camera, lift, floor.middle.y);
    },
    get says() { return wordsOf(run, floor, forWho); },
    intro: shiftsFor(forWho),
    button: '',
    isByDeeds: true,
    get deeds() {
      const [dog, ahead] = [spotOf((run.moving?.to ?? run.state).dog), { x: -Math.sin(run.yaw), z: -Math.cos(run.yaw) }];
      return run.arrows.map(({ id, kind, cell }) => {
        const thing = spotOf(cell);
        const [dx, dz] = [thing.x - dog.x, thing.z - dog.z];
        return arrowOn({ id, kind, dog, thing, high: CELL_THING / 2, isAhead: dx * ahead.x + dz * ahead.z > 0.9 * Math.hypot(dx, dz) });
      });
    },
    get actions() { return againAndUndo(run); },
    // Once it is done there is nothing to move, and nothing to undo.
    get isDone() { return run.took < run.time; },
    act: (name) => againOrUndo(name, run),
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['in the fewest moves', 'in the fewest moves'], mistakes: ['begun again once', 'times begun again'] },
    get result() { return run.result; },
    get verdict() {
      return run.result && clearedWords(run.result.grade, forWho);
    },
    get ends() { return spot(); },
    get leaves() {
      if (!run.result) return undefined;
      const { state } = run;
      const at = (cell: number) => ({ x: cells[cell].x, y: floor.floors[cell], z: cells[cell].z });
      return {
        room: floor.room,
        crates: state.crates.map(at),
        sacks: state.sacks.map(at),
        plates: run.board.plates.map((plate) => ({ at: at(plate), held: state.crates.includes(plate) })),
        fact: floor.grille ? 'grille up' as const : 'way clear' as const,
      };
    },
    others: [],
    draw(stage) {
      // While it is played it draws the things itself; once it is over, they stand where Dog left them.
      if (standing) {
        if (run.result) standing.state = run.state;
        standing.isPlayed = run.result === undefined;
      }
      (view ??= createCellView(stage, floor, run)).draw(run, off);
    },
    dispose() {
      if (standing) {
        if (run.result) standing.state = run.state;
        standing.isPlayed = false;
      }
      view?.dispose();
      view = undefined;
    },
    run, floor,
  };
}
