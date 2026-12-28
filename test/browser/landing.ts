// The guard on the landing in a whole chain (docs/HEIST.md, *The guard on the landing*), on `vite preview` of the build, at the size
// of a phone held sideways: Owlscar's Mouse past him on her way to the star clock, the clock set going once and for all, and then
// whoever the lift is for up past him on it.
//   node test/browser/landing.ts [folder for pictures, or -] [seed]
// CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playEvadeOut } from '../helpers/playEvade.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const seed = Number(process.argv[3] ?? 14);
const outDir = mkdtempSync(join(tmpdir(), 'castle-landing-'));
const step = (text: string) => console.log(`ok  ${text}`);

process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4404, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `landing-${name}.jpg`), type: 'jpeg', quality: 82 }); };
  const names = ['heist', 'minigames', 'scenes', 'castle', 'player', 'machines', 'placePlayer'];
  const read = <T>(words: string) => page.evaluate(([words, names]: [string, string[]]) => new Function(...names, `return ${words}`)(...names.map((name) => (window as any).castleChecks[name])), [words, names]) as Promise<T>;
  const until = (words: string, timeout = 120_000) => page.waitForFunction(([words, names]: [string, string[]]) => { const own = (window as any).castleChecks; return own && new Function(...names, `return ${words}`)(...names.map((name) => own[name])); }, [words, names], { timeout, polling: 100 });
  /** The page goes on when it can no longer draw, and only says so. */
  const isDrawn = async () => {
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /cannot be drawn/);
    assert.deepEqual(errors, []);
  };
  const beat = 'heist.plan.beats[heist.clock.beat]';

  await page.goto(`http://localhost:4404/heist/?castle=owlscar&seed=${seed}&tavern=no&try=cogs&slack=900&time=noon`);
  await until('heist?.plan', 300_000);
  await until(`heist.clock.state === 'running' && !heist.isCutting && !scenes.isPlaying && !document.body.classList.contains('making') && ${beat}.kind === 'mend' && ${beat}.onStairs`, 240_000);
  const mends = await read<number>('heist.clock.beat');
  await read(`(({ x, y, z }) => placePlayer(x, y + 0.02, z, 0))(${beat}.onStairs.watch.start)`);
  await until('minigames.isPlaying && minigames.playing.run.watch');
  await page.waitForTimeout(3000);
  await picture('waits');
  await playEvadeOut(page);
  // Without a graphics card it goes slower than the clock.
  await until('!minigames.isPlaying', 400_000);
  assert.equal(await read('minigames.playing.run.timesCaught'), 0);
  await isDrawn();
  step('Mouse is past the guard on the landing, unseen');

  await read(`(({ x, y, z, yaw }) => placePlayer(x, y + 0.02, z, yaw))(heist.endOf(heist.clock.beat))`);
  await until('minigames.isPlaying && !minigames.playing.run.watch');
  // Left alone, its help puts the cogs in.
  await read('(minigames.pace = 5, 0)');
  await until(`heist.clock.beat > ${mends}`, 300_000);
  await read('(minigames.pace = 1, 0)');
  assert.equal(await read('machines().find(({ machine }) => machine.name === "star clock").stateOf("lift shaft")'), 'going');
  await isDrawn();
  step('her clock is set going once, and the next scene comes');

  await page.waitForFunction(() => { const { scenes, heist } = (window as any).castleChecks; if (scenes.isAsking) scenes.answer('deeper'); else if (scenes.isPlaying) scenes.skip(); return !scenes.isPlaying && !heist.isCutting; }, null, { timeout: 120_000, polling: 200 });
  assert.ok(await read<boolean>(`${beat}.needs.includes('lift goes') && ${beat}.onStairs !== undefined`), 'the next scene is on the lift');
  const lift = 'machines().find(({ machine }) => machine.name === "lift")';
  await until(`${lift}.movedOf('lift') === 0`);
  await read(`(({ x, y, z }) => placePlayer(x, y + 0.05, z, 0))(${lift}.machine.parts.find(({ id }) => id === 'lift').at)`);
  await until(`${lift}.movedOf('lift') > 0.4`);
  await picture('ride');
  await until(`${lift}.movedOf('lift') > 0.7`);
  await picture('past-him');
  await until(`${lift}.movedOf('lift') >= 1`);
  const [guard, rider] = await read<[number, number]>(`[${beat}.onStairs.watch.guards[0].posts[0].y, player().y]`);
  assert.ok(rider > guard + 1.5, `${rider} is over ${guard}`);
  assert.equal(await read('minigames.isPlaying && minigames.playing.run.watch !== undefined && minigames.playing.run.watch.isOnStair === true'), false);
  await isDrawn();
  step('the lift takes the next of them up past him, and he is not met from it');
} finally {
  await browser.close();
  await server.close();
}
