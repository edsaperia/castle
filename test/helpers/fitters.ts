// Players of Mouse's lock that are scripts, each as quick and as sure as its kind. They play with one finger, as a player
// does: they look, tap a piece until it is the right way round, drag it over the hollow and let go.
import type { Asked, Touch } from '../../src/minigames/frame';
import { waysToFill, type Placed } from '../../src/minigames/fit/cut';
import type { FitRun } from '../../src/minigames/fit/fit';
import { FIT, THUMB } from '../../src/minigames/fit/measures';
import { NOTHING_ASKED } from '../../src/minigames/frame';
import { createRng } from '../../src/rng';

export interface Kind {
  /** Seconds that it looks before each piece, for every piece still loose, and between taps. */
  readonly looks: number;
  readonly taps: number;
  /** Seconds a drag takes. */
  readonly drags: number;
  /** How often it puts a piece where there is room for it, but not where it belongs. */
  readonly errs: number;
}
export const FITTERS = {
  master: { looks: 0.35, taps: 0.18, drags: 0.45, errs: 0 },
  practised: { looks: 0.8, taps: 0.3, drags: 0.8, errs: 0.12 },
  middling: { looks: 1.35, taps: 0.45, drags: 1.1, errs: 0.3 },
  poor: { looks: 2.6, taps: 0.8, drags: 1.9, errs: 0.55 },
} as const satisfies Record<string, Kind>;

export const TICK = 1 / 60;
export type Fitter = (run: FitRun) => Asked;

/** A place on a piece's metal, in hands: the middle of its first whole square, or of what there is. */
export function metalOf(run: FitRun, i: number): { x: number; y: number } {
  const { at, turn } = run.pieces[i];
  const { quarters, wide, high } = run.puzzle.pieces[i].turned[turn];
  const one = quarters.find(({ x, y }) => quarters.filter((other) => other.x === x && other.y === y).length === 4) ?? quarters[0];
  const [dx, dy] = [[0, -0.3], [0.3, 0], [0, 0.3], [-0.3, 0]][one.side];
  return { x: at.x + (one.x + 0.5 + dx - wide / 2) * run.square, y: at.y + (one.y + 0.5 + dy - high / 2) * run.square };
}
/** Where a finger has to be for a piece, taken by the metal as it lies now, to be over a place: the piece is over the finger, and as far to its side as it was taken; or, in a puzzle that holds it where it was taken, just so. */
export function fingerFor(run: FitRun, { piece, at }: Placed): { x: number; y: number } {
  const { wide, high } = run.puzzle.pieces[piece].turned[at.turn];
  if (run.puzzle.isHeldWhereTaken) {
    // Held where it was taken: the finger is as far from the place's middle as the metal is from the piece's.
    const metal = metalOf(run, piece);
    const { at: middle } = run.pieces[piece];
    return { x: run.corner.x + (at.x + wide / 2) * run.square - (middle.x - metal.x), y: run.corner.y + (at.y + high / 2) * run.square - (middle.y - metal.y) };
  }
  const most = wide * run.square * 0.2;
  const aside = Math.max(-most, Math.min(most, run.pieces[piece].at.x - metalOf(run, piece).x));
  return { x: run.corner.x + (at.x + wide / 2) * run.square - aside, y: run.corner.y + at.y * run.square - THUMB.above };
}
export const touch = (kind: Touch['kind'], { x, y }: { x: number; y: number }, id = 1, isFinger = true): Asked => ({ ...NOTHING_ASKED, touches: [{ kind, id, x, y, isFinger }] });
export const laidIn = (run: FitRun): Placed[] => run.pieces.flatMap(({ slot, turn }, piece) => (slot ? [{ piece, at: { ...slot, turn } }] : []));

export function fitter(kind: Kind, seed = 1): Fitter {
  const rng = createRng(seed * 101 + 7);
  let steps: { after: number; asked: Asked }[] = [];
  let waits = 0;

  function plan(run: FitRun): void {
    const laid = laidIn(run);
    const loose = run.pieces.flatMap(({ slot, isHeld }, i) => (slot || isHeld ? [] : [i]));
    const way = waysToFill(run.puzzle, laid)[0];
    waits = kind.looks * (0.6 + loose.length * 0.4) * (0.7 + 0.6 * rng());
    if (!way) {
      // Something is wrong: one comes out again.
      const wrong = run.pieces.flatMap(({ slot, isFixed }, i) => (slot && !isFixed ? [i] : []));
      const i = wrong[Math.floor(rng() * wrong.length)];
      if (i !== undefined) drag(metalOf(run, i), { x: 1.4, y: -0.4 });
      return;
    }
    const piece = loose[Math.floor(rng() * loose.length)];
    let to = way.find((one) => one.piece === piece)!;
    if (rng() < kind.errs) {
      const { hollow } = run.puzzle;
      const turn = FIT[run.puzzle.round].turns ? Math.floor(rng() * 4) : to.at.turn;
      to = { piece, at: { x: Math.floor(rng() * hollow.wide), y: Math.floor(rng() * hollow.high), turn } };
    }
    const taps = (to.at.turn - run.pieces[piece].turn + 4) % 4;
    // After a tap the piece may have moved a little: a player looks where it is now.
    if (taps > 0) {
      steps.push({ after: waits, asked: touch('down', metalOf(run, piece)) }, { after: 0.06, asked: touch('up', metalOf(run, piece)) });
      next = { to, waits: kind.taps };
      return;
    }
    drag(metalOf(run, piece), fingerFor(run, to));
  }
  let next: { to: Placed; waits: number } | undefined;
  function drag(from: { x: number; y: number }, to: { x: number; y: number }) {
    const between = Array.from({ length: 6 }, (_, k) => ({ x: from.x + ((to.x - from.x) * (k + 1)) / 6, y: from.y + ((to.y - from.y) * (k + 1)) / 6 }));
    steps.push({ after: waits, asked: touch('down', from) }, ...between.map((at) => ({ after: kind.drags / 6, asked: touch('move', at) })), { after: 0.08, asked: touch('up', to) });
  }

  let since = 0;
  return (run) => {
    since += TICK;
    if (!steps.length) {
      if (next) {
        const { to, waits: own } = next;
        next = undefined;
        waits = own;
        if ((to.at.turn - run.pieces[to.piece].turn + 4) % 4 > 0) {
          steps.push({ after: waits, asked: touch('down', metalOf(run, to.piece)) }, { after: 0.06, asked: touch('up', metalOf(run, to.piece)) });
          next = { to, waits: own };
        } else drag(metalOf(run, to.piece), fingerFor(run, to));
      } else plan(run);
      since = 0;
    }
    if (!steps.length || since < steps[0].after) return NOTHING_ASKED;
    since = 0;
    return steps.shift()!.asked;
  };
}

/** Plays a run to its end. */
export function playOut(run: FitRun, player: Fitter | undefined, limit = 400) {
  while (!run.result && run.time < limit) run.tick(TICK, player && run.homes < run.pieces.length ? player(run) : NOTHING_ASKED);
  return run.result;
}
