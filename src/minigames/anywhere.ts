// A press anywhere on the right half of the picture, or of Space, for the one deed that a minigame offers at its thing
// (docs/DEEDS.md): with only one there, nobody has to hit it, as nobody had to hit the round button. Plain data and a clock.
import { NOTHING_DONE, type Deed, type Done } from '../deeds/deed';

/** A thumb beside the button is told of at once here, and by the board as it is let go: so soon after, in seconds, the two are one press. */
const SAME = 0.2;

/** What was done of the button that is anywhere, as `button.ts` tells it. */
interface Press { readonly press: boolean; readonly isHeld: boolean }

export interface Anywhere {
  /** What has been done of the deeds, with such a press counted as one on the only one there is, if it is at a thing. */
  tell(deeds: readonly Deed[], doings: ReadonlyMap<string, Done>, { press, isHeld }: Press, seconds: number): ReadonlyMap<string, Done>;
  /** For a game that keeps its button in the corner besides (`Playing.keepsButton`): a press that was heard as that one's, a little beside a deed, is not the deed's too. */
  apart(doings: ReadonlyMap<string, Done>, press: boolean, seconds: number): ReadonlyMap<string, Done>;
}

export function createAnywhere(): Anywhere {
  let since = Infinity;
  /** Which one was held so, up to the last tick. */
  let held: string | undefined;
  return {
    apart(doings, press, seconds) {
      since = press ? 0 : since + seconds;
      return new Map([...doings].map(([id, own]) => [id, own.isPressed && since <= own.heldFor + SAME ? { ...own, isPressed: false, isDone: false } : own]));
    },
    tell(deeds, doings, { press, isHeld }, seconds) {
      since = press ? 0 : since + seconds;
      const [only] = deeds;
      if (deeds.length !== 1 || typeof only.at !== 'object') {
        held = undefined;
        return doings;
      }
      const own = doings.get(only.id) ?? NOTHING_DONE;
      const isPressed = press || (own.isPressed && since > own.heldFor + SAME);
      const isDown = own.isHeld || isHeld;
      const isLetGo = !isDown && (own.isLetGo || held === only.id);
      held = isDown ? only.id : undefined;
      const { gesture } = only;
      const isDone = gesture.kind === 'press' || gesture.kind === 'timed' ? isPressed : own.isDone;
      const early = isPressed && gesture.kind === 'timed' ? own.early ?? gesture.in : undefined;
      return new Map(doings).set(only.id, { ...own, isPressed, isHeld: isDown, isLetGo, isDone, ...(early !== undefined && { early }) });
    },
  };
}
