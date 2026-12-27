// Plays Dog's barge that is under way in the castle's page to its end, by its best solution, through what the stick and the
// button ask for: for the browser checks. Each charge is wound up until she has the force it takes, and let go.
interface Page { evaluate(act: () => void): Promise<void> }

export const playBargeOut = (page: Page): Promise<void> => page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  const STICK = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  let next: { way: number; force: number } | undefined;
  /** When she last came to a stop, or was let go: she stands a moment between charges, as a thumb would. */
  let since = 0;
  playing.tick = (seconds: number) => {
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    if (run.charging || run.burstAt !== undefined) [next, since] = [undefined, 0];
    else if ((since += seconds) > 0.5) {
      next ??= run.solution()[0];
      const [right, up] = STICK[next!.way];
      Object.assign(asked, { right, up, isHeld: run.wound === undefined || run.force < next!.force });
    }
    tick.call(playing, seconds, asked);
  };
});
