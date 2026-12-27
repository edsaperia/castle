// A rider of Dog's tray for the checks: it looks a little ahead, leans into the bends, keeps clear of the barrels and goes
// for the jars, all through what the stick and the button ask for. It holds on to nothing outside itself, so that it can
// be played in the page too. `digs` says whether it winds up on the bends.
interface Page { evaluate<Given>(act: (given: Given) => void, given: Given): Promise<void> }

export function sledger(run: any, digs = true): () => { right: number; up: number; press: boolean; isHeld: boolean } {
  const { course, things } = run;
  const STEP = course.length / (course.points.length - 1);
  const point = (s: number) => course.points[Math.max(0, Math.min(course.points.length - 1, Math.round(s / STEP)))];
  return () => {
    const nothing = { right: 0, up: 0, press: false, isHeld: false };
    if (run.endedAt !== undefined) return nothing;
    if (!run.isOff) return { ...nothing, press: run.wound === undefined, isHeld: run.force < 3 };
    const { s, u, pace, aside, charge } = run;
    let goal = 0;
    const next = things.filter((one: any, i: number) => one.s > s - 0.1 && one.s < s + 0.3 + pace * (one.kind === 'jar' ? 0.7 : 1.05) && !run.smashed.has(i));
    const jar = next.find((one: any) => one.kind === 'jar');
    if (jar) goal = jar.u;
    const barrels = next.find((one: any) => one.kind === 'barrels');
    if (barrels) { const { left, right } = point(barrels.s); goal = barrels.u > 0 ? Math.max(-left, barrels.u - 0.5) : Math.min(right, barrels.u + 0.5); }
    const soon = point(s + pace * 0.12);
    // What the bend throws her out by, held against; and towards where she is to be.
    const holds = (soon.bend * pace * pace * 0.2) / 5.5;
    const right = Math.max(-1, Math.min(1, holds + (goal - u) * 3 - aside * 0.45));
    const isBend = Math.abs(point(s + pace * 0.1).bend) > 0.5;
    return { ...nothing, right, isHeld: digs && isBend && charge < 1 };
  };
}

/** Rides the one under way in the page to its end. */
export const playTrayOut = (page: Page): Promise<void> => page.evaluate((source: string) => {
  const { playing } = (window as any).castleChecks.minigames;
  const asks = new Function(`return (${source})`)()(playing.run);
  const tick = playing.tick;
  playing.tick = (seconds: number) => tick.call(playing, seconds, asks());
}, sledger.toString());
