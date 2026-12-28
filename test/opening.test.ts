import { beforeAll, describe, expect, it } from 'vitest';
import { BAND } from '../src/music/band';
import { cornerBand, flight, hitAt, hitOf, landing, OPENING, openingScore, performOpening } from '../src/music/game/opening';
import { GAME_MUSIC } from '../src/music/game/tunes';
import { CASTLE_MUSIC } from '../src/music/heistMusic';
import { loudness, peakOf, spectrum } from '../src/music/measure';
import { LEAD_IN, mix } from '../src/music/mix';
import { perform, writtenNotes, writtenStrokes } from '../src/music/perform';
import type { Bar } from '../src/music/player';
import { stepsPerBar } from '../src/music/theme';
import { cough, fire, puff, voices } from '../src/sounds/air';

const RATE = 22050;

describe('the opening’s music', () => {
  it('is in the mode and within reach, for every length of flight and every theme', () => {
    for (const music of GAME_MUSIC) {
      const themes = [...cornerBand(music), landing(music), ...[7, 8, 9, 10, 11, 12].map((seconds) => flight(music, seconds))];
      for (const theme of themes) for (const player of BAND) {
        if (player.strokes) {
          for (const { stroke } of writtenStrokes(theme, player.name)) expect(Object.keys(player.strokes)).toContain(stroke);
          continue;
        }
        for (const { pitches } of writtenNotes(theme, player.name)) for (const { name, key } of pitches) {
          expect([...theme.notes, ...Object.keys(theme.added)], `${theme.id}, ${player.name}`).toContain(name);
          expect(key, `${theme.id}, ${player.name}: ${name}`).toBeGreaterThanOrEqual(player.range![0]);
          expect(key, `${theme.id}, ${player.name}: ${name}`).toBeLessThanOrEqual(player.range![1]);
        }
      }
    }
  });

  it('ends the flight on a hit just when the fox is on the wall, whatever its length, at a pace that suits it', () => {
    expect(hitOf(CASTLE_MUSIC)).toBe(4);
    for (let seconds = 7; seconds <= 12; seconds += 0.5) {
      const own = perform(flight(CASTLE_MUSIC, seconds), 1);
      expect(hitAt(own, CASTLE_MUSIC)).toBeCloseTo(seconds, 6);
      expect(own.seconds / own.bars, `${seconds} s`).toBeGreaterThan(1.6);
      expect(own.seconds / own.bars, `${seconds} s`).toBeLessThan(2.45);
      // Everybody is on it, and nobody plays after it.
      const last = own.played.filter(({ at }) => Math.abs(at - seconds) < 0.05).map(({ instrument }) => instrument);
      expect(new Set(last).size, `${seconds} s`).toBeGreaterThanOrEqual(6);
      expect(own.played.filter(({ at }) => at > seconds + 0.05)).toEqual([]);
    }
  });

  it('runs up the scale in the flight’s first bar', () => {
    const run = writtenNotes(flight(CASTLE_MUSIC, 10), 'lute').filter(({ at }) => at < stepsPerBar(CASTLE_MUSIC.theme)).map(({ pitches }) => pitches[0].key);
    expect(run).toEqual([62, 64, 65, 67, 69, 71, 72, 74]);
  });

  it('goes round in the corner, another leading each time, then flies, lands, and is on the road', () => {
    const performances = performOpening(CASTLE_MUSIC, 1, 10);
    const run = (from: 'tavern' | 'flight' | 'landing', count: number) => {
      const score = openingScore(performances);
      score.from = from;
      const whiches: number[] = [];
      let last: Bar | undefined;
      for (let k = 0; k < count; k++) {
        last = score.next(last, () => true)!;
        if (last.bar === 0) whiches.push(last.which);
      }
      return whiches;
    };
    expect(run('tavern', 40)).toEqual([0, 1, 2, 3, 0]);
    expect(run('flight', performances[OPENING.flight].bars + 9)).toEqual([OPENING.flight, OPENING.road, OPENING.road]);
    expect(run('landing', 2)).toEqual([OPENING.landing, OPENING.road]);
  });

  const [corner, , , , flying] = performOpening(CASTLE_MUSIC, 1, 10);
  let small: ReturnType<typeof mix>;
  let large: ReturnType<typeof mix>;
  beforeAll(() => { small = mix(corner, { rate: RATE, place: 'corner' }); });
  beforeAll(() => { large = mix(flying, { rate: RATE }); });

  it('is small in its corner and large in flight', () => {
    expect(peakOf(large)).toBeLessThan(-1);
    expect(loudness(large, RATE)).toBeGreaterThan(loudness(small, RATE) + 6);
    expect(loudness(small, RATE)).toBeGreaterThan(-32);
  });

  it('is dull in its corner, and from one side', () => {
    const above = (channels: readonly Float32Array[]) => {
      const powers = spectrum(channels[0], 65536, Math.round((LEAD_IN + 2) * RATE));
      const from = Math.round((3000 * 65536) / RATE);
      return powers.slice(from).reduce((sum, p) => sum + p, 0) / powers.reduce((sum, p) => sum + p, 0);
    };
    expect(above(small)).toBeLessThan(above(mix(corner, { rate: RATE })) / 4);
    const power = (samples: Float32Array) => samples.reduce((sum, v) => sum + v * v, 0);
    expect(power(small[0])).toBeGreaterThan(power(small[1]) * 1.5);
  });
});

describe('the tavern’s air', () => {
  const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
  const loops = [['fire', fire(6, 24000, 1), 24000], ['voices', voices(8, 12000, 2), 12000]] as const;

  it.each(loops)('goes round without a seam: the %s', (_, loop, rate) => {
    // The join is no rougher than the rest: the step over it is one of many as large, and the loudness on both sides is alike.
    const steps = loop.slice(1).map((v, k) => Math.abs(v - loop[k])).sort();
    expect(Math.abs(loop[0] - loop.at(-1)!)).toBeLessThanOrEqual(steps[Math.floor(steps.length * 0.999)]);
    const edge = Math.round(0.6 * rate);
    expect(rms(loop.slice(0, edge)) / rms(loop)).toBeGreaterThan(0.15);
    expect(rms(loop.slice(0, edge)) / rms(loop)).toBeLessThan(4);
  });

  it('is the same from the same seed, and never overloads', () => {
    expect(fire(2, 24000, 5)).toEqual(fire(2, 24000, 5));
    expect(fire(2, 24000, 5)).not.toEqual(fire(2, 24000, 6));
    for (const [name, loop] of loops) expect(loop.reduce((most, v) => Math.max(most, Math.abs(v)), 0), name).toBeLessThan(4);
  });

  it('crackles: the fire has spikes far above its breath, a few each second', () => {
    const [, loop, rate] = loops[0];
    const block = Math.round(0.01 * rate);
    const peaks = Array.from({ length: Math.floor(loop.length / block) }, (_, k) => Math.max(...loop.slice(k * block, (k + 1) * block).map(Math.abs)));
    const usual = [...peaks].sort((a, b) => a - b)[Math.floor(peaks.length / 2)];
    const spikes = peaks.filter((p) => p > usual * 2.5).length / 6;
    expect(spikes).toBeGreaterThan(1);
    expect(spikes).toBeLessThan(25);
  });

  it('murmurs: the voices are where voices are, and rise and fall as syllables do', () => {
    const [, loop, rate] = loops[1];
    const powers = spectrum(loop, 65536);
    const between = (low: number, high: number) => powers.slice(Math.round((low * 65536) / rate), Math.round((high * 65536) / rate)).reduce((sum, p) => sum + p, 0);
    expect(between(150, 1500) / between(0, rate / 2)).toBeGreaterThan(0.85);
    // Its loudness, fifty times a second, moves most at 2 to 8 times a second.
    const envelope = Float32Array.from({ length: 400 }, (_, k) => rms(loop.slice((k * rate) / 50, ((k + 1) * rate) / 50)));
    const mean = envelope.reduce((sum, v) => sum + v, 0) / envelope.length;
    const moves = spectrum(envelope.map((v) => v - mean), 512);
    const at = (low: number, high: number) => moves.slice(Math.round((low * 512) / 50), Math.round((high * 512) / 50)).reduce((sum, p) => sum + p, 0) / (high - low);
    expect(at(2, 8)).toBeGreaterThan(at(12, 24) * 2);
  });

  it('coughs twice, the second time less, and is still', () => {
    const own = cough(16000, 1);
    const [first, between, second] = [[0.03, 0.12], [0.3, 0.355], [0.38, 0.47]].map(([from, to]) => rms(own.slice(from * 16000, to * 16000)));
    expect(first).toBeGreaterThan(second);
    expect(second).toBeGreaterThan(between * 3);
    expect(own.at(-1)).toBeCloseTo(0, 6);
  });
  it('puffs, and is still', () => {
    const own = puff(24000, 1);
    expect(rms(own.slice(1000, 4000))).toBeGreaterThan(rms(own.slice(-3000)) * 20);
    expect(own.at(-1)).toBeCloseTo(0, 6);
  });
});
