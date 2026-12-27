// Pitches by name, and the old tuning they are played in. A pitch is written as a letter, its sharp or flat, and its
// octave: `d4`, `bb4`, `c#5`. The octave turns over at C, and a4 is 440 Hz.

const FIFTHS: Readonly<Record<string, number>> = { f: -1, c: 0, g: 1, d: 2, a: 3, e: 4, b: 5 };
const SEMITONES: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

export interface Pitch {
  /** As written, without its octave: `bb`, `c#`. */
  readonly name: string;
  /** Semitones, as a keyboard counts them: a4 is 69. */
  readonly key: number;
  readonly hertz: number;
}

/**
 * Reads a pitch. The tuning is Pythagorean, as mediaeval musicians tuned: every fifth is pure (3:2), so the tune sits
 * still over a drone, thirds are wide, and a leading note such as c# is close under the note it leads to.
 */
export function pitch(text: string): Pitch {
  const found = /^([a-g])(#|b)?(\d)$/.exec(text);
  if (!found) throw new Error(`“${text}” is not a pitch`);
  const [, letter, sign = '', octave] = found;
  const shift = sign === '#' ? 1 : sign === 'b' ? -1 : 0;
  const key = 12 * (Number(octave) + 1) + SEMITONES[letter] + shift;
  // Fifths above a, and the octaves that bring the note back beside where a keyboard has it.
  const fifths = FIFTHS[letter] + 7 * shift - FIFTHS.a;
  const cents = fifths * 1200 * Math.log2(1.5);
  const near = (key - 69) * 100;
  return { name: letter + sign, key, hertz: 440 * 2 ** ((cents + 1200 * Math.round((near - cents) / 1200)) / 1200) };
}
