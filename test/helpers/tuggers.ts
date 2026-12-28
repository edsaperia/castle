// A player of Dog's tug for the checks: it digs in as he shows that he is about to pull, holds through it, heaves as he
// rests, and lets go as he pulls with all he has. `slow` is how long it takes to see what he does, in seconds. It holds on
// to nothing outside itself, so that it can be played in the page too.
interface Page { evaluate<Given>(act: (given: Given) => void, given: Given): Promise<void> }

export function tugger(run: any, slow = 0.25): (seconds: number) => { right: number; up: number; press: boolean; isHeld: boolean } {
  const seen: { at: number; phase: string }[] = [];
  let held = false;
  return () => {
    seen.push({ at: run.time, phase: run.phase });
    while (seen.length > 1 && seen[1].at <= run.time - slow) seen.shift();
    const { phase } = seen[0];
    const was = held;
    if (phase === 'heaves all') held = false;
    else if (phase === 'tells' || phase === 'pulls' || phase === 'rages') held = !run.isDown;
    // As he rests: a heave, and dug in again a little after, to be wound up by the next.
    else if (phase === 'rests') held = !run.isDown && !(run.charge > 0.75);
    return { right: 0, up: 0, press: held && !was, isHeld: held };
  };
}

/** Plays the one under way in the page to its end. */
export const playTugOut = (page: Page): Promise<void> => page.evaluate((source: string) => {
  const { playing } = (window as any).castleChecks.minigames;
  const asks = new Function(`return (${source})`)()(playing.run);
  const tick = playing.tick;
  playing.tick = (seconds: number) => tick.call(playing, seconds, asks(seconds));
}, tugger.toString());
