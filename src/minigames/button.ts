// The one button of every minigame, whatever presses it: a thumb on the picture, the round button, the mouse or Space.
// A press is heeded only once the game can take it; but one that stays down, from before the game or from the picture that
// it opens with, is holding the button from the moment that it can (a player's thumb, or a check's key, held on for nothing
// until it was let go and pressed again). Plain data and a clock.

/** A press just after a flight has landed was meant to end the flight, not to leap: in milliseconds. So is one from before a game counted as held only after so long: a hop into the room is over by then. */
export const SETTLES = 450;

export interface Button {
  /** Something goes down on it. `isTaken`: the game is there and on, and can take it. */
  press(by: string, isTaken: boolean): void;
  /** Let go; whether it was down. */
  letGo(by: string): boolean;
  /** A press, and let go again at once. */
  tap(): void;
  /** All let go: nobody can tell any more what is down. */
  clear(): void;
  /** A game begins: no press from before it counts, and what `isOver` says is let go; what else stays down is held once it has settled. */
  begins(isOver: (by: string) => boolean): void;
  /** The picture that it opened with is over, or a cut: no press counts until that has settled. */
  settles(): void;
  /** What a game is told of it now. The press is told once. */
  take(): { readonly press: boolean; readonly isHeld: boolean };
}

export function createButton(now: () => number = () => performance.now()): Button {
  /** What is down, and whether its press was heeded: then it is held from the start. */
  const down = new Map<string, boolean>();
  let isPressed = false;
  let [heedsFrom, holdsFrom] = [0, 0];
  const isHeeded = () => now() >= heedsFrom;
  return {
    press(by, isTaken) {
      const isOwn = isTaken && isHeeded();
      down.set(by, isOwn);
      if (isOwn) isPressed = true;
    },
    letGo: (by) => down.delete(by),
    tap() { if (isHeeded()) isPressed = true; },
    clear: () => down.clear(),
    begins(isOver) {
      isPressed = false;
      for (const by of [...down.keys()]) if (isOver(by)) down.delete(by); else down.set(by, false);
      holdsFrom = now() + SETTLES;
    },
    settles() { heedsFrom = holdsFrom = now() + SETTLES; },
    take() {
      const press = isPressed;
      isPressed = false;
      return { press, isHeld: press || [...down.values()].some((isOwn) => isOwn || now() >= holdsFrom) };
    },
  };
}
