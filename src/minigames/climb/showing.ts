// The climb's one skill, shown before the first press that counts: two new players had understood *press again as the ring
// closes* only on their second and fourth try (#287). The climber leaps by itself, and again just as the paws land, slowly
// enough to see the ring close and the button light up as it does; then it is theirs. It is shown until whoever plays on
// this device has made a clean spring of their own.
import { NOTHING_ASKED, type Asked } from '../frame';
import type { ClimbRun } from './climb';

const KEY = 'castle clean spring';
/** The paws rest so long before it, and so long after it nothing pressed counts yet: a thumb that has pressed along is still down. */
const [LOOKS, LETS_GO] = [0.9, 0.35];
/** In the air it goes at this pace, and the button is lit for so long, in the picture's own time. */
const [SLOWED, LIT] = [0.4, 0.45];
/** *Now you* is said until they leap, or for this long after they have begun. */
const YOURS = 5;
/** So far over the stick is something done. */
const STIRS = 0.3;
/** It never goes on for longer than this. */
const MOST = 9;

export const SHOWS = { leap: 'Watch. Press Leap…', again: '…and again, just as the ring closes.', yours: 'Now you.' } as const;

const storeOf = (): Pick<Storage, 'getItem' | 'setItem'> | undefined => { try { return localStorage; } catch { return undefined; } };
/** Whether nobody has made a clean spring on this device yet. Where nothing is kept, as in a test, it is not shown. */
export function isToBeShown(store = storeOf()): boolean {
  try { return store !== undefined && store.getItem(KEY) === null; } catch { return false; }
}
function isKnown(store = storeOf()): void { try { store?.setItem(KEY, ''); } catch { /* It is shown once more. */ } }

export interface Showing {
  /** The climber is played by itself, and what is pressed counts for nothing. */
  readonly isOn: boolean;
  /** The button is pressed, as it is to be. */
  readonly isLit: boolean;
  readonly words: string | undefined;
  /** Leaps and clean springs that were none of the player's. */
  readonly leaps: number;
  readonly clean: number;
  /** Lets one picture pass, of so many seconds, and the run with it. */
  tick(seconds: number, asked: Asked): void;
}

/** `isShown` for whether it is to be: without it, all of the run is the player's from the start. */
export function createShowing(run: ClimbRun, isShown: boolean): Showing {
  let part: 'rests' | 'leaps' | 'springs' | 'yours' | 'over' = isShown ? 'rests' : 'over';
  let [time, since, lit] = [0, 0, -Infinity];
  let [leaps, clean] = [0, 0];
  let isLearnt = false;
  /** When the player first did something once it was theirs: until then it waits for them, with the paws as they were (#161: the paws tired and the ivy gave while a new player was still reading). */
  let begun: number | undefined;
  const press = { ...NOTHING_ASKED, press: true };
  const goOn = (to: typeof part) => { [part, since] = [to, time]; if (to === 'yours') [leaps, clean] = [run.leaps, run.clean]; };
  const doing = () => run.doing.kind;
  const isOn = () => part !== 'yours' && part !== 'over';
  return {
    get isOn() { return isOn(); },
    get isLit() { return isOn() && time - lit < LIT; },
    get words() { return part === 'over' ? undefined : part === 'yours' ? SHOWS.yours : part === 'springs' || (part === 'leaps' && time - since > 0.5) ? SHOWS.again : SHOWS.leap; },
    get leaps() { return leaps; },
    get clean() { return clean; },
    tick(seconds, asked) {
      time += seconds;
      if (isOn() && time > MOST) goOn('yours');
      switch (part) {
        case 'rests':
          // From a hold that it rests on, to the next of the way: with the stick let go that is where the button leaps to.
          if (run.doing.kind !== 'holds' || time - since < LOOKS || !run.aim) { run.tick(seconds, NOTHING_ASKED); return; }
          run.tick(seconds, press);
          lit = time;
          goOn(doing() === 'leaps' ? 'leaps' : 'yours');
          return;
        case 'leaps': {
          const isNow = run.moment?.isNow === true && run.doing.kind === 'leaps';
          run.tick(seconds * SLOWED, isNow ? press : NOTHING_ASKED);
          if (isNow) {
            lit = time;
            goOn('springs');
          } else if (doing() !== 'leaps') goOn('yours');
          return;
        }
        case 'springs':
          run.tick(seconds * (run.doing.kind === 'leaps' && run.doing.isClean ? 0.7 : SLOWED), NOTHING_ASKED);
          // Caught, and it is theirs.
          if (doing() !== 'leaps') goOn('yours');
          return;
        case 'yours': {
          const isTheirs = time - since >= LETS_GO && (asked.press || asked.isHeld || Math.hypot(asked.right, asked.up) > STIRS);
          if (begun === undefined && !isTheirs) return;
          begun ??= time;
          run.tick(seconds, asked);
          if (run.leaps > leaps || time - begun > YOURS) goOn('over');
          break;
        }
        default: run.tick(seconds, asked);
      }
      if (!isLearnt && run.clean > clean) {
        isLearnt = true;
        isKnown();
      }
    },
  };
}
