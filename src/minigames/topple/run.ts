// Dog's topple played, tick by tick, as plain numbers, so that a script can play it (docs/TOPPLE.md). The stick walks her a
// square at a time. What is before her has two arrows (docs/DEEDS.md): the bent one turns it a quarter; the straight one, held,
// winds her up, as in the barge, and let go she rams it. From there it runs by itself.
import { createUndos, HELP_AFTER } from '../again';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { SPEED, type Force } from '../barge/measures';
import { createWind } from '../windUp';
import { backOf, next, WAYS, type Way } from '../push/puzzle';
import { wayOf } from '../push/run';
import type { LaidTopple } from './lay';
import { FALLS, PROUD, RECOVERS, REPEAT, STEP, TAKES, TURN } from './measures';
import { cascade, solve, standsAt, type Cascade, type Piece, type Plan } from './rules';

export type ToppleKind = 'walk' | 'turn' | 'winds' | 'wound up' | 'goes' | 'rocks' | 'strikes' | 'lands' | 'face' | 'short' | 'held' | 'barricade' | 'thud' | 'burst' | 'again' | 'undo' | 'help' | 'done';

export interface Help { readonly piece: number; /** Undefined once they all stand right, and the first of them is to be rammed. */ readonly way?: Way }

export interface ToppleArrow { readonly id: 'turn' | 'ram'; readonly square: number; readonly way: Way; readonly piece: number | undefined }

export interface ToppleRun {
  readonly laid: LaidTopple;
  readonly round: Round;
  readonly pieces: readonly Piece[];
  readonly dog: number;
  readonly facing: Way;
  /** A step under way, or a ram: from which square, how many squares along, and of how many. */
  readonly moving: { readonly from: number; readonly way: Way; readonly along: number; readonly of: number; readonly isRam: boolean } | undefined;
  readonly wound: number | undefined;
  readonly force: Force;
  /** The thing she would turn or ram now. */
  readonly beside: number | undefined;
  /** The arrows there are: under way, of where the step ends, so that a press then is kept. `way` is the way it is from her, and `square` where. */
  readonly arrows: readonly ToppleArrow[];
  /** Winding up; and whether what she would ram faces her, and so would only rock. */
  readonly isRamming: boolean;
  readonly isFaced: boolean;
  /** A turn under way: which piece, from which way, and how far through. */
  readonly turning: { readonly piece: number; readonly from: Way; readonly done: number } | undefined;
  /** What comes down, and when each of it begins to; the last run, too, once it is over. */
  readonly falling: { readonly cascade: Cascade; readonly starts: readonly number[]; readonly lasts: readonly number[]; readonly isOver: boolean } | undefined;
  /** How many have come down in the run so far. */
  readonly count: number;
  readonly most: number;
  readonly rams: number;
  readonly rocked: { readonly piece: number; readonly at: number } | undefined;
  readonly burstAt: number | undefined;
  readonly time: number;
  readonly took: number;
  readonly again: number;
  readonly undone: number;
  readonly help: Help | undefined;
  readonly happenings: readonly Happening<ToppleKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  readonly canUndo: boolean;
  /** The run that breaks the way out from here for the fewest turns, for scripts that play it. */
  solution(): Plan | undefined;
  tick(seconds: number, asked: Asked): void;
  beginAgain(): void;
  undo(): void;
}

const MOST_KEPT = 60;

export function startTopple(laid: LaidTopple, round: Round, par: number): ToppleRun {
  const { hall } = laid;
  let [pieces, dog, facing] = [laid.pieces, laid.entry, startWay()] as [readonly Piece[], number, Way];
  let moving: { from: number; way: Way; along: number; of: number; isRam: boolean; force: Force } | undefined;
  const wind = createWind();
  let turning: { piece: number; from: Way; done: number } | undefined;
  let falling: { cascade: Cascade; starts: number[]; lasts: number[]; next: number; isOver: boolean } | undefined;
  let [time, count, most, rams, again, undone, ready] = [0, 0, 0, 0, 0, 0, 0];
  let rocked: { piece: number; at: number } | undefined;
  const before = createUndos<{ pieces: readonly Piece[]; dog: number; facing: Way }>();
  let burstAt: number | undefined;
  let help: Help | undefined;
  let isHelped = false;
  let result: MinigameResult | undefined;
  let [heldWay, goesOn] = [undefined as Way | undefined, 0];
  /** An arrow pressed and not begun on yet: a press is never lost. */
  let pressed: ToppleArrow['id'] | undefined;
  const happenings: Happening<ToppleKind>[] = [];
  let number = 0;
  const tell = (kind: ToppleKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  /** Into the room, along whichever way has most floor before it. */
  function startWay(): Way {
    const far = (way: Way) => { let [at, count] = [next(hall, laid.entry, way), 0]; while (at >= 0 && hall.open[at] && standsAt(laid.pieces, at) < 0) [at, count] = [next(hall, at, way), count + 1]; return count; };
    return WAYS.reduce((a, b) => (far(b) > far(a) ? b : a));
  }
  const pieceAt = (way: Way, from = dog) => { const square = next(hall, from, way); return square < 0 ? -1 : standsAt(pieces, square); };
  /** The one before her, or else the first beside her: pushed at another, she turns to that. */
  const besideNow = (from = dog, faces = facing): { piece: number; way: Way } | undefined => {
    const way = [faces, ...WAYS].find((one) => pieceAt(one, from) >= 0);
    return way === undefined ? undefined : { piece: pieceAt(way, from), way };
  };
  /** What she would ram: the first thing along the way she faces, or else the one beside her. */
  const aimedAt = (from = dog, faces = facing): { piece: number; way: Way } | undefined => {
    for (let at = next(hall, from, faces); at >= 0 && hall.open[at]; at = next(hall, at, faces)) {
      const piece = standsAt(pieces, at);
      if (piece >= 0) return { piece, way: faces };
    }
    return besideNow(from, faces);
  };
  function arrowsNow(): ToppleArrow[] {
    if (burstAt !== undefined || moving?.isRam || falling?.isOver === false) return [];
    const at = moving ? next(hall, moving.from, moving.way) : dog;
    const on = (id: ToppleArrow['id'], own: { piece: number; way: Way } | undefined): ToppleArrow[] => (own ? [{ id, ...own, square: pieces[own.piece].square }] : []);
    // Wound up, there is only that, though the stick should point her at nothing; and at the way out she can try the barricade.
    const isAtDoor = at === hall.door.square && facing === hall.door.way;
    const ram = on('ram', aimedAt(at));
    if (wind.wound !== undefined || (!ram.length && isAtDoor)) return ram.length ? ram : [{ id: 'ram', square: at, way: facing, piece: undefined }];
    return [...on('turn', besideNow(at)), ...ram];
  }
  const forceNow = (): Force => wind.force;
  const helpNow = () => {
    const plan = solve(hall, pieces, dog);
    const off = plan?.run.find(({ piece, way }) => pieces[piece].way !== way);
    help = off ? { piece: off.piece, way: off.way } : plan && { piece: plan.run[0].piece };
  };

  function turn() {
    const own = besideNow();
    if (!own) return;
    facing = own.way;
    turning = { piece: own.piece, from: pieces[own.piece].way, done: 0 };
    pieces = pieces.map((piece, i) => (i === own.piece ? { ...piece, way: ((piece.way + 1) % 4) as Way } : piece));
    tell('turn');
  }

  function ram(force: Force) {
    const own = aimedAt();
    if (own) facing = own.way;
    let [at, of] = [dog, 0];
    for (;;) {
      const ahead = next(hall, at, facing);
      if (ahead < 0 || !hall.open[ahead] || standsAt(pieces, ahead) >= 0 || (at === hall.door.square && facing === hall.door.way)) break;
      [at, of] = [ahead, of + 1];
    }
    before.keep({ pieces, dog, facing });
    moving = { from: dog, way: facing, along: 0, of, isRam: true, force };
    count = 0;
    tell('goes');
  }

  /** She has got to the end of her ram. */
  function strike(force: Force) {
    const ahead = next(hall, dog, facing);
    const own = ahead < 0 ? -1 : standsAt(pieces, ahead);
    ready = time + RECOVERS;
    if (own < 0) {
      if (dog === hall.door.square && facing === hall.door.way) tell('barricade');
      else tell('thud');
      return;
    }
    if (force < TAKES) {
      rocked = { piece: own, at: time };
      tell('rocks');
      return;
    }
    const done = cascade(hall, pieces, own, facing);
    // Only what brings something down is counted against her.
    if (done.falls.length > 0) rams++;
    if (done.falls.length === 0) {
      rocked = { piece: own, at: time };
      tell('face');
      return;
    }
    const [starts, lasts]: [number[], number[]] = [[], []];
    let at = time;
    done.falls.forEach((_, i) => {
      const long = Math.max(FALLS.least, FALLS.first * FALLS.share ** i);
      starts.push(at);
      lasts.push(long);
      at += long;
    });
    falling = { cascade: done, starts, lasts, next: 0, isOver: false };
    tell('strikes');
  }

  function fall() {
    const own = falling!;
    const { falls, end, rocks } = own.cascade;
    while (own.next < falls.length && time >= own.starts[own.next] + own.lasts[own.next]) {
      own.next++;
      count = own.next;
      tell('lands');
    }
    if (own.next < falls.length) return;
    own.isOver = true;
    pieces = own.cascade.pieces;
    most = Math.max(most, falls.length);
    ready = time + RECOVERS;
    if (end === 'burst') {
      burstAt = time;
      tell('burst');
      return;
    }
    if (rocks !== undefined) rocked = { piece: rocks, at: time };
    tell(end);
    if (isHelped) helpNow();
  }

  return {
    laid, round, par,
    get pieces() { return pieces; },
    get dog() { return dog; },
    get facing() { return facing; },
    get moving() { return moving; },
    get wound() { return wind.wound; },
    get force() { return forceNow(); },
    get beside() { return moving || falling?.isOver === false || burstAt !== undefined ? undefined : (wind.wound !== undefined ? aimedAt() : besideNow())?.piece; },
    get arrows() { return arrowsNow(); },
    get isRamming() { return wind.wound !== undefined; },
    get isFaced() { const own = aimedAt(); return own !== undefined && pieces[own.piece].way === backOf(own.way); },
    get turning() { return turning; },
    get falling() { return falling; },
    get count() { return count; },
    get most() { return most; },
    get rams() { return rams; },
    get rocked() { return rocked; },
    get burstAt() { return burstAt; },
    get time() { return time; },
    get took() { return burstAt ?? time; },
    get again() { return again; },
    get undone() { return undone; },
    get help() { return help; },
    get happenings() { return happenings; },
    get result() { return result; },
    get canUndo() { return before.count > 0 && burstAt === undefined && !moving && falling?.isOver !== false; },

    tick(seconds, asked) {
      time += seconds;
      if (burstAt !== undefined) {
        if (!result && time - burstAt >= PROUD) {
          result = judge({ seconds: burstAt, par, noises: 0, mistakes: rams - 1, clean: most }, isHelped);
          tell('done');
        }
        return;
      }
      if (turning && (turning.done += seconds / TURN) >= 1) turning = undefined;
      if (falling && !falling.isOver) return fall();
      if (!isHelped && !moving && time >= par * HELP_AFTER) {
        isHelped = true;
        helpNow();
        tell('help');
      }
      for (const { id } of arrowsNow()) if (asked.deeds?.get(id)?.isPressed) pressed = id;
      const isHeld = asked.deeds?.get('ram')?.isHeld === true;
      if (moving) {
        const { isRam, of } = moving;
        const pace = isRam ? Math.min(SPEED.most[moving.force], SPEED.from + SPEED.gathers * 0.2) : 1 / STEP;
        moving.along += seconds * pace;
        if (moving.along < of) return;
        const { way, from, force } = moving;
        let at = from;
        for (let i = 0; i < of; i++) at = next(hall, at, way);
        dog = at;
        moving = undefined;
        if (isRam) return strike(force);
        [heldWay, goesOn] = [way, time + REPEAT];
        if (isHelped) helpNow();
      }
      const way = wayOf(asked.right, asked.up);
      if (wind.wound !== undefined) {
        // Wound up, the stick only points her.
        if (way !== undefined) facing = way;
        if (!isHeld) {
          const force = forceNow();
          wind.stop();
          return ram(force);
        }
        if (wind.hold(seconds)) tell('wound up');
        return;
      }
      if (pressed && time >= ready && !turning) {
        const id = pressed;
        pressed = undefined;
        if (id === 'turn') {
          turn();
          if (isHelped) helpNow();
          return;
        }
        // One let go before she could begin is no ram.
        if (isHeld) {
          wind.begin();
          tell('winds');
          return;
        }
      }
      if (way !== heldWay) heldWay = undefined;
      if (way === undefined || time < ready || (way === heldWay && time < goesOn)) return;
      facing = way;
      const ahead = next(hall, dog, way);
      if (ahead < 0 || !hall.open[ahead] || standsAt(pieces, ahead) >= 0) return;
      moving = { from: dog, way, along: 0, of: 1, isRam: false, force: 1 };
      tell('walk');
    },

    solution: () => solve(hall, pieces, dog),

    beginAgain() {
      if (burstAt !== undefined) return;
      [pieces, dog, facing, moving, turning, falling, rocked, ready] = [laid.pieces, laid.entry, startWay(), undefined, undefined, undefined, undefined, 0];
      wind.stop();
      pressed = undefined;
      before.clear();
      count = 0;
      again++;
      if (isHelped) helpNow();
      tell('again');
    },

    /** What came down stands again, turned as it was. */
    undo() {
      if (before.count === 0 || burstAt !== undefined || moving || falling?.isOver === false) return;
      ({ pieces, dog, facing } = before.back()!);
      [turning, falling, rocked, count] = [undefined, undefined, undefined, 0];
      pressed = undefined;
      wind.stop();
      undone++;
      if (isHelped) helpNow();
      tell('undo');
    },
  };
}
