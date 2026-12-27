import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked } from '../src/minigames/frame';
import { layBarge, type Laid } from '../src/minigames/barge/lay';
import { BARGE, WINDS, type Force } from '../src/minigames/barge/measures';
import { charge, solve, type BargeState, type Rink } from '../src/minigames/barge/rules';
import { startBarge, type BargeRun } from '../src/minigames/barge/run';
import { WAYS, type Way } from '../src/minigames/push/puzzle';
import { createRng } from '../src/rng';

/** A floor of one row: `D` the dog, `o` a jar, `c` a crate, `#` barrels; the way out is at its right end. */
const row = (words: string, bars: Force = 2): { rink: Rink; state: BargeState } => {
  const all = [...words];
  const where = (one: string) => all.flatMap((own, i) => (own === one ? [i] : []));
  return {
    rink: { width: all.length, height: 1, open: Uint8Array.from(all, (one) => (one === '#' ? 0 : 1)), door: { square: all.length - 1, way: 1, bars } },
    state: { dog: where('D')[0], jars: where('o'), crates: where('c'), isBurst: false },
  };
};
const goes = (words: string, force: Force, bars?: Force) => {
  const { rink, state } = row(words, bars);
  return charge(rink, state, 1, force);
};

describe('a charge', () => {
  it('goes on until something stops her, however gently she set off', () => {
    expect(goes('D...#..', 1).state.dog).toBe(3);
    expect(goes('D...#..', 3).state.dog).toBe(3);
  });

  it('spends one of her force on each jar, and stops where the last one was', () => {
    expect(goes('D.o.o.o..', 1).state).toEqual({ dog: 2, jars: [4, 6], crates: [], isBurst: false });
    expect(goes('D.o.o.o..', 2).state).toEqual({ dog: 4, jars: [6], crates: [], isBurst: false });
    expect(goes('D.o.o.o..', 3)).toMatchObject({ crash: 3, state: { dog: 6, jars: [] } });
  });

  it('hands what is left to a crate, which flies on and breaks jars in its turn', () => {
    const { state, legs } = goes('D.o.c.o.o.#.', 3);
    expect(state).toEqual({ dog: 3, jars: [], crates: [8], isBurst: false });
    expect(legs.map(({ what, end }) => `${what} ${end}`)).toEqual(['dog crate', 'crate spent']);
  });

  it('bursts the way out with force enough for its bars, and not with less', () => {
    expect(goes('D...', 1, 2)).toMatchObject({ state: { dog: 3, isBurst: false }, legs: [{ end: 'held' }] });
    expect(goes('D...', 2, 2).state.isBurst).toBe(true);
    // A jar in between takes one out of her.
    expect(goes('D.o.', 2, 2).state.isBurst).toBe(false);
    expect(goes('D.o.', 3, 2).state.isBurst).toBe(true);
    // A crate does it too.
    expect(goes('D.c.', 2, 2).state).toMatchObject({ dog: 1, isBurst: true });
  });
});

const found = <Found>(search: Generator<void, Found>): Found => {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
};
const plain = (width: number, height: number) => ({ width, height, open: new Uint8Array(width * height).fill(1), entry: Math.floor((width - 1) / 2) });
const everyExit = ({ width, height }: { width: number; height: number }) => [...Array(width * height).keys()].flatMap((square) => WAYS.filter((way) => (way === 0 && square >= width * (height - 1)) || (way === 1 && square % width === width - 1) || (way === 3 && square % width === 0)).map((way) => ({ square, way })));
const laidOut = ROUNDS.flatMap((round) => [1, 2, 3, 4].map((seed) => {
  const floor = plain(...(BARGE[round].size as [number, number]));
  // Not straight ahead of her, or to one side of her, from where she stands.
  const exits = everyExit(floor).filter(({ square, way }) => (way === 0 ? square % floor.width !== floor.entry : square >= floor.width));
  return { round, seed, laid: found(layBarge(floor, exits[(seed * 5 + round) % exits.length], BARGE[round], createRng(seed * 71 + round)))! };
}));

/** Plays it through the stick and the button, by its best solution or by whatever `choose` says. */
function playOut(laid: Laid, round: (typeof ROUNDS)[number], pause = 0.6): BargeRun {
  const run = startBarge(laid, round, BARGE[round].par);
  const stick = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const tick = (asked: Partial<Asked> = {}, seconds = 1 / 60) => run.tick(seconds, { ...NOTHING_ASKED, ...asked });
  for (const { way, force } of laid.best) {
    for (let t = 0; t < pause; t = run.charging ? 0 : t + 1 / 60) tick();
    const [right, up] = stick[way as Way];
    tick({ right, up });
    for (let t = 0; t < WINDS[force - 1] + 0.1; t += 1 / 60) tick({ right, up, isHeld: true, press: t === 0 });
    tick();
  }
  for (let k = 0; k < 60 * 8 && !run.result; k++) tick();
  return run;
}

describe('what stands on the floor', () => {
  it('can be solved in as many charges as each round asks for', () => {
    for (const { round, seed, laid } of laidOut) {
      const { best: [least, most] } = BARGE[round];
      expect(laid.best.length, `round ${round}, seed ${seed}`).toBeGreaterThanOrEqual(least);
      expect(laid.best.length, `round ${round}, seed ${seed}`).toBeLessThanOrEqual(most);
      expect(solve(laid.rink, laid.start)!.length).toBe(laid.best.length);
    }
  });

  it('is won by playing the best solution, well, with something brought down', () => {
    for (const { round, seed, laid } of laidOut) {
      const run = playOut(laid, round);
      expect(run.result, `round ${round}, seed ${seed}`).toBeDefined();
      expect(run.result!.grade).toBe('well');
      expect(run.charges).toBe(laid.best.length);
      expect(run.mostAtOnce).toBeGreaterThanOrEqual(1);
    }
  });
});

it.skipIf(!process.env.STATS)('says how the layings are', () => {
  for (const { round, seed, laid } of laidOut) {
    let state = laid.start;
    const crashes = laid.best.map(({ way, force }) => { const done = charge(laid.rink, state, way, force); state = done.state; return `${'^>v<'[way]}${force}:${done.crash}`; });
    // A thumb that points anywhere: how many of 200 get out within three times the fewest.
    const rng = createRng(seed);
    let wins = 0;
    for (let k = 0; k < 200; k++) {
      let at = laid.start;
      for (let j = 0; j < laid.best.length * 3 && !at.isBurst; j++) at = charge(laid.rink, at, Math.floor(rng() * 4) as Way, (1 + Math.floor(rng() * 4)) as Force).state;
      if (at.isBurst) wins++;
    }
    console.log(round, seed, crashes.join(' '), `${wins / 2}% by chance`);
  }
});
