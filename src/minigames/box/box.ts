// The rules of the puzzle box, tick by tick: a finger takes a bolt and slides it along its groove as far as the others let
// it. With the gold one all the way to the right, the box opens by itself. Plain data, with no drawing and no browser.
import { createUndos, isHelpDue } from '../again';
import { judge, type Asked, type Happening, type MinigameResult, type Round, type Touch } from '../frame';
import { isFree, placesOf, roomFor, waysOut, WIDE, type Lid, type Slide } from './lid';
import { FINGER, HELP, KEYS, OPENS, PAR } from './measures';

export type BoxKind = 'taken' | 'put back' | 'square' | 'knocks' | 'settles' | 'shows' | 'free' | 'out' | 'draws back' | 'opens' | 'open';
export interface BoxHappening extends Happening<BoxKind> { readonly bolt?: number; /** What is in the way of one that knocks, if it is not the rim. */ readonly by?: number }
/** On the lid, in squares from its near left corner. */
export interface OnLid { readonly x: number; readonly y: number }

export interface BoxRun {
  readonly lid: Lid;
  readonly round: Round;
  readonly seed: number;
  /** Where each bolt is now, in squares along its groove: between two while it slides. */
  readonly at: readonly number[];
  /** The bolt under the finger, or held by the keys. */
  readonly held: number | undefined;
  /** The bolt that the keys are at, once they are used. */
  readonly cursor: number | undefined;
  /** What to slide next, once help comes. */
  readonly shown: Slide | undefined;
  /** One bolt moved twice in a row has made one slide, and none if it is back where it was. */
  readonly slides: number;
  readonly time: number;
  readonly took: number;
  readonly par: number;
  /** Seconds since the gold bolt came free, if it is. */
  readonly since: number | undefined;
  readonly happenings: readonly BoxHappening[];
  readonly result: MinigameResult | undefined;
  /** The slide before is taken back, or all of them. */
  readonly canUndo: boolean;
  undo(): void;
  /** Every slide put back, to the start. */
  beginAgain(): void;
  tick(seconds: number, asked: Asked): void;
}

/** `onLid` is the place on the lid under one on the picture. */
export function startBox(lid: Lid, round: Round, seed: number, onLid: (place: { x: number; y: number }) => OnLid | undefined): BoxRun {
  const { bolts } = lid;
  /** Where they rest, or are going to. */
  const rests = [...placesOf(lid)];
  const at = [...rests];
  const happenings: BoxHappening[] = [];
  let [time, slides, quietSince, helps, moves] = [0, 0, 0, 0, 0];
  let held: { bolt: number; from: number; room: readonly [number, number]; /** Whether it is pushed against what stops it, and which way. */ pushes?: 1 | -1 | 0; /** The finger, and how far along the bolt it has it. */ finger?: { id: number; grip: number } } | undefined;
  /** Each slide so far: which bolt, and where it was. */
  const done = createUndos<{ bolt: number; from: number }>();
  let cursor: number | undefined;
  let shown: Slide | undefined;
  let looking: ReturnType<typeof waysOut> | undefined;
  let freeAt: number | undefined;
  let result: MinigameResult | undefined;
  const tell = (kind: BoxKind, bolt?: number, by?: number) => happenings.push({ kind, number: happenings.length + 1, at: time, ...(bolt !== undefined && { bolt }), ...(by !== undefined && { by }) });

  /** How far a place is from a bolt, in squares: 0 on it. */
  function off(k: number, { x, y }: OnLid): number {
    const { long, isAcross, row } = bolts[k];
    const [left, low] = isAcross ? [at[k], row] : [row, at[k]];
    const [right, high] = isAcross ? [at[k] + long, row + 1] : [row + 1, at[k] + long];
    return Math.hypot(Math.max(0, left - x, x - right), Math.max(0, low - y, y - high));
  }

  function take(bolt: number, finger?: { id: number; grip: number }) {
    held = { bolt, from: rests[bolt], room: roomFor(lid, rests, bolt), finger };
    quietSince = time;
    tell('taken', bolt);
  }

  function letGo() {
    if (!held) return;
    const { bolt, from, room: [, high] } = held;
    held = undefined;
    // The gold one, pulled to the right with nothing before it, runs on out by itself.
    rests[bolt] = bolt === 0 && high === WIDE - bolts[0].long && at[0] > from + 0.15 ? high : Math.round(at[bolt]);
    quietSince = time;
    if (rests[bolt] === from) return;
    const last = done.last;
    if (last?.bolt !== bolt) {
      slides++;
      done.keep({ bolt, from });
    } else if (rests[bolt] === last.from) {
      slides--;
      done.back();
    }
    if (shown && (shown.bolt === bolt)) shown = undefined;
    looking = undefined;
    tell('settles', bolt);
  }

  /** What stops a bolt that way, one square on from where it is: another bolt, or nothing but the rim. */
  function before(which: number, way: 1 | -1): number | undefined {
    const { long, isAcross, row } = bolts[which];
    const along = Math.round(at[which]) + (way > 0 ? long : -1) + 0.5;
    const place = isAcross ? { x: along, y: row + 0.5 } : { x: row + 0.5, y: along };
    return [...bolts.keys()].find((k) => k !== which && off(k, place) === 0);
  }

  /** The held bolt to a place, as far as it can go. */
  function slide(to: number) {
    if (!held) return;
    const { bolt, room: [low, high] } = held;
    const next = Math.min(high, Math.max(low, to));
    const pushes = to > high + FINGER.pushes ? 1 : to < low - FINGER.pushes ? -1 : 0;
    if (pushes && pushes !== held.pushes) {
      at[bolt] = next;
      tell('knocks', bolt, before(bolt, pushes));
    } else if (Math.round(next) !== Math.round(at[bolt])) tell('square', bolt);
    held.pushes = pushes;
    at[bolt] = next;
    quietSince = time;
  }

  function heed({ kind, id, x, y }: Touch) {
    const place = onLid({ x, y });
    if (kind === 'down') {
      // One finger at a time, the newest: a lift that was never heard of leaves nothing held.
      letGo();
      if (!place) return;
      cursor = undefined;
      const [nearest] = [...bolts.keys()].sort((a, b) => off(a, place) - off(b, place));
      if (off(nearest, place) <= FINGER.near) take(nearest, { id, grip: (bolts[nearest].isAcross ? place.x : place.y) - at[nearest] });
      return;
    }
    if (held?.finger?.id !== id) return;
    if (place && kind !== 'lost') slide((bolts[held.bolt].isAcross ? place.x : place.y) - held.finger.grip);
    if (kind !== 'move') letGo();
  }

  function undo(many = 1) {
    if (freeAt !== undefined) return;
    letGo();
    for (let left = many; left > 0 && done.count; left--) {
      const { bolt, from } = done.back()!;
      rests[bolt] = from;
      slides--;
      tell('put back', bolt);
    }
    shown = looking = undefined;
    quietSince = time;
  }

  /** The nearest bolt that way from the one the keys are at. */
  function nextTo(from: number, dx: number, dy: number): number {
    const middle = (k: number) => { const { long, isAcross, row } = bolts[k]; return isAcross ? [rests[k] + long / 2, row + 0.5] : [row + 0.5, rests[k] + long / 2]; };
    const [x, y] = middle(from);
    let [best, worth] = [from, Infinity];
    for (const k of bolts.keys()) {
      const [ox, oy] = [middle(k)[0] - x, middle(k)[1] - y];
      const [ahead, aside] = [ox * dx + oy * dy, Math.abs(ox * dy) + Math.abs(oy * dx)];
      if (k !== from && ahead > 0.2 && ahead + aside * 2 < worth) [best, worth] = [k, ahead + aside * 2];
    }
    return best;
  }

  function byKeys(seconds: number, { right, up, press }: Asked) {
    moves = Math.max(0, moves - seconds);
    if (!right && !up) moves = 0;
    if (press && cursor !== undefined && !held?.finger) {
      if (held) letGo();
      else take(cursor);
    } else if (press) cursor ??= 0;
    if ((!right && !up) || moves > 0 || held?.finger) return;
    moves = KEYS.each;
    const isRight = Math.abs(right) >= Math.abs(up);
    const [dx, dy] = isRight ? [Math.sign(right), 0] : [0, Math.sign(up)];
    if (cursor === undefined) cursor = 0;
    else if (!held) cursor = nextTo(cursor, dx, dy);
    else slide(Math.round(at[held.bolt]) + (bolts[held.bolt].isAcross ? dx : dy));
  }

  function help() {
    if (shown || held || !isHelpDue(time, PAR[round], quietSince, HELP)) return;
    looking ??= waysOut(lid, [...rests]);
    const { done, value } = looking.next();
    if (!done || !value?.length) return;
    [shown] = value;
    looking = undefined;
    helps++;
    tell('shows', shown.bolt);
  }

  return {
    lid, round, seed, at, happenings,
    par: PAR[round],
    get held() { return held?.bolt; },
    get cursor() { return cursor; },
    get shown() { return shown; },
    get slides() { return slides; },
    get time() { return time; },
    get took() { return freeAt ?? time; },
    get since() { return freeAt === undefined ? undefined : time - freeAt; },
    get result() { return result; },
    get canUndo() { return done.count > 0 && freeAt === undefined; },
    undo: () => undo(),
    beginAgain: () => undo(done.count),
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      if (freeAt === undefined) {
        for (const touch of asked.touches ?? []) heed(touch);
        byKeys(seconds, asked);
        for (const k of at.keys()) if (k !== held?.bolt) at[k] += Math.max(-FINGER.glides * seconds, Math.min(FINGER.glides * seconds, rests[k] - at[k]));
        // It needs no letting go: as soon as it is at the right it is on its way out.
        if (at[0] > WIDE - bolts[0].long - 0.12) {
          if (held?.bolt === 0) letGo();
          if (isFree(lid, rests)) {
            freeAt = time;
            shown = undefined;
            tell('free', 0);
            return;
          }
        }
        help();
        return;
      }
      const since = time - freeAt;
      const all = bolts.length - 1;
      const isPast = (kind: BoxKind, from: number) => { if (since >= from && !happenings.some((one) => one.kind === kind)) tell(kind); };
      at[0] = WIDE - bolts[0].long + Math.min(1, since / OPENS.out) * (bolts[0].long + 0.6);
      isPast('out', OPENS.out);
      const back = happenings.filter(({ kind }) => kind === 'draws back').length;
      if (back < all && since >= OPENS.bolts + OPENS.each * back) tell('draws back', back + 1);
      isPast('opens', OPENS.lid);
      isPast('open', OPENS.lid + OPENS.swings);
      if (since >= OPENS.over) result = judge({ seconds: freeAt, par: PAR[round], noises: 0, mistakes: helps, clean: slides <= lid.best ? 1 : 0 });
    },
  };
}
