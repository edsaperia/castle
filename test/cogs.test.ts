import { describe, expect, it } from 'vitest';
import { startCogs, type CogsRun } from '../src/minigames/cogs/cogs';
import { BOARD, COGS, FINGER, HELP, RUNS, SIZES, TEETH, TRAY } from '../src/minigames/cogs/measures';
import { saysNow, taskOf } from '../src/minigames/cogs/words';
import { anglesOf, hasRoom, isRight, layWorks, looseAt, solve, turningOf, wheelsOf, type Works } from '../src/minigames/cogs/works';
import { NOTHING_ASKED, ROUNDS, type Asked, type Round } from '../src/minigames/frame';

const TICK = 1 / 60;
/**
 * The driving wheel at 2, 2 and one to turn, 4.2 to the right of it, both 0.9 large. A cog of 1.2 between them touches both,
 * and so turns it as the drive turns; or two of 0.6 at 3.5 and 4.7 do, and turn it the other way.
 */
const small = (way: 1 | -1): Works => ({
  round: 1, seed: 1, drive: { x: 2, y: 2, size: 0.9 }, goals: [{ x: 6.2, y: 2, size: 0.9, way }],
  pegs: [{ x: 4.1, y: 2 }, { x: 3.5, y: 2 }, { x: 4.7, y: 2 }], cogs: [1.2, 0.6, 0.6], answer: [0, 1, 2],
});
const start = (works: Works) => startCogs(works, (place) => place);
const tick = (run: CogsRun, seconds: number, asked: Partial<Asked> = {}) => { run.tick(TICK, { ...NOTHING_ASKED, ...asked }); for (let i = 1; i < Math.round(seconds / TICK); i++) run.tick(TICK, NOTHING_ASKED); };
const finger = (kind: 'down' | 'move' | 'up' | 'lost', x: number, y: number, id = 1) => ({ kind, id, x, y, isFinger: true });
/** Takes a cog by its middle and lets it go with its middle at a place. */
function drag(run: CogsRun, cog: number, to: { x: number; y: number }, seconds = 0.4) {
  tick(run, 0.2, { touches: [finger('down', run.at[cog].x, run.at[cog].y)] });
  tick(run, TICK, { touches: [finger('move', to.x, to.y - FINGER.over)] });
  tick(run, seconds, { touches: [finger('up', to.x, to.y - FINGER.over)] });
}
const kinds = (run: CogsRun) => run.happenings.map(({ kind }) => kind);

describe('cogs that touch', () => {
  it('turn each other the other way about, and so on from one to the next', () => {
    const works = small(1);
    expect(turningOf(works, [undefined, undefined, undefined]).ways).toEqual([1, 0]);
    // The drive, the wheel that is to turn, and then the cogs.
    expect(turningOf(works, [0, undefined, undefined]).ways).toEqual([1, 1, -1]);
    expect(turningOf(works, [undefined, 1, 2]).ways).toEqual([1, -1, -1, 1]);
    expect([isRight(works, turningOf(works, [0, undefined, undefined])), isRight(works, turningOf(works, [undefined, 1, 2]))]).toEqual([true, false]);
  });

  it('jam where three touch in a ring, and then nothing turns', () => {
    // Three of 0.9, each touching both others: at the corners of a triangle 1.8 on a side.
    const works: Works = { ...small(1), pegs: [{ x: 3.8, y: 2 }, { x: 2.9, y: 2 + 0.9 * Math.sqrt(3) }], cogs: [0.9, 0.9] };
    expect(turningOf(works, [0, undefined]).isJammed).toBe(false);
    const jammed = turningOf(works, [0, 1]);
    expect([jammed.isJammed, new Set(jammed.ways)]).toEqual([true, new Set([0])]);
  });

  it('go on a peg only where there is room, and none is on it', () => {
    const works = small(1);
    expect(hasRoom(works, [undefined, undefined, undefined], 0, 0)).toBe(true);
    // The large one at 3.5 would be 1.5 from the drive, and needs 2.1.
    expect(hasRoom(works, [undefined, undefined, undefined], 0, 1)).toBe(false);
    expect(hasRoom(works, [undefined, 1, undefined], 2, 1)).toBe(false);
    expect(hasRoom(works, [undefined, 1, undefined], 2, 2)).toBe(true);
    // A small one on the first peg is 0.6 from one on the second.
    expect(hasRoom(works, [undefined, 1, undefined], 2, 0)).toBe(false);
  });

  it('have their teeth in each other’s gaps, however far round they are', () => {
    const works = layWorks(5, 3);
    const wheels = wheelsOf(works, works.answer);
    const turning = turningOf(works, works.answer);
    for (const angle of [0, 0.7, 5.3]) {
      const angles = anglesOf(wheels, turning, angle, []);
      turning.from.forEach((by, k) => {
        if (by === undefined) return;
        const towards = Math.atan2(wheels[k].y - wheels[by].y, wheels[k].x - wheels[by].x);
        /** From 0 in the middle of a tooth to 0.5 in the middle of a gap, and on to 1. */
        const through = (one: number, way: number) => ((((way - angles[one]) * wheels[one].size * TEETH) / (2 * Math.PI)) % 1 + 1) % 1;
        // Where one is so far past a tooth, the other is as far short of a gap.
        expect((through(by, towards) + through(k, towards + Math.PI)) % 1).toBeCloseTo(0.5, 5);
      });
    }
    // Half a turn of a wheel of 0.9 is three quarters of a turn, the other way, of one of 0.6.
    const pair = small(1);
    const own = [undefined, 1, undefined];
    const [from, to] = [0, Math.PI].map((angle) => anglesOf(wheelsOf(pair, own), turningOf(pair, own), angle, [])[2]);
    expect(to - from).toBeCloseTo(-1.5 * Math.PI, 6);
  });
});

describe.each(ROUNDS)('the works of round %i', (round: Round) => {
  const all = Array.from({ length: 40 }, (_, seed) => layWorks(round, seed));

  it('can all be made to run, and with no fewer cogs than there are', () => {
    for (const works of all) {
      const needed = COGS[round].chain + COGS[round].branch;
      expect(works.cogs).toHaveLength(needed + COGS[round].spare);
      expect(works.answer.filter((peg) => peg !== undefined)).toHaveLength(needed);
      expect(works.goals).toHaveLength(COGS[round].branch ? 2 : 1);
      expect(isRight(works, turningOf(works, works.answer))).toBe(true);
      expect(new Set(works.answer).size).toBe(works.cogs.length);
      works.answer.forEach((peg, cog) => expect(peg === undefined || hasRoom(works, works.answer, cog, peg)).toBe(true));
      const found = solve(works)!;
      expect(isRight(works, turningOf(works, found))).toBe(true);
      expect(found.filter((peg) => peg !== undefined)).toHaveLength(needed);
    }
  });

  it('are all on the board, with pegs that a finger can tell apart, and the loose cogs beside it', () => {
    for (const { drive, goals, pegs, cogs } of all) {
      for (const { x, y, size } of [drive, ...goals]) {
        expect(Math.min(x - size, y - size)).toBeGreaterThan(0);
        expect(x + size).toBeLessThan(BOARD.wide);
        expect(y + size).toBeLessThan(BOARD.high);
      }
      pegs.forEach((peg, k) => pegs.slice(k + 1).forEach((other) => expect(Math.hypot(peg.x - other.x, peg.y - other.y)).toBeGreaterThanOrEqual(0.6)));
      const loose = looseAt(cogs)!;
      loose.forEach(({ x, y }, k) => {
        expect(x - cogs[k]).toBeGreaterThanOrEqual(TRAY.from - 0.01);
        expect(y - cogs[k]).toBeGreaterThan(0);
        expect(y + cogs[k]).toBeLessThan(BOARD.high);
        loose.slice(k + 1).forEach((other, j) => expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(cogs[k] + cogs[k + 1 + j] - 0.02));
      });
      for (const size of cogs) expect(SIZES).toContain(size);
    }
  });

  it('are different for each seed, and the same for the same one', () => {
    expect(new Set(all.map((works) => JSON.stringify(works.pegs))).size).toBe(all.length);
    expect(layWorks(round, 9)).toEqual(all[9]);
  });
});

describe('a run at the clockwork', () => {
  it('puts a cog on the peg it is let go by, where it turns, and has it back beside the board from anywhere else', () => {
    const run = start(small(-1));
    drag(run, 1, { x: 3.7, y: 2.3 });
    expect(run.placed).toEqual([undefined, 1, undefined]);
    expect(run.at[1]).toEqual({ x: 3.5, y: 2 });
    expect(kinds(run)).toEqual(['taken', 'placed', 'turns']);
    const [from] = [run.angles[1]];
    tick(run, 0.5);
    // Against the drive, which turns against the clock.
    expect(run.angles[1]).toBeLessThan(from);
    drag(run, 1, { x: 8, y: 4.5 });
    expect(run.placed[1]).toBeUndefined();
    expect(run.at[1]).toEqual(looseAt(run.works.cogs)![1]);
    expect(kinds(run).at(-1)).toBe('back');
  });

  it('says so where there is no room, and where it all turns the wrong way', () => {
    const run = start(small(-1));
    drag(run, 1, { x: 3.5, y: 2 });
    drag(run, 0, { x: 4.1, y: 2 });
    expect([run.placed[0], saysNow(run)]).toEqual([undefined, 'No room for that one there.']);
    // It would be 0.6 from the small one, but just touches the drive and the wheel beyond.
    expect(run.blocks).toEqual([expect.objectContaining({ x: 3.5, y: 2, size: 0.6 })]);
    tick(run, 1);
    expect(run.blocks).toEqual([]);
    drag(run, 1, { x: 8, y: 4.5 });
    drag(run, 0, { x: 4.1, y: 2 });
    expect([run.turning.ways[1], saysNow(run)]).toEqual([1, 'It turns, but the wrong way. One cog more, or one less.']);
    expect(run.since).toBeUndefined();
    // One was taken off again, so it was not every cog right first time.
    drag(run, 0, { x: 8, y: 4.5 });
    drag(run, 1, { x: 3.5, y: 2 });
    drag(run, 2, { x: 4.7, y: 2 });
    tick(run, RUNS.over);
    expect(run.result?.clean).toBe(0);
  });

  it('runs once every wheel turns as it should, strikes three times, and is over', () => {
    const run = start(small(1));
    drag(run, 0, { x: 4.1, y: 2 });
    expect(run.since).toBeGreaterThan(0);
    tick(run, RUNS.over);
    expect(kinds(run).filter((kind) => kind === 'strikes')).toHaveLength(3);
    expect(run.result).toMatchObject({ grade: 'well', mistakes: 0, clean: 1 });
  });

  it('lets go of a cog when another finger comes, and when one is lost', () => {
    const run = start(small(-1));
    tick(run, 0.2, { touches: [finger('down', run.at[1].x, run.at[1].y)] });
    expect(run.held).toBe(1);
    tick(run, TICK, { touches: [finger('down', run.at[2].x, run.at[2].y, 2)] });
    expect(run.held).toBe(2);
    tick(run, TICK, { touches: [finger('lost', 0, 0, 2)] });
    expect(run.held).toBeUndefined();
  });

  it('is played by keys: a cog chosen, taken, brought to a peg and put on it', () => {
    const run = start(small(-1));
    tick(run, 0.3, { press: true });
    tick(run, TICK, { press: true });
    expect(run.held).toBe(0);
    tick(run, 0.3, { turn: true });
    expect([run.held, run.placed[0]]).toEqual([undefined, undefined]);
    tick(run, 0.3, { press: true });
    // To the left: the nearest peg from there, then the next.
    tick(run, 0.3, { right: -1 });
    expect(run.aim).toMatchObject({ peg: 2 });
    tick(run, 0.3, { right: -1 });
    tick(run, 0.3, { press: true });
    expect(run.placed[0]).toBe(0);
  });

  it('has one cog after another find its peg for whoever is stuck, whatever lies in the way', () => {
    for (const seed of [2, 5, 11]) {
      const works = layWorks(5, seed);
      const run = start(works);
      // Every cog where the first with room for it is, right or wrong.
      works.cogs.forEach((_, cog) => { const peg = works.pegs.findIndex((__, k) => hasRoom(works, run.placed, cog, k)); if (peg >= 0) drag(run, cog, works.pegs[peg]); });
      tick(run, COGS[5].par * HELP.after - run.time - 1);
      expect(kinds(run)).not.toContain('helped');
      for (let i = 0; i < 10 + HELP.quiet * (works.cogs.length + 1); i++) {
        tick(run, 1);
        // At no time is one left where there is no room for it.
        run.placed.forEach((peg, cog) => { if (peg !== undefined) expect(hasRoom(works, run.placed, cog, peg)).toBe(true); });
      }
      expect(run.result?.mistakes).toBeGreaterThan(0);
      expect(run.result!.mistakes).toBeLessThanOrEqual(works.cogs.length);
    }
  });

  it('names one wheel or two', () => {
    expect([taskOf(layWorks(1, 1)), taskOf(layWorks(5, 1))]).toEqual(['Turn the gold wheel as shown.', 'Turn both gold wheels as shown.']);
  });
});
