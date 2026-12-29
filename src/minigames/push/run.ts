// Dog's push played, tick by tick, as plain numbers, so that a script can play it (docs/PUSH.md). The stick points the dog
// along a row or a column, whichever is nearer, and it goes a square at a time for as long as it is held; into a crate, it
// pushes it. A crate beside the dog has arrows (docs/DEEDS.md): out for a push, in for a pull, each only where it would go; a
// press is one square, and held it goes on. One press begins again; another undoes the last move of a crate.
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { HELP_AFTER } from '../again';
import { STEP } from './measures';
import { fitPortcullis } from '../../doorFitting';
import type { ArchedWay } from '../../doorFitting';
import { backOf, isSolved, next, solve, step, stepsOf, WAYS, type Move, type Puzzle, type PushState, type StepKind, type Way } from './puzzle';

export type PushKind = 'walk' | 'push' | 'pull' | 'blocked' | 'plate' | 'again' | 'undo' | 'help' | 'done';

/** An arrow on a crate beside the dog: out for a push, in for a pull. */
export interface Arrow { readonly id: string; readonly kind: 'push' | 'pull'; /** The crate, and the way it is from the dog. */ readonly crate: number; readonly way: Way }

export interface PushRun {
  readonly puzzle: Puzzle;
  readonly round: Round;
  readonly state: PushState;
  /** The way the dog faces, and whether it has its teeth on the crate there, to pull. */
  readonly facing: Way;
  readonly holding: boolean;
  /** What an arrow on a crate would do, each only where it would go. Under way, it is of where the step ends, so that a press then is kept. */
  readonly arrows: readonly Arrow[];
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
  /** What stopped the last step that would not go: a crate with something behind it, or stone. */
  readonly blocked: 'crate' | 'barrel' | 'stone' | undefined;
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
  /** An arrow pressed while a step was under way, kept for when it ends: a press is never lost. And the one held now. */
  let [pressed, held] = [undefined as string | undefined, undefined as string | undefined];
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
  /** Every arrow there is from a state. Its name is by its way, so that it is the same one for as long as it is held. */
  const arrowsFrom = (from: PushState): Arrow[] => WAYS.flatMap((way) => {
    const crate = next(board, from.dog, way);
    if (crate < 0 || !from.crates.includes(crate)) return [];
    return (['push', 'pull'] as const).filter((kind) => step(board, from, kind === 'push' ? way : backOf(way), kind === 'pull').what === kind).map((kind) => ({ id: `${kind} ${way}`, kind, crate, way }));
  });
  /** Sets out on a step, or says what stops it. */
  function goes(way: Way, isPull: boolean) {
    const done = step(board, state, way, isPull);
    if (done.what === 'blocked') {
      const ahead = next(board, state.dog, way);
      blocked = ahead >= 0 && state.crates.includes(ahead) ? 'crate' : puzzle.barrels?.includes(ahead) ? 'barrel' : 'stone';
      if (happenings.at(-1)?.kind !== 'blocked' || time - happenings.at(-1)!.at > 0.6) tell('blocked');
      return;
    }
    if (done.what !== 'walk') {
      last = state;
      moves++;
    }
    tell(done.what);
    moving = { from: state, to: done.state, what: done.what, way, done: 0 };
  }
  const helpNow = () => {
    help = solve(board, state)?.[0];
  };

  return {
    puzzle, round, par,
    get state() { return state; },
    get facing() { return facing; },
    get holding() { return holding; },
    get arrows() { return solvedAt === undefined ? arrowsFrom(moving?.to ?? state) : []; },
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
      held = undefined;
      for (const [id, done] of asked.deeds ?? []) {
        if (done.isPressed) pressed = id;
        if (done.isHeld) held = id;
      }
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
      }
      // An arrow: at once as it is pressed, and on, for as long as it is held, only after a moment. Meanwhile the stick rests.
      const arrow = arrowsFrom(state).find(({ id }) => id === (pressed ?? held));
      const isNew = pressed !== undefined;
      pressed = undefined;
      holding = arrow?.kind === 'pull';
      if (arrow) {
        facing = arrow.way;
        if (isNew || time >= goesOn) goes(arrow.kind === 'push' ? arrow.way : backOf(arrow.way), holding);
        return;
      }
      if (held !== undefined) return;
      const way = wayOf(asked.right, asked.up);
      // Let go of the stick, or pointed another way, and the next step is at once; held on, only after a moment.
      if (way !== heldWay) heldWay = undefined;
      if (way === undefined || (way === heldWay && time < goesOn)) return;
      facing = way;
      goes(way, false);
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
