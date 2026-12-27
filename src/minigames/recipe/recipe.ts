// The rules of the recipe, tick by tick: bottles are put in the rack in an order and poured, and the smoke says how near
// that was: gold for a bottle in its right place, blue for one that belongs in another. Plain data, with no drawing and
// no browser.
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round, type Touch } from '../frame';
import { BOTTLE, DONE, FINGER, HELP, HOME, KEYS, POT, POURS, RACK, RECIPE, ROW } from './measures';

export type Smoke = 'gold' | 'blue' | 'none';
export interface Place { readonly x: number; readonly y: number }
/** One that was poured: which bottles, from the left, and the smoke of each. */
export interface Try { readonly order: readonly number[]; readonly smoke: readonly Smoke[]; readonly at: number }

export type RecipeKind = 'taken' | 'racked' | 'put back' | 'not full' | 'poured' | 'smoke' | 'helped' | 'right' | 'gold';
export interface RecipeHappening extends Happening<RecipeKind> { readonly bottle?: number }

export interface RecipeRun {
  readonly round: Round;
  readonly seed: number;
  /** The bottles that belong in it, in their order. */
  readonly answer: readonly number[];
  /** What is in each place of the rack, and which places have been given away and stay as they are. */
  readonly rack: readonly (number | undefined)[];
  readonly given: ReadonlySet<number>;
  readonly at: readonly Place[];
  readonly held: number | undefined;
  /** The place in the rack that the held one would go to. */
  readonly aim: number | undefined;
  readonly tries: readonly Try[];
  /** Seconds since they were last poured, while nothing else can be done. */
  readonly pouring: number | undefined;
  readonly cursor: Place | undefined;
  readonly time: number;
  readonly took: number;
  readonly par: number;
  readonly since: number | undefined;
  readonly happenings: readonly RecipeHappening[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** The smoke that an order gives, bottle by bottle. */
export const smokeOf = (answer: readonly number[], order: readonly number[]): Smoke[] => order.map((bottle, k) => (answer[k] === bottle ? 'gold' : answer.includes(bottle) ? 'blue' : 'none'));
/** The same with nobody knowing whose is whose: the gold first, then the blue. */
export const together = (smoke: readonly Smoke[]): Smoke[] => [...smoke].sort((a, b) => ['gold', 'blue', 'none'].indexOf(a) - ['gold', 'blue', 'none'].indexOf(b));

/** Which bottles, in which order, for a round and a seed. */
export function answerFor(round: Round, seed: number): number[] {
  const rng = createRng((seed * 3671 + round * 53) ^ 0x4d1);
  const { bottles, takes } = RECIPE[round];
  const left = [...Array(bottles).keys()];
  const answer = Array.from({ length: takes }, () => left.splice(Math.floor(rng() * left.length), 1)[0]);
  // What one would try first, from the left, is never it.
  return answer.every((bottle, k) => bottle === k) ? [...answer].reverse() : answer;
}

export const inRow = (bottle: number): Place => ({ x: ROW.x + ROW.each * bottle, y: ROW.y });
export const inRack = (place: number): Place => ({ x: RACK.x + RACK.each * place, y: RACK.y });
const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.y - b.y);

/** `onBench` is the place on the bench under one on the picture. */
export function startRecipe(round: Round, seed: number, onBench: (place: { x: number; y: number }) => Place | undefined, answer = answerFor(round, seed)): RecipeRun {
  const { bottles, takes, par } = RECIPE[round];
  const all = [...Array(bottles).keys()];
  const rack: (number | undefined)[] = Array.from({ length: takes }, () => undefined);
  const given = new Set<number>();
  const at: Place[] = all.map(inRow);
  const tries: Try[] = [];
  const happenings: RecipeHappening[] = [];
  let [time, quietSince, helps, moves] = [0, 0, 0, 0];
  let held: { bottle: number; from: number | undefined; finger?: { id: number; began: Place; at: Place; off: Place; isFar: boolean } } | undefined;
  let onPot: { id: number } | undefined;
  let pouredAt: number | undefined;
  let rightAt: number | undefined;
  let cursor: Place | undefined;
  let result: MinigameResult | undefined;
  const tell = (kind: RecipeKind, bottle?: number) => happenings.push({ kind, number: happenings.length + 1, at: time, ...(bottle !== undefined && { bottle }) });
  const placeOf = (bottle: number) => { const own = rack.indexOf(bottle); return own < 0 ? undefined : own; };
  const homeOf = (bottle: number) => { const own = placeOf(bottle); return own === undefined ? inRow(bottle) : inRack(own); };
  const isFull = () => rack.every((bottle) => bottle !== undefined);

  /** The place in the rack nearest the held bottle, if it is near and is not given away. */
  function aimOf(bottle: number): number | undefined {
    const [nearest] = rack.map((_, k) => k).filter((k) => !given.has(k)).sort((a, b) => apart(inRack(a), at[bottle]) - apart(inRack(b), at[bottle]));
    return nearest !== undefined && apart(inRack(nearest), at[bottle]) <= FINGER.near ? nearest : undefined;
  }

  /** Into a place of the rack; what is there goes to where this one came from, or back in the row. */
  function put(bottle: number, place: number, from: number | undefined) {
    const there = rack[place];
    if (from !== undefined) rack[from] = undefined;
    if (there !== undefined && there !== bottle && from !== undefined) rack[from] = there;
    rack[place] = bottle;
    tell('racked', bottle);
  }

  function pour() {
    quietSince = time;
    if (!isFull()) {
      tell('not full');
      return;
    }
    pouredAt = time;
    tell('poured');
  }

  function letGo(isTap: boolean) {
    if (!held) return;
    const { bottle, from } = held;
    const aim = aimOf(bottle);
    held = undefined;
    quietSince = time;
    // A tap takes one from the row to the first place that is free, and one in the rack back.
    const to = isTap ? (from === undefined ? rack.indexOf(undefined) : -1) : aim ?? -1;
    if (to >= 0) {
      put(bottle, to, from);
      return;
    }
    if (from !== undefined) rack[from] = undefined;
    tell('put back', bottle);
  }

  function heed({ kind, id, x, y }: Touch) {
    const place = onBench({ x, y });
    if (kind === 'down') {
      letGo(false);
      onPot = undefined;
      if (!place) return;
      cursor = undefined;
      const off = (bottle: number) => Math.hypot(Math.max(0, Math.abs(at[bottle].x - place.x) - BOTTLE.wide), Math.max(0, Math.abs(at[bottle].y - place.y) - BOTTLE.long));
      const [nearest] = [...all].sort((a, b) => off(a) - off(b) || apart(at[a], place) - apart(at[b], place));
      if (off(nearest) <= 0.2) {
        if (given.has(placeOf(nearest) ?? -1)) return;
        held = { bottle: nearest, from: placeOf(nearest), finger: { id, began: place, at: place, off: { x: at[nearest].x - place.x, y: at[nearest].y - place.y }, isFar: false } };
        tell('taken', nearest);
      } else if (apart(POT, place) <= POT.size + 0.2) onPot = { id };
      return;
    }
    if (onPot?.id === id && kind !== 'move') {
      onPot = undefined;
      if (kind === 'up' && place && apart(POT, place) <= POT.size + 0.4) pour();
      return;
    }
    if (held?.finger?.id !== id) return;
    if (place && kind !== 'lost') {
      held.finger.at = place;
      if (apart(place, held.finger.began) > FINGER.still) held.finger.isFar = true;
      follow();
    }
    if (kind !== 'move') letGo(!held.finger.isFar);
  }

  function follow() {
    if (!held?.finger) return;
    const { bottle, finger: { at: finger, off, isFar } } = held;
    at[bottle] = { x: finger.x + off.x, y: finger.y + off.y + (isFar ? FINGER.over : 0) };
  }

  function byKeys(seconds: number, { right, up, press }: Asked) {
    moves = Math.max(0, moves - seconds);
    if (!right && !up) moves = 0;
    if (held) return;
    if (press) {
      if (!cursor) cursor = inRow(0);
      else if (apart(cursor, POT) < 0.1) pour();
      else {
        const spot = cursor;
        const bottle = all.find((one) => apart(homeOf(one), spot) < 0.1);
        if (bottle !== undefined && !given.has(placeOf(bottle) ?? -1)) {
          held = { bottle, from: placeOf(bottle) };
          letGo(true);
        }
      }
    }
    if ((!right && !up) || moves > 0) return;
    moves = KEYS.each;
    const from = cursor;
    if (!from) {
      cursor = inRow(0);
      return;
    }
    const [dx, dy] = Math.abs(right) >= Math.abs(up) ? [Math.sign(right), 0] : [0, Math.sign(up)];
    let [best, worth]: [Place, number] = [from, Infinity];
    for (const spot of [...all.map(inRow), ...rack.map((_, k) => inRack(k)), POT]) {
      const [ahead, aside] = [(spot.x - from.x) * dx + (spot.y - from.y) * dy, Math.abs((spot.x - from.x) * dy) + Math.abs((spot.y - from.y) * dx)];
      if (ahead > 0.1 && ahead + aside * 2 < worth) [best, worth] = [spot, ahead + aside * 2];
    }
    cursor = { x: best.x, y: best.y };
  }

  function help() {
    if (held || time < par * HELP.after || time - quietSince < HELP.quiet) return;
    const place = answer.findIndex((_, k) => !given.has(k));
    // With every one of them given, it is poured as well.
    if (place < 0) {
      pour();
      return;
    }
    const from = placeOf(answer[place]);
    put(answer[place], place, from);
    // What was moved for it goes back in the row, rather than where another belongs.
    given.add(place);
    helps++;
    quietSince = time;
    tell('helped', answer[place]);
  }

  return {
    round, seed, answer, rack, given, at, tries, par, happenings,
    get held() { return held?.bottle; },
    get aim() { return held?.finger?.isFar ? aimOf(held.bottle) : undefined; },
    get pouring() { return pouredAt === undefined ? undefined : time - pouredAt; },
    get cursor() { return cursor; },
    get time() { return time; },
    get took() { return rightAt ?? time; },
    get since() { return rightAt === undefined ? undefined : time - rightAt; },
    get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      if (rightAt !== undefined) {
        const since = time - rightAt;
        if (since >= DONE.gold && !happenings.some(({ kind }) => kind === 'gold')) tell('gold');
        if (since >= DONE.over) result = judge({ seconds: rightAt, par, noises: 0, mistakes: helps, clean: tries.length });
        return;
      }
      if (pouredAt === undefined) {
        for (const touch of asked.touches ?? []) heed(touch);
        byKeys(seconds, asked);
        if (pouredAt === undefined) help();
      } else {
        const since = time - pouredAt;
        if (since >= POURS.smokes && (tries.at(-1)?.at ?? -1) < pouredAt) {
          const order = rack.map((bottle) => bottle!);
          tries.push({ order, smoke: smokeOf(answer, order), at: time });
          tell('smoke');
        }
        if (since >= POURS.over) {
          pouredAt = undefined;
          quietSince = time;
          if (tries.at(-1)!.smoke.every((one) => one === 'gold')) {
            rightAt = time;
            tell('right');
          }
        }
      }
      for (const bottle of all) {
        if (bottle === held?.bottle && held.finger) continue;
        const to = homeOf(bottle);
        const far = apart(at[bottle], to);
        const step = Math.min(1, (HOME * seconds) / Math.max(far, 1e-6));
        at[bottle] = { x: at[bottle].x + (to.x - at[bottle].x) * step, y: at[bottle].y + (to.y - at[bottle].y) * step };
      }
    },
  };
}
