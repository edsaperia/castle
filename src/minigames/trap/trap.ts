// The rules of the trap floor, tick by tick: a tap sends Mouse to a stone, where it listens; a finger that stays on one
// sticks a peg in it, or takes it out; and a peg can be carried there from the pouch. A false stone costs time and noise and
// is known from then on. Plain data, with no drawing and no browser.
import { judge, type Asked, type Happening, type MinigameResult, type Touch } from '../frame';
import { beside, heardAt, isAcross, opensFrom, workOut, type TrapFloor } from './floor';
import { ASIDE, FALLS, FINGER, HELP, LOCKS, PACE, TRAP } from './measures';

export type TrapKind = 'steps' | 'chalks' | 'pegs' | 'unpegs' | 'carries' | 'pegged' | 'far' | 'falls' | 'climbs out' | 'shows' | 'across' | 'lever' | 'locks' | 'locked';
export interface TrapHappening extends Happening<TrapKind> { readonly stone?: number }
export interface Place { readonly x: number; readonly y: number }

export interface TrapRun {
  readonly floor: TrapFloor;
  /** When each stone that has been heard was chalked, and how many were heard there. */
  readonly chalked: ReadonlyMap<number, number>;
  readonly pegs: ReadonlySet<number>;
  /** The false stones that have tipped, and when. */
  readonly tipped: ReadonlyMap<number, number>;
  /** Where Mouse is, in columns and rows, the way it last went, and whether it is running, or hanging from an edge. */
  readonly at: Place;
  readonly way: Place;
  readonly doing: 'stands' | 'runs' | 'listens' | 'hangs' | 'pulls';
  /** The stone that the keys are at, once they are used. */
  readonly cursor: number | undefined;
  /** A peg in the fingers, from the pouch: where on the picture. */
  readonly carried: Place | undefined;
  /** The stone under a finger that stays, and how far it is on the way to a peg, from 0 to 1. */
  readonly held: { readonly stone: number; readonly share: number } | undefined;
  /** A stone that must be sound, once help comes. */
  readonly shown: number | undefined;
  readonly time: number;
  readonly took: number;
  readonly par: number;
  readonly falls: number;
  /** Seconds since Mouse was across, if it is. */
  readonly since: number | undefined;
  readonly happenings: readonly TrapHappening[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** `stoneAt` is the stone under a place on the picture, and `isPouch` whether the pouch of pegs is there. */
export function startTrap(floor: TrapFloor, stoneAt: (place: Place) => number | undefined, isPouch: (place: Place) => boolean): TrapRun {
  const { wide } = floor;
  const chalked = new Map<number, number>();
  const pegs = new Set<number>();
  const tipped = new Map<number, number>();
  const happenings: TrapHappening[] = [];
  const placeOf = (stone: number): Place => ({ x: stone % wide, y: Math.floor(stone / wide) });
  let [time, falls, quietSince] = [0, 0, 0];
  let at = placeOf(floor.start);
  let way: Place = { x: 1, y: 0 };
  /** The stones that Mouse has still to run over, and those to be trodden on after them. */
  let path: number[] = [];
  let then: number[] = [];
  let on = floor.start;
  let doing: TrapRun['doing'] = 'stands';
  let until = 0;
  let idleSince = 0;
  let finger: { id: number; from: Place; at: Place; since: number; stone: number | undefined; isSpent: boolean; isPeg: boolean } | undefined;
  let cursor: number | undefined;
  let moves = 0;
  let shown: number | undefined;
  let helps = 0;
  let acrossAt: number | undefined;
  let result: MinigameResult | undefined;
  const tell = (kind: TrapKind, stone?: number) => happenings.push({ kind, number: happenings.length + 1, at: time, ...(stone !== undefined && { stone }) });
  /** The false stones, from the far side back: so they lock, one after another. */
  const lockOrder = [...floor.isFalse.keys()].filter((stone) => floor.isFalse[stone]).sort((a, b) => (b % wide) - (a % wide) || a - b);
  const has = (kind: TrapKind) => happenings.some((one) => one.kind === kind);
  /** Chalked, or about to be: Mouse can run over it. */
  const isKnown = (stone: number) => chalked.has(stone);

  function chalk(from: number) {
    for (const { stone, after } of opensFrom(floor, from, isKnown)) {
      chalked.set(stone, time + after * PACE.ripples);
      pegs.delete(stone);
      if (stone === shown) shown = undefined;
    }
    quietSince = time;
    tell('chalks', from);
  }
  chalk(floor.start);

  /** The shortest way over stones that are known to one beside `stone`, or to itself if it is known. */
  function wayTo(stone: number): number[] | undefined {
    const from = new Map<number, number>([[on, on]]);
    const queue = [on];
    for (const one of queue) {
      if (one === stone || (!isKnown(stone) && beside(floor, one).includes(stone))) {
        const back = [one];
        while (back[0] !== on) back.unshift(from.get(back[0])!);
        return back.slice(1);
      }
      for (const other of beside(floor, one)) if (!from.has(other) && isKnown(other)) {
        from.set(other, one);
        queue.push(other);
      }
    }
    return undefined;
  }

  function goTo(stone: number, more: number[] = []) {
    const found = wayTo(stone);
    if (!found) {
      tell('far', stone);
      return;
    }
    path = found;
    then = isKnown(stone) ? more : [stone, ...more];
    doing = 'runs';
  }

  function tap(stone: number) {
    if (doing === 'hangs' || acrossAt !== undefined) return;
    if (tipped.has(stone)) return;
    if (pegs.has(stone)) {
      tell('pegged', stone);
      return;
    }
    if (!isKnown(stone)) {
      goTo(stone);
      return;
    }
    // One whose false neighbours are all pegged: the rest beside it are sound, if the pegs are right, and Mouse runs over them all.
    const round = beside(floor, stone);
    const marked = round.filter((other) => pegs.has(other) || tipped.has(other)).length;
    const rest = round.filter((other) => !isKnown(other) && !pegs.has(other) && !tipped.has(other));
    goTo(stone, marked === heardAt(floor, stone) ? rest : []);
  }

  function peg(stone: number, isPut = !pegs.has(stone)) {
    if (isKnown(stone) || tipped.has(stone) || acrossAt !== undefined || isPut === pegs.has(stone)) return;
    if (isPut) pegs.add(stone);
    else pegs.delete(stone);
    tell(isPut ? 'pegs' : 'unpegs', stone);
  }

  function heed({ kind, id, x, y }: Touch) {
    const place = { x, y };
    if (kind === 'down') {
      const isPeg = isPouch(place);
      if (isPeg) tell('carries');
      finger = { id, from: place, at: place, since: time, stone: isPeg ? undefined : stoneAt(place), isSpent: false, isPeg };
      cursor = undefined;
      return;
    }
    if (finger?.id !== id) return;
    finger.at = place;
    if (kind === 'move') return;
    const { stone, isSpent, isPeg, from } = finger;
    finger = undefined;
    if (kind === 'lost') return;
    if (isPeg) {
      const under = stoneAt(place);
      if (under !== undefined) peg(under, true);
    } else if (!isSpent && stone !== undefined && Math.hypot(x - from.x, y - from.y) <= FINGER.still) tap(stone);
  }

  function byKeys(seconds: number, { right, up, press, turn }: Asked) {
    moves = Math.max(0, moves - seconds);
    if ((right || up) && moves === 0) {
      const { x, y } = placeOf(cursor ?? on);
      const [c, r] = Math.abs(right) >= Math.abs(up) ? [x + Math.sign(right), y] : [x, y + Math.sign(up)];
      if (c >= 0 && r >= 0 && c < wide && r < floor.high) cursor = r * wide + c;
      moves = 0.13;
    }
    if (!right && !up) moves = 0;
    if (press) tap(cursor ?? on);
    if (turn && cursor !== undefined) peg(cursor);
  }

  /** Mouse treads on a stone that nobody has listened at. */
  function tread(stone: number) {
    tell('steps', stone);
    if (!floor.isFalse[stone]) {
      on = stone;
      chalk(stone);
      [doing, until] = ['listens', time + PACE.listens];
      return;
    }
    tipped.set(stone, time);
    pegs.delete(stone);
    falls++;
    then = [];
    [doing, until] = ['hangs', time + FALLS];
    way = { x: placeOf(stone).x - placeOf(on).x, y: placeOf(stone).y - placeOf(on).y };
    tell('falls', stone);
  }

  function move(seconds: number) {
    if (doing === 'hangs') {
      if (time < until) return;
      doing = 'stands';
      quietSince = time;
      tell('climbs out', on);
      return;
    }
    if (doing === 'listens' && time >= until) doing = then.length ? 'runs' : 'stands';
    if (doing !== 'runs') return;
    for (let left = seconds * PACE.stones; left > 0;) {
      const next = path[0] ?? then[0];
      if (next === undefined) {
        doing = 'stands';
        return;
      }
      if (!path.length && isKnown(next)) {
        then.shift();
        continue;
      }
      // The rest of what is to be trodden on may be on another side: back over the stone between.
      if (!path.length && !beside(floor, on).includes(next)) {
        path = wayTo(next) ?? [];
        if (!path.length) then.shift();
        continue;
      }
      const to = placeOf(next);
      const [dx, dy] = [to.x - at.x, to.y - at.y];
      const far = Math.hypot(dx, dy);
      if (far > 1e-6) way = { x: dx / far, y: dy / far };
      if (far > left) {
        at = { x: at.x + (dx / far) * left, y: at.y + (dy / far) * left };
        return;
      }
      left -= far;
      at = to;
      if (path.length) {
        on = path.shift()!;
        continue;
      }
      then.shift();
      tread(next);
      if (nowDoing() === 'hangs') at = placeOf(on);
      return;
    }
  }

  const nowDoing = () => doing;

  /** How much there is to read that Mouse would stand before, on this stone: its own number, and what is just beyond it. */
  function covers(stone: number): number {
    const beyond = stone + wide;
    const isRead = beyond < floor.open.length && floor.open[beyond] === 1 && (!isKnown(beyond) || heardAt(floor, beyond) > 0);
    return (heardAt(floor, stone) > 0 ? 2 : 0) + (isRead ? 1 : 0);
  }

  /** Out of the way of the numbers, when there is nothing to do: to the nearest stone where Mouse covers least. */
  function stepAside() {
    if (time - idleSince < ASIDE.after) return;
    const here = covers(on);
    let best: { path: number[]; worth: number } | undefined;
    for (const stone of here ? chalked.keys() : []) {
      const less = here - covers(stone);
      const found = less > 0 ? wayTo(stone) : undefined;
      if (!found || found.length > ASIDE.far) continue;
      const worth = less * ASIDE.far - found.length;
      if (!best || worth > best.worth) best = { path: found, worth };
    }
    if (!best) return;
    path = best.path;
    doing = 'runs';
  }

  function help() {
    if (shown !== undefined || time < TRAP[floor.round].par * HELP.after || time - quietSince < HELP.quiet) return;
    // By thinking alone, from what is chalked: whatever must be false on the way is taken as known.
    const known = new Set(tipped.keys());
    for (;;) {
      const next = workOut(floor, new Set(chalked.keys()), known);
      const sound = next?.sound.find((stone) => !isKnown(stone)) ?? (next ? undefined : [...floor.open.keys()].find((stone) => floor.open[stone] && !floor.isFalse[stone] && !isKnown(stone) && wayTo(stone)));
      if (sound !== undefined) {
        shown = sound;
        pegs.delete(sound);
        helps++;
        tell('shows', sound);
        return;
      }
      if (!next) return;
      for (const stone of next.isFalse) known.add(stone);
    }
  }

  return {
    floor, chalked, pegs, tipped, happenings,
    par: TRAP[floor.round].par,
    get at() { return at; },
    get way() { return way; },
    get doing() { return acrossAt !== undefined ? 'pulls' : doing; },
    get cursor() { return cursor; },
    get carried() { return finger?.isPeg ? finger.at : undefined; },
    get held() { return finger && !finger.isSpent && !finger.isPeg && finger.stone !== undefined && !isKnown(finger.stone) ? { stone: finger.stone, share: Math.min(1, (time - finger.since) / FINGER.holds) } : undefined; },
    get shown() { return shown; },
    get time() { return time; },
    get took() { return acrossAt ?? time; },
    get falls() { return falls; },
    get since() { return acrossAt === undefined ? undefined : time - acrossAt; },
    get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      if (acrossAt === undefined) {
        for (const touch of asked.touches ?? []) heed(touch);
        byKeys(seconds, asked);
        if (finger && !finger.isSpent && !finger.isPeg && finger.stone !== undefined && time - finger.since >= FINGER.holds && Math.hypot(finger.at.x - finger.from.x, finger.at.y - finger.from.y) <= FINGER.still) {
          finger.isSpent = true;
          peg(finger.stone);
        }
        move(seconds);
        help();
        const now: TrapRun['doing'] = nowDoing();
        if (now !== 'stands') idleSince = time;
        if (isAcross(floor, on) && now !== 'hangs' && now !== 'runs') {
          acrossAt = time;
          finger = undefined;
          tell('across', on);
        } else if (now === 'stands' && path.length === 0) {
          // A silent stone may have opened the far side: Mouse goes on over it by itself.
          const far = [...chalked.keys()].filter((stone) => isAcross(floor, stone) && wayTo(stone));
          if (!far.length) stepAside();
          else goTo(far.sort((a, b) => wayTo(a)!.length - wayTo(b)!.length)[0]);
        }
        return;
      }
      const since = time - acrossAt;
      if (since > LOCKS.lever && !has('lever')) tell('lever');
      const locked = happenings.filter(({ kind }) => kind === 'locks').length;
      const all = floor.isFalse.reduce((sum, one) => sum + one, 0);
      if (since > LOCKS.lever && locked < all && since > LOCKS.lever + 0.15 + (LOCKS.ripples * locked) / all) tell('locks', lockOrder[locked]);
      if (since > LOCKS.lever + 0.3 + LOCKS.ripples && !has('locked')) tell('locked');
      if (since > LOCKS.over) result = judge({ seconds: acrossAt, par: TRAP[floor.round].par, noises: falls, mistakes: helps, clean: [...pegs].filter((stone) => floor.isFalse[stone]).length });
    },
  };
}
