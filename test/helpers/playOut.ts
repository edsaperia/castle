// Plays whichever minigame a heist has begun on somebody's way to its end, well: for the browser checks. The bat's flight in is its own (playGlide.ts).
import { playEvadeOut } from './playEvade.ts';
import { playOverOut } from './playGlide.ts';
import { playShotOut } from './playShot.ts';

interface Page { evaluate<T, A = undefined>(act: (asked: A) => T, asked?: A): Promise<T> }

export async function playOut(page: Page & Parameters<typeof playShotOut>[0] & Parameters<typeof playEvadeOut>[0]): Promise<void> {
  // A barred door, before all, whatever the beat's own minigame is, by Mouse's own or from its barred side: the bar is lifted for as long as the button is held.
  if (await page.evaluate(() => (window as any).castleChecks.minigames.playing?.meterName === 'Bar')) return walkTheWheel(page);
  // Bat over the roofs with his rope, which may be the way in of a scene that is not the heist's first.
  if (await page.evaluate(() => { const { playing } = (window as any).castleChecks.minigames; return playing?.practised !== undefined && playing.over !== undefined; })) return playOverOut(page);
  // One that asks nothing, as a key given from paw to paw (keyScene.ts): it is watched to its end, or until there is something to do.
  const onlyPlays = () => { const { playing } = (window as any).castleChecks.minigames; return playing !== undefined && (window as any).castleChecks.minigames.isPlaying && playing.run === undefined && playing.button === ''; };
  if (await page.evaluate(onlyPlays)) {
    for (let i = 0; i < 1200 && await page.evaluate(onlyPlays); i++) await new Promise((rest) => { setTimeout(rest, 100); });
  }
  // Over by itself, there or before it was looked at here: what the plan has now is the next beat's, which nobody has begun.
  if (!(await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying))) return;
  // Mouse in the dumb waiter, which she is in once the kitchen's lever is thrown: the cheese is nudged along while his paw is out.
  if (await page.evaluate(() => { const { playing } = (window as any).castleChecks.minigames; return playing.run === undefined && playing.others?.[0]?.hasNapkin === true; })) return handTheCheese(page);
  // Mouse at the lock of somebody's cell, which a beat with a game of its own on the way has too: left alone, it fills itself in the end.
  if (await page.evaluate(() => { const { heist, minigames } = (window as any).castleChecks; return heist.plan?.beats[heist.clock.beat]?.friend?.by === 'lock' && (!heist.plan.beats[heist.clock.beat].game?.isRough || /^Fill the lock/.test(minigames.playing.says?.task)) && minigames.playing.run.hitAt === undefined && minigames.playing.run.watch === undefined; })) return;
  // Fox behind the gaoler, for the keys: with nothing done he rolls over in the end, and they are had all the same.
  if (await page.evaluate(() => { const { heist, minigames } = (window as any).castleChecks; return heist.plan?.beats[heist.clock.beat]?.friend?.by === 'paw' && minigames.playing.run.wire !== undefined && Boolean(minigames.pace = 8); })) return keysInTheEnd(page);
  // One of those that are being tried: it waits for the player, so it is left as anybody can who has had enough, by *Leave it*.
  const isRough = await page.evaluate(() => { const { heist } = (window as any).castleChecks; return heist.plan?.beats[heist.clock.beat]?.game?.isRough === true; });
  if (isRough) return leave(page);
  // Dog behind a guard's wheel holds it, and lets go as he pushes.
  if (await page.evaluate(() => { const { heist } = (window as any).castleChecks; return heist.plan?.beats[heist.clock.beat]?.game?.name === 'stopped'; })) return stopTheWheel(page);
  // Dog in the great wheel has only to walk.
  if (await page.evaluate(() => { const { heist } = (window as any).castleChecks; return heist.plan?.beats[heist.clock.beat]?.game?.name === 'wheel'; })) return walkTheWheel(page);
  const isWatched = await page.evaluate(() => (window as any).castleChecks.minigames.playing.run.watch !== undefined);
  await (isWatched ? playEvadeOut(page) : playShotOut(page));
}

/** Holds the button for as long as the guard's paw is out, a picture at a time in the page itself, for a slow machine has few. */
async function handTheCheese(page: any): Promise<void> {
  await page.evaluate(() => {
    const { minigames } = (window as any).castleChecks;
    const own = minigames.playing;
    let isHeld = false;
    const hold = (is: boolean) => { if (is !== isHeld) window.dispatchEvent(new KeyboardEvent(is ? 'keydown' : 'keyup', { code: 'Space', bubbles: true })); isHeld = is; };
    const look = () => {
      const isOver = !minigames.isPlaying || minigames.playing !== own;
      const { act } = own.others[0] ?? {};
      hold(!isOver && act?.clip === 'begs' && (act.at ?? 1) > 0.9);
      if (!isOver) requestAnimationFrame(look);
    };
    look();
  });
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 180_000 });
}

async function keysInTheEnd(page: any): Promise<void> {
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 180_000 });
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
}

async function leave(page: any): Promise<void> {
  const button = '#minigame-actions:not([hidden]) button[data-action="leave it"]';
  await page.waitForSelector(button, { timeout: 120_000 });
  // It goes as it is pressed, so it is pressed where it is and not looked for again.
  const { x, y, width, height } = await page.locator(button).boundingBox();
  await page.mouse.click(x + width / 2, y + height / 2);
}

async function stopTheWheel(page: any): Promise<void> {
  // Pressed too soon, before the game's first picture or just after the cut to it, a button holds nothing: then it is let go and pressed again, as a player does, and each for a picture at least, for the game to see it.
  const nextPicture = async () => {
    const seconds = await page.evaluate(() => (window as any).castleChecks.minigames.playing.seconds);
    await page.waitForFunction((seconds: number) => (window as any).castleChecks.minigames.playing.seconds > seconds, seconds, { timeout: 120_000 });
  };
  for (let i = 0; ; i++) {
    if (i === 40) throw new Error('Dog never has hold of the wheel');
    await nextPicture();
    await page.keyboard.down('Space');
    await nextPicture();
    if (await page.evaluate(() => (window as any).castleChecks.minigames.playing.body.doing?.play === 'pull')) break;
    await page.keyboard.up('Space');
  }
  await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.doing === 'heaves', null, { timeout: 120_000, polling: 100 });
  await page.keyboard.up('Space');
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 120_000 });
}

async function walkTheWheel(page: any): Promise<void> {
  await page.keyboard.down('Space');
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 120_000 });
  await page.keyboard.up('Space');
}
