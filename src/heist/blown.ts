// The moment a plan is blown (docs/HEIST.md, *Rounds*): a word as large as the picture, the bell of the castle, and a
// scramble that is a chase and not a walk: only whoever is played runs for it, and after so long the film has them out,
// wherever they have got to. Nobody has to find the way out of a heist that is lost already.
import './blown.css';

export const SCRAMBLE = {
  /** It lasts no longer than this, in seconds. */
  seconds: 22,
  /** The bell is struck so often, and its first is with the word. */
  tolls: 1.6,
  /** The word is there for so long. */
  word: 1.8,
} as const;

export interface Scramble {
  /** Seconds left of it; undefined while there is none. */
  readonly left: number | undefined;
  begin(): void;
  /** Lets time pass. Whether the bell is struck in it, and whether it has just come to its end. */
  tick(seconds: number): { readonly tolls: boolean; readonly isOver: boolean };
  stop(): void;
}

export function createScramble(): Scramble {
  let left: number | undefined;
  return {
    get left() { return left; },
    begin() { left ??= SCRAMBLE.seconds; },
    tick(seconds) {
      if (left === undefined || left <= 0) return { tolls: false, isOver: false };
      const [before, now] = [SCRAMBLE.seconds - left, SCRAMBLE.seconds - Math.max(0, left - seconds)];
      left = Math.max(0, left - seconds);
      return { tolls: before === 0 || Math.floor(now / SCRAMBLE.tolls) > Math.floor(before / SCRAMBLE.tolls), isOver: left === 0 };
    },
    stop() { left = undefined; },
  };
}

/** The word, over the castle's picture; and for as long as they run, a red edge to it. */
export function createBlownWord(body: HTMLElement): { show(left: number | undefined): void } {
  const word = document.createElement('p');
  word.id = 'heist-blown';
  word.setAttribute('role', 'status');
  word.hidden = true;
  body.append(word);
  return {
    show(left) {
      const isShown = left !== undefined && left > SCRAMBLE.seconds - SCRAMBLE.word;
      if (word.hidden === isShown) {
        word.hidden = !isShown;
        word.textContent = isShown ? 'Blown!' : '';
      }
      body.classList.toggle('heist-scramble', left !== undefined && left > 0);
    },
  };
}
