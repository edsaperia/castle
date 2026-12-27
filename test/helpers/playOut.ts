// Plays whichever minigame a heist has begun on somebody's way to its end, well: for the browser checks. The bat's flight in is its own (playGlide.ts).
import { playEvadeOut } from './playEvade.ts';
import { playShotOut } from './playShot.ts';

interface Page { evaluate<T, A = undefined>(act: (asked: A) => T, asked?: A): Promise<T> }

export async function playOut(page: Page & Parameters<typeof playShotOut>[0] & Parameters<typeof playEvadeOut>[0]): Promise<void> {
  const isWatched = await page.evaluate(() => (window as any).castleChecks.minigames.playing.run.watch !== undefined);
  await (isWatched ? playEvadeOut(page) : playShotOut(page));
}
