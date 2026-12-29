// Dog's push played, tick by tick, as plain numbers, so that a script can play it (docs/PUSH.md). The stick points the dog
// along a row or a column, whichever is nearer, and it goes a square at a time for as long as it is held. The button takes
// hold of the crate before it, and lets go. One press begins again; another undoes the last move of a crate.
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { HELP_AFTER } from '../again';
import { STEP } from './measures';
import { fitPortcullis } from '../../doorFitting';
import type { ArchedWay } from '../../doorFitting';
import { backOf, isSolved, next, solve, step, stepsOf, WAYS, type Move, type Puzzle, type PushState, type StepKind, type Way } from './puzzle';

export type PushKind = 'walk' | 'push' | 'pull' | 'blocked' | 'hold' | 'let go' | 'nothing to hold' | 'plate' | 'again' | 'undo' | 'help' | 'done';

export interface PushRun {
  readonly puzzle: Puzzle;
  readonly round: Round;
  readonly state: PushState;
  /** The way the dog faces, and whether it holds the crate there. */
  readonly facing: Way;
  readonly holding: boolean;
  /** The step under way, and how far through it, from 0 to 1. */
  readonly moving: { readonly from: PushState; readonly to: PushState; readonly what: StepKind; readonly way: Way; readonly done: number } | undefined;
  readonly time: number;
  /** How long it has taken: it stands still once every plate is held. */
  readonly took: number;
  /** Moves of crates made since the start or the last time it began again, those undone too: an undo is not free. */
  readonly moves: number;
  readonly again: number;
  /** The next move of the best solution from here, once help is shown. */
  readonly help: Move | undefined;
  readonly happenings: readonly Happening<PushKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** Whether there is a move to undo. */
  readonly canUndo: boolean;
  /** What stopped the last step that would not go: a crate with something behind it, no room to back into, or stone. */
  readonly blocked: 'crate' | 'pull' | 'barrel' | 'stone' | undefined;
  /** The square of the crate a tap would take hold of now, if any: the one before the dog, or the only one beside it. */
  readonly wouldTake: number | undefined;
  tick(seconds: number, asked: Asked): void;
  beginAgain(): void;
  undo(): void;
  /** The dog's steps from here along the best solution, for scripts that play it and for the checks. */
  solution(): { way: Way; holding: boolean }[];
}

/** A push of the stick less than this is no push. */
const DEAD = 0.45;
/**
 * After a step, the stick still held the same way goes on only after so long, in seconds: a short push is one square,
 * and a crate is never moved twice by one push of the thumb. Pointed afresh, the dog goes at once.
 */
const REPEAT = { walk: 0.12, crate: 0.3 };
/**
 * How far up a grille is, 0 to 1: from `GRILLE_WAITS` seconds after the last crate lands, while the camera comes down to
 * it, over `GRILLE_RISES` seconds, eased.
 */
export const GRILLE_WAITS = 0.5;
export const GRILLE_RISES = 1.4;
/**
 * How far the grille goes up: as far as a portcullis drawn up is, with its spikes hanging under the arch, and not into the
 * wall above, where nobody saw it go (#466).
 */
export const grilleRise = (way: ArchedWay): number => fitPortcullis(way)?.raised ?? way.top;
export const grilleUp = (run: Pick<PushRun, 'time' | 'took'>): number => {
  const k = Math.min(1, Math.max(0, (run.time - run.took - GRILLE_WAITS) / GRILLE_RISES));
  return k * k * (3 - 2 * k);
};
/** How long the dog stands proud before it is over. */
export const PROUD = 2.4;
const MOST_KEPT = 24;

/** The way the stick points, if far enough: along whichever of a row or a column is nearer. */
export function wayOf(right: number, up: number): Way | undefined {
  if (Math.hypot(right, up) < DEAD) return undefined;
  return Math.abs(up) >= Math.abs(right) ? (up > 0 ? 0 : 2) : right > 0 ? 1 : 3;
}

export function startPush(puzzle: Puzzle, round: Round, par: number): PushRun {
  const { board } = puzzle;
  let state = puzzle.start;
  let facing: Way = 0;
  let holding = false;
  let moving: PushRun['moving'];
  let [time, moves, again] = [0, 0, 0];
  let last: PushState | undefined;
  let help: Move | undefined;
  let isHelped = false;
  let solvedAt: number | undefined;
  /** A tap made while a step was under way, kept for when it ends: one is never lost. */
  let tapped = false;
  /** The way of the step just done, held since, and when the stick held that way may go on. */
  let [heldWay, goesOn] = [undefined as Way | undefined, 0];
  let blocked: PushRun['blocked'];
  let result: MinigameResult | undefined;
  const happenings: Happening<PushKind>[] = [];
  let number = 0;
  const tell = (kind: PushKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  /** The ways from the dog to the crates beside it. */
  const besideWays = () => WAYS.filter((one) => {
    const square = next(board, state.dog, one);
    return square >= 0 && state.crates.includes(square);
  });
  const crateAhead = () => {
    const ahead = next(board, state.dog, facing);
    return ahead >= 0 && state.crates.includes(ahead);
  };
  const helpNow = () => {
    help = solve(board, state)?.[0];
  };

  return {
    puzzle, round, par,
    get state() { return state; },
    get facing() { return facing; },
    get holding() { return holding; },
    get moving() { return moving; },
    get time() { return time; },
    get took() { return solvedAt ?? time; },
    get moves() { return moves; },
    get again() { return again; },
    get help() { return help; },
    get happenings() { return happenings; },
    get result() { return result; },
    get canUndo() { return last !== undefined && solvedAt === undefined; },
    get blocked() { return blocked; },
    get wouldTake() {
      if (holding || moving || solvedAt !== undefined) return undefined;
      const beside = besideWays();
      const way = beside.find((one) => one === facing) ?? (beside.length === 1 ? beside[0] : undefined);
      return way === undefined ? undefined : next(board, state.dog, way);
    },

    tick(seconds, asked) {
      time += seconds;
      if (solvedAt !== undefined) {
        if (!result && time - solvedAt >= PROUD) {
          result = judge({ seconds: solvedAt, par, noises: 0, mistakes: again, clean: moves === puzzle.best ? 1 : 0 }, isHelped);
          tell('done');
        }
        return;
      }
      if (!isHelped && time >= par * HELP_AFTER) {
        isHelped = true;
        helpNow();
        tell('help');
      }
      if (asked.press) tapped = true;
      if (moving) {
        moving = { ...moving, done: moving.done + seconds / STEP[moving.what as 'walk' | 'push' | 'pull'] };
        if (moving.done < 1) return;
        const { to, what, way: went } = moving;
        moving = undefined;
        [heldWay, goesOn] = [went, time + (what === 'walk' ? REPEAT.walk : REPEAT.crate)];
        state = to;
        if (what !== 'walk') {
          const before = last?.crates ?? puzzle.start.crates;
          if (to.crates.filter((one) => board.plates.includes(one)).length > before.filter((one) => board.plates.includes(one)).length) tell('plate');
        }
        if (isHelped) helpNow();
        if (isSolved(board, state.crates)) {
          solvedAt = time;
          holding = false;
          return;
        }
        // Holding on only while the crate is still there before the dog.
        if (holding && !crateAhead()) holding = false;
      }
      const way = wayOf(asked.right, asked.up);
      const press = tapped;
      tapped = false;
      if (press) {
        if (holding) {
          holding = false;
          tell('let go');
        } else {
          // The crate the stick points at, or the one before the dog, or the only one beside it: the dog turns to it.
          const beside = besideWays();
          const taken = beside.find((one) => one === way) ?? beside.find((one) => one === facing) ?? (beside.length === 1 ? beside[0] : undefined);
          if (taken !== undefined) {
            [facing, holding] = [taken, true];
            tell('hold');
            // Pointing at it to take hold is not a push.
            return;
          }
          tell('nothing to hold');
        }
      }
      // Let go of the stick, or pointed another way, and the next step is at once; held on, only after a moment.
      if (way !== heldWay) heldWay = undefined;
      if (way === undefined || (way === heldWay && time < goesOn)) return;
      // Holding, only straight at the crate or straight back from it; any other way lets go.
      if (holding && way !== facing && way !== backOf(facing)) holding = false;
      const done = step(board, state, way, holding);
      if (!holding) facing = way;
      if (done.what === 'blocked') {
        const ahead = next(board, state.dog, way);
        blocked = holding && way === backOf(facing) ? 'pull' : ahead >= 0 && state.crates.includes(ahead) ? 'crate' : puzzle.barrels?.includes(ahead) ? 'barrel' : 'stone';
        if (happenings.at(-1)?.kind !== 'blocked' || time - happenings.at(-1)!.at > 0.6) tell('blocked');
        return;
      }
      if (done.what !== 'walk') {
        last = state;
        moves++;
      }
      tell(done.what);
      moving = { from: state, to: done.state, what: done.what, way, done: 0 };
    },

    beginAgain() {
      if (solvedAt !== undefined) return;
      [state, facing, holding, moving, last] = [puzzle.start, 0, false, undefined, undefined];
      moves = 0;
      again++;
      if (isHelped) helpNow();
      tell('again');
    },

    solution() {
      let at = state;
      const steps: { way: Way; holding: boolean }[] = [];
      for (const move of solve(board, state) ?? []) {
        for (const one of stepsOf(board, at, move) ?? []) {
          steps.push(one);
          at = step(board, at, one.way, one.holding).state;
        }
      }
      return steps;
    },

    undo() {
      if (!last || solvedAt !== undefined) return;
      [state, holding, moving] = [last, false, undefined];
      last = undefined;
      if (isHelped) helpNow();
      tell('undo');
    },
  };
}
