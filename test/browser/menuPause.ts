// The cog's menu in a heist, by touch, at the size of a phone (#333):
//   node test/browser/menuPause.ts [folder for pictures, or -]
// While it is open the clock stands and nobody walks; closed, both go on. *Back to the map* and *New castle* ask first
// while a heist is under way, and act at once when none is; and the map's two other ways to play are smaller than the castle's name on it.
// CI does not run it; it needs a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playOut } from '../helpers/playOut.ts';
import { skipChange } from '../helpers/skipChange.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = !process.argv[2] || process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-menu-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4431, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);
const errors: string[] = [];
const phone = async (width: number, height: number) => {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  await pressDeeds(page);
  page.on('pageerror', (error: Error) => errors.push(error.message));
  return page;
};

try {
  const page = await phone(844, 390);
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
  const home = 'http://localhost:4431/castle/?castle=mousehold&heist&tavern=no&seed=9';
  const ready = async () => {
    await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && !document.body.classList.contains('making'), null, limit);
    await skipChange(page);
  };
  // The seconds played, and not what the countdown has left: a minigame that the plan finds only now adds its own time to that.
  const now = () => page.evaluate(() => { const { heist, player } = (window as any).castleChecks; const { x, z } = player(); return { played: heist.clock.elapsed as number, x, z, state: heist.clock.state as string }; }) as Promise<{ played: number; x: number; z: number; state: string }>;
  const isOpen = () => page.evaluate(() => !(document.querySelector('#controls') as HTMLElement).hidden) as Promise<boolean>;
  const cog = async () => { await page.tap('#cog'); assert.ok(await isOpen()); };

  await page.goto(home);
  await ready();
  assert.equal((await now()).state, 'waiting');
  await cog();
  await page.tap('#to-map');
  await page.waitForURL('**/map.html');
  step('before the clock has started there is nothing to lose: *Back to the map* goes at once');

  await page.goto(home);
  await ready();
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
  // The key is held all along: closed, the menu lets both go on.
  await cog();
  await page.waitForTimeout(300);
  const before = await now();
  await page.waitForTimeout(3000);
  assert.deepEqual(await now(), before);
  await picture('menu');
  step(`with the menu open for 3 s the clock stands at ${before.played.toFixed(1)} s played, and nobody walks though a key is held`);

  await page.tap('#to-map');
  const asked = await page.evaluate(() => [...document.querySelectorAll('#to-map, [data-for=to-map], [data-for=to-map] button')].map((one) => { const { width, height } = one.getBoundingClientRect(); return [one.id || one.className || one.textContent, width > 0, height >= 44]; }));
  assert.deepEqual(asked, [['to-map', false, false], ['leave-ask', true, true], ['Stay', true, true], ['Leave the heist', true, true]]);
  await picture('menu-asks');
  await page.waitForTimeout(500);
  assert.ok(page.url().includes('castle=mousehold'));
  await page.tap('[data-for=to-map] >> text=Stay');
  assert.equal(await isOpen(), false);
  await page.waitForFunction((was: number) => (window as any).castleChecks.heist.clock.elapsed > was + 1, before.played, limit);
  await page.keyboard.up('KeyW');
  step('*Back to the map* asks first in a heist; *Stay* closes the menu, and the clock goes on');

  // In the middle of a scene between two beats, too: the first that comes, wherever this castle's heist has it, with each beat before it played.
  for (const end = Date.now() + limit.timeout; ;) {
    const is = await page.evaluate(() => {
      const { heist, minigames, scenes, placePlayer } = (window as any).castleChecks;
      if (scenes.isPlaying) return 'a scene';
      if (minigames.isPlaying) return 'a minigame';
      const at = heist.isCutting ? undefined : heist.endOf(heist.clock.beat);
      if (at) placePlayer(at.x, at.y + 0.02, at.z);
      return 'on the way';
    });
    if (is === 'a scene') break;
    assert.ok(Date.now() < end, 'no scene between two beats ever came');
    if (is === 'a minigame') await playOut(page);
    else await page.waitForTimeout(100);
  }
  await page.evaluate(() => (document.querySelector('#cog') as HTMLElement).click());
  await page.waitForTimeout(300);
  const at = () => page.evaluate(() => { const { part, time, isPlaying } = (window as any).castleChecks.scenes; return { part, time, isPlaying }; }) as Promise<{ part: string; time: number; isPlaying: boolean }>;
  const held = await at();
  assert.ok(held.isPlaying);
  await page.waitForTimeout(3000);
  assert.deepEqual(await at(), held);
  await page.touchscreen.tap(300, 60);
  await page.waitForFunction((was: number) => { const { scenes } = (window as any).castleChecks; return !scenes.isPlaying || scenes.time > was; }, held.time, limit);
  // Whatever it leads to: if that is the offer between two rounds, the heist goes deeper, for the plan is over the cog there.
  do await skipChange(page);
  while (await page.evaluate(() => { const { scenes, heist } = (window as any).castleChecks; if (scenes.isAsking) scenes.answer('deeper'); return scenes.isAsking || scenes.isPlaying || heist.isCutting; }));
  step(`a scene stands still under the menu as well ("${held.part}", ${held.time.toFixed(1)} s in), and then goes on`);

  // Asked, and the menu closed by a press beside it: it has not stayed asked.
  await cog();
  await page.tap('#to-map');
  await page.touchscreen.tap(300, 60);
  assert.equal(await isOpen(), false);
  await cog();
  assert.deepEqual([await page.isVisible('#to-map'), await page.isVisible('[data-for=to-map]')], [true, false]);
  await page.tap('#to-map');
  // A new castle ends the heist as well, and is asked about in the other's place.
  await page.tap('#new-castle');
  assert.deepEqual([await page.isVisible('#to-map'), await page.isVisible('[data-for=to-map]'), await page.isVisible('#new-castle'), await page.isVisible('[data-for=new-castle]')], [true, false, false, true]);
  await picture('menu-asks-new');
  await page.tap('[data-for=new-castle] >> text=Stay');
  const seedNow = () => page.evaluate(() => (window as any).castleChecks.castle()?.plan.seed) as Promise<number | undefined>;
  const seed = await seedNow();
  assert.deepEqual([await isOpen(), (await now()).state], [false, 'running']);
  await cog();
  await page.tap('#new-castle');
  await page.tap('[data-for=new-castle] >> text=Leave the heist');
  await page.waitForFunction((was: number) => ![undefined, was].includes((window as any).castleChecks.castle()?.plan.seed) && (window as any).castleChecks.heist.plan, seed, limit);
  assert.equal(await isOpen(), false);
  const another = await seedNow();
  await ready();
  // The new heist has not begun: another is made at once.
  assert.equal((await now()).state, 'waiting');
  await cog();
  await page.tap('#new-castle');
  assert.equal(await page.isVisible('[data-for=new-castle]'), false);
  await page.waitForFunction((was: number) => ![undefined, was].includes((window as any).castleChecks.castle()?.plan.seed), another, limit);
  step('*New castle* asks in the same way, and makes one at once where no heist is under way');

  await ready();
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
  await page.keyboard.up('KeyW');
  await cog();
  await page.tap('#to-map');
  await page.tap('[data-for=to-map] >> text=Leave the heist');
  await page.waitForURL('**/map.html');
  step('a press beside the menu is *Stay* too, and *Leave the heist* leaves for the map');

  for (const [width, height] of [[844, 390], [390, 844]]) {
    const map = await phone(width, height);
    await map.goto('http://localhost:4431/castle/map.html');
    await map.waitForSelector('#map svg');
    // The page may be turned a quarter: a slip's longer side is its width.
    const sizes = await map.evaluate(() => Object.fromEntries([['castle', 'a.castle'], ['free', '#free span'], ['walk', '#walk span'], ['press', '#free']].map(([name, at]) => { const { width, height } = document.querySelector(at)!.getBoundingClientRect(); return [name, [Math.max(width, height), Math.min(width, height)]]; }))) as Record<string, [number, number]>;
    for (const one of ['free', 'walk']) assert.ok(sizes[one][0] < sizes.castle[0] * 0.75 && sizes[one][1] < sizes.castle[1] / 2, JSON.stringify(sizes));
    assert.ok(sizes.press[1] >= 44, JSON.stringify(sizes));
    if (pictures) await map.screenshot({ path: join(pictures, `map-${width}.jpg`), type: 'jpeg', quality: 85 });
  }
  step('on the map, *Free play* and *Only walk* are smaller than Mousehold, held either way, and still 44 px to press');
  assert.deepEqual(errors, []);
  step('no errors on any page');
} finally {
  await browser.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}
process.exit(0);
