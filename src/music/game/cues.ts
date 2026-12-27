// The short sounds that fall into the music: a flourish, a tick, a drum hit. Each begins on the next step of the bar being
// played and takes its notes from what the bass has there, so it is always in time and in tune.
import type { Note } from '../notation';
import { perform, writtenNotes, type Performance } from '../perform';
import { pitch } from '../pitch';
import { barsOf, stepsPerBar, type InstrumentName, type Theme } from '../theme';
import type { GameMusic } from './tunes';

export type CueName =
  | 'taken' | 'beat done' | 'stage done' | 'wrong way'
  /** One for each of the countdown's last seconds, and one for each of the last three. */
  | 'last seconds' | 'last three'
  /** The film's cuts between the crew: a **wipe** sweeps, an **iris** closes in, a **straight cut** is one hit. */
  | 'wipe' | 'iris' | 'straight cut'
  /** The countdown (src/heist/countdown.ts): a scene's time added, and the warnings at half a minute and ten seconds left. */
  | 'time added' | 'half a minute' | 'ten seconds';

export const CUES: Readonly<Record<CueName, string>> = {
  taken: 'something is taken', 'beat done': 'a beat is done', 'stage done': 'the right way', 'wrong way': 'the wrong way',
  'last seconds': 'one of the last nine seconds', 'last three': 'one of the last three',
  wipe: 'a wipe', iris: 'an iris', 'straight cut': 'a straight cut',
  'time added': 'time is added', 'half a minute': 'half a minute left', 'ten seconds': 'ten seconds left',
};

/** The notes that sit well over each bass note in D Dorian, low to high from d5. */
const OVER: Readonly<Record<string, readonly string[]>> = {
  d: ['d5', 'f5', 'a5', 'd6'], a: ['e5', 'a5', 'e6', 'a6'], g: ['d5', 'g5', 'd6', 'g6'], c: ['e5', 'g5', 'c6', 'e6'], f: ['f5', 'a5', 'c6', 'f6'],
  bb: ['d5', 'g5', 'bb5', 'd6'], b: ['d5', 'g5', 'b5', 'd6'], e: ['e5', 'g5', 'c#6', 'e6'], 'c#': ['e5', 'g5', 'a5', 'e6'],
};

interface Writing { readonly parts: Partial<Record<InstrumentName, readonly Note[] | string>>; readonly level?: Theme['sections'][number]['level'] }
const note = (at: number, steps: number, name: string, more: Partial<Note> = {}): Note => ({ at, steps, pitches: [pitch(name)], short: false, accent: false, slurred: false, ...more });
const down = (name: string, octaves: number) => name.replace(/\d$/, (octave) => String(Number(octave) - octaves));

function write(cue: CueName, [first, second, third, top]: readonly string[], perBar: number): Writing {
  const strokes = (text: string) => text.padEnd(perBar, '.');
  switch (cue) {
    case 'taken': return {
      parts: { psaltery: [note(0, 0.5, first), note(0.5, 0.5, second), note(1, 0.5, third), note(1.5, 2, top, { accent: true })], 'finger cymbals': strokes('..x') },
      level: { psaltery: 3, 'finger cymbals': 5 },
    };
    case 'beat done': return { parts: { psaltery: [note(0, 1, first), note(1, 2, third, { accent: true })], 'finger snaps': strokes('.x') }, level: { psaltery: 2 } };
    case 'stage done': return { parts: { psaltery: [note(0, 1, third, { short: true })] }, level: { psaltery: -3 } };
    case 'wrong way': return { parts: { bombard: [note(0, 1, down(second, 2), { short: true }), note(1, 2, down(first, 2))] }, level: { bombard: -1 } };
    // A knock on wood and skin, as a clock that has begun to be heard; and then with the drum's rattle and a note over it.
    case 'last seconds': return { parts: { 'frame drum': strokes('D'), 'finger snaps': strokes('x') }, level: { 'frame drum': 2, 'finger snaps': 6 } };
    case 'last three': return { parts: { 'frame drum': strokes('D'), tabor: strokes('x'), bombard: [note(0, 0.75, down(first, 2), { short: true, accent: true })] }, level: { 'frame drum': 4, tabor: 4, bombard: 1 } };
    case 'wipe': return { parts: { psaltery: [first, second, third, top].map((name, i) => note(i * 0.3, i === 3 ? 2 : 0.3, name)), tabor: strokes('..x') }, level: { psaltery: 2, tabor: 1 } };
    case 'iris': return { parts: { recorder: [note(0, 0.75, top), note(0.75, 0.75, third, { slurred: true }), note(1.5, 2, second, { slurred: true })], 'finger cymbals': strokes('..x') }, level: { recorder: -1, 'finger cymbals': 3 } };
    case 'straight cut': return { parts: { 'frame drum': strokes('D'), tabor: strokes('x') }, level: { 'frame drum': 3, tabor: 3 } };
    // A run up and a bell: more time.
    case 'time added': return { parts: { psaltery: [note(0, 0.25, first), note(0.25, 0.25, third), note(0.5, 2, top, { accent: true })], 'finger cymbals': strokes('.x') }, level: { psaltery: 2, 'finger cymbals': 4 } };
    // Two low knocks: half a minute left.
    case 'half a minute': return { parts: { bombard: [note(0, 0.5, down(first, 2), { short: true }), note(1, 1, down(first, 2))], tabor: strokes('x.x') }, level: { bombard: 0, tabor: 2 } };
    // Three hard hits and a low note held: ten seconds.
    case 'ten seconds': return { parts: { 'frame drum': strokes('DDD'), bombard: [note(0, 3, down(first, 2), { accent: true })] }, level: { 'frame drum': 4, bombard: 1 } };
  }
}

export interface Cues {
  /** Every one that may be wanted, so that their sounds can be made before they are. */
  readonly all: readonly Performance[];
  /** The cue as it is played over a step of the eight bars. */
  at(cue: CueName, step: number): Performance;
}

export function cuesFor(music: GameMusic, seed: number): Cues {
  const perBar = stepsPerBar(music.theme);
  const bars = barsOf(music.bass);
  const bass = writtenNotes({ ...music.theme, sections: [{ name: '', bars, parts: { 'plucked bass': music.bass } }] }, 'plucked bass');
  const under = (step: number): string => (bass.filter(({ at }) => at <= step % (bars * perBar)).at(-1) ?? bass[0]).pitches[0].name;
  const made = new Map<string, Performance>();
  for (const name of new Set(bass.map(({ pitches }) => pitches[0].name))) {
    for (const cue of Object.keys(CUES) as CueName[]) {
      const theme: Theme = { ...music.theme, swing: 0.5, ornaments: 0, id: `cue-${cue}-${name}`, sections: [{ name: cue, bars: 1, ...write(cue, OVER[name] ?? OVER.d, perBar) }] };
      const { played, ...rest } = perform(theme, seed);
      // Played the same way each time, so that they share their few sounds.
      made.set(`${cue} ${name}`, { ...rest, played: played.map((one) => ({ ...one, sound: { ...one.sound, variant: 0, force: 1 } })) });
    }
  }
  return { all: [...made.values()], at: (cue, step) => made.get(`${cue} ${under(step)}`)! };
}
