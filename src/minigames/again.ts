// Again, Undo, and help after a while (#267): what the puzzles share that can be begun again from the start, or put back
// a move at a time, and that show the way once a player has been at them long enough. Dog's barge, topple and push, and
// Mouse's box; Mouse's clockwork, brew and trap floor have the help. Plain data.
import type { Playing } from './minigame';

/** A puzzle that can be begun again from its start, and put back a move at a time. */
export interface BegunAgain {
  readonly canUndo: boolean;
  beginAgain(): void;
  undo(): void;
}

/**
 * Its two buttons, R and U on the keys. Undo is there only while something can be put back; Again always, unless
 * `isAgainOff` says otherwise, as where nothing has been done yet.
 */
export const againAndUndo = ({ canUndo }: Pick<BegunAgain, 'canUndo'>, isAgainOff?: boolean): NonNullable<Playing['actions']> => [
  { name: 'again', label: 'Again', key: 'KeyR', ...(isAgainOff !== undefined && { isOff: isAgainOff }) },
  { name: 'undo', label: 'Undo', key: 'KeyU', isOff: !canUndo },
];

/** What those buttons do. */
export function againOrUndo(name: string, run: BegunAgain): void {
  if (name === 'again') run.beginAgain();
  if (name === 'undo') run.undo();
}

/** How things were before each move, to be put back the last first. */
export interface Undos<State> {
  readonly count: number;
  /** The last of them, which Undo would put back. */
  readonly last: State | undefined;
  /** As it is now, before a move. */
  keep(state: State): void;
  /** The last kept, taken off. */
  back(): State | undefined;
  /** None, as from the start. */
  clear(): void;
}

export function createUndos<State>(): Undos<State> {
  let kept: State[] = [];
  return {
    get count() { return kept.length; },
    get last() { return kept.at(-1); },
    keep(state) { kept = [...kept, state]; },
    back() {
      const state = kept.at(-1);
      kept = kept.slice(0, -1);
      return state;
    },
    clear() { kept = []; },
  };
}

/** Dog's puzzles show the way once, from twice their par, and again after each Again or Undo. */
export const HELP_AFTER = 2;

/** Mouse's show the next step again and again: once so many pars have gone by, and only after so many seconds with nothing done. */
export interface HelpComes { readonly after: number; readonly quiet: number }
export const isHelpDue = (time: number, par: number, quietSince: number, { after, quiet }: HelpComes): boolean => time >= par * after && time - quietSince >= quiet;

/** What Again and Undo sound like, by a puzzle's own way of making a sound: a breath out, and something put down so loud. */
export const againSounds = (add: (name: 'breath out' | 'put down', loud: number, pitch?: number) => void, undoLoud: number) => ({
  again: () => add('breath out', 0.7),
  undo: () => add('put down', undoLoud, 0.9),
});
