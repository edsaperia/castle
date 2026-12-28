import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked, type Round } from '../src/minigames/frame';
import { stand } from '../src/minigames/tug/onPage';
import type { TugPlace } from '../src/minigames/tug/place';
import { startTug, type Phase, type TugRun } from '../src/minigames/tug/tug';
import { createRng } from '../src/rng';
import { tugger } from './helpers/tuggers';

const tick = (run: TugRun, asked: Partial<Asked> = {}) => run.tick(1 / 60, { ...NOTHING_ASKED, ...asked });
const till = (run: TugRun, phase: Phase, asked: Partial<Asked> = {}) => { for (let k = 0; k < 3000 && run.phase !== phase; k++) tick(run, asked); expect(run.phase).toBe(phase); };
const play = (run: TugRun, asks: () => Partial<Asked>, most = 180): TugRun => { for (let k = 0; k < 60 * most && !run.result; k++) tick(run, asks()); return run; };
const settled = (run: TugRun, asked: Partial<Asked> = {}, seconds = 0.4) => { for (let k = 0; k < seconds * 60; k++) tick(run, asked); return run.at; };

describe('the tug', () => {
  it('drags her when he pulls and she is loose, and hardly at all when she is dug in', () => {
    const [loose, dug] = [startTug(1, 1), startTug(1, 1)];
    till(loose, 'pulls');
    till(dug, 'tells');
    till(dug, 'pulls', { isHeld: true });
    expect(settled(loose)).toBeLessThan(-0.3);
    expect(settled(dug, { isHeld: true })).toBeGreaterThan(-0.1);
  });

  it('is worth heaving at when he rests, the more wound up the better, and not while he pulls', () => {
    const heaved = (held: number) => { const run = startTug(1, 1); for (let k = 0; k < held * 60; k++) tick(run, { isHeld: true }); return settled(run); };
    expect(heaved(1)).toBeGreaterThan(heaved(0.4));
    expect(heaved(0.4)).toBeGreaterThan(0);
    const run = startTug(1, 1);
    till(run, 'tells');
    till(run, 'pulls', { isHeld: true });
    expect(settled(run)).toBeLessThan(-0.25);
    expect(run.happenings.some(({ kind }) => kind === 'jerked')).toBe(true);
  });

  it('is not won by holding on, for her paws slip, nor by tapping', () => {
    const held = play(startTug(1, 1), () => ({ isHeld: true }), 60);
    expect(held.flungAt).toBeUndefined();
    expect(held.happenings.some(({ kind }) => kind === 'slips') || held.mistakes > 0).toBe(true);
    let k = 0;
    const tapped = play(startTug(3, 1), () => ({ isHeld: k++ % 12 < 5 }), 40);
    expect(tapped.flungAt).toBeUndefined();
  });

  it('ends with letting go as he pulls with all he has, and not before or after', () => {
    const toTheLine = () => { const run = startTug(1, 2); const asks = tugger(run, 0.1); for (let k = 0; k < 6000 && run.phase !== 'rages'; k++) tick(run, asks(1 / 60)); expect(run.phase).toBe('rages'); return run; };
    const well = toTheLine();
    till(well, 'heaves all', { isHeld: true });
    settled(well);
    expect(well.flungAt).toBeDefined();
    const late = toTheLine();
    till(late, 'heaves all', { isHeld: true });
    till(late, 'rests', { isHeld: true });
    expect(late.flungAt).toBeUndefined();
    expect(settled(late, {}, 0.05)).toBeLessThan(1);
    const never = toTheLine();
    settled(never, {}, 2);
    expect(never.flungAt).toBeUndefined();
  });

  it('can be won in every round, well by somebody quick, and still by somebody slow', () => {
    for (const round of ROUNDS) for (const seed of [1, 2, 3, 4, 5]) {
      const quick = startTug(round, seed);
      play(quick, () => tugger_(quick, 0.2));
      expect(quick.result, `round ${round}, seed ${seed}`).toBeDefined();
      expect(quick.result!.grade, `round ${round}, seed ${seed}: ${quick.took.toFixed(0)} s, ${quick.mistakes} mistakes`).toBe('well');
      const slow = startTug(round, seed);
      play(slow, () => tugger_(slow, 0.42));
      expect(slow.result, `round ${round}, seed ${seed}, slowly`).toBeDefined();
    }
  });

  it('says how long it takes', () => {
    if (!process.env.STATS) return;
    for (const round of ROUNDS) console.log(round, [0.15, 0.25, 0.35, 0.45].map((slow) => [1, 2, 3, 4, 5, 6].map((seed) => { const run = startTug(round as Round, seed); play(run, () => tugger_(run, slow)); return run.flungAt ? `${run.took.toFixed(0)}s/${run.mistakes}` : '-'; }).join(' ')).join(' | '));
    const rng = createRng(3);
    for (const round of ROUNDS) { let held = false; const run = startTug(round, 1); play(run, () => { if (rng() < 0.03) held = !held; return { isHeld: held }; }); console.log('at random', round, run.flungAt?.toFixed(0)); }
  });
});

const players = new WeakMap<TugRun, ReturnType<typeof tugger>>();
function tugger_(run: TugRun, slow: number): Partial<Asked> {
  let own = players.get(run);
  if (!own) players.set(run, own = tugger(run, slow));
  return own(1 / 60);
}

describe('the portcullis as it stands in the castle', () => {
  const place: TugPlace = { room: 'hall', beyond: 'gallery', at: { x: 3, y: 2, z: -4 }, out: { x: 0, z: -1 }, wide: 1, arch: { width: 1, springing: 0.6, top: 1.4 }, through: 1, camera: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } };
  it('is down across its doorway until it has been played or left, and up from then on', () => {
    const own = stand({ place, round: 1, seed: 1 });
    expect(own.shut()).toMatchObject([{ at: [3, 4, 2], half: 0.5, high: 1.4 }]);
    expect(own.shut(), 'the same each time it is asked').toBe(own.shut());
    const was = own.version;
    own.open();
    expect(own.shut()).toEqual([]);
    expect(own.version).toBeGreaterThan(was);
  });
});
