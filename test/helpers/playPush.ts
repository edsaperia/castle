// Plays Dog's push that is under way in the castle's page to its end, by its best solution, through what the stick and the
// button ask for: for the browser checks. To pull, it points the stick at the crate and taps, then backs away.
interface Page { evaluate(act: () => void): Promise<void> }

export const playPushOut = (page: Page): Promise<void> => page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  const STICK = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  let steps: { way: number; holding: boolean }[] = run.solution();
  let at = 0;
  playing.tick = (seconds: number) => {
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    const next = steps[at];
    if (next && !run.moving && run.result === undefined) {
      const [right, up] = STICK[next.way];
      if (next.holding && !run.holding) Object.assign(asked, { right: -right, up: -up, press: true, isHeld: true });
      else if (!next.holding && run.holding) Object.assign(asked, { press: true, isHeld: true });
      else {
        Object.assign(asked, { right, up });
        at++;
      }
    }
    tick.call(playing, seconds, asked);
    // A step that was blocked after all: the way is found again from where the dog is.
    if (!run.moving && at > 0 && steps[at - 1] && run.happenings.at(-1)?.kind === 'blocked') [steps, at] = [run.solution(), 0];
  };
});
