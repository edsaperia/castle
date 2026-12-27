import { beforeAll, describe, expect, it } from 'vitest';
import { BAND, playerOf } from '../src/music/band';
import { loudness, overtones, peakOf, spectrum } from '../src/music/measure';
import { LEAD_IN, mix } from '../src/music/mix';
import { readNotes, readStrokes } from '../src/music/notation';
import { perform, secondsAt, soundKey, writtenNotes, writtenStrokes, type Sound } from '../src/music/perform';
import { pitch } from '../src/music/pitch';
import { soloFor } from '../src/music/solos';
import { makeSound } from '../src/music/sound/makeSound';
import { barsIn, secondsIn, stepsPerBar, type InstrumentName } from '../src/music/theme';
import { THEMES } from '../src/music/themes';

const cents = (a: number, b: number) => 1200 * Math.log2(a / b);

describe('how music is written down', () => {
  it('reads notes, rests, chords, slurs, short notes and accents', () => {
    const notes = readNotes(`-:1 a4':1 (d5:1 e5>:1) | [d4 a4]:4`, 4, 2);
    expect(notes.map(({ at, steps, pitches, short, accent, slurred }) => [at, steps, pitches.map(({ key }) => key), short, accent, slurred])).toEqual([
      [9, 1, [69], true, false, false],
      [10, 1, [74], false, false, false],
      [11, 1, [76], false, true, true],
      [12, 4, [62, 69], false, false, false],
    ]);
    expect(readStrokes('D..t|.x..', 4, 1)).toEqual([{ at: 4, stroke: 'D' }, { at: 7, stroke: 't' }, { at: 9, stroke: 'x' }]);
  });

  it('refuses a bar that does not add up, and what is not a note', () => {
    expect(() => readNotes('a4:3 | a4:4', 4)).toThrow('Bar 1 has 3 steps, not 4');
    expect(() => readNotes('h4:4', 4)).toThrow('“h4:4” is not a note');
    expect(() => readStrokes('D..', 4)).toThrow('Bar 1 has 3 steps, not 4');
  });

  it('tunes every fifth pure, as mediaeval musicians did', () => {
    expect(pitch('a4').hertz).toBeCloseTo(440, 6);
    for (const [low, high] of [['d3', 'a3'], ['g2', 'd3'], ['bb3', 'f4'], ['f#4', 'c#5']]) expect(pitch(high).hertz / pitch(low).hertz).toBeCloseTo(1.5, 9);
    // So the leading note sits close under its goal: 90 cents, where a piano has 100.
    expect(cents(pitch('d5').hertz, pitch('c#5').hertz)).toBeCloseTo(90.2, 1);
  });

  it('swings the second of a pair late, and leaves the beats where they are', () => {
    const lazy = { swing: 0.6, stepsPerMinute: 120 };
    expect([0, 1, 2, 3, 4].map((step) => secondsAt(lazy, step))).toEqual([0, 0.6, 1, 1.6, 2]);
    expect(secondsAt({ swing: 0.5, stepsPerMinute: 120 }, 3)).toBe(1.5);
  });
});

describe('the three themes', () => {
  it('are three, each about a minute, and no two alike in mode, metre or leader', () => {
    expect(THEMES.map(({ name }) => name)).toEqual(['On Soft Paws', 'Nimble Fingers', 'The Crooked Stair']);
    for (const theme of THEMES) {
      expect(secondsIn(theme), theme.name).toBeGreaterThan(50);
      expect(secondsIn(theme), theme.name).toBeLessThan(80);
    }
    for (const part of [({ mode }) => mode, ({ beats }) => beats.join(), ({ lead }) => lead] as ((theme: (typeof THEMES)[number]) => string)[]) expect(new Set(THEMES.map(part)).size).toBe(3);
  });

  it.each(THEMES.map((theme) => [theme.name, theme] as const))('%s: every player reads their part, in the mode and within reach of their instrument', (_, theme) => {
    const used = new Set<string>();
    let read = 0;
    for (const player of BAND) {
      if (player.strokes) {
        for (const { stroke } of writtenStrokes(theme, player.name)) expect(Object.keys(player.strokes), player.name).toContain(stroke);
        continue;
      }
      for (const { pitches, at } of writtenNotes(theme, player.name)) {
        for (const { name, key } of pitches) {
          read++;
          const where = `${player.name}, bar ${Math.floor(at / stepsPerBar(theme)) + 1}: ${name}`;
          expect([...theme.notes, ...Object.keys(theme.added)], where).toContain(name);
          if (!theme.notes.includes(name)) used.add(name);
          expect(key, where).toBeGreaterThanOrEqual(player.range![0]);
          expect(key, where).toBeLessThanOrEqual(player.range![1]);
        }
      }
    }
    expect(read).toBeGreaterThan(200);
    expect([...used].sort()).toEqual(Object.keys(theme.added).sort());
  });

  it.each(THEMES.map((theme) => [theme.name, theme] as const))('%s: the tune and the bass start from and come home to the final', (_, theme) => {
    const bass = writtenNotes(theme, 'plucked bass');
    expect(bass[0].pitches[0].name).toBe(theme.notes[0]);
    expect(bass.at(-1)!.pitches[0].name).toBe(theme.notes[0]);
    expect(writtenNotes(theme, theme.lead).at(-1)!.pitches[0].name).toBe(theme.notes[0]);
  });

  it.each(THEMES.map((theme) => [theme.name, theme] as const))('%s: stops dead before it goes round again', (_, theme) => {
    const end = barsIn(theme) * stepsPerBar(theme);
    for (const { name, strokes } of BAND) {
      const last = strokes ? Math.max(0, ...writtenStrokes(theme, name).map(({ at }) => at + 1)) : Math.max(0, ...writtenNotes(theme, name).map(({ at, steps }) => at + steps));
      if (name !== 'finger snaps') expect(end - last, name).toBeGreaterThanOrEqual(2);
    }
  });

  it('have a phrase for every player alone', () => {
    for (const { name } of BAND) expect(perform(soloFor(name), 1).played.length, name).toBeGreaterThan(0);
  });
});

describe('a performance', () => {
  it('is the same from the same seed, and another from another', () => {
    for (const theme of THEMES) {
      expect(perform(theme, 5)).toEqual(perform(theme, 5));
      // Not only by its ornaments: the bass, who plays none, strays from the beat differently.
      const bass = (seed: number) => perform(theme, seed).played.filter(({ instrument }) => instrument === 'plucked bass').map(({ at }) => at);
      expect(bass(5).length).toBe(bass(6).length);
      expect(bass(5)).not.toEqual(bass(6));
      expect(perform(theme, 5).played.filter(({ instrument }) => instrument === theme.lead)).not.toEqual(perform(theme, 6).played.filter(({ instrument }) => instrument === theme.lead));
    }
  });

  it('keeps the written notes whatever the seed: only ornaments come between', () => {
    for (const theme of THEMES) for (const seed of [1, 2, 3]) {
      const { played } = perform(theme, seed);
      const heard = played.filter(({ instrument }) => instrument === theme.lead).flatMap(({ at, sound }) => sound.notes.map((note) => ({ at: at + note.at, hertz: note.hertz[0] })));
      for (const { at, steps, pitches } of writtenNotes(theme, theme.lead)) {
        const [from, to] = [secondsAt(theme, at), secondsAt(theme, at + steps)];
        expect(heard.some((own) => own.at > from - 0.05 && own.at < to && own.hertz === pitches[0].hertz), `${theme.name}, step ${at}`).toBe(true);
      }
    }
  });

  it('strays from the beat as people do: never exactly on it, and never far', () => {
    for (const theme of THEMES) {
      const grid = new Set(BAND.flatMap(({ name, strokes }) => (strokes ? writtenStrokes(theme, name) : [])).map(({ at }) => at));
      const steps = Array.from({ length: barsIn(theme) * stepsPerBar(theme) }, (_, step) => secondsAt(theme, step));
      const drums = perform(theme, 1).played.filter(({ sound }) => sound.stroke);
      expect(drums.length).toBeGreaterThanOrEqual(grid.size);
      const off = drums.map(({ at }) => steps.reduce((least, step) => (Math.abs(at - step) < Math.abs(least) ? at - step : least), 9));
      expect(Math.max(...off.map(Math.abs))).toBeLessThan(0.03);
      expect(off.filter((seconds) => seconds === 0)).toEqual([]);
      expect(new Set(off.map((seconds) => seconds.toFixed(4))).size).toBeGreaterThan(40);
    }
  });

  it('gives one breath or bow at a time to a player who has only one', () => {
    for (const theme of THEMES) for (const name of ['recorder', 'shawm', 'bombard', 'vielle'] as const) {
      const own = perform(theme, 1).played.filter(({ instrument }) => instrument === name);
      own.slice(1).forEach(({ at }, i) => {
        const last = own[i].sound.notes.at(-1)!;
        expect(at - (own[i].at + last.at + last.length), `${theme.name}, ${name}`).toBeGreaterThan(-0.05);
      });
    }
  });
});

describe('the instruments', () => {
  const RATE = 44100;
  const NOTES: Partial<Record<InstrumentName, string>> = {
    lute: 'd4', gittern: 'a4', psaltery: 'e5', 'plucked bass': 'a2', vielle: 'g4', recorder: 'a5', shawm: 'd5', bombard: 'e3', 'hurdy-gurdy': 'g3', 'buzzing bridge': 'g3',
  };
  const note = (instrument: InstrumentName, name: string, length = 1, force = 1): Float32Array =>
    makeSound({ instrument, variant: 0, force, notes: [{ at: 0, length, hertz: [pitch(name).hertz] }] }, RATE);

  it('each start and end in silence, so none clicks', () => {
    for (const { name, strokes } of BAND) {
      const sounds: Sound[] = strokes ? Object.keys(strokes).map((stroke) => ({ instrument: name, variant: 0, force: 2, stroke, notes: [] }))
        : [0.08, 0.5].map((length) => ({ instrument: name, variant: 1, force: 2, notes: [{ at: 0, length, hertz: [pitch(NOTES[name]!).hertz] }] }));
      for (const sound of sounds) {
        const samples = makeSound(sound, RATE);
        const most = 10 ** (peakOf([samples]) / 20);
        expect(most, name).toBeGreaterThan(0.01);
        expect(Math.abs(samples[0]), name).toBeLessThan(most * 0.02);
        expect(Math.max(...[...samples.slice(-20)].map(Math.abs)), name).toBeLessThan(most * 0.01);
        expect(Math.abs(samples.at(-1)!), name).toBeLessThan(most * 1e-5);
      }
    }
  });

  it('play the note asked for, to within a few hundredths of a semitone', () => {
    for (const [name, written] of Object.entries(NOTES) as [InstrumentName, string][]) {
      const samples = note(name, written);
      const { hertz } = pitch(written);
      // How long a cycle is: where the sound is most like itself a moment later. Many cycles on, for precision.
      const cycles = 12;
      const [from, size] = [0.25 * RATE, 6000];
      let [best, at] = [-Infinity, 0];
      const likeness = (lag: number) => {
        let sum = 0;
        for (let k = 0; k < size; k++) sum += samples[from + k] * samples[from + k + lag];
        return sum;
      };
      const around = Math.round((cycles * RATE) / hertz);
      for (let lag = Math.floor(around * 0.985); lag <= around * 1.015; lag++) {
        const like = likeness(lag);
        if (like > best) [best, at] = [like, lag];
      }
      expect(Math.abs(cents((cycles * RATE) / at, hertz)), name).toBeLessThan(15);
    }
  });

  it('sound like what they are: overtones as real ones have them', () => {
    const of = (name: InstrumentName) => overtones(note(name, NOTES[name]!), RATE, pitch(NOTES[name]!).hertz, 8, 0.08 * RATE);
    const recorder = of('recorder');
    // Nearly pure, and its odd overtones stronger than its even ones.
    expect(recorder[0]).toBe(0);
    expect(recorder[2]).toBeGreaterThan(recorder[1] + 5);
    expect(recorder[2]).toBeLessThan(-12);
    // Double reeds: the first tone is weaker than what is above it.
    for (const reed of ['shawm', 'bombard'] as const) expect(of(reed)[0], reed).toBeLessThan(-5);
    // Bowed strings are full: every one of the first five is there.
    for (const db of of('vielle').slice(0, 5)) expect(db).toBeGreaterThan(-20);
    // An iPhone plays little under 200 Hz, so the bass has to be heard by its overtones.
    expect(Math.max(...of('plucked bass').slice(1, 5))).toBeGreaterThan(-6);
  });

  it('die away as they should: plucked strings do, metal slower than gut, and bows and breath hold', () => {
    const falls = (name: InstrumentName) => {
      const samples = note(name, NOTES[name]!);
      const power = (from: number) => samples.slice(from * RATE, (from + 0.1) * RATE).reduce((sum, v) => sum + v * v, 0);
      return 10 * Math.log10(power(0.05) / power(0.6));
    };
    expect(falls('lute')).toBeGreaterThan(8);
    expect(falls('psaltery')).toBeLessThan(falls('gittern'));
    for (const name of ['vielle', 'recorder', 'shawm', 'bombard'] as const) expect(Math.abs(falls(name)), name).toBeLessThan(3);
  });

  it('change in tone, not only in loudness, when played harder', () => {
    const top = (force: number) => overtones(note('lute', 'd4', 1, force), RATE, pitch('d4').hertz, 8, 0.05 * RATE)[4];
    expect(top(2)).toBeGreaterThan(top(0) + 3);
  });
});

describe('the mix', () => {
  // Half the usual rate, to be quick; what is above 11 kHz is not needed here.
  const RATE = 22050;
  const wholes = new Map<string, [Float32Array, Float32Array]>();
  // One theme to a hook, so that a slow machine has the whole of a hook's time for each.
  // Each sound is made once, and used by all that need it.
  const made = new Map<string, Float32Array>();
  for (const theme of THEMES) beforeAll(() => void wholes.set(theme.id, mix(perform(theme, 1), { rate: RATE, made })));
  /** The leader's part alone, and everyone else's, without the room. */
  const apart = new Map<string, readonly [Float32Array, Float32Array]>();
  for (const theme of THEMES) beforeAll(() => {
    const mono = (only: InstrumentName[]) => {
      const [left, right] = mix(perform(theme, 1), { rate: RATE, only, dry: true, made });
      return left.map((v, k) => v + right[k]);
    };
    apart.set(theme.id, [mono([theme.lead]), mono(BAND.map(({ name }) => name).filter((name) => name !== theme.lead))]);
  });

  it('is about as loud for each theme, with room left above the loudest moment', () => {
    for (const theme of THEMES) {
      const whole = wholes.get(theme.id)!;
      const loud = loudness(whole, RATE);
      expect(loud, theme.name).toBeGreaterThan(-19.5);
      expect(loud, theme.name).toBeLessThan(-16.5);
      expect(peakOf(whole), theme.name).toBeLessThan(-1);
    }
  });

  it.each(THEMES.map((theme) => [theme.name, theme] as const))('%s: the tune is heard through the band', (_, theme) => {
    const performance = perform(theme, 1);
    const [tune, others] = apart.get(theme.id)!;
    // The ear sorts sounds into bands about a third of an octave wide. A note is heard if, in at least two of them
    // that a phone can play, it is stronger than everyone else together. A recorder is nearly a pure tone, with one band
    // to its name, and the others who double its tune an octave lower share the rest: for it, that one is enough.
    const needs = theme.lead === 'recorder' ? 1 : 2;
    const size = 4096;
    let heard = 0;
    const notes = performance.played.filter(({ instrument }) => instrument === theme.lead);
    for (const { at } of notes) {
      const from = Math.max(0, Math.round((LEAD_IN + at + 0.01) * RATE));
      const [own, rest] = [spectrum(tune, size, from), spectrum(others, size, from)];
      let clear = 0;
      for (let hertz = 250; hertz < 6000; hertz *= 2 ** (1 / 3)) {
        const [low, high] = [Math.floor((hertz * size) / RATE), Math.floor((hertz * 2 ** (1 / 3) * size) / RATE)];
        const sum = (powers: Float64Array) => powers.slice(low, high).reduce((total, p) => total + p, 0);
        if (sum(own) > sum(rest)) clear++;
      }
      if (clear >= needs) heard++;
    }
    expect(notes.length).toBeGreaterThan(40);
    expect(heard / notes.length).toBeGreaterThan(0.9);
  });

  it('begins with a few and ends with the whole band', () => {
    for (const theme of THEMES) {
      const [first, last] = [theme.sections[0], theme.sections.at(-1)!];
      expect(Object.keys(first.parts).length).toBeLessThan(Object.keys(last.parts).length);
      const bar = (stepsPerBar(theme) * 60) / theme.stepsPerMinute;
      const cut = (from: number, bars: number) => wholes.get(theme.id)!.map((samples) => samples.slice((LEAD_IN + from * bar) * RATE, (LEAD_IN + (from + bars) * bar) * RATE));
      expect(loudness(cut(barsIn(theme) - last.bars, last.bars), RATE), theme.name).toBeGreaterThan(loudness(cut(0, first.bars), RATE) + 3);
    }
  });

  it('goes round without a seam: what is heard across the join is the end and the beginning, whole', () => {
    // A theme of one short section, so that twice round is quick; the join is made the same way in all.
    const performance = perform(soloFor('frame drum'), 1);
    const [once] = mix(performance, { rate: RATE });
    const [twice] = mix(performance, { rate: RATE, times: 2 });
    const round = Math.round(performance.seconds * RATE);
    let most = 0;
    for (let k = 0; k < once.length; k++) {
      const before = k + round < once.length ? once[k + round] : 0;
      most = Math.max(most, Math.abs(twice[k + round] - (once[k] + before)));
    }
    expect(most).toBeLessThan(0.02);
  });

  it('needs few enough sounds for a phone to make and keep', () => {
    for (const theme of THEMES) {
      const { played } = perform(theme, 1);
      const sounds = new Map(played.map(({ sound }) => [soundKey(sound), sound]));
      expect(sounds.size, theme.name).toBeLessThan(400);
      const seconds = [...sounds.values()].reduce((sum, { notes }) => sum + (notes.length ? notes.at(-1)!.at + notes.at(-1)!.length + 0.2 : 0.6), 0);
      // At 48,000 samples a second and 4 bytes each: under 45 MB.
      expect((seconds * 48000 * 4) / 1e6, theme.name).toBeLessThan(45);
    }
  });

  it('seats and levels every player', () => {
    for (const { name } of BAND) expect(playerOf(name).name).toBe(name);
    expect(BAND.length).toBe(14);
  });
});
