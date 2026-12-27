// The music before a heist: a small band in the corner of the tavern, going round the theme as long as the crew sit there;
// the flight to the castle, which is the title's moment, timed so that its last hit falls as the fox is on the wall; and
// that hit by itself, for a flight cut short.
import { again, barsOf, join, stepsPerBar, type InstrumentName, type Section, type Theme } from '../theme';
import { perform, secondsAt, writtenNotes, type Performance } from '../perform';
import type { Bar, Programme } from '../player';
import { tuneOf } from './atLevel';
import { road } from './scenes';
import { CREW, type Crew, type GameMusic } from './tunes';

/** The bars of a part, by their number, as writing. */
const pick = (text: string, bars: readonly number[]): string => {
  const all = text.trim().replace(/\|\s*$/, '').split('|');
  return bars.map((bar) => all[bar]).join('|');
};

/** Four rounds of the eight bars, each led by another of the band, so that a long evening is never quite the same. */
export function cornerBand(music: GameMusic): Theme[] {
  const leaders: readonly (readonly Crew[])[] = [['fox'], ['mouse'], ['bat'], ['fox', 'dachshund']];
  const bars = barsOf(music.bass);
  const perBar = stepsPerBar(music.theme);
  // Hands on a drum, and a clink now and then from someone who is not in the band.
  const brush = Array.from({ length: perBar }, (_, step) => (step % 4 === 2 ? 'o' : '.')).join('');
  return leaders.map((who, i) => ({
    ...music.theme, id: `${music.theme.id}-corner-${i}`, stepsPerMinute: music.theme.stepsPerMinute * 0.87, swing: 0.64, ornaments: 0.75,
    sections: [{
      name: 'In the corner', bars,
      parts: {
        ...Object.fromEntries(who.map((one) => [CREW[one].plays, tuneOf(music, one)])),
        gittern: music.chords, 'plucked bass': music.bass, tabor: again(brush, bars),
      },
      level: { recorder: 1, vielle: -1, bombard: -3, gittern: 2, tabor: 1, 'plucked bass': -1 },
    }],
  }));
}

/** The first bar of the flight: everybody runs up the scale at once. */
function rise(music: GameMusic): Section['parts'] {
  const { notes } = music.theme;
  const perBar = stepsPerBar(music.theme);
  const octave = (from: number, k: number) => {
    // The octave turns over at c.
    const order = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
    const start = order.indexOf(notes[0]);
    return `${order[(start + k) % 7]}${from + Math.floor((start + k) / 7)}`;
  };
  const run = (from: number, first: number) => Array.from({ length: perBar }, (_, k) => (k < first ? '-:1' : `${octave(from, k)}${k === perBar - 1 ? '>' : ''}:1`)).join(' ');
  const low = `${notes[0]}3`;
  return {
    lute: run(4, 0), psaltery: run(5, Math.floor(perBar / 2)), recorder: run(5, Math.ceil(perBar * 0.7)),
    'hurdy-gurdy': `${low}:${perBar}`, 'plucked bass': Array.from({ length: perBar }, (_, k) => (k % 2 ? '-:1' : `${low}':1`)).join(' '),
    tabor: 'oooooxxxxx'.slice(0, perBar).replace(/^o/, 'x'), 'frame drum': 'D...D.DD'.slice(0, perBar), 'finger cymbals': `x${'.'.repeat(perBar - 1)}`,
  };
}

/** Which bars of the band's last tune the flight has, after its rise, for each length in bars. */
const FLIGHTS: Readonly<Record<number, readonly number[]>> = { 4: [0, 6, 7], 5: [0, 1, 6, 7], 6: [0, 1, 5, 6, 7] };
/** The pace that suits it best, as seconds to a bar. */
const FLIGHT_BAR = 1.95;

/** The step of the flight's last bar on which everyone hits home. */
export const hitOf = (music: GameMusic): number => {
  const perBar = stepsPerBar(music.theme);
  const all = music.theme.sections.at(-1)!;
  return writtenNotes({ ...music.theme, sections: [all] }, 'plucked bass').at(-1)!.at - (all.bars - 1) * perBar;
};

/** The flight, `seconds` long from its first note to its last hit. */
export function flight(music: GameMusic, seconds: number): Theme {
  const perBar = stepsPerBar(music.theme);
  const [hit, all, opens] = [hitOf(music), music.theme.sections.at(-1)!.parts, rise(music)];
  const long = (bars: number) => ((bars - 1) * perBar + hit) / perBar;
  const bars = [4, 5, 6].reduce((best, one) => (Math.abs(seconds / long(one) - FLIGHT_BAR) < Math.abs(seconds / long(best) - FLIGHT_BAR) ? one : best));
  // Nobody snaps their fingers in the air, and after the last hit there is nothing.
  const names = [...new Set([...Object.keys(all), ...Object.keys(opens)])].filter((name) => name !== 'finger snaps') as InstrumentName[];
  const isDrum = (name: InstrumentName) => ['tabor', 'frame drum', 'finger cymbals'].includes(name);
  const silent = (name: InstrumentName, count: number) => (isDrum(name) ? again('.'.repeat(perBar), count) : again(`-:${perBar}`, count));
  const parts = Object.fromEntries(names.map((name) => [name, join(
    (opens[name] as string | undefined) ?? silent(name, 1),
    all[name] ? pick(all[name] as string, FLIGHTS[bars]) : silent(name, bars - 1),
  )]));
  return {
    ...music.theme, id: `${music.theme.id}-flight`, ornaments: 0.2, droneBars: 1,
    stepsPerMinute: (((bars - 1) * perBar + hit) * 60) / seconds,
    sections: [{ name: 'The flight', bars, parts, level: { recorder: -1, vielle: -3, 'frame drum': -1, tabor: -1, psaltery: 1 } }],
  };
}

/** The last hit, for when the flight is cut short. */
export function landing(music: GameMusic): Theme {
  const perBar = stepsPerBar(music.theme);
  const [home, fifth] = [music.theme.notes[0], music.theme.notes[4]];
  const strokes = (letter: string) => letter.padEnd(perBar, '.');
  const once = (text: string) => `${text}:2 -:${perBar - 2}`;
  return {
    ...music.theme, id: `${music.theme.id}-landing`, ornaments: 0,
    sections: [{
      name: 'On the wall', bars: 1,
      parts: {
        lute: once(`[${home}4 ${fifth}4 ${home}5]>`), psaltery: once(`${home}6>`), 'plucked bass': once(`${home}3>`), bombard: once(`${home}3>'`),
        'frame drum': strokes('D'), tabor: strokes('x'), 'finger cymbals': strokes('x'),
      },
    }],
  };
}

/** Where each is in the opening's list of performances: first the rounds in the corner. */
export const OPENING = { flight: 4, landing: 5, road: 6 } as const;
/** How long the flight is, if nothing else is said, in seconds: as long as the picture's (src/tavern/flight.ts). */
export const FLIGHT_SECONDS = 11;

export const performOpening = (music: GameMusic, seed: number, seconds: number): readonly Performance[] =>
  [...cornerBand(music), flight(music, seconds), landing(music), road(music, 'fox')].map((theme) => perform(theme, seed));

export interface OpeningScore extends Programme {
  /** What the next `play` begins with. */
  from: 'tavern' | 'flight' | 'landing';
}

/** The corner goes round for ever; the flight and the landing each end on the road, where the heist's own music begins. */
export function openingScore(performances: readonly Performance[]): OpeningScore {
  return {
    performances,
    from: 'tavern',
    get isPressing() { return this.from !== 'tavern'; },
    next(last: Bar | undefined): Bar {
      if (!last) return { which: this.from === 'tavern' ? 0 : OPENING[this.from], bar: 0 };
      if (last.bar + 1 < performances[last.which].bars) return { which: last.which, bar: last.bar + 1 };
      return { which: last.which < OPENING.flight ? (last.which + 1) % OPENING.flight : OPENING.road, bar: 0 };
    },
  };
}

/** Seconds from the flight's beginning to its last hit, as performed; for the tests. */
export const hitAt = ({ theme, bars }: Performance, music: GameMusic): number => secondsAt(theme, (bars - 1) * stepsPerBar(theme) + hitOf(music));
