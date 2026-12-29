// The way into a heist for a minigame that is being tried, on `vite preview` of the build, at the size of a phone:
//   node test/browser/tried.ts [name, or shot] [seed, or 3] [folder for a picture, or -]
// `?heist&try=<name>` is without the table, begins at the beat that has it, just before its room, and it begins as the
// player walks in. A rough one that goes wrong is over and the heist goes on; one that is stuck can be left after half a
// minute, by its own small button. A castle with no place for it sends the page on to another, which fails at once and
// names that castle (helpers/sentOn.ts). GitHub runs it (docs/CHECKS.md).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { pressDeeds } from '../helpers/pressDeeds.ts';
import { untilBegunHere } from '../helpers/sentOn.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [name = 'shot', seed = '3', pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-tried-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4398, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;

// A door that is only shut may be on the way: it is opened as a player opens it.
await pressDeeds(page);
await page.goto(`http://localhost:4398/castle/?heist&try=${name}&seed=${seed}&time=night&weather=clear`);
// Castle `seed` has the game, or this fails at once, naming the castle the page was sent on to.
await untilBegunHere(page, limit.timeout);
assert.equal(await page.locator('#tavern').count(), 0);
const beat = await checks<{ who: string; game?: { name: string; room: string } }>('(({ who, game }) => ({ who, game }))(checks.heist.plan.beats[checks.heist.clock.beat])');
assert.equal(beat.game?.name, name);
assert.equal(await checks('checks.fox().animal'), beat.who);
assert.notEqual(await checks('checks.heist.room'), beat.game!.room);
step(`the heist begins without its table, as the ${beat.who}, just before the ${beat.game!.room} that has the ${name}`);
// They walk all the way, along the plan's way and only turned by the check: there may be a stair with a turn before the room.
await page.evaluate(() => {
  const { heist, player, face } = (window as any).castleChecks;
  const { x, y, height } = heist.graph;
  const { path } = heist.plan.beats[heist.clock.beat].route as { path: number[] };
  const far = (id: number) => { const at = player(); return Math.hypot(x[id] - at.x, -y[id] - at.z); };
  // A long way can come by one place twice: they are put down the last time that it does, before the room. Under it or over it, down a stair, is another place.
  const isHere = (id: number) => Math.abs(height[id] - player().y) < 0.5;
  const into = path.findIndex((id) => heist.graph.room[id] === heist.plan.beats[heist.clock.beat].game.room);
  let next = path.reduce((best, id, i) => (i <= into && isHere(id) && far(id) <= far(path[best]) + 0.01 ? i : best), 0);
  (window as any).steering = setInterval(() => {
    while (next < path.length - 1 && far(path[next]) < 0.3) next++;
    const at = player();
    face(Math.atan2(-(x[path[next]] - at.x), y[path[next]] + at.z));
  }, 50);
});
await page.keyboard.down('KeyW');
await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, { timeout: 40_000 });
await page.keyboard.up('KeyW');
await page.evaluate(() => clearInterval((window as any).steering));
if (pictures !== '-') await page.screenshot({ path: join(pictures, `tried-${name}.jpg`), type: 'jpeg', quality: 82 });
step('it begins as they walk in');

/** Begins a rough one in the heist's own page, and keeps what it is told at its end. */
const begins = () => page.evaluate(() => {
  const { minigames } = (window as any).castleChecks;
  (window as any).told = undefined;
  return minigames.begin('shot', 1, 6, (result: unknown, ends: unknown) => { (window as any).told = { result, ends }; }, undefined, { isRough: true });
});
assert.equal(await begins(), true);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.seconds > 0.3, null, limit);
await page.evaluate(() => { (window as any).castleChecks.minigames.playing.tick = () => { throw new Error('rough'); }; });
await page.waitForFunction(() => (window as any).told !== undefined && !(window as any).castleChecks.minigames.isPlaying, null, limit);
assert.equal(await page.evaluate(() => (window as any).told.result.noises), 0);
step('a rough one that goes wrong is over, and tells the heist so');

assert.equal(await begins(), true);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.seconds > 0.3, null, limit);
assert.equal(await page.locator('#minigame-actions button[data-action="leave it"]').count(), 0);
// Stuck: by itself, the shot is over at three times its par, which can be the very moment that the button comes.
await page.evaluate(() => { (window as any).castleChecks.minigames.playing.tick = () => {}; });
await page.waitForSelector('#minigame-actions:not([hidden]) button[data-action="leave it"]', limit);
// It goes as it is touched, so it is touched where it is and not looked for again.
const box = (await page.locator('#minigame-actions button[data-action="leave it"]').boundingBox())!;
const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
assert.equal(await page.evaluate(({ x, y }: { x: number; y: number }) => (document.elementFromPoint(x, y) as HTMLElement)?.dataset.action, at), 'leave it');
if (pictures !== '-') await page.screenshot({ path: join(pictures, 'tried-leave-it.jpg'), type: 'jpeg', quality: 82 });
await page.touchscreen.tap(at.x, at.y);
await page.waitForFunction(() => (window as any).told !== undefined && !(window as any).castleChecks.minigames.isPlaying, null, limit);
const { result, ends } = await page.evaluate(() => (window as any).told);
assert.ok(result.seconds >= 30 && result.grade === 'badly');
const stands = (await page.getAttribute('#view', 'data-player'))!.split(' ').map(Number);
assert.ok(Math.hypot(stands[0] - ends.x, stands[2] - ends.z) < 0.5, `${stands} is not at ${JSON.stringify(ends)}`);
step(`one can be left after half a minute: "${result.seconds.toFixed(0)} s", and the player walks on`);
assert.equal(await begins(), true);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.seconds > 0.3, null, limit);
await page.evaluate(() => { (window as any).castleChecks.minigames.playing.tick = () => {}; });
await page.waitForSelector('#minigame-actions:not([hidden]) button[data-action="leave it"]', limit);
await page.keyboard.press('KeyL');
await page.waitForFunction(() => (window as any).told !== undefined && !(window as any).castleChecks.minigames.isPlaying, null, limit);
step('and by its key, on a computer');
assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await server.close();
process.exit(0);
