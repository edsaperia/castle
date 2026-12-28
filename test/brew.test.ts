import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked, type Round } from '../src/minigames/frame';
import { DONE, FINGER, HELP, POT, POURS, RACK, BREW, ROW, SLATE } from '../src/minigames/brew/measures';
import { answerFor, inRack, inRow, smokeOf, startBrew, together, type BrewRun, type Smoke } from '../src/minigames/brew/brew';
import { resultWords, saysNow, smokeSays, taskOf } from '../src/minigames/brew/words';
import { POTIONS } from '../src/props/potions';

const TICK = 1 / 60;
const SEEDS = Array.from({ length: 60 }, (_, seed) => seed);
const start = (round: Round, answer?: number[], seed = 1) => startBrew(round, seed, (place) => place, answer);
const tick = (run: BrewRun, seconds: number, asked: Partial<Asked> = {}) => { run.tick(TICK, { ...NOTHING_ASKED, ...asked }); for (let i = 1; i < Math.round(seconds / TICK); i++) run.tick(TICK, NOTHING_ASKED); };
const finger = (kind: 'down' | 'move' | 'up' | 'lost', { x, y }: { x: number; y: number }, id = 1) => ({ kind, id, x, y, isFinger: true });
const tap = (run: BrewRun, at: { x: number; y: number }, seconds = 0.4) => tick(run, seconds, { touches: [finger('down', at), finger('up', at)] });
function drag(run: BrewRun, from: { x: number; y: number }, to: { x: number; y: number }) {
  tick(run, TICK, { touches: [finger('down', from)] });
  tick(run, TICK, { touches: [finger('move', { x: to.x, y: to.y - FINGER.over })] });
  tick(run, 0.4, { touches: [finger('up', { x: to.x, y: to.y - FINGER.over })] });
}
/** Has the rack hold just this order, and pours it. */
function pour(run: BrewRun, order: readonly number[]) {
  run.rack.forEach((bottle, k) => { if (bottle !== undefined && !run.given.has(k)) tap(run, inRack(k)); });
  for (const bottle of order) if (!run.rack.includes(bottle)) tap(run, inRow(bottle));
  tap(run, POT, POURS.over + 0.05);
}

describe('the smoke', () => {
  it('is gold for a bottle in its place, blue for one that belongs in another, and none for the rest', () => {
    expect(smokeOf([2, 0, 3], [2, 3, 1])).toEqual(['gold', 'blue', 'none']);
    expect(smokeOf([2, 0, 3], [0, 2, 1])).toEqual(['blue', 'blue', 'none']);
    expect(smokeOf([2, 0, 3], [2, 0, 3])).toEqual(['gold', 'gold', 'gold']);
  });

  it('says nothing of whose is whose where it all comes up together', () => {
    expect(together(['none', 'blue', 'gold', 'blue'])).toEqual(['gold', 'blue', 'blue', 'none']);
  });
});

describe('what is said of the smoke, where it comes up together', () => {
  it('is of this very try', () => {
    expect(smokeSays(['none', 'none', 'none'])).toBe('No smoke at all: none of those is in it.');
    expect(smokeSays(['blue', 'none', 'none'])).toBe('One blue: in it, but elsewhere.');
    expect(smokeSays(['gold', 'blue', 'gold', 'blue'])).toBe('Two gold: in their places. Two blue: in it, but elsewhere.');
    const run = start(3, [2, 1, 3]);
    pour(run, [0, 1, 4]);
    expect(saysNow(run)).toBe('One gold: in its place.');
  });
});

describe.each(ROUNDS)('the recipes of round %i', (round) => {
  const { bottles, takes, isEachSeen } = BREW[round];

  it('take as many different bottles as they say, never just the first ones in their order', () => {
    for (const seed of SEEDS) {
      const answer = answerFor(round, seed);
      expect(answer).toHaveLength(takes);
      expect(new Set(answer).size).toBe(takes);
      for (const bottle of answer) { expect(bottle).toBeGreaterThanOrEqual(0); expect(bottle).toBeLessThan(bottles); }
      expect(answer).not.toEqual([...Array(takes).keys()]);
    }
    expect(new Set(SEEDS.map((seed) => answerFor(round, seed).join())).size).toBeGreaterThan(8);
    expect(answerFor(round, 7)).toEqual(answerFor(round, 7));
  });

  it('are found in a handful of tries by whoever tries only what the smoke allows, in the plan’s time', () => {
    const orders: number[][] = [];
    const go = (order: number[]) => { if (order.length === takes) orders.push(order); else for (let bottle = 0; bottle < bottles; bottle++) if (!order.includes(bottle)) go([...order, bottle]); };
    go([]);
    const seen = (smoke: readonly Smoke[]) => (isEachSeen ? smoke : together(smoke)).join();
    const tries: number[] = [];
    for (const seed of SEEDS.slice(0, 20)) {
      const run = start(round, undefined, seed);
      while (run.since === undefined) {
        // So long to think about each.
        tick(run, 5);
        pour(run, orders.find((order) => run.tries.every((one) => seen(smokeOf(order, one.order)) === seen(one.smoke)))!);
      }
      tick(run, DONE.over + 0.1);
      expect(run.result).toMatchObject({ mistakes: 0, clean: run.tries.length });
      tries.push(run.tries.length);
      expect(run.result!.seconds).toBeLessThan(BREW[round].par * HELP.after);
    }
    expect(Math.max(...tries)).toBeLessThanOrEqual(SLATE.rows + 1);
    expect(tries.reduce((sum, one) => sum + one, 0) / tries.length).toBeLessThan(5);
  });
});

describe('a run at the recipe', () => {
  it('has a tapped bottle go to the first free place, and one tapped in the rack back to its own', () => {
    const run = start(1, [2, 1, 3]);
    tap(run, inRow(3));
    tap(run, inRow(0));
    expect(run.rack).toEqual([3, 0, undefined]);
    expect(run.at[3]).toEqual(inRack(0));
    tap(run, inRack(0));
    expect(run.rack).toEqual([undefined, 0, undefined]);
    expect(run.at[3]).toEqual(inRow(3));
    tap(run, inRow(1));
    expect(run.rack).toEqual([1, 0, undefined]);
  });

  it('has a dragged one go where it is let go, changing places with what is there', () => {
    const run = start(1, [2, 1, 3]);
    drag(run, inRow(2), inRack(2));
    drag(run, inRow(0), inRack(0));
    expect(run.rack).toEqual([0, undefined, 2]);
    drag(run, inRack(0), inRack(2));
    expect(run.rack).toEqual([2, undefined, 0]);
    // From the row onto a full place: the one that was there goes back.
    drag(run, inRow(3), inRack(0));
    expect([run.rack, run.at[2]]).toEqual([[3, undefined, 0], inRow(2)]);
    drag(run, inRack(0), { x: 6, y: 5 });
    expect(run.rack).toEqual([undefined, undefined, 0]);
  });

  it('pours only a full rack, smokes, and keeps every try', () => {
    const run = start(1, [2, 1, 3]);
    tap(run, inRow(0));
    tap(run, POT);
    expect([run.tries.length, saysNow(run)]).toEqual([0, 'Fill the rack first.']);
    pour(run, [0, 1, 2]);
    expect(run.tries.map(({ order, smoke }) => ({ order, smoke }))).toEqual([{ order: [0, 1, 2], smoke: ['none', 'gold', 'blue'] }]);
    expect(run.pouring).toBeUndefined();
    expect(run.since).toBeUndefined();
    pour(run, [2, 1, 3]);
    expect(run.since).toBeGreaterThanOrEqual(0);
    tick(run, DONE.over + 0.1);
    expect(run.result).toMatchObject({ grade: 'well', mistakes: 0, clean: 2 });
    expect(resultWords(run.result!)).toBe('Brewed in 2 tries. What a nose!');
  });

  it('heeds nothing while it pours, and leaves no bottle held by a finger that is gone', () => {
    const run = start(1, [2, 1, 3]);
    for (const bottle of [0, 1, 2]) tap(run, inRow(bottle));
    tap(run, POT, 0.2);
    tap(run, inRack(0), 0.2);
    expect(run.rack).toEqual([0, 1, 2]);
    tick(run, 2);
    tick(run, TICK, { touches: [finger('down', inRow(3))] });
    expect(run.held).toBe(3);
    tick(run, TICK, { touches: [finger('down', inRack(1), 2)] });
    expect(run.held).toBe(1);
  });

  it('is played by keys', () => {
    const run = start(1, [2, 1, 3]);
    const key = (asked: Partial<Asked>) => tick(run, 0.3, asked);
    key({ press: true });
    key({ press: true });
    key({ right: 1 });
    key({ press: true });
    key({ right: 1 });
    key({ press: true });
    expect(run.rack).toEqual([0, 1, 2]);
    // Up to the rack, and along it to the pot.
    key({ up: 1 });
    key({ right: 1 });
    expect(run.cursor).toEqual({ x: POT.x, y: POT.y });
    tick(run, 1.5, { press: true });
    expect(run.tries).toHaveLength(1);
  });

  it('gives one bottle after another away to whoever is stuck, and in the end pours them too', () => {
    for (const round of ROUNDS) {
      const run = start(round, undefined, 5);
      // Wrong ones in the way.
      pour(run, [...answerFor(round, 5)].reverse());
      tick(run, BREW[round].par * HELP.after - run.time - 1);
      expect(run.given.size).toBe(0);
      tick(run, 5 + (HELP.quiet + 1) * (BREW[round].takes + 1) + DONE.over);
      expect(run.rack).toEqual(run.answer);
      expect(run.result).toMatchObject({ mistakes: BREW[round].takes });
      // Each bottle in one place only, all along.
      expect(new Set(run.rack).size).toBe(BREW[round].takes);
    }
  });

  it('keeps one that was given away where it is', () => {
    const run = start(1, [2, 1, 3]);
    tick(run, BREW[1].par * HELP.after + 0.5);
    expect([...run.given]).toEqual([0]);
    tap(run, inRack(0));
    drag(run, inRow(0), inRack(0));
    expect(run.rack[0]).toBe(2);
  });
});

describe('the bench', () => {
  it('has room for every bottle, the rack, the pot and the slate, with none over another', () => {
    const most = Math.max(...ROUNDS.map((round) => BREW[round].bottles));
    expect(POTIONS.length).toBe(most);
    expect(new Set(POTIONS.map(({ colour }) => colour)).size).toBe(most);
    for (const { glass } of POTIONS) expect(Math.max(...glass.map(([radius]) => radius)) * 2).toBeLessThan(ROW.each);
    expect(inRow(most - 1).x + ROW.each / 2).toBeLessThan(SLATE.from);
    expect(inRack(Math.max(...ROUNDS.map((round) => BREW[round].takes)) - 1).x + RACK.each / 2).toBeLessThan(POT.x - POT.size);
    expect(POT.x + POT.size).toBeLessThan(SLATE.from);
  });

  it('says how many are wanted', () => {
    expect([taskOf(1), taskOf(5)]).toEqual(['Brew a guard’s sleeping draught: the right three bottles, in order.', 'Brew a guard’s sleeping draught: the right four bottles, in order.']);
  });
});
