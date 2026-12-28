// The rules of Mouse's fitting (docs/MINIGAMES.md, *The lock*), tick by tick: pieces are taken by a finger, the mouse or
// the paws, turned by a tap, and go home where they fit. Any way of filling the hollow counts. Nothing can be lost but
// time, and after long enough pieces find their own places. Plain data, with no drawing and no browser.
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Touch } from '../frame';
import { covers, isRoomFor, quartersOf, waysToFill, type Place, type Placed, type Puzzle } from './cut';
import { FIT, HELP, HOLLOW, LANDS, NEARLY, OPENS, PACE, PAWS, PICTURE, THUMB, TRAY } from './measures';
import { clamp as within, ease as smooth } from '../../sums';

export type FitKind = 'taken' | 'turned' | 'over its place' | 'home' | 'put down' | 'slips' | 'nearly' | 'turned wrong' | 'helped' | 'full' | 'bolt' | 'clunk' | 'door';
export interface FitHappening extends Happening<FitKind> { readonly piece?: number }

export interface Spot2 { x: number; y: number }

/** A piece in play. Places are in hands from the picture's middle, and are of the piece's own middle. */
export interface LivePiece {
  /** Where it is drawn, and how many quarter turns it is still short of the way it lies: it turns there by degrees. */
  readonly at: Spot2;
  readonly short: number;
  readonly turn: number;
  /** Its place in the hollow, once it is in one. */
  readonly slot: { readonly x: number; readonly y: number } | undefined;
  /** Whether it has found its own place, and stays there. */
  readonly isFixed: boolean;
  /** Whether it is in somebody's paws, off the wood. */
  readonly isHeld: boolean;
}

interface Own { at: Spot2; short: number; turn: number; slot: { x: number; y: number } | undefined; isFixed: boolean; isHeld: boolean; rest: Spot2; pace: number; isFirst: boolean }
/** What holds a piece: a finger, the mouse or, with keys, the paws. */
interface Hold { piece: number; from: Spot2; off: Spot2; at: Spot2; isLifted: boolean; isFinger: boolean; over: { x: number; y: number } | undefined }
/** The paws' own hold, with keys. */
const BY_KEYS = -1;

export interface FitRun {
  readonly puzzle: Puzzle;
  readonly pieces: readonly LivePiece[];
  /** How large a square is, and the hollow's lowest and leftmost corner, in hands. */
  readonly square: number;
  readonly corner: Spot2;
  /** How much further off the picture is seen from, so that all of it is on a narrow screen. */
  readonly back: number;
  /** Where the paws are, and whether keys move them. */
  readonly paws: Spot2 & { readonly isByKeys: boolean };
  /** Where the piece in the paws would go, in the rounds that show it, and where it goes if it is let go now. */
  readonly glow: { readonly piece: number; readonly at: Place } | undefined;
  /** Where it drops into if it is let go now, from further off than it is drawn in: lit, in every round. */
  readonly lands: { readonly piece: number; readonly at: Place } | undefined;
  readonly over: { readonly piece: number; readonly at: Place } | undefined;
  readonly time: number;
  /** Seconds it took, until it was full. */
  readonly took: number;
  readonly par: number;
  readonly homes: number;
  /** Whether what is in the hollow leaves no way to fill the rest of it. */
  readonly isSpoilt: boolean;
  /** Which way the last piece that was nearly home had to go. */
  readonly nearly: 'higher' | 'lower' | 'to the left' | 'to the right' | undefined;
  /** From 0 to 1. */
  readonly bolt: number;
  readonly door: number;
  readonly happenings: readonly FitHappening[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const far = (a: Spot2, b: Spot2) => Math.hypot(a.x - b.x, a.y - b.y);

export function startFit(puzzle: Puzzle): FitRun {
  const { hollow, round } = puzzle;
  const own = FIT[round];
  const square = Math.min(HOLLOW.square, HOLLOW.wide / hollow.wide, HOLLOW.high / hollow.high);
  const corner = { x: (-hollow.wide * square) / 2, y: HOLLOW.up - (hollow.high * square) / 2 };
  const edge = (hollow.wide * square) / 2;
  const inside = quartersOf(hollow);
  const shapeAt = (i: number, turn: number) => puzzle.pieces[i].turned[turn];
  const middleOf = (i: number, { x, y, turn }: Place): Spot2 => { const { wide, high } = shapeAt(i, turn); return { x: corner.x + (x + wide / 2) * square, y: corner.y + (y + high / 2) * square }; };

  const pieces: Own[] = puzzle.pieces.map(({ turn }) => ({ at: { x: 0, y: 0 }, short: 0, turn, slot: undefined, isFixed: false, isHeld: false, rest: { x: 0, y: 0 }, pace: PACE.back, isFirst: true }));
  const happenings: FitHappening[] = [];
  const holds = new Map<number, Hold>();
  const paws = { x: 0, y: corner.y - 0.25, isByKeys: false };
  let [time, took, back, wantsBack] = [0, 0, 1, 1];
  let fullAt: number | undefined;
  let helps = 0;
  /** Whether no push has been held since it began. */
  let isLetGo = false;
  let nearly: FitRun['nearly'];
  /** The piece that was last tapped, where and when. */
  let tapped: { piece: number; at: Spot2; time: number } | undefined;
  /** How many things had happened when the loose pieces were last tidied. */
  let told = 0;
  let first = 0;
  let result: MinigameResult | undefined;
  /** Which piece went where when the glow was last worked out, so that it is only done again when that changes. */
  let shown: { key: string; way: Placed[] | undefined } = { key: '', way: undefined };
  const tell = (kind: FitKind, piece?: number) => happenings.push({ kind, number: happenings.length + 1, at: time, ...(piece !== undefined && { piece }) });

  // Where pieces lie.
  /** Half its size as it is drawn, in hands: its shape's, or as large as it is drawn, turned as it lies. */
  const halfOf = (i: number): Spot2 => {
    const { turn: now } = pieces[i];
    const { wide, high } = shapeAt(i, now);
    const drawn = puzzle.pieces[i].drawn ?? { wide: 0, high: 0 };
    const [x, y] = now % 2 === 0 ? [drawn.wide, drawn.high] : [drawn.high, drawn.wide];
    return { x: (Math.max(wide, x) * square) / 2, y: (Math.max(high, y) * square) / 2 };
  };
  /** How far out the tray goes on a side, -1 for the left: as far as the puzzle lets it, in hands; and how much room that leaves beside the hollow. */
  const outTo = (side: number) => { const most = side < 0 ? puzzle.tray?.left : puzzle.tray?.right; return most === undefined ? TRAY.to : Math.min(TRAY.to, most * square); };
  const roomOn = (side: number) => Math.max(0, outTo(side) - edge - TRAY.from);
  /** The nearest place to one, on that side of the hollow, where all of the piece lies on the wood. */
  function onTray(i: number, { x, y }: Spot2): Spot2 {
    const half = halfOf(i);
    const side = x < 0 ? -1 : 1;
    const [near, end] = [edge + TRAY.from + half.x, outTo(side) - half.x];
    return { x: side * within(Math.abs(x), Math.min(near, end), end), y: within(y, TRAY.low + half.y, TRAY.high - half.y) };
  }
  const isLoose = (i: number) => pieces[i].slot === undefined && !pieces[i].isHeld;
  /** Moves loose pieces off each other a little way, and says how far they still overlap. */
  function makeRoom(): number {
    let most = 0;
    for (let i = 0; i < pieces.length; i++) for (let j = 0; j < i; j++) {
      if (!isLoose(i) || !isLoose(j)) continue;
      const [a, b, p, q] = [pieces[i].rest, pieces[j].rest, halfOf(i), halfOf(j)];
      const [dx, dy] = [p.x + q.x + TRAY.between - Math.abs(a.x - b.x), p.y + q.y + TRAY.between - Math.abs(a.y - b.y)];
      if (dx <= 0 || dy <= 0) continue;
      most = Math.max(most, Math.min(dx, dy));
      const isAcross = dx < dy;
      const way = (isAcross ? a.x - b.x : a.y - b.y) >= 0 ? 0.5 : -0.5;
      const [mx, my] = isAcross ? [way * (dx + 0.001), 0] : [0, way * (dy + 0.001)];
      pieces[i].rest = onTray(i, { x: a.x + mx, y: a.y + my });
      pieces[j].rest = onTray(j, { x: b.x - mx, y: b.y - my });
    }
    return most;
  }
  /** How far a loose piece would overlap the others, lying there. */
  function overlapAt(i: number, { x, y }: Spot2): number {
    const p = halfOf(i);
    return Math.max(0, ...pieces.map(({ rest }, j) => {
      if (j === i || !isLoose(j)) return 0;
      const q = halfOf(j);
      return Math.min(p.x + q.x - Math.abs(x - rest.x), p.y + q.y - Math.abs(y - rest.y));
    }));
  }
  /** Finds every loose piece a place of its own: a little aside if that is enough, and if it is not, wherever there is room, on its own side before the other. */
  function tidy(crossing = 0.06) {
    for (let step = 0; step < 25 && makeRoom() > 0; step++);
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      const now = isLoose(i) ? overlapAt(i, piece.rest) : 0;
      if (now <= 0.01) continue;
      let best = { over: now, far: 0, at: piece.rest };
      const isLeft = piece.rest.x < 0;
      for (const side of isLeft ? [-1, 1] : [1, -1]) for (let across = 0; across <= 10; across++) for (let up = 0; up <= 14; up++) {
        if (roomOn(side) < halfOf(i).x * 2) continue;
        const at = onTray(i, { x: side * (edge + ((outTo(side) - edge) * across) / 10), y: TRAY.low + ((TRAY.high - TRAY.low) * up) / 14 });
        // A little over another is better than away on the other side, where it has to be looked for.
        const [over, away] = [Math.max(0.01, overlapAt(i, at)) + ((side < 0) === isLeft ? 0 : crossing), far(at, piece.rest)];
        if (over < best.over - 1e-6 || (over < best.over + 1e-6 && away < best.far)) best = { over, far: away, at };
      }
      piece.rest = best.at;
    }
  }
  (function layOut() {
    const rng = createRng(puzzle.seed * 13 + round);
    let best: { over: number; rests: Spot2[] } | undefined;
    for (let tries = 0; tries < 60 && !(best && best.over < 0.01); tries++) {
      // As much on one side as on the other, for the room there is on each.
      const room = { left: 0, right: 0 };
      const has = { left: roomOn(-1), right: roomOn(1) };
      const order = pieces.map((_, i) => ({ i, box: halfOf(i).x * halfOf(i).y * (0.6 + 0.8 * rng()) })).sort((a, b) => b.box - a.box);
      order.forEach(({ i, box }) => {
        const isRoom = (side: 'left' | 'right') => has[side] >= halfOf(i).x * 2;
        const share = (side: 'left' | 'right') => (isRoom(side) ? room[side] / has[side] : Infinity) + rng() * 0.001;
        const side = share('left') < share('right') ? 'left' : 'right';
        room[side] += box;
        pieces[i].rest = onTray(i, { x: (side === 'left' ? -1 : 1) * (edge + rng() * Math.min(1.2, has[side] + TRAY.from)), y: TRAY.low + rng() * (TRAY.high - TRAY.low) });
      });
      let over: number;
      for (let step = 0; step < 25 && makeRoom() > 0; step++);
      // Where that does not do it time after time, one is put wherever there is room for it.
      if (tries >= 20) tidy(0);
      over = Math.max(...pieces.map(({ rest }, i) => overlapAt(i, rest)));
      if (!best || over < best.over) best = { over, rests: pieces.map(({ rest }) => ({ ...rest })) };
    }
    pieces.forEach((piece, i) => { piece.rest = best!.rests[i]; });
    for (const piece of pieces) piece.at = { ...piece.rest };
  })();

  /** Which piece covers each quarter of the hollow. */
  function taken(but?: number): Map<string, number> {
    const all = new Map<string, number>();
    pieces.forEach(({ slot, turn }, i) => { if (slot && i !== but) for (const key of covers(shapeAt(i, turn), slot.x, slot.y)) all.set(key, i); });
    return all;
  }
  /** The nearest place in the hollow that has room for a piece whose middle is there, if it is near enough: lying as it does, or as `turned`. */
  function placeFor(i: number, at: Spot2, near = own.near, turned = pieces[i].turn): { x: number; y: number } | undefined {
    const shape = shapeAt(i, turned);
    const [x, y] = [(at.x - corner.x) / square - shape.wide / 2, (at.y - corner.y) / square - shape.high / 2];
    const others = taken(i);
    let best: { x: number; y: number; far: number } | undefined;
    const reach = Math.ceil(near);
    for (let sx = Math.floor(x) - reach + 1; sx <= Math.floor(x) + reach; sx++) for (let sy = Math.floor(y) - reach + 1; sy <= Math.floor(y) + reach; sy++) {
      const away = Math.hypot(sx - x, sy - y);
      if (away <= near && (!best || away < best.far) && isRoomFor(shape, sx, sy, inside, others)) best = { x: sx, y: sy, far: away };
    }
    return best && { x: best.x, y: best.y };
  }

  /** How far a place is from a piece's metal: nothing on it. */
  function awayFrom(i: number, { x, y }: Spot2): number {
    const { at, turn } = pieces[i];
    const { wide, high, quarters } = shapeAt(i, turn);
    const [u, v] = [(x - at.x) / square + wide / 2, (y - at.y) / square + high / 2];
    let best = Infinity;
    for (const one of quarters) {
      const [dx, dy] = [u - one.x - 0.5, v - one.y - 0.5];
      const [out, along] = one.side === 0 ? [-dy, dx] : one.side === 1 ? [dx, dy] : one.side === 2 ? [dy, dx] : [-dx, dy];
      if (out >= Math.abs(along) && out <= 0.5) return 0;
      // From the middle of its own triangle, less about half its size.
      best = Math.min(best, Math.hypot(out - 0.34, along) - 0.2);
    }
    if (puzzle.pieces[i].drawn === undefined) return Math.max(0, best) * square;
    // A piece drawn larger than its shape is on whatever it is drawn over, but after one whose own shape is there.
    const half = halfOf(i);
    const [outX, outY] = [Math.max(0, Math.abs(x - at.x) - half.x), Math.max(0, Math.abs(y - at.y) - half.y)];
    return Math.min(Math.max(0, best) * square, Math.hypot(outX, outY) + 1e-6);
  }
  const isFree = (i: number) => !pieces[i].isHeld && !pieces[i].isFixed;
  /** The piece that a place is on, or near enough to: a loose one before one that has only just gone home over it. */
  function nearest(at: Spot2, reach: number): number | undefined {
    const found = pieces.map((_, i) => ({ i, far: isFree(i) ? awayFrom(i, at) : Infinity })).sort((a, b) => a.far - b.far || Number(!!pieces[a.i].slot) - Number(!!pieces[b.i].slot))[0];
    return found.far <= reach ? found.i : undefined;
  }

  function take(id: number, i: number, at: Spot2, isFinger: boolean) {
    const piece = pieces[i];
    holds.set(id, { piece: i, from: { ...at }, off: { x: piece.at.x - at.x, y: piece.at.y - at.y }, at: { ...at }, isLifted: false, isFinger, over: undefined });
    piece.isHeld = true;
  }
  /** Off the wood, once it is clear that this is no tap. */
  function lift(hold: Hold) {
    hold.isLifted = true;
    if (pieces[hold.piece].slot) pieces[hold.piece].isFirst = false;
    pieces[hold.piece].slot = undefined;
    tell('taken', hold.piece);
  }
  /** Where the held piece's middle is wanted: under the mouse as it was taken, over a finger (or where it took it, in a puzzle that asks for that), and always in the picture. */
  function wanted({ piece, at, off, isFinger }: Hold): Spot2 {
    const half = halfOf(piece);
    const [x, y] = isFinger && !puzzle.isHeldWhereTaken ? [at.x + within(off.x, -half.x * 0.4, half.x * 0.4), at.y + half.y + THUMB.above * back] : [at.x + off.x, at.y + off.y];
    return { x: within(x, half.x - PICTURE.wide, PICTURE.wide - half.x), y: within(y, half.y - 1, 1 - half.y) };
  }
  function home(i: number, slot: { x: number; y: number }, kind: 'home' | 'helped') {
    pieces[i].slot = slot;
    pieces[i].pace = kind === 'home' ? PACE.home : PACE.helped;
    tell(kind, i);
    if (pieces.every((piece) => piece.slot)) {
      fullAt = time;
      took = time;
      first = pieces.filter(({ isFirst, isFixed }) => isFirst && !isFixed).length;
      tell('full');
    }
  }
  /** Where the hollow glows for a piece, if that is near and has room: what is shown there is kept to. */
  function whereItGlows(i: number, to: Spot2): { x: number; y: number } | undefined {
    if (!own.glows) return undefined;
    const { at } = goesTo(i);
    return pieces[i].turn === at.turn && far(to, middleOf(i, at)) <= NEARLY * square && isRoomFor(shapeAt(i, at.turn), at.x, at.y, inside, taken(i)) ? { x: at.x, y: at.y } : undefined;
  }
  /** Where a held piece would go, let go there. */
  const landing = (i: number, to: Spot2) => whereItGlows(i, to) ?? placeFor(i, to);
  /** The same from further off, where the place is lit for whoever holds it. One that is held where it was taken is seen where it is. */
  const dropsTo = (i: number, to: Spot2) => landing(i, to) ?? (puzzle.isHeldWhereTaken ? undefined : placeFor(i, to, LANDS));
  function letGo(id: number, isLost = false) {
    const hold = holds.get(id);
    if (!hold) return;
    holds.delete(id);
    const piece = pieces[hold.piece];
    piece.isHeld = false;
    if (!hold.isLifted) {
      // Never off the wood: a tap turns it.
      if (!isLost && own.turns) {
        turn(hold.piece);
        tapped = { piece: hold.piece, at: hold.from, time };
      }
      return;
    }
    const to = wanted(hold);
    const slot = dropsTo(hold.piece, to);
    if (slot) return home(hold.piece, slot, 'home');
    piece.pace = PACE.back;
    const isOverLock = Math.abs(to.x) < edge + TRAY.from && to.y > corner.y - square;
    if (isOverLock) {
      // It has no room there: back to where it lay.
      piece.isFirst = false;
      const near = placeFor(hold.piece, to, NEARLY);
      if (near) {
        const goal = middleOf(hold.piece, { ...near, turn: piece.turn });
        const [right, up] = [goal.x - to.x, goal.y - to.y];
        nearly = Math.abs(up) >= Math.abs(right) ? (up > 0 ? 'higher' : 'lower') : right > 0 ? 'to the right' : 'to the left';
      }
      // Where it would go another way round, that is what is wrong with it (#382: both fresh players took "It doesn't go
      // there" for the wrong place).
      const isTurnedWrong = !near && own.turns && [1, 2, 3].some((more) => placeFor(hold.piece, to, NEARLY, (piece.turn + more) % 4) !== undefined);
      tell(near ? 'nearly' : isTurnedWrong ? 'turned wrong' : 'slips', hold.piece);
    } else {
      piece.rest = onTray(hold.piece, to);
      tell('put down', hold.piece);
    }
    piece.rest = onTray(hold.piece, piece.rest);
  }
  /** A quarter turn clockwise, about its middle. */
  function turn(i: number) {
    const piece = pieces[i];
    piece.turn = (piece.turn + 1) % 4;
    piece.short += 1;
    tell('turned', i);
    if (piece.isHeld) return;
    if (piece.slot) {
      const was = piece.at;
      piece.slot = undefined;
      piece.isFirst = false;
      const slot = placeFor(i, was);
      if (slot) return home(i, slot, 'home');
      piece.pace = PACE.back;
      tell('slips', i);
    }
    piece.rest = onTray(i, piece.rest);
  }

  function heed({ kind, id, x, y, isFinger }: Touch) {
    const at = { x: x * back, y: y * back };
    const hold = holds.get(id);
    if (kind === 'down') {
      paws.isByKeys = false;
      letGo(BY_KEYS);
      letGo(id, true);
      const isAgain = tapped !== undefined && time - tapped.time < THUMB.again && far(at, tapped.at) < THUMB.slack * back && isFree(tapped.piece);
      const i = nearest(at, 0) ?? (isAgain ? tapped!.piece : nearest(at, isFinger ? THUMB.slack : square * 0.12));
      if (i !== undefined) take(id, i, at, isFinger);
      // A tap beside the pieces turns the one that another finger holds.
      else if (own.turns) for (const { piece, isLifted } of holds.values()) if (isLifted) turn(piece);
      return;
    }
    if (!hold) return;
    hold.at = at;
    if (!hold.isLifted && far(at, hold.from) > THUMB.still * back) lift(hold);
    if (kind !== 'move') letGo(id, kind === 'lost');
  }

  function byKeys(seconds: number, asked: Asked) {
    const { press } = asked;
    // A push already held as it began, as a thumb still on the walk's stick, is nothing until it has been let go (#382).
    if (!asked.right && !asked.up) isLetGo = true;
    const [right, up] = isLetGo ? [asked.right, asked.up] : [0, 0];
    if (right || up) paws.isByKeys = true;
    if (paws.isByKeys) {
      const push = Math.max(1, Math.hypot(right, up));
      paws.x = within(paws.x + (right / push) * PAWS.pace * seconds, -PICTURE.wide + 0.05, PICTURE.wide - 0.05);
      paws.y = within(paws.y + (up / push) * PAWS.pace * seconds, -0.95, 0.95);
    }
    const hold = holds.get(BY_KEYS);
    if (hold) hold.at = { x: paws.x, y: paws.y };
    if (!press) return;
    paws.isByKeys = true;
    if (hold) letGo(BY_KEYS);
    else {
      const i = nearest(paws, PAWS.reach);
      if (i === undefined) return;
      take(BY_KEYS, i, paws, false);
      holds.get(BY_KEYS)!.off = { x: 0, y: 0 };
      lift(holds.get(BY_KEYS)!);
    }
  }

  /** A way to fill the hollow with what is in it now, but for one piece. It is only worked out again when that changes. */
  function wayNow(but?: number): Placed[] | undefined {
    const laid = pieces.flatMap(({ slot, turn: now }, piece): Placed[] => (slot && piece !== but ? [{ piece, at: { ...slot, turn: now } }] : []));
    const key = JSON.stringify(laid);
    if (key !== shown.key) shown = { key, way: waysToFill(puzzle, laid)[0] };
    return shown.way;
  }
  /** Where a piece goes, with what is in the hollow now; or if that leaves no way to fill it, where it was cut from. */
  function goesTo(i: number): Placed {
    return wayNow(i)?.find(({ piece }) => piece === i) ?? { piece: i, at: puzzle.pieces[i].home };
  }

  /** A piece finds its own place. Those that lie where it goes, or that leave no way to fill the hollow, are put out. */
  function help() {
    const laid = (which: (piece: Own) => boolean): Placed[] => pieces.flatMap((piece, i) => (piece.slot && which(piece) ? [{ piece: i, at: { ...piece.slot, turn: piece.turn } }] : []));
    const way = waysToFill(puzzle, laid(() => true))[0] ?? waysToFill(puzzle, laid(({ isFixed }) => isFixed))[0];
    const next = way.map((one) => ({ ...one, isIn: pieces[one.piece].slot !== undefined })).filter(({ piece }) => !pieces[piece].isFixed && !pieces[piece].isHeld)
      .filter(({ piece, at }) => { const { slot, turn: now } = pieces[piece]; return !(slot && slot.x === at.x && slot.y === at.y && now === at.turn); }).sort((a, b) => Number(a.isIn) - Number(b.isIn))[0];
    if (!next) return;
    const { piece: i, at } = next;
    const others = taken(i);
    for (const other of new Set(covers(shapeAt(i, at.turn), at.x, at.y).flatMap((key) => others.get(key) ?? []))) {
      Object.assign(pieces[other], { slot: undefined, pace: PACE.back, isFirst: false });
      pieces[other].rest = onTray(other, pieces[other].rest);
      tell('slips', other);
    }
    const piece = pieces[i];
    piece.short += (at.turn - piece.turn + 4) % 4;
    piece.turn = at.turn;
    piece.isFixed = true;
    helps++;
    home(i, { x: at.x, y: at.y }, 'helped');
  }

  const passed = (after: number) => fullAt !== undefined && time - fullAt >= after;
  const has = (kind: FitKind) => happenings.some((one) => one.kind === kind);
  const overNow = () => { const [hold] = [...holds.values()].filter(({ over }) => over); return hold?.over && { piece: hold.piece, at: { ...hold.over, turn: pieces[hold.piece].turn } }; };

  return {
    puzzle, pieces, square, corner, paws, happenings,
    par: own.par,
    get back() { return back; },
    get over() { return overNow(); },
    get lands() {
      for (const hold of holds.values()) {
        const at = hold.isLifted ? dropsTo(hold.piece, wanted(hold)) : undefined;
        if (at) return { piece: hold.piece, at: { ...at, turn: pieces[hold.piece].turn } };
      }
      return undefined;
    },
    get glow() {
      const hold = own.glows ? [...holds.values()].find(({ isLifted }) => isLifted) : undefined;
      return hold && goesTo(hold.piece);
    },
    get time() { return time; },
    get took() { return fullAt === undefined ? time : took; },
    get homes() { return pieces.filter(({ slot }) => slot).length; },
    get nearly() { return nearly; },
    get isSpoilt() { return fullAt === undefined && wayNow() === undefined; },
    get bolt() { return fullAt === undefined ? 0 : smooth((time - fullAt - OPENS.bolt) / OPENS.slides); },
    get door() { return fullAt === undefined ? 0 : smooth((time - fullAt - OPENS.door) / OPENS.swings); },
    get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      // On a screen that is narrower than a phone's it is all seen from further off.
      wantsBack = asked.wide ? Math.max(1, PICTURE.wide / asked.wide) : wantsBack;
      back = wantsBack;
      if (fullAt === undefined) {
        for (const touch of asked.touches ?? []) if (fullAt === undefined) heed(touch);
        if (fullAt === undefined) byKeys(seconds, asked);
        if (asked.turn && own.turns && fullAt === undefined) {
          const hold = [...holds.values()][0];
          const i = hold?.piece ?? (paws.isByKeys ? nearest(paws, PAWS.reach) : undefined);
          if (i !== undefined) turn(i);
        }
        if (fullAt === undefined && time > own.par * (HELP.first + HELP.each * helps)) help();
      }
      if (fullAt !== undefined) for (const id of [...holds.keys()]) holds.delete(id);

      for (const hold of holds.values()) {
        if (!hold.isLifted) continue;
        const to = wanted(hold);
        const over = landing(hold.piece, to);
        if (over && (over.x !== hold.over?.x || over.y !== hold.over?.y)) tell('over its place', hold.piece);
        hold.over = over;
      }
      if (told !== happenings.length) tidy();
      told = happenings.length;
      pieces.forEach((piece, i) => {
        const hold = [...holds.values()].find((one) => one.piece === i && one.isLifted);
        // Near its place it is drawn towards it, and rests just over it until it is let go.
        const to = hold ? (hold.over ? middleOf(i, { ...hold.over, turn: piece.turn }) : wanted(hold)) : piece.slot ? middleOf(i, { ...piece.slot, turn: piece.turn }) : piece.isHeld ? piece.at : piece.rest;
        const share = 1 - Math.exp(-(hold ? PACE.held : piece.pace) * seconds);
        piece.at = { x: piece.at.x + (to.x - piece.at.x) * share, y: piece.at.y + (to.y - piece.at.y) * share };
        piece.short *= Math.exp(-(piece.isFixed ? PACE.helped : PACE.turns) * seconds);
        if (hold && !paws.isByKeys) Object.assign(paws, piece.at);
      });

      if (fullAt === undefined) return;
      if (passed(OPENS.bolt) && !has('bolt')) tell('bolt');
      if (passed(OPENS.bolt + OPENS.slides * 0.8) && !has('clunk')) tell('clunk');
      if (passed(OPENS.door) && !has('door')) tell('door');
      if (passed(OPENS.over)) result = judge({ seconds: took, par: own.par, noises: 0, mistakes: helps, clean: first });
    },
  };
}
