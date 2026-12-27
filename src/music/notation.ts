// How a part is written down: one string for each bar or few, as short as it can be and still be read.
//
//   d5:2      d5 for two steps (a step is an eighth note)     -:3        three steps' rest
//   d5':1     short, cut off at once (staccato)               d5>:2      leant on (an accent)
//   (d5:1 e5:1)  in one breath, bow or pluck (a slur)          [d4 a4]:2  together
//   |         a bar line. Every bar has to add up.
//
// Drums have a letter for each stroke and a dot for nothing, a character for each step: `D..t|D.tt`.
import { pitch, type Pitch } from './pitch';

export interface Note {
  /** Steps from the start of the piece. */
  readonly at: number;
  readonly steps: number;
  readonly pitches: readonly Pitch[];
  readonly short: boolean;
  readonly accent: boolean;
  /** Joined to the note before it, with no new pluck, bow or breath. */
  readonly slurred: boolean;
}

export interface Stroke {
  readonly at: number;
  readonly stroke: string;
}

/** Reads a tune that starts at bar `from` (counted from 0), of `perBar` steps to the bar. */
export function readNotes(text: string, perBar: number, from = 0): Note[] {
  const notes: Note[] = [];
  text.trim().replace(/\|\s*$/, '').split('|').forEach((bar, i) => {
    const start = (from + i) * perBar;
    let at = start;
    let slur: 'none' | 'first' | 'on' = 'none';
    for (const token of bar.match(/\(|\)|\[[^\]]*\]['>]*:\d+|[^\s()]+/g) ?? []) {
      if (token === '(') { slur = 'first'; continue; }
      if (token === ')') { slur = 'none'; continue; }
      const found = /^(?:\[([^\]]+)\]|([a-g][#b]?\d|-))(['>]*):(\d+)$/.exec(token);
      if (!found) throw new Error(`Bar ${from + i + 1}: “${token}” is not a note`);
      const [, chord, single, marks, length] = found;
      const steps = Number(length);
      if (single !== '-') {
        notes.push({
          at, steps, pitches: (chord ? chord.trim().split(/\s+/) : [single]).map(pitch),
          short: marks.includes("'"), accent: marks.includes('>'), slurred: slur === 'on',
        });
        if (slur === 'first') slur = 'on';
      }
      at += steps;
    }
    if (at - start !== perBar) throw new Error(`Bar ${from + i + 1} has ${at - start} steps, not ${perBar}: ${bar.trim()}`);
  });
  return notes;
}

/** Reads drum strokes, a character to a step. */
export function readStrokes(text: string, perBar: number, from = 0): Stroke[] {
  return text.replace(/\s/g, '').replace(/\|$/, '').split('|').flatMap((bar, i) => {
    if (bar.length !== perBar) throw new Error(`Bar ${from + i + 1} has ${bar.length} steps, not ${perBar}: ${bar}`);
    return [...bar].flatMap((stroke, step) => (stroke === '.' ? [] : [{ at: (from + i) * perBar + step, stroke }]));
  });
}

/** How many bars some writing has. */
export const barsOf = (text: string): number => text.trim().replace(/\|\s*$/, '').split('|').length;
