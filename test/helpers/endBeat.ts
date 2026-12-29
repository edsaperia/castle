// For the browser checks: whoever is played is put where a beat ends, until it is over. A barred door on their way there is
// lifted by hand first (src/heist/mouseDoor.ts, `liftingBar`), and then they go on.
import { playOut } from './playOut.ts';

export async function endBeat(page: any, beat: number): Promise<void> {
  for (let again = 0; again < 6; again++) {
    const isOver = await page.evaluate((beat: number) => {
      const { heist, minigames, placePlayer } = (window as any).castleChecks;
      if (heist.clock.beat > beat || heist.clock.state === 'done') return true;
      const at = heist.endOf(beat);
      // Not while something to press is being pressed (pressDeeds.ts).
      if (!minigames.isPlaying && !heist.isCutting && at && !(window as any).castleChecks.deeds().some(({ deed }: any) => deed.key === 'KeyE')) placePlayer(at.x, at.y + 0.02, at.z, 0);
      return false;
    }, beat);
    if (isOver) return;
    await page.waitForTimeout(2000);
    if (await page.evaluate(() => (window as any).castleChecks.minigames.playing?.meterName === 'Bar')) await playOut(page);
  }
}
