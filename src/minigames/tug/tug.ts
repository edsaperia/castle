// Dog's tug played, tick by tick, as plain numbers, so that a script can play it (docs/TUG.md). The chain of a
// portcullis, with Dog on its end and a guard before her. Held, the button digs her in and winds her up; let go, she heaves. He rests, shows that he is about
// to pull, and pulls: dug in she hardly moves, and loose she is dragged. So it goes by turns, till he is over the line. Then
// he pulls with all he has, and she lets go of it.
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { DOWN, DUG, FLIES, FURY, GAP, HEAVES, PROUD, SLIPS, TAKES, TIRES, TUG, WINDS } from './measures';

export type TugKind = 'digs in' | 'wound up' | 'heaves' | 'tells' | 'feints' | 'pulls' | 'holds' | 'dragged' | 'slips' | 'jerked' | 'over the line' | 'furious' | 'held on' | 'flies' | 'crash' | 'done';
/** What he does. */
export type Phase = 'rests' | 'tells' | 'pulls' | 'rages' | 'heaves all' | 'flies' | 'down';

export interface TugRun {
  readonly round: Round;
  /** Where the two of them are: 0 in the middle, 1 with him over the line, -1 with her at his feet. */
  readonly at: number;
  readonly phase: Phase;
  /** How far through that he is, from 0 to 1. */
  readonly through: number;
  readonly isFeint: boolean;
  /** Dug in for so long, in seconds; undefined while she is not. */
  readonly dug: number | undefined;
  /** How wound up she is, from 0 to 1. */
  readonly charge: number;
  /** Off her paws until then. */
  readonly isDown: boolean;
  readonly flungAt: number | undefined;
  readonly heaves: number;
  readonly clean: number;
  readonly mistakes: number;
  readonly time: number;
  readonly took: number;
  readonly happenings: readonly Happening<TugKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const MOST_KEPT = 40;

export function startTug(round: Round, seed: number): TugRun {
  const own = TUG[round];
  const rng = createRng((seed * 2399 + round * 61) ^ 0x7a3);
  let [at, time, charge, heaves, clean, mistakes] = [0, 0, 0, 0, 0, 0];
  let phase: Phase = 'rests';
  let [began, lasts] = [0, own.rests * 1.6];
  let isFeint = false;
  /** One more pull to come straight after this one. */
  let isDouble = false;
  let dug: number | undefined;
  let downTill = 0;
  /** The button must be let go before it digs in again, once she has slipped. */
  let mustLetGo = false;
  let flungAt: number | undefined;
  let result: MinigameResult | undefined;
  /** They go to where they should be smoothly. */
  let goal = 0;
  const happenings: Happening<TugKind>[] = [];
  let number = 0;
  const tell = (kind: TugKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  const enter = (next: Phase, seconds: number) => { [phase, began, lasts] = [next, time, seconds]; };
  const shift = (by: number) => { goal += by; };
  const weary = () => (time > own.par * TIRES.after ? TIRES.share : 1);

  /** What he does next, once what he does is done. */
  function goOn() {
    if (phase === 'rests') {
      isFeint = rng() < own.feints;
      isDouble = !isFeint && rng() < own.doubles;
      enter('tells', own.tells);
      tell('tells');
    } else if (phase === 'tells') {
      if (isFeint) {
        tell('feints');
        isFeint = false;
        enter('rests', own.rests * 0.7);
        return;
      }
      enter('pulls', own.pulls);
      tell('pulls');
      if (dug === undefined || charge < DUG) {
        shift(-TAKES.loose * weary());
        mistakes++;
        tell('dragged');
      } else {
        shift(-TAKES.dug);
        clean++;
        tell('holds');
      }
    } else if (phase === 'pulls') {
      if (isDouble) {
        isDouble = false;
        // A breath too short to heave in, and again.
        enter('tells', GAP);
        return;
      }
      enter('rests', own.rests * (0.85 + rng() * 0.3));
    } else if (phase === 'rages') {
      enter('heaves all', FURY.pulls);
      tell('pulls');
      if (dug === undefined) {
        // With nobody dug in to pull against he has it back.
        goal = FURY.back;
        mistakes++;
        tell('dragged');
        enter('rests', own.rests);
      }
    } else if (phase === 'heaves all') {
      goal = FURY.back;
      mistakes++;
      tell('held on');
      enter('rests', own.rests);
    } else if (phase === 'flies') {
      enter('down', Infinity);
      tell('crash');
    }
  }

  function heave() {
    const worth = own.heave * charge ** HEAVES.bends;
    heaves++;
    if (phase === 'pulls') {
      // Let go in the middle of his pull.
      shift(-TAKES.letGo * weary());
      mistakes++;
      tell('jerked');
      return;
    }
    shift(worth * (phase === 'tells' && !isFeint ? HEAVES.told : 1));
    tell('heaves');
  }

  return {
    round, par: own.par,
    get at() { return at; },
    get phase() { return phase; },
    get through() { return lasts === Infinity ? 1 : Math.min(1, (time - began) / lasts); },
    get isFeint() { return isFeint; },
    get dug() { return dug; },
    get charge() { return charge; },
    get isDown() { return time < downTill; },
    get flungAt() { return flungAt; },
    get heaves() { return heaves; },
    get clean() { return clean; },
    get mistakes() { return mistakes; },
    get time() { return time; },
    get took() { return flungAt ?? time; },
    get happenings() { return happenings; },
    get result() { return result; },

    tick(seconds, asked) {
      time += seconds;
      if (flungAt !== undefined) {
        if (phase === 'flies' && time - began >= lasts) goOn();
        if (!result && time - flungAt >= PROUD) {
          result = judge({ seconds: flungAt, par: own.par, noises: 0, mistakes, clean });
          tell('done');
        }
        return;
      }
      at += (goal - at) * (1 - Math.exp(-9 * seconds));
      // Her side of it.
      if (!asked.isHeld) mustLetGo = false;
      if (time >= downTill) {
        if (dug === undefined) {
          if ((asked.isHeld || asked.press) && !mustLetGo) {
            [dug, charge] = [0, 0];
            tell('digs in');
          }
        } else if (!asked.isHeld) {
          dug = undefined;
          if (phase === 'heaves all') {
            // Let go of altogether, with all his weight on it.
            flungAt = time;
            tell('flies');
            enter('flies', FLIES);
            return;
          }
          heave();
          charge = 0;
        } else {
          const was = charge;
          dug += seconds;
          charge = Math.min(1, dug / WINDS);
          if (was < 1 && charge >= 1) tell('wound up');
          if (dug >= SLIPS && phase !== 'rages' && phase !== 'heaves all') {
            [dug, charge, mustLetGo] = [undefined, 0, true];
            downTill = time + DOWN.slip;
            shift(-TAKES.slip);
            mistakes++;
            tell('slips');
          }
        }
      }
      // His.
      if (time - began >= lasts) goOn();
      if (goal >= 1 && phase !== 'rages' && phase !== 'heaves all') {
        goal = 1;
        enter('rages', FURY.tells);
        tell('over the line');
        tell('furious');
      }
      if (goal <= -1) {
        // At his feet: he has a bite of it, and she takes hold again.
        goal = DOWN.back;
        [dug, charge, mustLetGo] = [undefined, 0, true];
        downTill = time + DOWN.dragged;
        enter('rests', DOWN.dragged + own.rests);
      }
    },
  };
}
