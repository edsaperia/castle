// When the narrator speaks: each step's line once, as the player comes to it, however its words change on the way; again
// when they stand and hesitate, or ask; and at once, over anything else, when they go wrong. Plain data, fed each picture.

/** What there is to say now. */
export interface ToSay {
  readonly words: string;
  /** The same for one who is walking, if it can be shorter: said the first time. Empty, if there is nothing they need. */
  readonly brief?: string;
  /** What the line is about: the same for as long as it is the same step, though "ahead on your left" becomes "just here". */
  readonly step: string;
  readonly isWrong?: boolean;
  /** Seconds the player has stood still. */
  readonly still?: number;
}

/** `now` cuts in on what is being said; `after` waits for the end of the phrase, and drops the rest of the old line. */
export interface Said { readonly words: string; readonly when: 'now' | 'after' }

export interface Turns {
  /** `isSpeaking` is whether a line is still being said. */
  advance(seconds: number, now: ToSay | undefined, isSpeaking: boolean): Said | undefined;
  /** The player asks for the line again. */
  ask(): void;
  /** A new start: everything is said afresh. */
  reset(): void;
}

/** So long into a step before it is said, in seconds: through a door, and past a room only touched in passing. */
export const SETTLES = 0.3;
/** Stood still so long, the line is said again, as it is then, with the help it has grown; and once more. */
export const HESITATES = [5, 14] as const;

export function createTurns(): Turns {
  let step: string | undefined;
  let since = 0;
  let isSaid = false;
  let isAsked = false;
  /** How often it has been said again in this standing still. */
  let again = 0;
  return {
    ask() { isAsked = true; },
    reset() { [step, since, isSaid, isAsked, again] = [undefined, 0, false, false, 0]; },
    advance(seconds, now, isSpeaking) {
      if (!now?.words) {
        [step, isAsked] = [undefined, false];
        return undefined;
      }
      if (now.step !== step) [step, since, isSaid, again] = [now.step, 0, false, 0];
      else since += seconds;
      const { words, isWrong = false, still = 0 } = now;
      if (still < HESITATES[0]) again = 0;
      if (isAsked || (!isSaid && (isWrong || since >= SETTLES))) {
        const first = isAsked ? words : now.brief ?? words;
        const when = isAsked || isWrong ? 'now' : 'after';
        [isAsked, isSaid] = [false, true];
        // Said this moment, it is not said again for a hesitation that has already begun.
        again = HESITATES.filter((after) => still >= after).length;
        return first ? { words: first, when } : undefined;
      }
      if (isSaid && !isSpeaking && again < HESITATES.length && still >= HESITATES[again]) {
        again++;
        return { words, when: 'after' };
      }
      return undefined;
    },
  };
}
