// The rules of the pipes, tick by tick: a tap turns a piece a quarter, a drag takes it round either way, and water runs at once as far as it is let. Once it
// is out at the goose it is done. Plain data, with no drawing and no browser.
import { isHelpDue } from '../again';
import { judge, type Asked, type Touch, type Happening, type MinigameResult } from '../frame';
import { moved, quarterOf, squareOn, takeHold, type Finger, type OnSquares } from './turning';
import { flowOf, placeOf, squareAt, tapsBetween, turnsOf, type Course, type Flow, type Turns } from './course';
import { COURSES, ENDS, HELP, KEYS, PANEL, RUNS } from './measures';

export type PipesKind = 'turned' | 'nothing there' | 'further' | 'runs out' | 'helped' | 'goose' | 'dry';
export interface PipesHappening extends Happening<PipesKind> { readonly square?: number }

export interface PipesRun {
  readonly course: Course;
  readonly turns: Turns;
  /** The same as they are seen, going round. */
  readonly shown: readonly number[];
  readonly flow: Flow;
  /** How many squares of the flow the water has got to. */
  readonly filled: number;
  /** Where the keys are, once they are used. */
  readonly cursor: number | undefined;
  readonly time: number;
  readonly taps: number;
  readonly took: number;
  readonly par: number;
  /** Seconds since it came out at the goose. */
  readonly since: number | undefined;
  readonly happenings: readonly PipesHappening[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** `onSquares` is where on the panel a place on the picture is. */
export function startPipes(course: Course, onSquares: (place: { x: number; y: number }) => OnSquares): PipesRun {
  const { pieces, found, answer, round } = course;
  const { par } = COURSES[round];
  const tapsLeast = tapsBetween(course, found, answer);
  const turns = [...found];
  const shown = [...found];
  let flow = flowOf(course, turns);
  let filled = flow.squares.length;
  let [time, quietSince, helps, taps, moves] = [0, 0, 0, 0, 0];
  let cursor: number | undefined;
  let outAt: number | undefined;
  let isOutTold = true;
  let result: MinigameResult | undefined;
  const happenings: PipesHappening[] = [];
  /** The fingers that have hold of a pipe, by their own numbers. */
  const fingers = new Map<number, Finger>();
  const tell = (kind: PipesKind, square?: number) => { happenings.push({ kind, number: happenings.length + 1, at: time, ...(square !== undefined && { square }) }); };

  /** To the next quarter, or to another. */
  function turn(square: number, isHelp = false, to = turns[square] + 1) {
    if (!pieces[square]) {
      if (!isHelp) tell('nothing there', square);
      return;
    }
    turns[square] = to;
    quietSince = time;
    tell(isHelp ? 'helped' : 'turned', square);
    const before = flow.squares;
    flow = flowOf(course, turns);
    // It stays where the pipe is as it was, and runs on from there.
    const same = before.findIndex((one, k) => one === square || flow.squares[k] !== one);
    filled = Math.min(filled, same < 0 ? before.length : same);
    isOutTold = false;
  }

  function byFinger(kind: Touch['kind'], id: number, at: OnSquares) {
    if (kind === 'down') {
      cursor = undefined;
      const square = squareOn(at);
      if (square === undefined) return;
      if (pieces[square]) fingers.set(id, takeHold(square, turns[square], at));
      else turn(square);
      return;
    }
    const before = fingers.get(id);
    if (!before) return;
    const finger = kind === 'lost' ? before : moved(before, at);
    fingers.set(id, finger);
    const { square, isDrag } = finger;
    if (isDrag && quarterOf(finger) !== turns[square]) {
      turn(square, false, quarterOf(finger));
      taps++;
    }
    if (kind === 'move') return;
    fingers.delete(id);
    if (kind === 'up' && !isDrag) { taps++; turn(square); }
  }

  function byKeys(seconds: number, { right, up, press }: Asked) {
    moves = Math.max(0, moves - seconds);
    if (!right && !up) moves = 0;
    if (press) {
      if (cursor === undefined) cursor = flow.squares[0] ?? squareAt(PANEL.source, PANEL.up - 1)!;
      else { taps++; turn(cursor); }
    }
    if ((!right && !up) || moves > 0) return;
    moves = KEYS.each;
    const { column, row } = placeOf(cursor ?? squareAt(PANEL.source, PANEL.up - 1)!);
    const isAcross = Math.abs(right) >= Math.abs(up);
    const next = squareAt(column + (isAcross ? Math.sign(right) : 0), row + (isAcross ? 0 : Math.sign(up)));
    cursor = cursor === undefined ? squareAt(column, row) : next ?? cursor;
  }

  /** The first piece on the way that is not right turns, once for each quiet. */
  function help() {
    if (!isHelpDue(time, par, quietSince, HELP)) return;
    const right = flowOf(course, answer).squares;
    const wrong = right.find((square) => (answer[square] - turns[square]) % turnsOf(pieces[square]!) !== 0);
    if (wrong === undefined) return;
    helps++;
    while ((answer[wrong] - turns[wrong]) % turnsOf(pieces[wrong]!) !== 0) turn(wrong, true);
  }

  return {
    course, turns, shown, happenings, par,
    get flow() { return flow; },
    get filled() { return Math.floor(filled); },
    get cursor() { return cursor; },
    get time() { return time; },
    get taps() { return taps; },
    get took() { return outAt ?? time; },
    get since() { return outAt === undefined ? undefined : time - outAt; },
    get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      if (outAt === undefined) {
        for (const { kind, id, x, y } of asked.touches ?? []) byFinger(kind, id, onSquares({ x, y }));
        byKeys(seconds, asked);
        help();
      }
      if (outAt !== undefined) fingers.clear();
      shown.forEach((at, k) => { shown[k] = at < turns[k] ? Math.min(turns[k], at + RUNS.turns * seconds) : Math.max(turns[k], at - RUNS.turns * seconds); });
      // One that is being taken round is where the finger has it.
      for (const { square, from, round, isDrag } of fingers.values()) if (isDrag) shown[square] = from + round;
      const was = Math.floor(filled);
      filled = Math.min(flow.squares.length, filled + RUNS.water * seconds);
      if (Math.floor(filled) > was) tell('further', flow.squares[Math.floor(filled) - 1]);
      if (filled === flow.squares.length && !isOutTold) {
        isOutTold = true;
        if (flow.out === 'goose') {
          outAt = time;
          tell('goose');
        } else if (flow.out === undefined) tell('runs out', flow.last?.square);
      }
      if (outAt === undefined) return;
      if (time - outAt > ENDS.looks && !happenings.some(({ kind }) => kind === 'dry')) tell('dry');
      if (time - outAt >= ENDS.over) result = judge({ seconds: outAt, par, noises: 0, mistakes: helps, clean: helps === 0 && taps <= tapsLeast + 2 ? 1 : 0 });
    },
  };
}
