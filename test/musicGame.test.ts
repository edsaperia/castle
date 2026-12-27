import { describe, expect, it } from 'vitest';
import { BAND } from '../src/music/band';
import { atLevel, collapse, crewOf, performGame, splice } from '../src/music/game/atLevel';
import { gameProgramme } from '../src/music/game/programme';
import { HEIST } from '../src/heist/measures';
import { tensionAt, TENSIONS } from '../src/music/game/tension';
import { CREW, GAME_MUSIC } from '../src/music/game/tunes';
import { perform, writtenNotes, writtenStrokes } from '../src/music/perform';
import { loudness, peakOf } from '../src/music/measure';
import { mix } from '../src/music/mix';
import { roundAndRound, type Bar } from '../src/music/player';
import { barsIn, stepsPerBar, type InstrumentName, type Theme } from '../src/music/theme';
import { THEMES } from '../src/music/themes';

const LEVELS = [0, 1, 2, 3, 4];
const each = GAME_MUSIC.map((music) => [music.theme.name, music] as const);
/** Which key a player sounds at each step; a short note only at its start. */
function keysOf(theme: Theme, name: InstrumentName): Map<number, number[]> {
  const keys = new Map<number, number[]>();
  for (const { at, steps, short, pitches } of writtenNotes(theme, name)) {
    for (let k = 0; k < (short ? 1 : steps); k++) keys.set(at + k, pitches.map(({ key }) => key));
  }
  return keys;
}
const semitoneApart = (a: number, b: number) => [1, 11].includes(Math.abs(a - b) % 12);

describe('tension', () => {
  it('has five levels: by a minute left, half a minute, the last ten seconds and none', () => {
    expect(TENSIONS.map(({ name }) => name)).toEqual(['Swagger', 'On plan', 'Slipping', 'Nearly blown', 'Blown']);
    expect([90, 61, 60, 30, 29, 10.1, 10, 0.1, 0, -60].map((left) => tensionAt(HEIST.inHand - left))).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('rises at once and lets go a little late, so that it does not flicker at an edge', () => {
    expect(tensionAt(1, 1)).toBe(2);
    expect(tensionAt(0, 2)).toBe(2);
    expect(tensionAt(-1.1, 2)).toBe(1);
    // Wavering round an edge: one change, not many.
    let [now, changes] = [1, 0];
    for (const seconds of [0.8, 1.1, 0.6, 1.2, 0.2, 1, -0.5, 1.3]) {
      const next = tensionAt(seconds, now);
      if (next !== now) changes++;
      now = next;
    }
    expect(changes).toBe(1);
    // A great leap back is still a leap.
    expect(tensionAt(-40, 3)).toBe(0);
  });
});

describe('the music of the heist', () => {
  it('there is some for each of the three themes, over the bass of its own tune', () => {
    expect(GAME_MUSIC.map(({ theme }) => theme)).toEqual(THEMES);
    for (const { theme, bass } of GAME_MUSIC) expect(theme.sections.some(({ parts }) => parts['plucked bass'] === bass)).toBe(true);
  });

  it.each(each)('%s: every part is in the mode and within reach, at every level and in the collapse', (_, music) => {
    for (const theme of [...LEVELS.map((level) => atLevel(music, level)), collapse(music)]) {
      let read = 0;
      for (const player of BAND) {
        if (player.strokes) {
          for (const { stroke } of writtenStrokes(theme, player.name)) expect(Object.keys(player.strokes)).toContain(stroke);
          continue;
        }
        for (const { pitches, at } of writtenNotes(theme, player.name)) for (const { name, key } of pitches) {
          read++;
          const where = `${theme.sections[0].name}, ${player.name}, step ${at}: ${name}`;
          expect([...theme.notes, ...Object.keys(theme.added)], where).toContain(name);
          expect(key, where).toBeGreaterThanOrEqual(player.range![0]);
          expect(key, where).toBeLessThanOrEqual(player.range![1]);
          expect(at, where).toBeLessThan(barsIn(theme) * stepsPerBar(theme));
        }
      }
      expect(read).toBeGreaterThan(10);
    }
  });

  it.each(each)('%s: the crew’s tunes all fit together, and over the bass, at every level', (_, music) => {
    const crew = crewOf(music);
    expect(crew.length).toBeGreaterThanOrEqual(2);
    for (const level of LEVELS) {
      const theme = atLevel(music, level);
      const parts = [...crew.map((who) => CREW[who].plays), 'plucked bass' as const].map((name) => [name, keysOf(theme, name)] as const);
      parts.forEach(([one, own], i) => parts.slice(i + 1).forEach(([other, theirs]) => {
        let together = 0;
        for (const [step, [key]] of own) {
          const met = theirs.get(step)?.[0];
          if (met === undefined) continue;
          together++;
          expect(semitoneApart(key, met), `${TENSIONS[level].name}, step ${step}: the ${one}’s ${key} and the ${other}’s ${met}`).toBe(false);
        }
        if (level === 1) expect(together, `${one} and ${other}`).toBeGreaterThan(6);
      }));
    }
  });

  it.each(each)('%s: each character sounds like themselves', (_, music) => {
    const theme = atLevel(music, 1);
    const [fox, mouse] = (['lute', 'recorder'] as const).map((name) => writtenNotes(theme, name));
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    // The mouse is higher, plays shorter notes and more often repeats one or takes a small step.
    expect(mean(mouse.map(({ pitches }) => pitches[0].key))).toBeGreaterThan(mean(fox.map(({ pitches }) => pitches[0].key)) + 5);
    const length = (notes: typeof fox) => mean(notes.map(({ steps, short }) => (short ? Math.min(1, steps) * 0.5 : steps)));
    expect(length(mouse)).toBeLessThan(length(fox));
  });

  it.each(each)('%s: the levels do what they say', (_, music) => {
    const themes = LEVELS.map((level) => atLevel(music, level));
    const notes = (level: number, name: InstrumentName) => writtenNotes(themes[level], name).length;
    const strokes = (level: number) => (['frame drum', 'tabor'] as const).reduce((sum, name) => sum + writtenStrokes(themes[level], name).length, 0);
    const pace = themes.map(({ stepsPerMinute }) => stepsPerMinute);
    expect([...pace].sort((a, b) => a - b)).toEqual(pace);
    // Busier drums at each level.
    for (const level of [1, 2, 3]) expect(strokes(level + 1), String(level)).toBeGreaterThan(strokes(level));
    expect(strokes(1)).toBeGreaterThan(strokes(0));
    for (const tune of ['lute', 'recorder'] as const) {
      // Whole, then in shorter phrases, then in scraps, then all of it again at a run.
      expect(notes(0, tune)).toBe(notes(1, tune));
      expect(notes(2, tune)).toBeLessThan(notes(1, tune));
      expect(notes(3, tune)).toBeLessThan(notes(2, tune));
      expect(notes(4, tune)).toBeGreaterThanOrEqual(notes(1, tune));
    }
    expect(notes(2, 'plucked bass')).toBeGreaterThan(notes(1, 'plucked bass') * 1.4);
    // The drone climbs, and is only there when it is nearly over.
    const climb = writtenNotes(themes[3], 'hurdy-gurdy').map(({ pitches }) => pitches[0].key);
    expect([...climb].sort((a, b) => a - b)).toEqual(climb);
    expect(climb.at(-1)! - climb[0]).toBeGreaterThanOrEqual(7);
    expect(notes(2, 'hurdy-gurdy')).toBe(0);
  });
});

/** A level as it sounds, at half the usual rate; each is made once, and shares its sounds with the others. */
const mixes = new Map<string, [Float32Array, Float32Array]>();
const made = new Map<string, Float32Array>();
function heard(music: (typeof GAME_MUSIC)[number], level: number): [Float32Array, Float32Array] {
  const theme = atLevel(music, level, ['fox', 'mouse']);
  if (!mixes.has(theme.id)) mixes.set(theme.id, mix(perform(theme, 1), { rate: 22050, made }));
  return mixes.get(theme.id)!;
}

describe('the heist’s music as it sounds', () => {
  // A test for each level, so that each is quick even on a slow machine.
  it.each(each.flatMap(([name, music]) => LEVELS.map((level) => [name, TENSIONS[level].name, music, level] as const)))('%s, %s: about as loud as the rest, with room above', (_, __, music, level) => {
    const whole = heard(music, level);
    expect(peakOf(whole)).toBeLessThan(-1);
    expect(loudness(whole, 22050)).toBeGreaterThan(-19.5);
    expect(loudness(whole, 22050)).toBeLessThan(-15.5);
  });
});

describe('the chase', () => {
  it.each(each)('%s: is no quieter than when all goes to plan', (_, music) => {
    const [plan, chase] = [1, 4].map((level) => loudness(heard(music, level), 22050));
    expect(chase).toBeGreaterThan(plan - 0.5);
  });
});

describe('what is played next', () => {
  const performances = performGame(GAME_MUSIC[0], 1);
  /** Plays some bars, saying how far behind it is before each. */
  const run = (behind: number[], ready: (which: number) => boolean = () => true): string[] => {
    const programme = gameProgramme(performances, behind[0]);
    let last: Bar | undefined;
    return behind.map((seconds) => {
      programme.setBehind(seconds);
      last = programme.next(last, ready)!;
      return `${last.which}.${last.bar}`;
    });
  };

  it('goes round its eight bars, and changes level at the bar without starting again', () => {
    expect(run([0, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual(['1.0', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '1.0']);
    expect(run([0, 0, 6, 6, 20, -2, -40])).toEqual(['1.0', '1.1', '2.2', '2.3', '3.4', '1.5', '0.6']);
  });

  it('falls apart once when the plan is blown, and then gives chase from the top', () => {
    expect(run([20, 20, 31, 31, 31, 31])).toEqual(['3.0', '3.1', '5.0', '5.1', '4.0', '4.1']);
  });

  it('waits for a level whose sounds are not made yet', () => {
    expect(run([0, 6, 6], (which) => which !== 2)).toEqual(['1.0', '1.1', '1.2']);
  });

  it('plays a whole piece round and round, or once', () => {
    const piece = { ...performances[0], bars: 2 };
    const [round, once] = [roundAndRound(piece), roundAndRound(piece, true)];
    expect(round.next({ which: 0, bar: 1 }, () => true)).toEqual({ which: 0, bar: 0 });
    expect(once.next({ which: 0, bar: 0 }, () => true)).toEqual({ which: 0, bar: 1 });
    expect(once.next({ which: 0, bar: 1 }, () => true)).toBeUndefined();
  });

  it('puts bars end to end for a file, each at its own pace', () => {
    const joined = splice(performances, [{ which: 1, bar: 0 }, { which: 4, bar: 1 }, { which: 1, bar: 2, without: 'recorder' }]);
    const [slow, fast] = [performances[1].seconds / 8, performances[4].seconds / 8];
    expect(joined.seconds).toBeCloseTo(2 * slow + fast, 6);
    expect(fast).toBeLessThan(slow * 0.85);
    const last = joined.played.filter(({ at }) => at > slow + fast - 0.03);
    expect(last.length).toBeGreaterThan(8);
    expect(last.some(({ instrument }) => instrument === 'recorder')).toBe(false);
  });
});
