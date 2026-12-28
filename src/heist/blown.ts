// The moment a plan is blown (docs/HEIST.md, *Rounds*): a word as large as the picture, the bell of the castle, and a
// scramble that is a chase and not a walk: only whoever is played runs for it, and after so long the film has them out,
// wherever they have got to. Nobody has to find the way out of a heist that is lost already.
import './blown.css';

export const SCRAMBLE = {
  /**
   * It lasts no longer than this, in seconds: the word, the bell and a few steps, and then the guard has them by the
   * collar (coordinator, 2026-12-28: four strangers took 22 s of it, with nothing to run to, for the game frozen, and it
   * is the first ending a new player sees). There is no getting away from a plan that is blown.
   */
  seconds: 3,
  /** The bell is struck so often, and its first is with the word. */
  tolls: 1.6,
  /** The word is there for so long. */
  word: 1.8,
} as const;

/** So little is left of it for as long as it has to go on, in seconds. */
const LAST = 0.01;

export interface Scramble {
  /** Seconds left of it; undefined while there is none. */
  readonly left: number | undefined;
  begin(): void;
  /** Lets time pass. Whether the bell is struck in it, and whether it has just come to its end; while it `goesOn` it cannot, for somebody is where nobody can stop. */
  tick(seconds: number, goesOn?: boolean): { /** Which stroke it is, from 1, if one falls in it. */ readonly tolls: number; readonly isOver: boolean };
  stop(): void;
}

export function createScramble(): Scramble {
  let left: number | undefined;
  /** For how long it has gone on, for the bell. */
  let gone = 0;
  return {
    get left() { return left; },
    begin() { if (left === undefined) [left, gone] = [SCRAMBLE.seconds, 0]; },
    tick(seconds, goesOn = false) {
      if (left === undefined || left <= 0) return { tolls: 0, isOver: false };
      const before = gone;
      gone += seconds;
      left = Math.max(goesOn ? Math.min(left, LAST) : 0, left - seconds);
      const stroke = Math.floor(gone / SCRAMBLE.tolls) + 1;
      return { tolls: before === 0 || stroke > Math.floor(before / SCRAMBLE.tolls) + 1 ? stroke : 0, isOver: left === 0 };
    },
    stop() { left = undefined; },
  };
}

/** The word, over the castle's picture, which is the castle's own if it has one (src/campaign/atHome.ts); and for as long as they run, a red edge to it. */
export function createBlownWord(body: HTMLElement, said = 'Blown!'): { show(left: number | undefined): void } {
  const word = document.createElement('p');
  word.id = 'heist-blown';
  word.setAttribute('role', 'status');
  word.hidden = true;
  word.style.setProperty('--letters', `${said.length}`);
  body.append(word);
  return {
    show(left) {
      const isShown = left !== undefined && left > SCRAMBLE.seconds - SCRAMBLE.word;
      if (word.hidden === isShown) {
        word.hidden = !isShown;
        word.textContent = isShown ? said : '';
      }
      body.classList.toggle('heist-scramble', left !== undefined && left > 0);
    },
  };
}
