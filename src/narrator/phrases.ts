// The narrator's lines are put together from phrases ("the door on your left," "into the kitchen."), and so is the voice:
// each phrase is one recording, and a line is its phrases one after another with a breath between, as its stops ask.

/** A phrase's voice falls at the end of a sentence, and is held up before more of it. */
export type Fall = 'ends' | 'goes on';

export interface Phrase {
  /** Its words alone, in small letters: "the door on your left". */
  readonly words: string;
  readonly fall: Fall;
  /** The breath after it, in seconds. */
  readonly breath: number;
}

const BREATHS: Readonly<Record<string, number>> = { ',': 0.09, ';': 0.2, ':': 0.18, '.': 0.34, '!': 0.34, '?': 0.34, '…': 0.4 };

/** A line's phrases, in order. */
export function phrasesOf(line: string): Phrase[] {
  return [...line.matchAll(/([^,;:.!?…]+)([,;:.!?…]*)/g)].flatMap(([, said, stops]): Phrase[] => {
    const words = said.trim().toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ');
    if (!words) return [];
    const stop = stops[0] ?? '.';
    return [{ words, fall: '.!?…'.includes(stop) ? 'ends' : 'goes on', breath: BREATHS[stop] }];
  });
}

/** What a recording is kept by. */
export const keyOf = ({ words, fall }: Pick<Phrase, 'words' | 'fall'>): string => (fall === 'ends' ? `${words}.` : `${words},`);
