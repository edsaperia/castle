// A player of Dog's ram for the checks: it knocks where it is not shown how hard, winds up to as many spots as there are,
// and lets go. `slow` is how long it takes to see a spot fill, in seconds. It holds on to nothing outside itself, so that
// it can be played in the page too.
interface Page { evaluate<Given>(act: (given: Given) => void, given: Given): Promise<void> }

export function rammer(run: any, slow = 0.1): (seconds: number) => { right: number; up: number; press: boolean; isHeld: boolean } {
  let [held, since] = [false, 0];
  return (seconds: number) => {
    const was = held;
    if (run.wound === undefined) [held, since] = [run.runs === undefined && !run.isDown && !held, 0];
    else if (run.force >= (run.need ?? 1)) held = (since += seconds) < slow;
    return { right: 0, up: 0, press: held && !was, isHeld: held };
  };
}

/** Plays the one under way in the page to its end. */
export const playRamOut = (page: Page): Promise<void> => page.evaluate((source: string) => {
  const { playing } = (window as any).castleChecks.minigames;
  const asks = new Function(`return (${source})`)()(playing.run);
  const tick = playing.tick;
  playing.tick = (seconds: number) => tick.call(playing, seconds, asks(seconds));
}, rammer.toString());
