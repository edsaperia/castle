import { describe, expect, it } from 'vitest';
import type { BankRun } from '../src/minigames/bank/bank';
import { createBankEars } from '../src/minigames/bank/sounds';
import type { PawRun } from '../src/minigames/paw/paw';
import { createPawEars } from '../src/minigames/paw/sounds';
import type { Gallery } from '../src/minigames/sweep/place';
import { createSweepEars } from '../src/minigames/sweep/sounds';
import type { SweepRun } from '../src/minigames/sweep/sweep';

const at = { x: 1, y: 2, z: 3 };
const names = (heard: readonly { name: string }[]) => heard.map(({ name }) => name);
/** Runs that stand still, for one thing to happen in at a time. */
const teller = <Run extends { happenings: object[] }>(run: Run) => (kind: string) => { run.happenings.push({ kind, number: run.happenings.length + 1, at: 0, at3: at }); };

describe('what is heard of Fox’s games', () => {
  it('is a shield’s own ring, a note higher at each, from where the bolt is, and once', () => {
    const run = { bank: { seed: 1, ropes: [{ x: 5, z: 6, foot: 0.8, floor: 0, top: 2 }] }, happenings: [] as object[], cutAt: [undefined] as (number | undefined)[], isHeld: false };
    const [ears, tell] = [createBankEars(run as unknown as BankRun), teller(run)];
    tell('bounced');
    const first = ears('fox');
    tell('bounced');
    const second = ears('fox');
    expect(names(first)).toEqual(['lid rings', 'armour clinks']);
    expect(first[0].at).toEqual(at);
    expect(second[0].pitch).toBeGreaterThan(first[0].pitch * 1.2);
    expect(ears('fox')).toEqual([]);
    run.cutAt[0] = 2;
    tell('cut');
    const cut = ears('fox');
    expect(names(cut)).toEqual(['rope is cut', 'sack lands']);
    // Down from its rope's end to where a sack lies, 0.49 of a unit.
    expect(cut[1].at).toEqual({ x: 5, y: 0, z: 6 });
    expect(cut[1].after).toBeCloseTo(Math.sqrt(0.49 / 4.9), 2);
  });

  it('is the sleeper’s breath as the hook heaves, and a clink as it is touched', () => {
    const run = { round: 1, happenings: [] as object[], roused: 0, time: 0, isFree: false };
    const [ears, tell] = [createPawEars(run as unknown as PawRun, at), teller(run)];
    tell('breathes');
    expect(names(ears())).toEqual(['breath in', 'breath out']);
    tell('clinked');
    run.roused = 0.6;
    expect(names(ears())).toEqual(['armour clinks', 'heart beats']);
  });

  it('is a creak as a lantern turns back, and somebody who has seen Fox', () => {
    const run = { lanes: { long: 4, lights: [{ far: 1, side: 0, every: 4, phase: 0 }] }, happenings: [] as object[], time: 0.9 };
    const gallery = { seed: 1, start: { x: 0, y: 0, z: 0 }, way: { x: 1, z: 0 }, hangs: 1.5 };
    const [ears, tell] = [createSweepEars(run as unknown as SweepRun, gallery as unknown as Gallery), teller(run)];
    expect(ears('fox')).toEqual([]);
    // A quarter of 4 s: as far to the side as it goes.
    run.time = 1.01;
    expect(ears('fox')).toMatchObject([{ name: 'rope creaks', at: { x: 1, y: 1.5, z: 0 } }]);
    tell('seen');
    expect(names(ears('fox'))).toEqual(['who is there']);
  });
});
