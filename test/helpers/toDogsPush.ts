// For the browser checks and playtests: from a heist under way to the beginning of Dog's push on the castle's own cells,
// playing every beat before Dog's, and its minigames, by script; then Dog in at the cell she comes on to the board by.
import { playGlideOut } from './playGlide.ts';
import { playOut } from './playOut.ts';
import { playBeat, skipChange } from './skipChange.ts';

export async function toDogsPush(page: any): Promise<{ dogBeat: number; forBeat: number }> {
  const read = <T>(words: string): Promise<T> => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words);
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.beats.some((beat: any) => beat.game?.work), null, { timeout: 300_000 });
  const { dogBeat, forBeat } = await read<{ dogBeat: number; forBeat: number }>('heist.plan.beats.find((beat) => beat.game?.work).game.work');
  for (let i = 0; i < dogBeat; i++) {
    for (const end = Date.now() + 300_000; Date.now() < end;) {
      await skipChange(page);
      const { beat, state } = await read<{ beat: number; state: string }>('({ beat: heist.clock.beat, state: heist.clock.state })');
      if (beat > i || state === 'done') break;
      if (await playBeat(page, i) !== 'minigame') continue;
      // Dog's push, begun where one beat ends and Dog's begins: it is there.
      if (await read('minigames.playing.run?.board !== undefined')) return { dogBeat, forBeat };
      if (await read('minigames.playing.run?.glide !== undefined')) await playGlideOut(page);
      else await playOut(page);
      await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 2; });
      await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 300_000 });
      await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
    }
  }
  await page.waitForFunction((dogBeat: number) => {
    const { scenes, heist, minigames, placePlayer } = (window as any).castleChecks;
    if (minigames.isPlaying) return true;
    if (scenes.isPlaying) return void scenes.skip();
    if (heist.isCutting || heist.clock.beat !== dogBeat) return undefined;
    const { board, entry } = heist.plan.beats[dogBeat].game.work;
    const { x, y, z } = board.cells[entry];
    placePlayer(x, y + 0.02, z, 0);
    return undefined;
  }, dogBeat, { timeout: 120_000, polling: 300 });
  return { dogBeat, forBeat };
}
