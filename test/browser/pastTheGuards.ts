// The scene past the guards in the real castle, by itself and in a heist, on `vite preview` of the build, at the size of a
// phone held sideways:
//   node test/browser/pastTheGuards.ts [folder for pictures, or -]
// The left thumb walks it and the right one looks round; whoever walks straight on is held up by the scarf and put back;
// played by the way that was found it ends unseen, with its card. In a heist it begins as the player comes near it, and the
// heist goes on from there with the same beat, its clock on. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playEvadeOut } from '../helpers/playEvade.ts';
import { beginWatch, toWatch } from '../helpers/toWatch.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-past-guards-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4391, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
const open = async (deviceScaleFactor: number) => {
  const own = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  await pressDeeds(own);
  own.on('pageerror', (error: Error) => errors.push(error.message));
  return own;
};
let page = await open(pictures ? 2 : 1);
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const read = <T>(words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words) as Promise<T>;
const until = (words: string, timeout = 30_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words, { timeout });
const isOpen = async () => {
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
};
const animal = () => page.evaluate(() => (window as any).castleChecks.fox().animal) as Promise<string>;

await page.goto('http://localhost:4391/castle/?minigame=evade&round=1&seed=104&time=night');
await isOpen();
await until('minigames.isPlaying');
await page.waitForFunction(() => document.querySelector('#minigame-now')?.classList.contains('shown'));
await picture('guards-1-begun');
const boxes = await Promise.all(['#minigame', '#minigame-now', '#cog', '#crouch', '#move-stick'].map(async (selector) => ({ selector, ...(await page.locator(selector).boundingBox())! })));
boxes.forEach((a, i) => boxes.slice(0, i).forEach((b) => {
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.selector} lies over ${b.selector}`);
}));
assert.equal(await page.locator('#jump').isVisible(), false);
step('it opens by itself, its words clear of the thumbs, with Crouch and without Jump');

const touch = await page.context().newCDPSession(page);
const point = (type: string, touchPoints: { x: number; y: number; id: number }[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
// Neither thumb does anything while they look at the way out.
await until('!minigames.playing.run.isLooking');
const [yaw, x, z] = await read<number[]>('(({ yaw, x, z }) => [yaw, x, z])(minigames.playing.run.player)');
await point('touchStart', [{ x: 600, y: 200, id: 1 }]);
await point('touchMove', [{ x: 680, y: 200, id: 1 }]);
await point('touchEnd', []);
await until(`Math.abs(minigames.playing.run.player.yaw - ${yaw}) > 0.1`);
await point('touchStart', [{ x: 90, y: 300, id: 2 }]);
await point('touchMove', [{ x: 90, y: 270, id: 2 }]);
await until(`Math.hypot(minigames.playing.run.player.x - ${x}, minigames.playing.run.player.z - ${z}) > 0.1`);
await point('touchEnd', []);
step('the left thumb walks and the right one looks round');

const noise = () => page.evaluate(() => {
  const [{ x, y, z }] = (window as any).castleChecks.minigames.playing.run.guards;
  window.dispatchEvent(new CustomEvent('heist-noise', { detail: { at: { x: x + 0.5, y, z }, carries: 6 } }));
});
await until('!minigames.playing.run.isLooking && minigames.playing.run.guards.every(({ state }) => state === "patrolling")');
await noise();
await until('minigames.playing.run.guards.some(({ state }) => state === "searching")');
step('a guard who hears something go over turns to look');

await page.reload();
await isOpen();
await until('minigames.isPlaying');
await playEvadeOut(page, true);
// Time stands still there, for the picture.
await until('minigames.playing.run.heldFor > 0.8 && ((minigames.pace = 0), true)', 120_000);
await page.waitForFunction(() => /Got you/.test(document.querySelector('#minigame-now')!.textContent!));
await page.waitForTimeout(1500);
await picture('guards-2-by-the-scarf');
await read('(minigames.pace = 1)');
await until('minigames.playing.run.heldFor === undefined');
assert.equal(await read('minigames.isPlaying'), true);
step('whoever walks straight on is held up by the scarf, put back, and goes on');

await page.reload();
await isOpen();
await until('minigames.isPlaying');
await playEvadeOut(page);
await until('minigames.playing.run.result', 120_000);
assert.equal(await read('minigames.playing.run.timesCaught'), 0);
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('guards-3-past');
assert.match((await page.textContent('#minigame-card'))!, /nobody saw a thing.*in the plan.*Again.*Round 2.*Another room/s);
step(`it is got past unseen: "${(await page.textContent('#minigame-card'))!.slice(0, 70)}…"`);

// In a heist, drawn small, for it is long and a page drawn slowly walks slowly: each beat before it is done by standing where it ends.
await page.close();
page = await open(1);
await page.goto('http://localhost:4391/castle/?heist&tavern=no&seed=104&time=night&season=summer&weather=clear&slack=6000');
await isOpen();
const own = await toWatch(page);
assert.ok(own > 0);
assert.equal(await animal(), await read(`heist.plan.beats[${own}].who`));
assert.equal(await read('minigames.isPlaying'), false);
const before = await read<number>('heist.clock.elapsed');
await beginWatch(page);
assert.equal(await page.locator('#heist').isVisible(), false);
await playEvadeOut(page);
await page.waitForTimeout(4000);
await picture('guards-4-in-the-heist');
await until('!minigames.isPlaying', 120_000);
const [took, isRound] = await read<[number, boolean]>('[minigames.playing.result.seconds, minigames.playing.run.wentRound]');
assert.equal(isRound, false);
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#heist')!.hidden);
assert.equal(await read<number>('heist.clock.beat'), own);
assert.ok(await read<number>('heist.clock.elapsed') >= before + took);
step(`in a heist the ${await animal()} has it, in beat ${own + 1}, and goes on, ${took.toFixed(0)} s on: "${await read('heist.stage')}"`);

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));
