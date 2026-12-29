import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { isRoom } from '../src/castle/storeys';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { dogsWorkIn, DOG_MOVES } from '../src/heist/dogsWork';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { BESIDE, cellFloorOf, cellPushing, type CellFloor } from '../src/minigames/push/cellsOnPage';
import type { CellRun } from '../src/minigames/push/cellRun';
import type { Asked } from '../src/minigames/frame';
import { pressed } from '../src/minigames/pressed';
import { roomInPicture } from '../src/minigames/push/place';
import { createMeshLevel } from '../src/player/meshLevel';
import { sharedFirstCastles } from './helpers/firstCastle';

/** A heist where Dog stops in the crossing first and another of them after, and her push is laid there for those two. */
function pushOnCrossing({ planned: { plan: made }, pushed }: { planned: Planned; pushed: () => Pushed | undefined }) {
  const asked = made.critical!.places?.find(({ asked: { is } }) => is === 'crossing');
  if (!asked?.given || asked.asked.by[0].who !== 'dachshund') return undefined;
  const own = pushed();
  if (!own) return undefined;
  const { dressed, told: { plan: heist }, work } = own;
  const crossing = heist.places!.find(({ is }) => is === 'crossing');
  if (!crossing || work.dogBeat !== crossing.by[0].beat || work.forBeat !== crossing.by[1].beat || work.floor !== crossing.floor) return undefined;
  const isIn = (cell: string | undefined) => { const room = dressed.storeys.at(work.floor, cell); return isRoom(room) && room.id === crossing.room; };
  const inCrossing = work.board.cells.map(({ id }) => id).filter(isIn);
  if (!inCrossing.length) return undefined;
  // By the crossing's own rule the plate is on a square off every way: where that gives none, it is laid there by the plain rules.
  return { crossing, work, inCrossing, isAside: work.board.plates.every((plate) => crossing.aside.includes(work.board.cells[plate].id)) };
}

/** Dog's push in a heist, with what the tests below want of it. */
function pushOf({ plan: made, dressed: own }: Planned) {
  const dressed = own ?? dressCastle(made);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const told = planFromAnswer(dressed, graph, level)!;
  const work = dogsWorkIn(told.plan, dressed.storeys, graph);
  return work && { plan: made, dressed, level, graph, told, work };
}
type Pushed = NonNullable<ReturnType<typeof pushOf>>;

// Bearbridge's castles, with crossings, each planned and its push laid once for all the describes below, which each look
// among them for the first that have what they are about: planned again for each, the file took over two minutes.
// Each push is laid only when a search asks for it, and then once: most castles are passed over by their plan alone.
// Where Bearbridge's heist ends in its vault (#407) the first two of these cases are found in other castles.
const castlesOf = (id: string) => sharedFirstCastles({ id, wish: { crossings: 1 }, among: 40 }, (planned) => {
  let pushed: Pushed | undefined | null = null;
  return { planned, pushed: () => (pushed === null ? (pushed = pushOf(planned)) : pushed) };
});
const firstOf = castlesOf('bearbridge');

// Dog's push on a crossing laid out for it (#227, #312), in the first of Owlscar's castles that have one. Without the
// rule that they meet anywhere in a wide one (#350), where Dog's way ends at one end and the other's goes through the far
// one, the first forty have it only once.
describe('Dog’s push on a crossing', () => {
  let found: readonly NonNullable<ReturnType<typeof pushOnCrossing>>[];
  castlesOf('owlscar')({ what: 'Dog’s push on their crossing, with the plate off every way', least: 2, among: 40, has: (made) => { const own = pushOnCrossing(made); return own?.isAside ? own : undefined; } }, (all) => { found = all; });

  it('lays its board on the crossing’s squares with nothing on them', () => {
    for (const { crossing, work, inCrossing } of found) {
      for (const cell of inCrossing) expect(crossing.clear, cell).toContain(cell);
      expect(work.moves).toBeGreaterThanOrEqual(DOG_MOVES[0]);
      expect(work.moves).toBeLessThanOrEqual(DOG_MOVES[1]);
    }
  });
});

/** How far into a beat's way it first comes to a cell of some, in metres; undefined if it never does. */
function farInto(heist: ReturnType<typeof planFromAnswer> & object, graph: ReturnType<typeof buildNavGraph>, storeys: DressedCastle['storeys'], beat: number, floor: number, isThere: (cell: string) => boolean) {
  const { path } = heist.plan.beats[beat].route;
  let far = 0;
  for (let k = 0; k < path.length; k++) {
    if (k > 0) far += Math.hypot(graph.x[path[k]] - graph.x[path[k - 1]], graph.y[path[k]] - graph.y[path[k - 1]]) * 2;
    if (graph.floor[path[k]] === floor && isThere(storeys.cellAt(graph.x[path[k]], graph.y[path[k]]) ?? '')) return far;
  }
  return undefined;
}


// Of the places where Dog's way and the other's meet, the one the other comes to soonest in their scene (#350): where Dog
// has a crossing and the board is not on it, it is nearer the start of its scene than the crossing is of the crossing's.
// Taking the crossing first, as was done, no castle has it.
describe('Dog’s push nearer than her crossing', () => {
  let found: readonly { far: number; crossingFar: number }[];
  castlesOf('goosemere')({ what: 'Dog’s push off her crossing, nearer the start of its scene', least: 1, among: 20, has: (made) => {
    const own = made.pushed();
    const crossing = own?.told.plan.places?.find(({ is, by }) => is === 'crossing' && by[0].who === 'dachshund');
    if (!own || !crossing) return undefined;
    const { dressed: { storeys }, graph, told, work } = own;
    const inRoom = (room: string, floor: number) => (cell: string) => { const at = storeys.at(floor, cell); return isRoom(at) && at.id === room; };
    if (work.board.cells.some(({ id }) => inRoom(crossing.room, work.floor)(id))) return undefined;
    const on = new Set(work.board.cells.map(({ id }) => id));
    const far = farInto(told, graph, storeys, work.forBeat, work.floor, (cell) => on.has(cell));
    const crossingFar = farInto(told, graph, storeys, crossing.by[1].beat, crossing.floor, inRoom(crossing.room, crossing.floor));
    return far === undefined || crossingFar === undefined ? undefined : { far, crossingFar };
  } }, (all) => { found = all; });

  it('is where the one it is for comes sooner in their scene than to the crossing', () => {
    for (const { far, crossingFar } of found) expect(far).toBeLessThan(crossingFar);
  });
});

// A stranger took the floor of the board's own room, off the board, for the board's, and pushed a crate into the corner (#350).
describe('the floor round Dog’s board', () => {
  let found: readonly Pushed[];
  firstOf({ what: 'Dog’s push in a room larger than its board', least: 1, among: 20, has: (made) => {
    const own = made.pushed();
    if (!own) return undefined;
    const { storeys } = own.dressed;
    const on = new Set(own.work.board.cells.map(({ id }) => id));
    const rooms = new Set(own.work.board.cells.flatMap(({ id }) => { const room = storeys.at(own.work.floor, id); return isRoom(room) ? [room.id] : []; }));
    return [...storeys.cells.keys()].some((id) => { const room = storeys.at(own.work.floor, id); return !on.has(id) && isRoom(room) && rooms.has(room.id); }) ? own : undefined;
  } }, (all) => { found = all; });

  it('is darkened wherever it is not on the board, in the board’s own rooms too', () => {
    for (const { dressed, level, work } of found) {
      const { storeys } = dressed;
      const { beside } = cellFloorOf({ level, dressed }, work);
      const on = new Set(work.board.cells.map(({ id }) => id));
      const rooms = new Set(work.board.cells.flatMap(({ id }) => { const room = storeys.at(work.floor, id); return isRoom(room) ? [room.id] : []; }));
      const isInRooms = (id: string) => { const room = storeys.at(work.floor, id); return isRoom(room) && rooms.has(room.id); };
      // As far as the picture is dark: a wall-walk goes on beyond that.
      const { cells } = work.board;
      const [mx, mz] = [cells.reduce((sum, { x }) => sum + x, 0) / cells.length, cells.reduce((sum, { z }) => sum + z, 0) / cells.length];
      const off = [...storeys.cells.values()].filter(({ id, centre: [x, y] }) => !on.has(id) && isInRooms(id) && Math.hypot(x - mx, -y - mz) < BESIDE);
      expect(off.length).toBeGreaterThan(0);
      const corners = new Set(beside.map((rim) => rim.map(([x, z]) => `${x.toFixed(3)} ${z.toFixed(3)}`).join()));
      for (const { sides } of off) expect(corners.has(sides.map(({ from: [x, y] }) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join())).toBe(true);
    }
  });
});

const pushingIn = ({ dressed, level, work }: Pushed) => cellPushing({ level, dressed }, { work, round: 1, forWho: 'Mouse', rooms: [] });

/** The stick pointed from the dog's cell to another, as the picture has right and up. */
function toward(run: CellRun, floor: CellFloor, cell: number) {
  const { cells } = run.board;
  const [dx, dz] = [cells[cell].x - cells[run.state.dog].x, cells[cell].z - cells[run.state.dog].z];
  const [right, up] = [dx * floor.right.x + dz * floor.right.z, dx * floor.away.x + dz * floor.away.z];
  const length = Math.hypot(right, up) || 1;
  return { right: right / length, up: up / length };
}

/** Dog's push played its best way, as a player with the stick and the arrows would, after `idle` seconds of looking. */
function playOut(playing: ReturnType<typeof cellPushing>, idle = 0) {
  const { run, floor } = playing;
  const still = { right: 0, up: 0, press: false, isHeld: false };
  for (let t = 0; t < idle; t += TICK) playing.tick!(TICK, still);
  let [steps, at] = [run.solution(), 0];
  for (let i = 0; i < 20_000 && run.took >= run.time; i++) {
    const next = steps[at];
    let asked: Asked = still;
    if (next && !run.moving) {
      const { holding, to } = next;
      const arrow = run.arrows.find(({ kind, cell }) => (holding !== undefined ? kind === 'pull' && cell === holding : kind === 'push' && cell === to));
      if (holding !== undefined && !arrow) throw new Error('no arrow to pull it by');
      asked = { ...still, ...((holding !== undefined || !arrow) && toward(run, floor, to)), ...(arrow && { deeds: pressed(run.arrows, arrow.id) }) };
    }
    const wasMoving = run.moving;
    playing.tick!(TICK, asked);
    const moving = run.moving as CellRun['moving'];
    if (next && !wasMoving && moving?.to.dog === next.to) at++;
    else if (next && !run.moving && run.happenings.at(-1)?.kind === 'blocked') [steps, at] = [run.solution(), 0];
  }
}
const TICK = 1 / 60;

/** Where the highest and the lowest of some points are on the board's picture, as shares of half its height from the middle. */
function heightsOn(view: { x: number; y: number; z: number; zoom?: number; yaw: number; pitch: number }, points: readonly { x: number; y: number; z: number }[]) {
  const [far, near] = [1000, -1000];
  const highest = -roomInPicture(view, view.yaw, view.pitch, points, { top: 0, foot: near, side: far, corner: near, cornerTop: near });
  const lowest = roomInPicture(view, view.yaw, view.pitch, points, { top: far, foot: 0, side: far, corner: near, cornerTop: near });
  return { highest, lowest };
}

// What strangers found of the push in a heist (#466): the board a third of the screen high, with the words over its top
// row; Undo, Again and Take hold still up once it was done; and "Cleared, in the end." after one Undo, as a sneer.
describe('Dog’s push, as it is seen and told', () => {
  let found: readonly Pushed[];
  firstOf({ what: 'Dog’s push with a grille', least: 1, among: 20, has: (made) => { const own = made.pushed(); return own?.work.grille ? own : undefined; } }, (all) => { found = all; });

  it('has the board under the words, and more than half the picture high', () => {
    for (const own of found) {
      const { floor, run } = pushingIn(own);
      // The rims of the board's cells, on their floors: what is seen of it.
      const rims = run.board.cells.flatMap(({ rim }, i) => (rim ?? []).map(([x, z]) => ({ x, y: floor.floors[i], z })));
      const { highest, lowest } = heightsOn(floor.camera, rims);
      // The words reach down to 0.42 half-heights above the middle on a phone held sideways.
      expect(highest).toBeLessThan(0.42);
      expect(highest - lowest).toBeGreaterThan(1);
    }
  });

  it('is done once all is done, and then has nothing to take hold of or undo', () => {
    for (const own of found) {
      const playing = pushingIn(own);
      expect(playing.isDone).toBe(false);
      playOut(playing);
      expect(playing.isDone).toBe(true);
      expect(playing.result).toBeUndefined();
    }
  });

  it('never sneers at whoever took a while', () => {
    for (const own of found) {
      const verdicts = new Map<string, string>();
      // Its quality is 1.25 less half the seconds over the par: well to 1.1 pars, slowly to 1.8 and badly after. So it is
      // played at once, and again after looking at it till its end comes at 1.45 pars, and at 2.2.
      let playing = pushingIn(own);
      playOut(playing);
      const quick = playing.run.took;
      const still = { right: 0, up: 0, press: false, isHeld: false };
      for (const pars of [0, 1.45, 2.2]) {
        if (pars) playOut(playing = pushingIn(own), pars * playing.par - quick);
        for (let t = 0; t < 3 && !playing.result; t += TICK) playing.tick!(TICK, still);
        verdicts.set(playing.result!.grade, playing.verdict!);
      }
      expect(verdicts.get('slowly')).toBe('Cleared. Mouse can come through.');
      expect(verdicts.get('badly')).toBe('Cleared, though it took some shifting.');
      expect(verdicts.get('well')).toBe('Cleared, and quick. Mouse won’t even slow down.');
    }
  });
});

// A stranger's stick on a board lying on the picture's diagonal went down-left for left (#466). In the first twenty boards of
// Bearbridge, seven had every step of their best way on the diagonal, until the camera faced square to most of their links.
describe('Dog’s board square to the picture', () => {
  let found: readonly Pushed[];
  firstOf({ what: 'Dog’s push', least: 5, among: 20, has: (made) => made.pushed() }, (all) => { found = all; });

  it('has most steps of its best way straight up, down, left or right on the picture', () => {
    for (const own of found) {
      const { floor, run } = pushingIn(own);
      const { cells } = run.board;
      let [at, straight, all] = [run.state.dog, 0, 0];
      for (const { to } of run.solution()) {
        const [dx, dz] = [cells[to].x - cells[at].x, cells[to].z - cells[at].z];
        const turn = (Math.atan2(dx * floor.right.x + dz * floor.right.z, dx * floor.away.x + dz * floor.away.z) * 180) / Math.PI;
        // Within 20 degrees of a quarter turn.
        if (Math.abs((((turn % 90) + 90) % 90) - 45) > 25) straight++;
        all++;
        at = to;
      }
      expect(straight).toBeGreaterThan(all / 2);
    }
  });
});
