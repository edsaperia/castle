// Dog's barge played, tick by tick, as plain numbers, so that a script can play it (docs/BARGE.md). The stick points her,
// the button held winds her up, and let go she goes: nothing turns her then, and nothing stops her but what she hits.
import { createUndos, HELP_AFTER } from '../again';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import type { Way } from '../push/puzzle';
import { wayOf } from '../push/run';
import { FORCES, PROUD, REACH, RECOVERS, SPEED, STOPS, WINDS, type Force } from './measures';
import type { Laid } from './lay';
import { charge, isIdle, solve, type BargeState, type Charge, type Leg, type Move } from './rules';

export type BargeKind = 'winds' | 'wound up' | 'goes' | 'breaks' | 'strikes' | 'thud' | 'spent' | 'held' | 'burst' | 'again' | 'undo' | 'help' | 'done';

/** Something broken, for the drawing: which square, when, and the way it was struck. */
export interface Broken { readonly square: number; readonly at: number; readonly way: Way; readonly speed: number }

export interface BargeRun {
  readonly laid: Laid;
  readonly round: Round;
  /** Everything as it stood before the charge under way, or as it stands. */
  readonly state: BargeState;
  readonly facing: Way;
  /** Seconds wound up so far, while she is. */
  readonly wound: number | undefined;
  /** The force she would go with now. */
  readonly force: Force;
  /** The charge under way: which of its legs, and how far along it, in squares. */
  readonly charging: { readonly charge: Charge; readonly leg: Leg; readonly index: number; readonly along: number; readonly speed: number } | undefined;
  /** What would come of letting go now. */
  readonly ahead: Charge;
  readonly broken: readonly Broken[];
  /** The last thing that moved in the charge before. */
  readonly last: Leg | undefined;
  readonly burstAt: number | undefined;
  readonly time: number;
  /** How long it has taken: it stands still once the way out is burst. */
  readonly took: number;
  readonly charges: number;
  /** The most brought down in one charge, and what the last one has brought down so far. */
  readonly mostAtOnce: number;
  readonly crash: number;
  readonly again: number;
  readonly help: Move | undefined;
  readonly happenings: readonly Happening<BargeKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  readonly canUndo: boolean;
  tick(seconds: number, asked: Asked): void;
  beginAgain(): void;
  undo(): void;
  solution(): readonly Move[];
}

const MOST_KEPT = 40;

/** `gap` is how far beyond the last square the barricade stands, in squares. */
export function startBarge(laid: Laid, round: Round, par: number, gap = 0): BargeRun {
  const { rink } = laid;
  let state = laid.start;
  let facing: Way = 0;
  let wound: number | undefined;
  let charging: { charge: Charge; index: number; along: number; speed: number; broke: number; waits: number } | undefined;
  let [time, charges, mostAtOnce, crash, again] = [0, 0, 0, 0, 0];
  /** Before each charge, for undoing them, one after another. */
  const before = createUndos<BargeState>();
  let broken: Broken[] = [];
  let last: Leg | undefined;
  let burstAt: number | undefined;
  /** On her feet again from this moment on. */
  let ready = 0;
  let help: Move | undefined;
  let isHelped = false;
  let result: MinigameResult | undefined;
  let ahead: { of: BargeState; way: Way; force: Force; charge: Charge } | undefined;
  const happenings: Happening<BargeKind>[] = [];
  let number = 0;
  const tell = (kind: BargeKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  const forceNow = (): Force => {
    let force: Force = 1;
    if (wound !== undefined) for (const one of FORCES) if (wound >= WINDS[one - 1]) force = one;
    return force;
  };
  const helpNow = () => { help = solve(rink, state)?.[0]; };

  function go() {
    const done = charge(rink, state, facing, forceNow());
    wound = undefined;
    if (!isIdle(done)) {
      before.keep(state);
      charges++;
    }
    crash = 0;
    help = undefined;
    charging = { charge: done, index: 0, along: 0, speed: SPEED.from, broke: 0, waits: 0 };
    tell('goes');
  }

  function goOn(seconds: number) {
    const own = charging!;
    if (own.waits > 0) {
      own.waits -= seconds;
      return;
    }
    const leg = own.charge.legs[own.index];
    own.speed = Math.min(SPEED.most[own.charge.force], own.speed + SPEED.gathers * seconds);
    // To the barricade itself, which stands a little beyond the last square.
    const long = leg.length + (leg.end === 'burst' || leg.end === 'held' ? gap : 0);
    own.along = Math.min(long, own.along + own.speed * seconds);
    const jar = leg.broke[own.broke];
    if (jar && own.along >= jar.at - REACH) {
      own.broke++;
      own.waits = STOPS.jar;
      crash++;
      broken.push({ square: jar.square, at: time, way: own.charge.way, speed: own.speed });
      tell('breaks');
    }
    if (own.along < long) return;
    if (leg.end === 'crate') {
      tell('strikes');
      charging = { ...own, index: own.index + 1, along: 0, broke: 0, waits: STOPS.jar };
      return;
    }
    charging = undefined;
    last = leg;
    state = own.charge.state;
    if (leg.end === 'burst') {
      crash++;
      burstAt = time;
      tell('burst');
    } else tell(leg.end === 'stone' ? 'thud' : leg.end === 'held' ? 'held' : 'spent');
    mostAtOnce = Math.max(mostAtOnce, crash);
    ready = time + (leg.end === 'spent' ? RECOVERS.spent : RECOVERS.thud);
    if (isHelped && burstAt === undefined) helpNow();
  }

  return {
    laid, round, par,
    get state() { return state; },
    get facing() { return facing; },
    get wound() { return wound; },
    get force() { return charging?.charge.force ?? forceNow(); },
    get charging() { return charging && { charge: charging.charge, leg: charging.charge.legs[charging.index], index: charging.index, along: charging.along, speed: charging.speed }; },
    get ahead() {
      const force = forceNow();
      if (ahead?.of !== state || ahead.way !== facing || ahead.force !== force) ahead = { of: state, way: facing, force, charge: charge(rink, state, facing, force) };
      return ahead.charge;
    },
    get last() { return last; },
    get broken() { return broken; },
    get burstAt() { return burstAt; },
    get time() { return time; },
    get took() { return burstAt ?? time; },
    get charges() { return charges; },
    get mostAtOnce() { return mostAtOnce; },
    get crash() { return crash; },
    get again() { return again; },
    get help() { return help; },
    get happenings() { return happenings; },
    get result() { return result; },
    get canUndo() { return before.count > 0 && burstAt === undefined && !charging; },

    tick(seconds, asked) {
      time += seconds;
      if (burstAt !== undefined) {
        if (!result && time - burstAt >= PROUD) {
          result = judge({ seconds: burstAt, par, noises: 0, mistakes: again, clean: mostAtOnce }, isHelped);
          tell('done');
        }
        return;
      }
      if (!isHelped && !charging && time >= par * HELP_AFTER) {
        isHelped = true;
        helpNow();
        tell('help');
      }
      if (charging) {
        goOn(seconds);
        return;
      }
      // She turns while she is wound up too: only once she goes does nothing turn her.
      const way = wayOf(asked.right, asked.up);
      if (way !== undefined) facing = way;
      if (wound === undefined) {
        if ((asked.isHeld || asked.press) && time >= ready) {
          wound = 0;
          tell('winds');
        }
        return;
      }
      if (!asked.isHeld) {
        go();
        return;
      }
      const was = forceNow();
      wound += seconds;
      if (forceNow() > was) tell('wound up');
    },

    beginAgain() {
      if (burstAt !== undefined) return;
      [state, facing, wound, charging, broken, ready] = [laid.start, 0, undefined, undefined, [], 0];
      before.clear();
      [charges, crash] = [0, 0];
      again++;
      if (isHelped) helpNow();
      tell('again');
    },

    undo() {
      if (before.count === 0 || burstAt !== undefined || charging) return;
      state = before.back()!;
      wound = undefined;
      broken = broken.filter(({ square }) => !state.jars.includes(square));
      if (isHelped) helpNow();
      tell('undo');
    },

    solution: () => solve(rink, state) ?? [],
  };
}
