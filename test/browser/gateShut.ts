// The gate found shut in a whole heist (docs/MACHINES.md), on `vite preview` of the build, at the size of a phone held sideways:
// the campaign's Houndsmoor, from the tavern's table to the guard in his great wheel, and Dog behind it.
//   node test/browser/gateShut.ts [folder for pictures, or -] [seed]
// The bridge is down in the first round, and up once they have gone deeper; Dog's beat begins the wheel that stopped; let go as he pushes, the bridge is down and
// stays so. Other minigames are left out. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playClimbOut } from '../helpers/playClimb.ts';
import { playGlideOut } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { skipTalk } from '../helpers/skipTalk.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const seed = Number(process.argv[3] ?? 3);
const outDir = mkdtempSync(join(tmpdir(), 'castle-gate-shut-'));
const step = (text: string) => console.log(`ok  ${text}`);

process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4403, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await pressDeeds(page);
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `gate-${name}.jpg`), type: 'jpeg', quality: 82 }); };
  const read = <T>(words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', 'opening', 'castle', `return ${words}`)(...['heist', 'minigames', 'opening', 'castle'].map((name) => (window as any).castleChecks[name])), words) as Promise<T>;
  const until = (words: string, timeout = 120_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', 'opening', `return ${words}`)(...['heist', 'minigames', 'opening'].map((name) => (window as any).castleChecks?.[name])), words, { timeout, polling: 200 });
  /** Whether nobody can go through the gate: by the level, as the player meets it. */
  const isShut = () => read<boolean>(`(() => { const { x, y, z } = castle().dressed.machines[0].parts.find(({ id }) => id === 'portcullis').at; return castle().level.nearest(x, z, y + 0.1, y + 0.5, 0.15) !== undefined; })()`);

  await page.goto(`http://localhost:4403/heist/?castle=houndsmoor&seed=${seed}`);
  await until('heist?.plan', 300_000);
  await page.evaluate(() => {
    const { minigames } = (window as any).castleChecks;
    const begin = minigames.begin.bind(minigames);
    minigames.begin = (...asked: unknown[]) => (asked[0] === 'stopped' || asked[5] === undefined ? begin(...asked) : false);
  });
  await page.waitForTimeout(1500);
  await page.tap('.tavern-go');
  await skipTalk(page);
  await until(`['air', 'wall', 'over'].includes(opening.stage)`);
  if (await read(`opening.stage === 'air'`)) await page.touchscreen.tap(600, 200);
  await until(`['wall', 'over'].includes(opening.stage)`);
  if (await read(`opening.stage === 'wall'`)) await playClimbOut(page);
  await until(`opening.stage === 'over'`);
  await skipChange(page);
  await page.keyboard.down('KeyW');
  await until(`heist.clock.state === 'running'`);
  await page.keyboard.up('KeyW');
  await until(`heist.plan?.beats.some(({ game }) => game?.name === 'stopped')`, 300_000);
  const beat = await read<number>(`heist.plan.beats.findIndex(({ game }) => game?.name === 'stopped')`);
  assert.equal(await read(`heist.plan.beats[${beat}].who`), 'dachshund');
  assert.equal(await isShut(), false);
  step(`in the castle, whose gate is open; the great wheel is Dog's beat ${beat}`);

  /** Dog let out: her door walked up to, after the keys if they are what it takes; the lock fills itself in the end, and the ring is caught as it lights up. */
  const spring = () => page.waitForFunction(() => {
    const { castle, heist, minigames, scenes, placePlayer } = (window as any).castleChecks;
    const { dungeon } = castle();
    const { friend, kind } = heist.plan.beats[heist.clock.beat];
    if (kind !== 'spring') return true;
    if (scenes.isPlaying) return void scenes.skip();
    if (minigames.isPlaying) {
      minigames.pace = friend.by === 'lock' ? 6 : 1;
      if (minigames.playing?.run?.isGreen) dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
      return undefined;
    }
    minigames.pace = 1;
    const before = ({ x, z, yaw }: any, far: number) => placePlayer(x - Math.sin(yaw) * far, heist.endOf(heist.clock.beat).y + 0.02, z - Math.cos(yaw) * far, yaw + Math.PI);
    if (friend.by === 'keys' && !dungeon.keys.isTaken) before(dungeon.keys, 0.4);
    else before(dungeon.cells[friend.cell].door, 0.6);
    return undefined;
  }, null, { timeout: 180_000, polling: 300 });

  for (const end = Date.now() + 900_000; ;) {
    assert.ok(Date.now() < end, 'her beat is never come to');
    await skipChange(page);
    const at = await read<number>('heist.clock.beat');
    if (await read(`heist.plan.beats[${at}].kind === 'spring'`)) await spring();
    // The button is down from before her beat's minigame begins, and is not let go: a thumb that is too soon has hold of the wheel all the same.
    if (at === beat) await page.keyboard.down('Space');
    if (await playBeat(page, at) !== 'minigame') continue;
    if (await read(`heist.plan.beats[heist.clock.beat].game?.name === 'stopped' && minigames.playing.doing !== undefined`)) break;
    await (await read('minigames.playing.run?.glide !== undefined') ? playGlideOut(page) : playOut(page));
    await until('!minigames.isPlaying', 300_000);
  }
  assert.equal(await read('heist.clock.beat'), beat);
  await until(`minigames.playing.body.doing?.play === 'pull'`);
  step('held from before it began, she has hold of the wheel');
  // It is shut a picture or two after her scene's first: within two seconds, on a machine that draws slowly.
  for (let tries = 0; tries < 20 && !await isShut(); tries++) await page.waitForTimeout(100);
  assert.equal(await isShut(), true);
  await picture('dog-comes-in');
  step(`the great wheel begins: "${await read<string>('minigames.playing.says.task')}"`);
  await picture('he-winds');
  await playOut(page);
  assert.equal(await isShut(), false);
  await until(`heist.clock.beat > ${beat} || heist.clock.state === 'done'`);
  await page.waitForTimeout(5000);
  await picture('the-plan-after');
  assert.equal(await isShut(), false);
  assert.deepEqual(errors, []);
  step('he has let the bridge down himself: the bridge is down, and stays so; no errors on the page');
} finally {
  await browser.close();
  await new Promise<void>((done) => server.httpServer.close(() => done()));
}
