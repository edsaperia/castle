import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked } from '../src/minigames/frame';
import { RAM } from '../src/minigames/ram/measures';
import { ramming, stand, type LaidRam } from '../src/minigames/ram/onPage';
import type { RamPlace } from '../src/minigames/ram/place';
import { WINDS } from '../src/minigames/windUp';
import { needsOf, startRam, type RamRun } from '../src/minigames/ram/ram';
import { saysNow } from '../src/minigames/ram/words';
import { rammer } from './helpers/rammers';

const tick = (run: Pick<RamRun, 'tick'>, asked: Partial<Asked> = {}) => run.tick(1 / 60, { ...NOTHING_ASKED, ...asked });
/** Winds her up for so long, lets go, and waits until she is back. */
function blow(run: RamRun, seconds: number) {
  for (let k = 0; k < seconds * 60; k++) tick(run, { isHeld: true });
  for (let k = 0; k < 75; k++) tick(run);
}
/** Seconds of holding that wind her up to so many spots. */
const upTo = (force: 1 | 2 | 3 | 4) => WINDS[force - 1] + 0.15;
function play(run: RamRun, slow: number, most = 120): RamRun {
  const asks = rammer(run, slow);
  for (let k = 0; k < 60 * most && !run.result; k++) tick(run, asks(1 / 60));
  return run;
}

describe('the ram', () => {
  it('asks for blows of two spots to four, no two alike one after the other', () => {
    for (const round of ROUNDS) for (let seed = 1; seed < 40; seed++) {
      const needs = needsOf(round, seed);
      expect(needs).toHaveLength(RAM[round].blows);
      needs.forEach((need, i) => { expect(need).toBeGreaterThan(1); expect(need).toBeLessThan(5); expect(need).not.toBe(needs[i - 1]); });
    }
  });

  it('gives to a blow that is just as hard, silently; holds to a softer one; and gives loudly to a harder', () => {
    const run = startRam(1, [1, 2, 3, 4, 5, 6, 7, 8].find((seed) => needsOf(1, seed)[0] === 3)!);
    blow(run, upTo(2));
    expect(run).toMatchObject({ given: 0, mistakes: 1, noises: 0 });
    blow(run, upTo(3));
    expect(run).toMatchObject({ given: 1, clean: 1, noises: 0 });
    const loud = startRam(1, [1, 2, 3, 4, 5, 6, 7, 8].find((seed) => needsOf(1, seed)[0] === 3)!);
    blow(loud, upTo(4));
    expect(loud).toMatchObject({ given: 1, clean: 0, noises: 1 });
    expect(loud.isDown).toBe(true);
    expect(saysNow(loud)).toContain('stars');
  });

  it('is slower gone at as hard as she can each time than knocked for', () => {
    for (const round of [3, 4, 5] as const) for (const seed of [1, 2, 3, 4, 5]) {
      const [careful, hard] = [play(startRam(round, seed), 0.15), startRam(round, seed)];
      for (let k = 0; k < 60 * 120 && !hard.result; k++) tick(hard, { isHeld: hard.runs === undefined && !hard.isDown && (hard.wound === undefined ? k % 2 === 0 : hard.force < 4) });
      expect(hard.took, `round ${round}, seed ${seed}: ${careful.took.toFixed(1)} s`).toBeGreaterThan(careful.took);
      expect(hard.noises).toBeGreaterThan(0);
    }
  });

  it('tells how hard from round 3 on only once she has knocked, which costs nothing, for each blow anew', () => {
    const run = startRam(3, 2);
    expect(run.need).toBeUndefined();
    expect(saysNow(run)).toContain('Knock');
    blow(run, 0.05);
    expect(run).toMatchObject({ need: run.needs[0], given: 0, mistakes: 0 });
    blow(run, upTo(run.needs[0]));
    expect(run.given).toBe(1);
    expect(run.need).toBeUndefined();
  });

  it('is not won by tapping, nor by holding on, for her paws slip', () => {
    const [tapped, held] = [startRam(1, 1), startRam(1, 1)];
    for (let k = 0; k < 60 * 30; k++) { tick(tapped, { isHeld: k % 12 < 5 }); tick(held, { isHeld: true }); }
    expect(tapped.given).toBe(0);
    expect(held.given).toBe(0);
    expect(held.happenings.filter(({ kind }) => kind === 'slips')).toHaveLength(1);
  });

  it('can be won in every round, well by somebody quick, and still by somebody slow', () => {
    for (const round of ROUNDS) for (const seed of [1, 2, 3, 4, 5]) {
      const quick = play(startRam(round, seed), 0.08);
      expect(quick.result?.grade, `round ${round}, seed ${seed}: ${quick.took.toFixed(1)} s, ${quick.noises} loud`).toBe('well');
      const slow = play(startRam(round, seed), 0.45);
      expect(slow.result, `round ${round}, seed ${seed}, slowly`).toBeDefined();
      if (process.env.STATS) console.log(round, seed, quick.took.toFixed(1), slow.took.toFixed(1), slow.noises, slow.result!.grade);
    }
  });
});

describe('the doorway that she rams', () => {
  const place: RamPlace = { room: 'hall', beyond: 'gallery', at: { x: 3, y: 2, z: -4 }, out: { x: 0, z: -1 }, wide: 0.8, arch: { width: 0.8, springing: 0.8, top: 1.3 }, through: 1, camera: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } };
  const laid = (): LaidRam => ({ place, shut: 'stones', round: 1, seed: 1 });

  it('is shut to everybody until she is through, and a way for whoever comes after', () => {
    const own = stand(laid());
    expect(own.shut()).toHaveLength(1);
    const playing = own.play() as ReturnType<typeof ramming>;
    play(playing.run, 0.1);
    expect(playing.result).toBeDefined();
    expect(own.shut()).toHaveLength(0);
    // She stands beyond the doorway, and not in it.
    expect(playing.ends.z).toBeLessThan(place.at.z - 0.5);
  });

  it('has a button that says when it does nothing', () => {
    const run = startRam(1, 1);
    const playing = ramming(place, run, 'stones');
    const hold = (seconds: number, isHeld: boolean) => { for (let t = 0; t < seconds; t += 1 / 60) run.tick(1 / 60, { isHeld, press: false } as Parameters<typeof run.tick>[1]); };
    expect([playing.button, playing.isIdle]).toEqual(['Wind up', false]);
    // Held far too long, her paws slip; and it says so for longer than she is down.
    hold(2.3, true);
    expect([playing.button, playing.isIdle]).toEqual(['Ouch', true]);
    hold(1, false);
    expect([playing.button, playing.isIdle]).toEqual(['Wind up', false]);
    expect(playing.says.now).toContain('slipped');
  });

  it('is open to everybody once it has been left', () => {
    const own = stand(laid());
    const before = own.version;
    own.open();
    expect(own.shut()).toHaveLength(0);
    expect(own.version).toBeGreaterThan(before);
  });
});
