import { describe, expect, it } from 'vitest';
import { startBox, type BoxRun } from '../src/minigames/box/box';
import { lidFor } from '../src/minigames/box/chosen';
import { isFree, lidOf, placesOf, roomFor, turnedOver, wayOut, WIDE, type Lid } from '../src/minigames/box/lid';
import { LIDS } from '../src/minigames/box/lids';
import { HELP, OPENS, PAR } from '../src/minigames/box/measures';
import { saysNow } from '../src/minigames/box/words';
import { NOTHING_ASKED, ROUNDS, type Asked } from '../src/minigames/frame';

const TICK = 1 / 60;
/** The gold bolt behind one upright of three, which can only go down to the near edge once the one across there is out of its way. */
const SMALL = lidOf(['......', '...A..', 'GG.A..', '...A..', '......', '..BB..'].join(''), 3);

const start = (lid: Lid, round: 1 | 2 | 3 | 4 | 5 = 1) => startBox(lid, round, 1, (place) => place);
const tick = (run: BoxRun, seconds: number, asked: Partial<Asked> = {}) => { run.tick(TICK, { ...NOTHING_ASKED, ...asked }); for (let i = 1; i < Math.round(seconds / TICK); i++) run.tick(TICK, NOTHING_ASKED); };
const finger = (kind: 'down' | 'move' | 'up' | 'lost', x: number, y: number) => ({ kind, id: 1, x, y, isFinger: true });
/** The middle of a bolt with its first square at `place`. */
function middleOf({ bolts }: Lid, k: number, place: number): [number, number] {
  const { long, isAcross, row } = bolts[k];
  return isAcross ? [place + long / 2, row + 0.5] : [row + 0.5, place + long / 2];
}
function slide(run: BoxRun, k: number, to: number) {
  tick(run, TICK, { touches: [finger('down', ...middleOf(run.lid, k, run.at[k]))] });
  tick(run, TICK, { touches: [finger('move', ...middleOf(run.lid, k, to))] });
  tick(run, 0.3, { touches: [finger('up', ...middleOf(run.lid, k, to))] });
}

describe('the lid of a puzzle box', () => {
  it('is read from its squares, the far row first', () => {
    expect(SMALL.bolts).toEqual([
      { long: 2, isAcross: true, row: 3, place: 0 },
      { long: 3, isAcross: false, row: 3, place: 2 },
      { long: 2, isAcross: true, row: 0, place: 2 },
    ]);
    expect(turnedOver(SMALL).bolts).toEqual([
      { long: 2, isAcross: true, row: 2, place: 0 },
      { long: 3, isAcross: false, row: 3, place: 1 },
      { long: 2, isAcross: true, row: 5, place: 2 },
    ]);
  });

  it('lets a bolt go as far as the next one or the edge', () => {
    // The gold one to the upright in the fourth column; that one from over the bolt at the near edge to the far edge.
    expect(roomFor(SMALL, [0, 2, 2], 0)).toEqual([0, 1]);
    expect(roomFor(SMALL, [0, 2, 2], 1)).toEqual([1, 3]);
    expect(roomFor(SMALL, [0, 2, 2], 2)).toEqual([0, 4]);
    expect(roomFor(SMALL, [0, 0, 1], 2)).toEqual([0, 1]);
  });

  it('is solved in the fewest slides, or not at all', () => {
    // The near one aside, the upright down, the gold one out.
    const slides = wayOut(SMALL)!;
    expect(slides).toHaveLength(3);
    expect(slides.slice(1)).toEqual([{ bolt: 1, to: 0 }, { bolt: 0, to: 4 }]);
    expect(wayOut(lidOf(['...A..', '...A..', 'GG.A..', '...B..', '...B..', '...B..'].join(''), 0))).toBeUndefined();
  });
});

describe.each(ROUNDS)('the lids of round %i', (round) => {
  it('are twenty-four, each with whole bolts and as many slides as it says, and as its round asks', () => {
    const own = LIDS[round - 1];
    expect(new Set(own.map(([written]) => written)).size).toBe(24);
    const [least, most] = [[3, 4], [5, 6], [7, 8], [9, 11], [12, 15]][round - 1];
    for (const [written, best] of own) {
      const lid = lidOf(written, best);
      expect(written).toHaveLength(WIDE * WIDE);
      expect(lid.bolts.reduce((sum, { long }) => sum + long, 0)).toBe([...written].filter((letter) => letter !== '.').length);
      for (const { long } of lid.bolts) expect([2, 3]).toContain(long);
      expect([lid.bolts[0].long, lid.bolts[0].isAcross]).toEqual([2, true]);
      expect(best).toBeGreaterThanOrEqual(least);
      expect(best).toBeLessThanOrEqual(most);
      expect(wayOut(lid)).toHaveLength(best);
    }
  });

  it('are different from seed to seed, some the other way up, and the same for the same one', () => {
    const chosen = Array.from({ length: 40 }, (_, seed) => lidFor(round, seed));
    expect(new Set(chosen.map((lid) => JSON.stringify(lid.bolts))).size).toBeGreaterThan(20);
    expect(new Set(chosen.map(({ bolts: [{ row }] }) => row))).toEqual(new Set([2, 3]));
    expect(lidFor(round, 7)).toEqual(chosen[7]);
  });
});

describe('a run at the puzzle box', () => {
  it('has a bolt under the finger along its groove only, and no further than the next', () => {
    const run = start(SMALL);
    tick(run, TICK, { touches: [finger('down', 0.5, 3.5)] });
    expect(run.held).toBe(0);
    tick(run, TICK, { touches: [finger('move', 0.9, 5)] });
    expect(run.at[0]).toBeCloseTo(0.4, 6);
    tick(run, TICK, { touches: [finger('move', 4, 3.5)] });
    expect(run.at[0]).toBe(1);
    expect(run.happenings.at(-1)).toMatchObject({ kind: 'knocks', bolt: 0, by: 1 });
    // And as it is pushed when it is there already, once.
    const other = start(SMALL);
    tick(other, TICK, { touches: [finger('down', 3.5, 4)] });
    tick(other, TICK, { touches: [finger('move', 3.5, 6)] });
    tick(other, TICK, { touches: [finger('move', 3.5, 6.2)] });
    expect(other.happenings.filter(({ kind }) => kind === 'knocks')).toEqual([expect.objectContaining({ bolt: 1 })]);
    slide(other, 1, 2);
    tick(other, TICK, { touches: [finger('down', 2.5, 0.5)] });
    tick(other, TICK, { touches: [finger('move', 2.4, 0.5)] });
    expect(other.happenings.at(-1)!.kind).toBe('taken');
  });

  it('lets a bolt go to the nearest square, and counts a slide only if it is another than before', () => {
    const run = start(SMALL);
    slide(run, 1, 2.4);
    expect([run.at[1], run.slides]).toEqual([2, 0]);
    slide(run, 1, 2.6);
    expect([run.at[1], run.slides]).toEqual([3, 1]);
  });

  it('counts one bolt moved twice in a row as one slide, and as none if it is back', () => {
    const run = start(SMALL);
    slide(run, 2, 1);
    slide(run, 2, 4);
    expect(run.slides).toBe(1);
    slide(run, 2, 2);
    expect(run.slides).toBe(0);
    slide(run, 2, 4);
    slide(run, 1, 3);
    slide(run, 2, 0);
    expect(run.slides).toBe(3);
  });

  it('lets the gold bolt run on out by itself, once its way is clear and it is pulled that way', () => {
    const run = start(SMALL);
    slide(run, 0, 1);
    expect(run.at[0]).toBe(1);
    slide(run, 2, 4);
    slide(run, 1, 0);
    slide(run, 0, 0.8);
    expect(run.since).toBeUndefined();
    slide(run, 0, 2);
    expect(run.since).toBeGreaterThan(0);
    expect(run.slides).toBe(4);
  });

  it('takes slides back, one or all, and has them count for nothing', () => {
    const run = start(SMALL);
    expect(run.canUndo).toBe(false);
    slide(run, 2, 4);
    slide(run, 1, 0);
    run.undo();
    tick(run, 0.3);
    expect([run.at, run.slides]).toEqual([[0, 2, 4], 1]);
    slide(run, 1, 3);
    run.startAgain();
    tick(run, 0.3);
    expect([run.at, run.slides, run.canUndo]).toEqual([[0, 2, 2], 0, false]);
  });

  it('is never left holding a bolt by a finger whose lift was lost', () => {
    const run = start(SMALL);
    tick(run, TICK, { touches: [finger('down', 0.5, 3.5)] });
    tick(run, TICK, { touches: [{ ...finger('down', 3.5, 4), id: 2 }] });
    expect(run.held).toBe(1);
    tick(run, TICK, { touches: [{ ...finger('move', 3.5, 5), id: 2 }] });
    expect([run.at[0], run.at[1]]).toEqual([0, 3]);
  });

  it('takes the bolt that is nearest to a finger just beside it, and none from far off', () => {
    const run = start(SMALL);
    tick(run, TICK, { touches: [finger('down', 2.7, 4.2)] });
    expect(run.held).toBe(1);
    tick(run, TICK, { touches: [finger('lost', 2.7, 4.2)] });
    tick(run, TICK, { touches: [finger('down', 1, 5.5)] });
    expect(run.held).toBeUndefined();
  });

  it('opens by itself as the gold bolt comes to the right, with every other bolt drawing back, and is over', () => {
    const run = start(SMALL);
    slide(run, 2, 4);
    slide(run, 1, 0);
    tick(run, TICK, { touches: [finger('down', 1, 3.5)] });
    // Never let go: that is enough.
    tick(run, 0.2, { touches: [finger('move', 5, 3.5)] });
    expect(run.since).toBeGreaterThan(0);
    tick(run, OPENS.over);
    expect(run.happenings.filter(({ kind }) => kind === 'draws back').map(({ bolt }) => bolt)).toEqual([1, 2]);
    expect(run.slides).toBe(3);
    expect(run.result).toMatchObject({ grade: 'well', mistakes: 0, clean: 1 });
  });

  it('is played by keys: from bolt to bolt, one taken, slid and let go', () => {
    const run = start(SMALL);
    tick(run, TICK, { right: 1 });
    expect(run.cursor).toBe(0);
    tick(run, TICK);
    tick(run, TICK, { right: 1 });
    expect(run.cursor).toBe(1);
    tick(run, TICK, { press: true });
    tick(run, TICK, { up: 1 });
    tick(run, 0.3, { press: true });
    expect([run.at[1], run.held, run.slides]).toEqual([3, undefined, 1]);
  });

  it('shows whoever is stuck one slide after another until it is open, wherever they have got to', () => {
    const run = start(lidFor(5, 3), 5);
    const [, high] = roomFor(run.lid, placesOf(run.lid), 1);
    slide(run, 1, high);
    let shown = 0;
    tick(run, PAR[5] * HELP.after - 5);
    expect(run.shown).toBeUndefined();
    while (run.since === undefined && run.time < 1000) {
      tick(run, 1);
      if (!run.shown) continue;
      if (++shown === 1) expect(saysNow(run)).toBe('That one, to where it shines.');
      slide(run, run.shown.bolt, run.shown.to);
    }
    expect(isFree(run.lid, run.at.map((place, k) => (k ? place : WIDE - 2)))).toBe(true);
    tick(run, OPENS.over + 0.1);
    expect(shown).toBeLessThanOrEqual(run.lid.best + 1);
    expect(run.result).toMatchObject({ mistakes: shown });
  });

  it('is in time for whoever thinks two and a half seconds to a slide, in every round', () => {
    for (const round of ROUNDS) for (let seed = 0; seed < 10; seed++) {
      const lid = lidFor(round, seed);
      const run = start(lid, round);
      for (const { bolt, to } of wayOut(lid)!) { tick(run, 2.5); slide(run, bolt, to); }
      tick(run, OPENS.over);
      expect(run.result?.grade).toBe('well');
      expect(run.result!.seconds).toBeLessThan(PAR[round]);
    }
  });
});
