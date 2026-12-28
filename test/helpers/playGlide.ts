// Plays the glide on the page by a script, through the same stick and button as a thumb's: for the browser checks. It steers
// for the middle of each ring as somebody practised would, `wide` of it by a share of its radius.
export const playGlideOut = (page: { evaluate(script: (wide: number) => void, wide: number): Promise<void> }, wide = 0): Promise<void> => page.evaluate((wide) => {
  const { minigames } = (window as any).castleChecks;
  const { playing } = minigames;
  const { run } = playing;
  const tick = playing.tick;
  playing.tick = (seconds: number) => {
    const { glide: { hoops, course }, next, time, s, right, up, speed } = run;
    const hoop = hoops[next];
    const far = Math.max(0.6, (hoop?.s ?? course.length) - s);
    const aim = hoop ? { right: hoop.right + hoop.moves * Math.sin(2 * Math.PI * ((time + far / speed) / hoop.takes + hoop.phase)) + wide * hoop.radius, up: hoop.up } : { right: 0, up: 0 };
    const push = (is: number, to: number, most: number) => Math.max(-1, Math.min(1, Math.atan((to - is) / Math.min(far, 4)) / most));
    tick.call(playing, seconds, { right: push(right, aim.right, 0.85), up: push(up, aim.up, 0.7), press: run.pace < 0.85 && run.flaps > 0, isHeld: false });
  };
}, wide);

/** In a heist: once no cut is playing, the bat's flight in is played to its end, twice as fast, if its first scene has just begun. Says whether it had. */
export async function letBatIn(page: any): Promise<boolean> {
  await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, { timeout: 60_000 });
  if (!await page.evaluate(() => { const { minigames } = (window as any).castleChecks; return minigames.isPlaying && minigames.playing?.run?.glide !== undefined; })) return false;
  await playGlideOut(page);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 2; });
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 120_000 });
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
  return true;
}
