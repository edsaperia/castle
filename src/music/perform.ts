// From the written theme and a seed to a performance: what each player really plays, and when. The same theme and seed
// always give the same performance. The seed never touches the tune itself. It chooses the ornaments and the drums'
// extra strokes, and how each player strays from the beat, as people do.
import { createRng, type Rng } from '../rng';
import { BAND, type Player } from './band';
import { readNotes, readStrokes, type Note, type Stroke } from './notation';
import { pitch, type Pitch } from './pitch';
import { barsIn, barsOf, stepsPerBar, type InstrumentName, type Theme } from './theme';

/** One sound, made in one go: a pluck, a stroke, or a breath or bow with all the notes in it. */
export interface Sound {
  readonly instrument: InstrumentName;
  /** Each player has a few slightly different ways of playing the same thing. */
  readonly variant: number;
  /** How hard, which changes the tone and not only the loudness: 0 soft, 1, 2 hard. */
  readonly force: number;
  /** For drums, which stroke. */
  readonly stroke?: string;
  /** For the rest, in seconds from the start of the sound. */
  readonly notes: readonly { readonly at: number; readonly length: number; readonly hertz: readonly number[] }[];
}

/** A sound in its place. */
export interface Played {
  readonly instrument: InstrumentName;
  /** Which bar it is written in, from 0. */
  readonly bar: number;
  /** Seconds from the start of the theme. A player who rushes the first beat starts just before 0. */
  readonly at: number;
  /** As a multiple of the instrument's usual loudness. */
  readonly loud: number;
  readonly sound: Sound;
}

export interface Performance {
  readonly theme: Theme;
  readonly seed: number;
  /** After this it starts again. */
  readonly seconds: number;
  readonly bars: number;
  readonly played: readonly Played[];
}

/** Two sounds with the same key are the same sound, and need making only once. */
export const soundKey = (sound: Sound): string => JSON.stringify(sound);

const VARIANTS = 3;
const decibels = (db: number): number => 10 ** (db / 20);
const round = (value: number, to: number): number => Math.round(value / to) * to;
/** Roughly a bell curve, never past ±1.5. */
const near = (rng: Rng): number => rng() + rng() + rng() - 1.5;

/** A theme's written notes for a player, over all its sections. */
export function writtenNotes(theme: Theme, name: InstrumentName): Note[] {
  let from = 0;
  return theme.sections.flatMap((section) => {
    const text = section.parts[name];
    const start = from;
    from += section.bars;
    if (!text) return [];
    if (typeof text !== 'string') return text.map((note) => ({ ...note, at: note.at + start * stepsPerBar(theme) }));
    if (barsOf(text) !== section.bars) throw new Error(`${theme.name}, ${section.name}: the ${name} has ${barsOf(text)} bars, not ${section.bars}`);
    return readNotes(text, stepsPerBar(theme), start);
  });
}

export function writtenStrokes(theme: Theme, name: InstrumentName): Stroke[] {
  let from = 0;
  return theme.sections.flatMap((section) => {
    const text = section.parts[name];
    const start = from;
    from += section.bars;
    if (!text) return [];
    if (typeof text !== 'string') throw new Error(`${theme.name}, ${section.name}: the ${name} reads strokes, not notes`);
    if (barsOf(text) !== section.bars) throw new Error(`${theme.name}, ${section.name}: the ${name} has ${barsOf(text)} bars, not ${section.bars}`);
    return readStrokes(text, stepsPerBar(theme), start);
  });
}

/** The note of the mode a step above (1) or below (-1) one of its own. */
export function neighbour(theme: Theme, from: Pitch, way: 1 | -1): Pitch {
  const all = theme.notes.flatMap((name) => [1, 2, 3, 4, 5, 6, 7].map((octave) => pitch(`${name}${octave}`))).sort((a, b) => a.key - b.key);
  return way > 0 ? all.find(({ key }) => key > from.key)! : all.filter(({ key }) => key < from.key).at(-1)!;
}

/** Players who decorate a tune as they play it. */
const DECORATES: readonly InstrumentName[] = ['lute', 'recorder', 'vielle', 'shawm', 'bombard'];

/** Puts ornaments on some of the longer notes: a **turn** to the note above and back, or a **slide** up from below. */
export function decorate(theme: Theme, notes: readonly Note[], rng: Rng, often = 0.3): Note[] {
  return notes.flatMap((note) => {
    const [first] = note.pitches;
    const inMode = theme.notes.includes(first.name);
    // Drawn for every note, so that one ornament more or less does not change all those after it.
    const [chance, kind] = [rng(), rng()];
    if (!inMode || note.short || note.pitches.length > 1 || note.steps < 2 || chance > often) return [note];
    const grace = 0.34;
    if (kind < 0.55) {
      return [
        { ...note, steps: grace },
        { ...note, at: note.at + grace, steps: grace, pitches: [neighbour(theme, first, 1)], slurred: true, accent: false },
        { ...note, at: note.at + 2 * grace, steps: note.steps - 2 * grace, slurred: true, accent: false },
      ];
    }
    return [
      { ...note, steps: grace, pitches: [neighbour(theme, first, -1)], accent: false },
      { ...note, at: note.at + grace, steps: note.steps - grace, slurred: true },
    ];
  });
}

/** Drummers add a soft stroke here and there, in every fourth bar, where there is a gap and someone else is not silent. */
export function fill(strokes: readonly Stroke[], perBar: number, soft: string, rng: Rng): Stroke[] {
  const taken = new Set(strokes.map(({ at }) => at));
  const extra: Stroke[] = [];
  for (const bar of new Set(strokes.map(({ at }) => Math.floor(at / perBar)))) {
    const step = Math.floor(rng() * perBar);
    const chance = rng();
    const at = bar * perBar + step;
    const inBar = strokes.filter(({ at: other }) => Math.floor(other / perBar) === bar);
    // Never after the bar's last stroke: that silence is often the joke.
    if (bar % 4 !== 1 || chance > 0.7 || taken.has(at) || inBar.length < 2 || at > inBar.at(-1)!.at) continue;
    extra.push({ at, stroke: soft });
  }
  return [...strokes, ...extra].sort((a, b) => a.at - b.at);
}

/** Seconds from the start for a step, with the swing. */
export function secondsAt({ swing, stepsPerMinute }: Pick<Theme, 'swing' | 'stepsPerMinute'>, step: number): number {
  const pair = Math.floor(step / 2);
  const within = step - 2 * pair;
  const swung = within <= 1 ? within * 2 * swing : 2 * swing + (within - 1) * 2 * (1 - swing);
  return ((2 * pair + (swing === 0.5 ? within : swung)) * 60) / stepsPerMinute;
}

/** Performs a theme. */
export function perform(theme: Theme, seed: number): Performance {
  const perBar = stepsPerBar(theme);
  const beatStarts = new Set<number>();
  theme.beats.reduce((at, steps) => (beatStarts.add(at), at + steps), 0);
  const steps = barsIn(theme) * perBar;
  const played: Played[] = [];

  /** Where in the bar and the phrase a step comes, in decibels: beats are leant on, and a phrase of four bars swells. */
  const shape = (at: number): number => {
    const inBar = at % perBar;
    const metre = inBar === 0 ? 1 : beatStarts.has(inBar) ? 0 : -1.3;
    return metre + 1.6 * Math.sin((Math.PI * (at % (4 * perBar))) / (4 * perBar)) - 0.8;
  };
  const levelAt = (name: InstrumentName, at: number): number => {
    let bars = 0;
    for (const section of theme.sections) {
      bars += section.bars;
      if (at < bars * perBar) return section.level?.[name] ?? 0;
    }
    return 0;
  };

  BAND.forEach((player: Player, index) => {
    const { name } = player;
    const rng = createRng(seed * 101 + index * 7919 + 17);
    // A player's own sense of the beat wanders slowly, and each note strays a little from that.
    let wander = 0;
    const timing = (): number => {
      wander = 0.85 * wander + 0.4 * near(rng);
      return (player.late + player.stray * (0.6 * wander + 0.6 * near(rng))) / 1000;
    };
    // A drone is the same each time: it is long, so each version of it would take a phone a megabyte.
    const isDrone = name === 'hurdy-gurdy';
    const force = (db: number): number => (isDrone ? 1 : db < -1.4 ? 0 : db < 1.6 ? 1 : 2);
    const variant = (): number => {
      const one = Math.floor(rng() * VARIANTS);
      return isDrone ? 0 : one;
    };

    if (player.strokes) {
      const strokes = writtenStrokes(theme, name);
      const soft = { tabor: 'o', 'frame drum': 't' }[name as string];
      for (const { at, stroke } of soft ? fill(strokes, perBar, soft, createRng(seed * 31 + index)) : strokes) {
        const db = shape(at) + near(rng);
        played.push({
          instrument: name, bar: Math.floor(at / perBar), at: secondsAt(theme, at) + timing(), loud: decibels(db + levelAt(name, at)),
          sound: { instrument: name, variant: variant(), force: force(db), stroke, notes: [] },
        });
      }
      return;
    }

    const written = writtenNotes(theme, name);
    const notes = DECORATES.includes(name) ? decorate(theme, written, createRng(seed * 53 + index), theme.ornaments ?? (name === theme.lead ? 0.35 : 0.2)) : written;
    const length = (note: Note): number => {
      const whole = secondsAt(theme, note.at + note.steps) - secondsAt(theme, note.at);
      if (note.short) return Math.max(0.07, Math.min(0.17, whole * 0.5));
      return player.family === 'plucked' ? whole : whole * 0.94;
    };

    if (player.family === 'plucked') {
      let offset = 0;
      for (const note of notes) {
        // Notes joined together keep their own spacing, so a turn stays a turn.
        if (!note.slurred) offset = timing();
        const db = shape(Math.floor(note.at)) + near(rng) + (note.accent ? 2.5 : 0) - (note.slurred ? 2.5 : 0);
        note.pitches.forEach((own, i) => played.push({
          // The strings of a chord are met one after another.
          instrument: name, bar: Math.floor(note.at / perBar), at: secondsAt(theme, note.at) + offset + i * 0.011, loud: decibels(db + levelAt(name, note.at) - 2 * (note.pitches.length - 1)),
          sound: { instrument: name, variant: variant(), force: force(db), notes: [{ at: 0, length: Number(round(length(note), 0.02).toFixed(2)), hertz: [own.hertz] }] },
        }));
      }
      return;
    }

    // Bowed and blown: every note joined to the last goes in the same bow or breath. A drone is one long note.
    const breaths: Note[][] = [];
    const same = (a: Note, b: Note) => a.pitches.map(({ key }) => key).join() === b.pitches.map(({ key }) => key).join();
    for (const note of notes) {
      const last = breaths.at(-1)?.at(-1);
      if (last && note.slurred) breaths.at(-1)!.push(note);
      else if (last && name === 'hurdy-gurdy' && last.at + last.steps === note.at && same(last, note) && note.at - breaths.at(-1)![0].at < (theme.droneBars ?? 8) * perBar) {
        breaths.at(-1)!.push({ ...breaths.at(-1)!.pop()!, steps: last.steps + note.steps });
      } else breaths.push([note]);
    }
    for (const breath of breaths) {
      const start = secondsAt(theme, breath[0].at);
      const db = shape(breath[0].at) + near(rng) + (breath.some(({ accent }) => accent) ? 2.5 : 0);
      played.push({
        instrument: name, bar: Math.floor(breath[0].at / perBar), at: start + timing(), loud: decibels(db + levelAt(name, breath[0].at)),
        sound: {
          instrument: name, variant: variant(), force: force(db),
          notes: breath.map((note, i) => ({
            at: secondsAt(theme, note.at) - start,
            length: i < breath.length - 1 ? secondsAt(theme, note.at + note.steps) - secondsAt(theme, note.at) : length(note),
            hertz: note.pitches.map(({ hertz }) => hertz),
          })),
        },
      });
    }
  });
  return { theme, seed, seconds: secondsAt(theme, steps), bars: barsIn(theme), played: played.sort((a, b) => a.at - b.at) };
}
