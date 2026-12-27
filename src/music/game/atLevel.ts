// The same eight bars at each level of tension. Nothing is written five times: each level is made from the parts in
// `tunes.ts` by a rule, so any tune, a new character's too, can be played at any level, and all still fit together.
import { BAND } from '../band';
import type { Note } from '../notation';
import { pitch } from '../pitch';
import { perform, writtenNotes, type Performance } from '../perform';
import { again, barsOf, stepsPerBar, type InstrumentName, type Theme } from '../theme';
import { BLOWN, TENSIONS } from './tension';
import { CREW, type Crew, type GameMusic } from './tunes';

/** Those of the crew who have a tune in this music. */
export const crewOf = (music: GameMusic): Crew[] => (Object.keys(CREW) as Crew[]).filter((who) => music.tunes[who] !== undefined);

const shortened = (note: Note): Note => ({ ...note, short: true, slurred: false });

/** Slipping: each phrase of two bars is broken off before its end, and nothing is held. The last comes home. */
export function hurried(notes: readonly Note[], perBar: number, bars: number): Note[] {
  return notes.filter(({ at }) => at >= (bars - 2) * perBar || at % (2 * perBar) < 1.4 * perBar).map(shortened);
}

/** Nearly blown: scraps, a few notes from the first half of a bar and then nothing, with every fourth bar empty. */
export function scraps(notes: readonly Note[], perBar: number): Note[] {
  return notes.filter((note, _, all) => {
    const bar = Math.floor(note.at / perBar);
    return bar % 4 !== 3 && note.at % perBar <= perBar / 2 && all.filter(({ at }) => Math.floor(at / perBar) === bar).indexOf(note) < 3;
  }).map((note) => ({ ...shortened(note), accent: note.accent || note.at % perBar < 2 }));
}

/** Blown: a scramble. The whole tune, with every held note chopped into running ones. */
export function chase(notes: readonly Note[]): Note[] {
  return notes.flatMap((note) => Array.from({ length: Math.round(note.steps) }, (_, k) => (k > 0 && note.short ? [] : [{ ...shortened(note), at: note.at + k, steps: 1, accent: note.accent && k === 0 }])).flat());
}

/** The bass's feet twice as busy: each step taken twice, but for the last bar, which still stops. */
export function doubled(notes: readonly Note[], perBar: number, bars: number): Note[] {
  const taken = new Set(notes.map(({ at }) => at));
  return notes.flatMap((note) => {
    const again = note.at + 1;
    const fits = !taken.has(again) && again % perBar !== 0 && again < (bars - 1) * perBar;
    return fits ? [{ ...note, steps: 1 }, { ...note, at: again, steps: 1, accent: false }] : [note];
  });
}

/** A part of the eight bars, read. */
const readPart = (music: GameMusic, name: InstrumentName, text: string): Note[] =>
  writtenNotes({ ...music.theme, sections: [{ name: '', bars: barsOf(music.bass), parts: { [name]: text } }] }, name);
export const tuneOf = (music: GameMusic, who: Crew): Note[] => readPart(music, CREW[who].plays, music.tunes[who]!);

/** How loud each plays at each level, in decibels against their usual: the busier they are, the less each has to give. */
const usual = Object.fromEntries(BAND.map(({ name }) => [name, 0])) as Record<InstrumentName, number>;
const LOUD: readonly Readonly<Record<InstrumentName, number>>[] = [
  { ...usual, 'plucked bass': -1, gittern: -2 },
  { ...usual, gittern: -2 },
  { ...usual, gittern: -2, 'plucked bass': -1, 'frame drum': -1, tabor: -1 },
  { ...usual, gittern: -3, 'plucked bass': -3, 'frame drum': -4, tabor: -4, 'hurdy-gurdy': 3, recorder: 1, lute: 1 },
  { ...usual, gittern: -4, 'plucked bass': -3.5, 'frame drum': -4, tabor: -4, 'hurdy-gurdy': 1 },
];

/** One tune by itself has to carry over the band; the lute does already. */
const ALONE: Partial<Record<InstrumentName, number>> = { recorder: 3, vielle: 1.5, bombard: 1.5 };

/** A music at a level, as a theme of one section, with the tunes of some of the crew, or of all that have one. */
export function atLevel(music: GameMusic, level: number, crew: readonly Crew[] = crewOf(music)): Theme {
  const perBar = stepsPerBar(music.theme);
  const bars = barsOf(music.bass);
  const tune = (who: Crew): Note[] => {
    const notes = tuneOf(music, who);
    return level < 2 ? notes : level === 2 ? hurried(notes, perBar, bars) : level < BLOWN ? scraps(notes, perBar) : chase(notes);
  };
  const bass = readPart(music, 'plucked bass', music.bass);
  const drums = Object.fromEntries(Object.entries(music.drums[level]).map(([name, two]) => [name, again(two, bars / 2)]));
  return {
    ...music.theme,
    id: `${music.theme.id}-${level}`,
    stepsPerMinute: music.theme.stepsPerMinute * TENSIONS[level].pace,
    // Showing off; as written, with a few; and then no time for any.
    ornaments: [0.8, 0.3, 0, 0, 0][level],
    droneBars: 2,
    sections: [{
      name: TENSIONS[level].name, bars,
      parts: {
        ...Object.fromEntries(crew.map((who) => [CREW[who].plays, tune(who)])),
        'plucked bass': level < 2 ? bass : doubled(bass, perBar, bars),
        gittern: music.chords,
        ...(level === BLOWN - 1 || level === BLOWN ? { 'hurdy-gurdy': music.climb } : {}),
        ...drums,
      },
      level: Object.fromEntries(Object.entries(LOUD[level]).map(([name, db]) => [name, db + (music.louder ?? 0) + (crew.length === 1 ? ALONE[name as InstrumentName] ?? 0 : 0) + (crew.length === 1 && level === BLOWN ? 1.5 : 0)])),
    }],
  };
}

/**
 * The moment the plan is blown: two bars in which it all falls down the stairs. The lute and the recorder tumble down
 * the scale out of step, the drummer drops the drum, the bombard says what everyone thinks, and one cymbal is late.
 */
export function collapse({ theme }: GameMusic): Theme {
  const perBar = stepsPerBar(theme);
  const scale = [3, 4, 5, 6].flatMap((octave) => theme.notes.map((name) => pitch(`${name}${octave}`))).sort((a, b) => a.key - b.key);
  const down = (from: number, count: number, first: number, every = 1): Note[] => {
    const top = scale.filter(({ key }) => key <= from).length - 1;
    return Array.from({ length: count }, (_, k) => ({ at: first + k * every, steps: every, pitches: [scale[top - k]], short: false, accent: k === 0, slurred: k > 0 }));
  };
  const home = (octave: number) => pitch(`${theme.notes[0]}${octave}`);
  const grumble = (at: number, key: number): Note => ({ at, steps: 2, pitches: [scale[scale.findIndex((own) => own.key >= key)]], short: at < perBar + 3, accent: true, slurred: false });
  return {
    ...theme,
    id: `${theme.id}-collapse`,
    ornaments: 0,
    sections: [{
      name: 'It all falls down', bars: 2,
      parts: {
        recorder: down(86, 6, 0.5, 0.75),
        lute: down(77, perBar, 0),
        bombard: [grumble(perBar, home(3).key + 3), grumble(perBar + 3, home(3).key)],
        tabor: `${'xxo.xoox'.slice(0, perBar)}|${'o..x....'.slice(0, perBar)}`,
        'frame drum': `${'D..D.D.D'.slice(0, perBar)}|${'D.......'.slice(0, perBar)}`,
        'finger cymbals': `${'.'.repeat(perBar)}|${'.'.repeat(perBar - 2)}x.`,
      },
    }],
  };
}

/** The levels of a music: a performance for each level, and after them the collapse. */
export const performGame = (music: GameMusic, seed: number, crew?: readonly Crew[]): readonly Performance[] =>
  [...TENSIONS.map((_, level) => atLevel(music, level, crew)), collapse(music)].map((theme) => perform(theme, seed));

/** Some bars of some performances one after another, as one performance: the way through the levels, for a file. */
export function splice(performances: readonly Performance[], bars: readonly { readonly which: number; readonly bar: number; readonly without?: InstrumentName }[]): Performance {
  let from = 0;
  const played = bars.flatMap(({ which, bar, without }) => {
    const own = performances[which];
    const seconds = own.seconds / own.bars;
    const start = from;
    from += seconds;
    return own.played.filter((one) => one.bar === bar && one.instrument !== without).map((one) => ({ ...one, at: one.at - bar * seconds + start }));
  });
  return { ...performances[0], bars: bars.length, seconds: from, played: played.sort((a, b) => a.at - b.at) };
}
