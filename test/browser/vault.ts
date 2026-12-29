// The vault's last scene (docs/STRONGROOM.md), on `vite preview` of the build, at the size of a phone held sideways: its great door
// shut, open for as long as the star clock strikes, missed once, and gone in by; and the great prize on its stand.
//   node test/browser/vault.ts [folder for pictures, or -] [seed]
// GitHub runs it (tools/browserChecks/list.ts).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { untilBegunHere } from '../helpers/sentOn.ts';
import { playOut } from '../helpers/playOut.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const seed = Number(process.argv[3] ?? 10);
const outDir = mkdtempSync(join(tmpdir(), 'castle-vault-'));
const step = (text: string) => console.log(`ok  ${text}`);

process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4405, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await pressDeeds(page);
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `vault-${name}.jpg`), type: 'jpeg', quality: 82 }); };
  const names = ['heist', 'minigames', 'scenes', 'castle', 'player', 'machines', 'placePlayer'];
  const read = <T>(words: string) => page.evaluate(([words, names]: [string, string[]]) => new Function(...names, `return ${words}`)(...names.map((name) => (window as any).castleChecks[name])), [words, names]) as Promise<T>;
  const until = (words: string, timeout = 120_000) => page.waitForFunction(([words, names]: [string, string[]]) => { const own = (window as any).castleChecks; return own && new Function(...names, `return ${words}`)(...names.map((name) => own[name])); }, [words, names], { timeout, polling: 100 });
  /** The page goes on when it can no longer draw, and only says so. */
  const isDrawn = async () => {
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /cannot be drawn/);
    assert.deepEqual(errors, []);
  };

  await page.goto(`http://localhost:4405/heist/?castle=owlscar&seed=${seed}&tavern=no&try=vault&slack=900&time=noon`);
  await until('heist?.plan', 300_000);
  // Castle `seed` has its vault, or this fails at once, naming the castle the page was sent on to (helpers/sentOn.ts).
  await untilBegunHere(page, 240_000);
  await until(`heist.clock.state === 'running' && !heist.isCutting && !scenes.isPlaying && castle()?.strongroom`, 240_000);
  const words = () => page.evaluate(() => document.querySelector('#heist')?.textContent ?? '');
  const says = (what: string) => page.waitForFunction((what: string) => document.querySelector('#heist')?.textContent?.includes(what), what, { timeout: 60_000, polling: 100 });
  const isShut = () => read<boolean>('castle().shut.has(castle().strongroom.place.door)');
  assert.match(await words(), /strikes twelve/);
  assert.equal(await isShut(), true);
  /** Before the door, so far out, turned to it. */
  const before = (far: number) => read(`(({ at: [x, y, z], out: [ox, oy] }) => placePlayer(x + ox * ${far}, z + 0.02, -(y + oy * ${far}), Math.atan2(ox, -oy)))(castle().strongroom.place.door)`);
  // What there is to be played on the way first: the clock waits for that.
  if (await read<boolean>('heist.plan.beats[heist.clock.beat].game !== undefined')) {
    const { room } = await read<{ room: string }>('({ room: heist.plan.beats[heist.clock.beat].game.room })');
    const isRough = await read<boolean>('heist.plan.beats[heist.clock.beat].game.isRough === true');
    if (isRough && room === await read<string>('castle().strongroom.place.before')) {
      await before(0.8);
      await until('minigames.isPlaying', 60_000);
      await playOut(page);
      await until('!minigames.isPlaying', 200_000);
      step(`the ${room} is done with first`);
    }
  }
  await before(0.8);
  await page.waitForTimeout(900);
  await picture('waits');
  await says('our mouse’s clock strikes twelve');
  await isDrawn();
  step('the great door is shut, and one is told what opens it');

  await until('castle().strongroom.share === 1', 120_000);
  await says('In, before it stops');
  await picture('opens');
  // Nobody goes in: it shuts again, and strikes again soon.
  await before(1.6);
  await until('castle().strongroom.share === 0', 60_000);
  await before(0.8);
  await page.waitForTimeout(500);
  assert.equal(await isShut(), true);
  await says('next quarter');
  step('it stood open as long as the clock struck, and shut again');

  await until('castle().strongroom.share === 1', 120_000);
  await page.keyboard.down('KeyW');
  await until('castle().strongroom.isEntered', 20_000);
  await page.keyboard.up('KeyW');
  await picture('in');
  await page.waitForTimeout(6000);
  assert.equal(await isShut(), false);
  await isDrawn();
  step('whoever is there as it opens is in, and it stays open behind them');

  await read('(({ x, y, z }) => placePlayer(x, y + 0.02, z, player().yaw))(heist.endOf(heist.clock.beat))');
  await until("heist.taken.includes('Orrery')", 30_000);
  await picture('taken');
  await isDrawn();
  step('and has the great prize from its stand');
} finally {
  await browser.close();
  await server.close();
}
