// Dog's push on the castle's own cells, played tick by tick as plain numbers, so that a script can play it (#94, docs/PUSH.md).
// The stick points the dog at the next cell nearest the way it points, and it goes a cell at a time for as long as it is
// held. A thing beside the dog has an arrow (docs/DEEDS.md): out of a crate, which is only pushed, and into a sack, which is
// only pulled. A press is one cell, and held it goes on; a sack held comes after wherever the stick points the dog. Undo goes back a move of a thing at a time, as far as one likes; Again goes back to the start. Once the things
// stand where it can no longer be done, paw prints show the thing moved last, and where it was.
import { createUndos } from '../again';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { bestStep, distancesToDone, isDone, keyOf, SIZE, stepCells, type CellBoard, type CellState, type CellStep } from './cells';
import { STEP } from './measures';
import { PROUD } from './run';

export type CellKind = 'walk' | 'push' | 'pull' | 'blocked' | 'sack' | 'wall' | 'narrow' | 'plate' | 'stuck' | 'again' | 'undo' | 'done';

/** Level unit ways in the drawing, along which the stick's right and up point on the picture. */
export interface StickWays { readonly right: { readonly x: number; readonly z: number }; readonly away: { readonly x: number; readonly z: number } }

/** An arrow on a thing beside the dog: out of a crate, for a push, and into a sack, for a pull. `cell` is where it stands. */
export interface CellArrow { readonly id: string; readonly kind: 'push' | 'pull'; readonly cell: number }

export interface CellRun {
  readonly board: CellBoard;
  readonly start: CellState;
  readonly round: Round;
  readonly par: number;
  /** Moves of things in the best way from the start. */
  readonly best: number;
  readonly state: CellState;
  /** The sack the dog holds, by its cell. */
  readonly holding: number | undefined;
  /** The way the dog faces, as a turn about the upright. */
  readonly yaw: number;
  readonly moving: { readonly from: CellState; readonly to: CellState; readonly what: Exclude<CellStep, 'blocked'>; readonly done: number } | undefined;
  readonly time: number;
  readonly took: number;
  /** Moves of things since the start or the last Again, those undone too. */
  readonly moves: number;
  readonly again: number;
  readonly canUndo: boolean;
  /** Whether it can no longer be done from where the things stand. */
  readonly isStuck: boolean;
  /** While stuck: the thing moved last, where it stands and where it was, to be put back. */
  readonly prints: { readonly at: number; readonly back: number } | undefined;
  /** What an arrow on a thing would do, each only where it would go. Under way, it is of where the step ends, so that a press then is kept. */
  readonly arrows: readonly CellArrow[];
  readonly happenings: readonly Happening<CellKind>[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
  beginAgain(): void;
  undo(): void;
  /** The cells to step to from here along the best way, each with the sack held, for scripts and the checks. */
  solution(): { to: number; holding?: number }[];
}

/** A push of the stick less than this is no push; and a cell further from the way it points than this turn is not taken. */
const DEAD = 0.45;
const WIDEST = Math.cos((55 * Math.PI) / 180);
/** The stick within so much of the way it pointed for the last step is held the same way: within about 25°. */
const SAME_WAY = Math.cos((25 * Math.PI) / 180);
/** Held on the same way, the dog goes on only after so long, in seconds: a short push is one cell. */
const REPEAT = { walk: 0.12, thing: 0.3 };
/** Pulled with the stick at rest, a sack waits so long for the stick to point, in seconds; or until the arrow is let go. Then the dog backs straight away from it. */
const WAITS = 0.22;
/** A step between cells, which are farther apart than squares, takes so much longer than one between squares. */
const LONGER = 1.6;
const MOST_KEPT = 24;
/** The par: so long for each step of the best way, and so long besides for thinking, in seconds. */
const PAR = { step: 0.6, thinking: 12 };

/** Every position's distance from done, searched once for the whole board: so far that none that can be done is missed. */
export const depthsOf = (board: CellBoard, start: CellState) => distancesToDone(board, start.crates.length, start.sacks.length, 10_000);

export function startCellRun(board: CellBoard, start: CellState, ways: StickWays, round: Round, depth = depthsOf(board, start)): CellRun {
  const { cells } = board;
  const steps = (() => {
    let [at, count, things] = [start, 0, 0];
    for (let after = bestStep(board, depth, at); after; after = bestStep(board, depth, at)) {
      if (after.crates.join() !== at.crates.join() || after.sacks.join() !== at.sacks.join()) things++;
      [at, count] = [after, count + 1];
    }
    return { count, things };
  })();
  const par = Math.round(steps.count * PAR.step + PAR.thinking);
  let state = start;
  let holding: number | undefined;
  let yaw = 0;
  let moving: CellRun['moving'];
  let [time, moves, again] = [0, 0, 0];
  /** The positions before each move of a thing, the latest last. */
  const undos = createUndos<CellState>();
  let solvedAt: number | undefined;
  let result: MinigameResult | undefined;
  /** An arrow pressed and not begun on yet; and the one that has the dog now, whose name stays as its thing moves on. */
  let pressed: string | undefined;
  let grip: { readonly id: string; readonly kind: 'push' | 'pull'; readonly cell: number; readonly at: number; hasGone: boolean } | undefined;
  /** The way the stick pointed for the step just done, held since, and when the stick held that way may go on. */
  let [heldWay, goesOn] = [undefined as { x: number; y: number } | undefined, 0];
  const happenings: Happening<CellKind>[] = [];
  let number = 0;
  const tell = (kind: CellKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  const stuckAt = (one: CellState) => !depth.has(keyOf(one));
  /** The cell next to the dog nearest the way the stick points, of those in `among`. */
  const pointedAt = (asked: Asked, among: readonly number[]) => {
    if (Math.hypot(asked.right, asked.up) < DEAD) return undefined;
    const [wx, wz] = [ways.right.x * asked.right + ways.away.x * asked.up, ways.right.z * asked.right + ways.away.z * asked.up];
    const length = Math.hypot(wx, wz);
    const here = cells[state.dog];
    let best: { cell: number; dot: number } | undefined;
    for (const cell of among) {
      const [dx, dz] = [cells[cell].x - here.x, cells[cell].z - here.z];
      const dot = (dx * wx + dz * wz) / (Math.hypot(dx, dz) * length || 1);
      if (dot >= WIDEST && (!best || dot > best.dot)) best = { cell, dot };
    }
    return best?.cell;
  };
  /** Straight back from a sack, or as nearly so as there is room. */
  const backFrom = (from: CellState, sack: number) => {
    const here = cells[from.dog];
    const off = (cell: number) => { const [dx, dz] = [here.x - cells[cell].x, here.z - cells[cell].z]; const long = Math.hypot(dx, dz) || 1; return { x: dx / long, z: dz / long }; };
    const away = off(sack);
    const dot = (cell: number) => { const { x, z } = off(cell); return -(x * away.x + z * away.z); };
    return board.walks[from.dog].filter((cell) => cell !== sack && stepCells(board, from, cell, sack).what === 'pull').sort((a, b) => dot(b) - dot(a))[0] as number | undefined;
  };
  const arrowsFrom = (from: CellState, own: { id: string; cell: number } | undefined): CellArrow[] => [
    ...from.crates.filter((cell) => stepCells(board, from, cell).what === 'push').map((cell) => ({ kind: 'push' as const, cell })),
    ...from.sacks.filter((cell) => board.next[from.dog].includes(cell) && backFrom(from, cell) !== undefined).map((cell) => ({ kind: 'pull' as const, cell })),
  ].map((arrow) => {
    const id = `${arrow.kind} ${arrow.cell}`;
    return { ...arrow, id: own?.cell === arrow.cell ? own.id : id === own?.id ? `${id} too` : id };
  });
  /** Where the thing that the dog has is, once the step under way is over. */
  const gripAfter = () => {
    if (!grip || !moving || moving.what === 'walk') return grip;
    const moved = [...moving.to.crates, ...moving.to.sacks].find((cell) => !moving!.from.crates.includes(cell) && !moving!.from.sacks.includes(cell));
    return moved === undefined ? grip : { ...grip, cell: moved };
  };
  const told = (kind: CellKind) => { if (happenings.at(-1)?.kind !== kind || time - happenings.at(-1)!.at > 0.6) tell(kind); };
  /** Sets out for a cell, with the sack that it pulls, or says what stops it. */
  function goes(to: number, way?: { x: number; y: number }) {
    const done = stepCells(board, state, to, holding);
    if (done.what === 'blocked') {
      // A thing that would go through a way only the dog goes through.
      const through = state.crates.includes(to) ? board.beyond.get(state.dog * SIZE + to) ?? -1 : -1;
      const isNarrow = (through >= 0 && board.walks[to].includes(through) && !board.next[to].includes(through))
        || (holding !== undefined && !board.next[state.dog].includes(holding));
      // A sack walked into: it is dragged, never pushed (a stranger took it that something stood beyond it).
      told(isNarrow ? 'narrow' : holding === undefined && state.sacks.includes(to) ? 'sack' : 'blocked');
      if (grip) grip.hasGone = true;
      return;
    }
    // Dragging a sack, the dog walks backwards, facing it.
    if (done.what !== 'pull') yaw = yawTo(state.dog, to);
    if (done.what !== 'walk') {
      undos.keep(state);
      moves++;
    }
    if (grip) grip.hasGone = true;
    heldWay = way;
    tell(done.what);
    moving = { from: state, to: done.state, what: done.what, done: 0 };
  }
  const yawTo = (from: number, to: number) => Math.atan2(-(cells[to].x - cells[from].x), -(cells[to].z - cells[from].z));

  return {
    board, start, round, par, best: steps.things,
    get state() { return state; },
    get holding() { return holding; },
    get yaw() { return yaw; },
    get moving() { return moving; },
    get time() { return time; },
    get took() { return solvedAt ?? time; },
    get moves() { return moves; },
    get again() { return again; },
    get canUndo() { return undos.count > 0 && solvedAt === undefined; },
    get isStuck() { return solvedAt === undefined && stuckAt(state); },
    get prints() {
      if (solvedAt !== undefined || !stuckAt(state)) return undefined;
      // The last move of a thing, to be put back: Undo, once or more, until it can be done again.
      const was = undos.last;
      if (!was) return undefined;
      const [before, after] = [[...was.crates, ...was.sacks], [...state.crates, ...state.sacks]];
      const back = before.find((cell) => !after.includes(cell));
      const at = after.find((cell) => !before.includes(cell));
      return back === undefined || at === undefined ? undefined : { at, back };
    },
    get arrows() { return solvedAt === undefined ? arrowsFrom(moving?.to ?? state, gripAfter()) : []; },
    get happenings() { return happenings; },
    get result() { return result; },

    tick(seconds, asked) {
      time += seconds;
      if (solvedAt !== undefined) {
        if (!result && time - solvedAt >= PROUD) {
          result = judge({ seconds: solvedAt, par, noises: 0, mistakes: again, clean: moves === steps.things ? 1 : 0 });
          tell('done');
        }
        return;
      }
      let held: string | undefined;
      for (const [id, done] of asked.deeds ?? []) {
        if (done.isPressed) pressed = id;
        if (done.isHeld) held = id;
      }
      if (moving) {
        moving = { ...moving, done: moving.done + seconds / (STEP[moving.what] * LONGER) };
        if (moving.done < 1) return;
        const { from, to, what } = moving;
        grip = gripAfter();
        moving = undefined;
        goesOn = time + (what === 'walk' ? REPEAT.walk : REPEAT.thing);
        state = to;
        if (what === 'push' && board.plates.some((plate) => to.crates.includes(plate) && !from.crates.includes(plate))) tell('plate');
        if (isDone(board, state)) {
          solvedAt = time;
          holding = undefined;
          return;
        }
        if (what !== 'walk' && stuckAt(state) && !stuckAt(from)) tell('stuck');
      }
      if (pressed !== undefined) {
        const arrow = arrowsFrom(state, grip).find(({ id }) => id === pressed);
        grip = arrow && { ...arrow, at: time, hasGone: false };
        pressed = undefined;
        if (arrow) yaw = yawTo(state.dog, arrow.cell);
      } else if (grip && held !== grip.id && grip.hasGone) grip = undefined;
      holding = grip?.kind === 'pull' ? grip.cell : undefined;
      if (grip?.kind === 'push') {
        const { cell } = grip;
        if (grip.hasGone && time < goesOn) return;
        if (stepCells(board, state, cell).what === 'push') goes(cell);
        else grip = undefined;
        return;
      }
      // Held the same way as for the step just done, the next goes only after a moment: a short push is one cell, whatever
      // cell is next that way.
      const length = Math.hypot(asked.right, asked.up);
      const way = length < DEAD ? undefined : { x: asked.right / length, y: asked.up / length };
      if (!way || !heldWay || way.x * heldWay.x + way.y * heldWay.y < SAME_WAY) heldWay = undefined;
      if (grip) {
        // The stick says where the sack is pulled to; at rest, or still pointed at the sack, it comes straight back.
        const { cell } = grip;
        const to = pointedAt(asked, board.walks[state.dog].filter((one) => one !== cell));
        if (to === undefined ? (grip.hasGone ? time < goesOn : held === grip.id && !way && time < grip.at + WAITS) : heldWay && time < goesOn) return;
        const back = to ?? backFrom(state, cell);
        if (back === undefined) grip = holding = undefined;
        else goes(back, way);
        return;
      }
      if (!way || (heldWay && time < goesOn)) return;
      const to = pointedAt(asked, board.walks[state.dog]);
      if (to === undefined) told('wall');
      else goes(to, way);
    },

    beginAgain() {
      if (solvedAt !== undefined) return;
      [state, grip, holding, moving] = [start, undefined, undefined, undefined];
      undos.clear();
      moves = 0;
      again++;
      tell('again');
    },

    undo() {
      if (!undos.count || solvedAt !== undefined) return;
      [state, grip, holding, moving] = [undos.back()!, undefined, undefined, undefined];
      tell('undo');
    },

    solution() {
      const out: { to: number; holding?: number }[] = [];
      let at = state;
      for (let after = bestStep(board, depth, at); after; after = bestStep(board, depth, at)) {
        // A pull leaves a sack where the dog was; the sack it came from is the one held.
        const pulled = at.sacks.find((sack) => !after.sacks.includes(sack));
        out.push(pulled !== undefined && after.sacks.includes(at.dog) ? { to: after.dog, holding: pulled } : { to: after.dog });
        at = after;
      }
      return out;
    },
  };
}
