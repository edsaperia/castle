// For the browser checks: a heist in the castle's page, taken on to the first scene past the guards that is in its plan, each
// beat before it done by standing where it ends; and there, up to where the scene begins.
import { openCell } from './openCell.ts';
import { letBatIn } from './playGlide.ts';
import { playOut } from './playOut.ts';

type Page = any;

const read = (page: Page, words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words);
const until = (page: Page, words: string, timeout = 30_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words, { timeout });

/** Gives the beat's number. */
export async function toWatch(page: Page): Promise<number> {
  await until(page, 'heist.plan?.beats.some(({ game }) => game?.watch)', 120_000);
  const own: number = await read(page, 'heist.plan.beats.findIndex(({ game }) => game?.watch)');
  for (let i = 0; i < 60 && await read(page, 'heist.clock.beat') < own; i++) {
    // The offer waits on the plan until it is answered.
    await page.waitForFunction(() => { const { scenes, heist } = (window as any).castleChecks; if (scenes.isAsking) scenes.answer('deeper'); return !heist.isCutting; }, null, { timeout: 90_000, polling: 200 });
    await letBatIn(page);
    // A friend's cell on the way.
    if (await read(page, 'minigames.isPlaying && heist.plan.beats[heist.clock.beat].friend !== undefined && (minigames.playing.run.snatch !== undefined || minigames.playing.run.homes !== undefined)')) await openCell(page);
    if (await read(page, 'minigames.isPlaying && minigames.playing.who !== "bat"')) {
      await playOut(page);
      await until(page, '!minigames.isPlaying', 120_000);
    }
    if (!await read(page, 'heist.isCutting')) {
      await page.evaluate(() => {
        const { heist, minigames, placePlayer, castle } = (window as any).castleChecks;
        const { friend } = heist.plan.beats[heist.clock.beat] ?? {};
        const door = friend && friend.by !== 'keys' && friend.by !== 'paw' && castle().dungeon.cells[friend.cell].door;
        const at = door ? { x: door.x - Math.sin(door.yaw) * 0.6, y: door.y, z: door.z - Math.cos(door.yaw) * 0.6 } : heist.endOf(heist.clock.beat);
        // Not while something to press is being pressed (pressDeeds.ts).
        if (!minigames.isPlaying && at && !(window as any).castleChecks.deeds().some(({ deed }: any) => deed.key === 'KeyE')) placePlayer(at.x, at.y + 0.02, at.z, 0);
      });
    }
    // Long enough to land and be cut away from: a cut waits until they stand.
    await page.waitForTimeout(2000);
  }
  // The offer before it waits on the plan until it is answered.
  await page.waitForFunction((own: number) => {
    const { heist, scenes } = (window as any).castleChecks;
    if (scenes.isAsking) scenes.answer('deeper');
    return heist.clock.beat === own && !heist.isCutting;
  }, own, { timeout: 60_000, polling: 200 });
  await letBatIn(page);
  return own;
}

export async function beginWatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { heist, placePlayer } = (window as any).castleChecks;
    const { start } = heist.plan.beats[heist.clock.beat].game.watch;
    placePlayer(start.x, start.y + 0.02, start.z, 0);
  });
  await until(page, 'minigames.isPlaying');
}
