import { describe, expect, it } from 'vitest';
import { airOf, bestOrder, type Air, type Candle, type Hall, type Place } from '../src/minigames/swoop/hall';
import { createLine, flownAlong, passes } from '../src/minigames/swoop/line';
import { FLYING, HALL, MEASURES, TOO_LATE } from '../src/minigames/swoop/measures';
import { onPicture, overHall, underFinger } from '../src/minigames/swoop/picture';
import { startSwoop, type SwoopRun } from '../src/minigames/swoop/swoop';
import { ROUNDS } from '../src/minigames/frame';

const TICK = 1 / 60;
const [WIDE, DEEP] = [51, 41];
/** A bare hall 10 units by 8, with a pillar 1.6 units square in its middle. */
const free = Uint8Array.from({ length: WIDE * DEEP }, (_, i) => (Math.abs((i % WIDE) * 0.2 - 5) < 0.8 && Math.abs(Math.floor(i / WIDE) * 0.2 - 4) < 0.8 ? 0 : 1));
const air = airOf(0, 0, WIDE, DEEP, free);
const CANDLES: Candle[] = [{ x: 3, z: 1.5 }, { x: 7, z: 1.5 }, { x: 8.5, z: 5 }, { x: 4, z: 6.5 }].map((at, i) => ({ ...at, y: HALL.high + (i === 1 ? 0.3 : 0), reach: 0.35 }));
const START = { x: 1, z: 2, y: 0, yaw: -Math.PI / 2 };
function hallOf(candles = CANDLES): Hall {
  const best = bestOrder(START, candles, air).flatMap((i, k, order) => air.round(k === 0 ? START : candles[order[k - 1]], candles[i]));
  return { room: 'hall', round: 1, seed: 1, floor: 0, y: HALL.high, air, start: START, candles, best, length: flownAlong(START, best, air).at(-1)!.s, ends: { x: 2, y: 0, z: 7, yaw: 0 }, clear: [{ x: 1, z: 1 }, { x: 8, z: 7 }, { x: 5, z: 7.4 }, { x: 9.4, z: 1 }], corners: [{ x: 0, z: 0 }, { x: 10, z: 8 }] };
}
const NONE = { touches: [], isHeld: false };
/** Draws through some places without lifting, a tick for each, and lifts. */
function draw(run: SwoopRun, places: readonly Place[], isLifted = true) {
  places.forEach((at, i) => run.tick(TICK, { touches: [{ kind: i ? 'move' : 'down', at }], isHeld: false }));
  if (isLifted) run.tick(TICK, { touches: [{ kind: 'up', at: places.at(-1)! }], isHeld: false });
}
const wait = (run: SwoopRun, until: (run: SwoopRun) => boolean, isHeld = false) => { for (let i = 0; i < 6000 && !until(run); i++) run.tick(TICK, { touches: [], isHeld }); };
const kinds = ({ happenings }: SwoopRun) => happenings.map(({ kind }) => kind);

describe('the line', () => {
  it('goes round what is in the way, and bends no harder than he can but along stone', () => {
    const line = createLine(START, air);
    for (const at of [{ x: 2, z: 4 }, { x: 8, z: 4 }]) line.to(at);
    line.finish();
    for (const { x, z } of line.flown) expect(air.has({ x, z }), `${x} ${z}`).toBe(true);
    const open = createLine(START, air);
    for (const at of [{ x: 4, z: 2 }, { x: 4, z: 0.4 }, { x: 8, z: 1 }]) open.to(at);
    open.finish();
    for (const { x, z, bend } of open.flown) if (z > 0.6) expect(Math.abs(bend), `${x} ${z}`).toBeLessThanOrEqual(1 / FLYING.bend + 1e-6);
  });

  it('comes out of a niche again, however finely the line into it is drawn', () => {
    // A niche 0.6 wide in the wall of a hall, with something in it to go to.
    const niche = airOf(0, 0, WIDE, DEEP, Uint8Array.from({ length: WIDE * DEEP }, (_, i) => { const [x, z] = [(i % WIDE) * 0.2, Math.floor(i / WIDE) * 0.2]; return z > 3 || Math.abs(x - 5) < 0.31 && z > 1.7 ? 1 : 0; }));
    for (const step of [0.05, 0.13, 0.3, 0.7]) for (const aside of [-0.2, 0, 0.2]) {
      const line = createLine({ x: 1, z: 4 }, niche);
      const places: Place[] = [{ x: 4.6, z: 3.8 }, { x: 5 + aside, z: 1.9 }, { x: 5.4, z: 3.8 }, { x: 9, z: 4 }];
      let [long, last]: [number, Place] = [0, { x: 1, z: 4 }];
      for (const to of places) {
        const far = Math.hypot(to.x - last.x, to.z - last.z);
        for (let k = step; k < far; k += step) line.to({ x: last.x + ((to.x - last.x) * k) / far, z: last.z + ((to.z - last.z) * k) / far });
        line.to(to);
        [long, last] = [long + far, to];
      }
      line.finish();
      expect(line.flown.at(-1)!.s, `${step} ${aside}`).toBeLessThan(long * 1.25);
      expect(line.flown.at(-1)!.x, `${step} ${aside}`).toBeGreaterThan(8.5);
    }
  });

  it('can be taken back to a place on it, and gone on from there', () => {
    const line = createLine(START, air);
    line.to({ x: 4, z: 2 });
    line.to({ x: 8, z: 2 });
    const before = line.flown.length;
    line.cut(2);
    expect(line.flown.at(-1)!.s).toBeCloseTo(2, 1);
    line.to({ x: 4, z: 0.6 });
    line.finish();
    expect(line.flown.length).toBeLessThan(before);
    expect(line.flown.at(-1)!.z).toBeLessThan(1);
  });
});

describe('the swoop', () => {
  it('is set off by letting go of a line through every candle, and puts out just those', () => {
    const run = startSwoop(hallOf());
    draw(run, [START, ...run.hall.best]);
    expect(run.doing).toBe('flies');
    wait(run, ({ doing }) => doing !== 'flies');
    expect(run.lit).toEqual([false, false, false, false]);
    expect(kinds(run).filter((kind) => kind === 'out')).toHaveLength(4);
    wait(run, ({ result }) => result !== undefined);
    expect(run.result!.mistakes).toBe(0);
  });

  it('comes to each candle at its own height', () => {
    const run = startSwoop(hallOf());
    draw(run, [START, ...run.hall.best]);
    const highest = Math.max(...CANDLES.map(({ y }) => y));
    let last = 0;
    while (run.doing === 'flies') {
      run.tick(TICK, NONE);
      for (const { kind, candle, number } of run.happenings) {
        if (kind !== 'out' || number <= last) continue;
        last = number;
        expect(Math.abs(run.at.y - run.hall.candles[candle!].y), `${candle}`).toBeLessThan(0.12);
      }
    }
    expect(last).toBeGreaterThan(0);
    expect(run.at.y).toBeLessThan(highest + 0.1);
  });

  it('waits for the rest where a candle is left, and goes on from the end of the line', () => {
    const run = startSwoop(hallOf());
    const all = [START, ...run.hall.best];
    draw(run, all.slice(0, 3));
    expect(run.doing).toBe('draws');
    expect(run.taken.filter(Boolean).length).toBe(2);
    draw(run, all.slice(3));
    expect(run.doing).toBe('flies');
  });

  it('shows on the line what will go out, and that is what does', () => {
    const run = startSwoop(hallOf());
    draw(run, [START, ...run.hall.best], false);
    const taken = [...run.taken];
    for (const [i, one] of run.hall.candles.entries()) expect(taken[i]).toBe(passes(run.line.flown, one) !== undefined);
  });

  it('is no longer than his breath', () => {
    const run = startSwoop(hallOf());
    const round = Array.from({ length: 40 }, (_, i) => ({ x: i % 2 ? 1 : 9, z: 0.6 }));
    draw(run, round);
    expect(run.breath).toBe(0);
    expect(run.line.flown.at(-1)!.s).toBeLessThan(MEASURES[1].breath * run.hall.length + 0.2);
    expect(kinds(run)).toContain('out of breath');
  });

  it('does not put out a candle that he rolls past, and is drawn again for that one', () => {
    const run = startSwoop(hallOf());
    draw(run, [START, ...run.hall.best]);
    wait(run, ({ doing }) => doing !== 'flies', true);
    expect(run.lit.some(Boolean)).toBe(true);
    expect(kinds(run)).toContain('flickers');
    expect(run.doing).toBe('draws');
    draw(run, run.hall.candles.filter((_, i) => run.lit[i]));
    wait(run, ({ result }) => result !== undefined);
    expect(run.result!.mistakes).toBeGreaterThan(0);
    expect(run.lit.some(Boolean)).toBe(false);
  });

  it('hurries round in a roll once let go, and is open again in time for a candle that is not yet too near', () => {
    const begins = (before: number, isLong = false) => {
      const run = startSwoop(hallOf());
      draw(run, [START, ...run.hall.best]);
      const by = passes(run.line.flown, CANDLES[1])!.s;
      wait(run, ({ s, speed }) => by - s < before * speed);
      for (let i = 0; i < (isLong ? 30 : 1); i++) run.tick(TICK, { touches: [], isHeld: true });
      wait(run, ({ s, doing }) => s > by + 0.1 || doing !== 'flies');
      return { isOut: !run.lit[1], rolls: run.tricks.rolls };
    };
    expect(begins(TOO_LATE + 0.05)).toEqual({ isOut: true, rolls: 1 });
    expect(begins(TOO_LATE - 0.15).isOut).toBe(false);
    expect(begins(TOO_LATE + 0.05, true).isOut).toBe(false);
  });

  it('comes down on clear floor by the end of the line that was flown, whichever that was', () => {
    const [run, other] = [startSwoop(hallOf()), startSwoop(hallOf())];
    draw(run, [START, ...CANDLES]);
    draw(other, [START, CANDLES[3], CANDLES[2], CANDLES[1], CANDLES[0]]);
    for (const one of [run, other]) {
      wait(one, ({ result }) => result !== undefined);
      expect(one.lit.some(Boolean)).toBe(false);
      expect(one.at).toMatchObject({ x: one.ends.x, y: 0, z: one.ends.z });
    }
    expect(run.ends).toMatchObject({ x: 5, z: 7.4 });
    expect(other.ends).toMatchObject({ x: 1, z: 1 });
  });

  it('is over for one who does nothing at all', () => {
    const run = startSwoop(hallOf());
    wait(run, ({ result }) => result !== undefined);
    for (let i = 0; i < 6000 && !run.result; i++) run.tick(TICK, NONE);
    expect(run.result!.grade).toBe('badly');
  });
});

describe('the best way through them', () => {
  it('is the shortest of every order there is', () => {
    const far: Pick<Air, 'far'> = { far: (a, b) => Math.hypot(a.x - b.x, a.z - b.z) };
    const long = (order: readonly number[]) => order.reduce((sum, i, k) => sum + far.far(k ? CANDLES[order[k - 1]] : START, CANDLES[i]), 0);
    const every = (left: number[]): number[][] => (left.length ? left.flatMap((i) => every(left.filter((j) => j !== i)).map((rest) => [i, ...rest])) : [[]]);
    expect(long(bestOrder(START, CANDLES, far))).toBeCloseTo(Math.min(...every([0, 1, 2, 3]).map(long)), 9);
  });
});

describe('the picture', () => {
  it('has the whole hall in it, and a finger where it is seen', () => {
    const hall = hallOf();
    const over = overHall(hall);
    for (const one of [...air.places.filter((_, i) => i % 37 === 0), ...CANDLES]) {
      const at = onPicture(over, { ...one, y: hall.y });
      expect(Math.abs(at.x)).toBeLessThan(1.75);
      expect(Math.abs(at.y)).toBeLessThan(0.95);
      const back = underFinger(over, at, hall.y);
      expect([back.x, back.z]).toEqual([expect.closeTo(one.x, 6), expect.closeTo(one.z, 6)]);
    }
  });
});

describe('the rounds', () => {
  it('have less breath to spare', () => {
    const all = ROUNDS.map((round) => MEASURES[round]);
    all.slice(1).forEach((now, i) => {
      expect(now.breath).toBeLessThan(all[i].breath);
    });
  });
});
