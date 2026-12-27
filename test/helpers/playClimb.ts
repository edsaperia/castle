// Plays the climb that is under way in the castle's page to its end, well, through what the stick and the button ask for:
// along the way up, waiting for the guard. For the browser checks.
interface Page { evaluate(act: () => void): Promise<void> }

export const playClimbOut = (page: Page): Promise<void> => page.evaluate(() => {
  const { minigames } = (window as any).castleChecks;
  const { playing } = minigames;
  const { run } = playing;
  const { holds } = run.climb;
  const way = holds.map((_: unknown, i: number) => i).filter((i: number) => holds[i].isOnWay);
  const tick = playing.tick;
  let pressed = -1;
  const act = (seconds: number) => {
    const { doing } = run;
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    if (doing.kind === 'swings') asked.press = run.aim?.hold === way[way.indexOf(doing.beam) + 1];
    else if (doing.kind === 'holds') {
      const next = holds[way[way.indexOf(doing.hold) + 1] ?? 0];
      const [du, dv] = [next.u - run.spot.u, next.v - run.spot.v];
      const far = Math.hypot(du, dv);
      const isWatched = run.guard && Math.abs(run.guard.u - run.spot.u) < 1.7;
      Object.assign(asked, { right: du / far, up: dv / far, press: !isWatched && run.time - doing.since > 0.3 && run.time - pressed > 0.4 });
      if (asked.press) pressed = run.time;
    }
    tick.call(playing, seconds, asked);
  };
  // It looks thirty times a second, however long a slow machine takes over a picture: with one press a second nobody gets up.
  playing.tick = (seconds: number) => {
    const looks = Math.max(1, Math.ceil(seconds * 30));
    for (let i = 0; i < looks; i++) act(seconds / looks);
  };
});
