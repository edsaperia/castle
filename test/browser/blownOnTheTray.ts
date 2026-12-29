// The plan blown while Dog is on her tray (docs/HEIST.md, *Rounds*; docs/TRAY.md), in a real Chromium:
//   node test/browser/blownOnTheTray.ts [folder for pictures]
// On her way down she rides on to the end, with the word and the bell over it, and is out as she gets off, however long that
// is; and one who has not set off yet has as long as anybody. GitHub runs it (docs/CHECKS.md). It needs a global Playwright, as `offline.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { untilBegunHere } from '../helpers/sentOn.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const limit = { timeout: 180_000 };
const outDir = mkdtempSync(join(tmpdir(), 'castle-blown-tray-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4407, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const isOff of [true, false]) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' });
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  const picture = async (what: string) => { if (process.argv[2]) await page.screenshot({ path: join(process.argv[2], `tray-${what}.jpg`), type: 'jpeg', quality: 85 }); };
  const now = () => page.evaluate(() => {
    const { heist, minigames, scenes } = (window as any).castleChecks;
    return { state: heist.clock.state, scramble: heist.scramble, isRiding: minigames.isPlaying, isOff: minigames.playing?.run?.isOff, at: minigames.playing?.run?.s, part: scenes.part, word: document.querySelector('#heist-blown')!.textContent };
  }) as Promise<{ state: string; scramble?: number; isRiding: boolean; isOff?: boolean; at?: number; part?: string; word: string }>;
  await page.goto('http://localhost:4407/castle/?heist&try=tray&seed=3');
  // Castle 3 has the waiter's dinner, or this fails at once, naming the castle the page was sent on to (helpers/sentOn.ts).
  await untilBegunHere(page, limit.timeout);
  await page.waitForFunction(() => (window as any).castleChecks?.minigames.playing?.run?.course, null, limit);
  if (isOff) {
    // Wound up, and off.
    await page.evaluate(() => {
      const { playing } = (window as any).castleChecks.minigames;
      const { tick } = playing;
      playing.tick = (seconds: number, asked: object) => tick.call(playing, seconds, { ...asked, right: 0, press: false, isHeld: !playing.run.isOff && (playing.run.wound ?? 0) < 1.2 });
    });
    await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.run.s > 4, null, limit);
  }
  // It is counted, too, how often the bell is struck.
  await page.evaluate(() => {
    const { heist } = (window as any).castleChecks;
    const { advance } = heist;
    (window as any).tolls = 0;
    heist.advance = (...asked: unknown[]) => { advance.apply(heist, asked); if (heist.tolls) (window as any).tolls++; };
    heist.advance(heist.left + 0.01, heist.player);
  });
  const began = Date.now();
  await page.waitForFunction(() => document.querySelector('#heist-blown')!.textContent === 'Blown!', null, { timeout: 10_000 });
  await picture(isOff ? 'blown' : 'blown-at-the-top');
  const blown = await now();
  assert.deepEqual([blown.state, blown.isRiding, blown.isOff], ['running', true, isOff]);
  if (isOff) {
    // The word goes after 1.8 s of the page's own time, however far she has come by then; and she is still riding.
    await page.waitForFunction(() => document.querySelector('#heist-blown')!.textContent === '', null, limit);
    const on = await now();
    assert.ok(on.isRiding, 'the word is gone again as she rides');
    assert.ok(on.at! > blown.at! + 2, `she rode on under it: from ${blown.at} to ${on.at}`);
    // The rest of it, quicker.
    await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 2; });
  }
  let furthest = 0;
  for (;;) {
    const one = await now();
    furthest = Math.max(furthest, one.at ?? 0);
    if (one.state === 'done') break;
    assert.ok(Date.now() - began < 170_000, `never over: ${JSON.stringify(one)}`);
    await page.waitForTimeout(200);
  }
  const over = await now();
  assert.equal(over.isRiding, false);
  const tolls = await page.evaluate(() => (window as any).tolls) as number;
  // Riding, the bell goes on until she is off, every 1.6 s of a ride of many seconds. On foot it is the 3 s scramble, and
  // the bell is struck at its first moment and 1.6 s on: twice (#161).
  const least = isOff ? 5 : 2;
  assert.ok(tolls >= least, `the bell was struck ${tolls} times, and ${least} at least`);
  await page.waitForFunction(() => (window as any).castleChecks.scenes.part === 'stopped', null, limit);
  assert.deepEqual(errors, []);
  if (isOff) {
    const length = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.at(-1).game.laid.course.length) as number;
    assert.ok(furthest > length - 3, `she came to the end of it: ${furthest} of ${length}`);
  }
  console.log(`ok  ${isOff ? `blown as she rides, she goes on to the end of it, ${Math.round(furthest * 2)} m down, and is out` : 'blown before she has set off, she is out all the same'}; the bell was struck ${tolls} times`);
  await page.close();
}
await browser.close();
await server.close();
rmSync(outDir, { recursive: true, force: true });
