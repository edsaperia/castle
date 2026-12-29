// What Fox tells of each scene before it is played (docs/heist/telling.md), as a player has it: a campaign castle's heist from
// scene to scene in a real Chromium, the walks left out, with each phrase as it comes on the screen, and a picture of it.
//   node test/browser/telling.ts [folder for pictures, or -] [castle] [seed] [scenes]
// Each change tells all of the next scene, phrase by phrase, in order and long enough to be read, and the plan stays till the
// last; a press goes on to the next. It needs a global Playwright, as `offline.ts`.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playOut } from '../helpers/playOut.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder = '-', castle = 'mousehold', seed = '5', most = '4'] = process.argv.slice(2);
const pictures = folder === '-' ? undefined : folder;
if (pictures) mkdirSync(pictures, { recursive: true });
const port = 4300 + (castle.length * 7 + Number(seed)) % 80;
const outDir = mkdtempSync(join(tmpdir(), 'castle-telling-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => { errors.push(error.message); console.log(error.stack); });
await pressDeeds(page);
await page.goto(`http://localhost:${port}/castle/?heist&castle=${castle}&seed=${seed}&tavern=no&slack=900`);
await page.waitForFunction(() => (window as any).castleChecks?.heist.plan?.beats.length, null, { timeout: 180_000 });
await page.waitForFunction(() => !(window as any).castleChecks.heist.isPlacing, null, { timeout: 60_000 });
await page.waitForTimeout(2000);
// The minigames are left out of the plan as it is played, but not of what is told of it.
await page.evaluate(() => {
  const own = window as any;
  own.said = [];
  addEventListener('heist-says', (event) => { const { words } = (event as CustomEvent).detail; if (words) own.said.push({ words, at: performance.now(), isPlan: own.castleChecks.scenes.part === 'plan' }); });
});
const now = () => page.evaluate(() => {
  const { heist, scenes, minigames } = (window as any).castleChecks;
  return { beat: heist.clock.beat, state: heist.clock.state, part: scenes.part, isAsking: scenes.isAsking, isPlaying: scenes.isPlaying, isGame: minigames.isPlaying, said: (window as any).said };
});
let [shown, scenes, last] = [0, 0, -1];
for (const until = Date.now() + 240_000; scenes <= Number(most) && Date.now() < until;) {
  const state = await now();
  if (state.said.length > shown) {
    const { words, isPlan } = state.said[shown];
    shown++;
    console.log(`${isPlan ? 'plan' : '    '} ${words}`);
    if (pictures && isPlan) { await page.waitForTimeout(700); await page.screenshot({ path: join(pictures, `${castle}-${String(shown).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 85 }); }
    continue;
  }
  if (state.state === 'done') break;
  // Where the game is learnt a thing taken is held in sight until a press.
  if (await page.evaluate(() => document.querySelector('#heist-skip:not([hidden])')?.textContent === 'Press to go on')) await page.touchscreen.tap(420, 120);
  if (state.isAsking) await page.evaluate(() => (window as any).castleChecks.scenes.answer('deeper'));
  else if (state.isGame) await playOut(page);
  else if (!state.isPlaying) {
    if (state.beat !== last) { scenes++; last = state.beat; console.log(`-- beat ${last}`); if (scenes > Number(most)) break; await page.waitForTimeout(400); }
    await page.evaluate((i: number) => { const { heist, placePlayer, player } = (window as any).castleChecks;
      const beat = heist.plan.beats[i];
      // Told of already: what is played on the way is left out, and a cell is opened with the keys.
      [beat.game, beat.onStairs, beat.dinner] = [undefined, undefined, undefined];
      if (beat.friend) beat.friend.by = 'keys';
      const to = heist.clock.beat === i && heist.endOf(i);
      // Once there, they are left to turn to what is to be pressed (pressDeeds.ts).
      const at = player();
      if (to && Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z) > 0.6) placePlayer(to.x, to.y + 0.02, to.z);
    }, state.beat);
  }
  await page.waitForTimeout(150);
}
const said: { words: string; at: number; isPlan: boolean }[] = (await now()).said;
const plan = said.filter(({ isPlan }) => isPlan);
assert(plan.length > 3, 'hardly anything is told');
plan.slice(1).forEach((one, i) => { const [before, seconds] = [plan[i], (one.at - plan[i].at) / 1000]; if (said.indexOf(one) === said.indexOf(before) + 1) assert(seconds > 0.6, `“${before.words}” is gone after ${seconds.toFixed(1)} s`); });
assert.deepEqual(errors, []);
console.log(`ok  ${plan.length} phrases over the plan of ${castle} ${seed}`);
await browser.close();
await server.httpServer.close();
rmSync(outDir, { recursive: true });
process.exit(0);
