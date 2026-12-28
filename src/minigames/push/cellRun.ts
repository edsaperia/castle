// Dog's push on the castle's own cells, played tick by tick as plain numbers, so that a script can play it (#94, docs/PUSH.md).
// The stick points the dog at the next cell nearest the way it points, and it goes a cell at a time for as long as it is
// held. The button takes hold of a sack beside the dog, and lets go: walking on with it drags it after. Crates are only
// pushed. Undo goes back a move of a thing at a time, as far as one likes; Again goes back to the start. Once the things
// stand where it can no longer be done, paw prints show the thing moved last, and where it was.
import { createUndos } from '../again';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { bestStep, distancesToDone, isDone, keyOf, SIZE, stepCells, type CellBoard, type CellState, type CellStep } from './cells';
import { STEP } from './measures';
import { PROUD } from './run';

export type CellKind = 'walk' | 'push' | 'pull' | 'blocked' | 'sack' | 'wall' | 'narrow' | 'hold' | 'let go' | 'nothing to hold' | 'crate' | 'plate' | 'stuck' | 'again' | 'undo' | 'done';

/** Level unit ways in the drawing, along which the stick's right and up point on the picture. */
export interface StickWays { readonly right: { readonly x: number; readonly z: number }; readonly away: { readonly x: number; readonly z: number } }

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
  /** The sack a tap would take hold of now, if any. */
  readonly wouldTake: number | undefined;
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
  let tapped = false;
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
  const sacksBeside = () => state.sacks.filter((sack) => board.next[state.dog].includes(sack));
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
    get wouldTake() {
      if (holding !== undefined || moving || solvedAt !== undefined) return undefined;
      const beside = sacksBeside();
      return beside.length === 1 ? beside[0] : undefined;
    },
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
      if (asked.press) tapped = true;
      if (moving) {
        moving = { ...moving, done: moving.done + seconds / (STEP[moving.what] * LONGER) };
        if (moving.done < 1) return;
        const { from, to, what } = moving;
        moving = undefined;
        goesOn = time + (what === 'walk' ? REPEAT.walk : REPEAT.thing);
        state = to;
        if (what === 'pull') holding = from.dog;
        if (what === 'push' && board.plates.some((plate) => to.crates.includes(plate) && !from.crates.includes(plate))) tell('plate');
        if (isDone(board, state)) {
          solvedAt = time;
          holding = undefined;
          return;
        }
        if (what !== 'walk' && stuckAt(state) && !stuckAt(from)) tell('stuck');
      }
      const press = tapped;
      tapped = false;
      if (press) {
        if (holding !== undefined) {
          holding = undefined;
          tell('let go');
        } else {
          const beside = sacksBeside();
          const taken = pointedAt(asked, beside) ?? (beside.length === 1 ? beside[0] : undefined);
          if (taken !== undefined) {
            holding = taken;
            yaw = yawTo(state.dog, taken);
            tell('hold');
            return;
          }
          tell(state.crates.some((crate) => board.walks[state.dog].includes(crate)) ? 'crate' : 'nothing to hold');
        }
      }
      // Held the same way as for the step just done, the next goes only after a moment: a short push is one cell, whatever
      // cell is next that way.
      const length = Math.hypot(asked.right, asked.up);
      const way = length < DEAD ? undefined : { x: asked.right / length, y: asked.up / length };
      if (!way || !heldWay || way.x * heldWay.x + way.y * heldWay.y < SAME_WAY) heldWay = undefined;
      if (!way || (heldWay && time < goesOn)) return;
      const told = (kind: CellKind) => { if (happenings.at(-1)?.kind !== kind || time - happenings.at(-1)!.at > 0.6) tell(kind); };
      const to = pointedAt(asked, board.walks[state.dog].filter((cell) => cell !== holding));
      if (to === undefined) {
        told('wall');
        return;
      }
      const done = stepCells(board, state, to, holding);
      if (done.what === 'blocked') {
        // A thing that would go through a way only the dog goes through.
        const through = state.crates.includes(to) ? board.beyond.get(state.dog * SIZE + to) ?? -1 : -1;
        const isNarrow = (through >= 0 && board.walks[to].includes(through) && !board.next[to].includes(through))
          || (holding !== undefined && !board.next[state.dog].includes(holding));
        // A sack walked into: it is dragged, never pushed (a stranger took it that something stood beyond it).
        told(isNarrow ? 'narrow' : holding === undefined && state.sacks.includes(to) ? 'sack' : 'blocked');
        return;
      }
      // Dragging a sack, the dog walks backwards, facing it.
      if (done.what !== 'pull') yaw = yawTo(state.dog, to);
      if (done.what !== 'walk') {
        undos.keep(state);
        moves++;
      }
      heldWay = way;
      tell(done.what);
      moving = { from: state, to: done.state, what: done.what, done: 0 };
    },

    beginAgain() {
      if (solvedAt !== undefined) return;
      [state, holding, moving] = [start, undefined, undefined];
      undos.clear();
      moves = 0;
      again++;
      tell('again');
    },

    undo() {
      if (!undos.count || solvedAt !== undefined) return;
      [state, holding, moving] = [undos.back()!, undefined, undefined];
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
