// For the browser checks: the lock or the flight that opens a friend's cell, played to its end. Mouse's lock fills itself if
// it is left alone, which goes faster here; Bat circles until somebody presses, so he is pressed for as his light is green.
type Page = any;

export const openCell = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    const { minigames } = (window as any).castleChecks;
    const { playing } = minigames;
    if (!playing?.run.snatch) return void (minigames.pace = 8);
    const { tick } = playing;
    playing.tick = (seconds: number, asked: object) => tick.call(playing, seconds, { ...asked, press: playing.run.isGreen });
  });
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 120_000 });
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
};
