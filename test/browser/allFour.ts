// Foxhall's last scene (docs/STRONGROOM.md, *Foxhall's*), on `vite preview` of the build, at the size of a phone held sideways: Bat
// brings the vault's key to its door, Mouse picks the lock, Dog hauls the door open, and Fox goes in and has the crown off its hook.
//   node test/browser/allFour.ts [folder for pictures, or -] [seed]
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
const seed = Number(process.argv[3] ?? 4);
const outDir = mkdtempSync(join(tmpdir(), 'castle-all-four-'));
const step = (text: string) => console.log(`ok  ${text}`);

process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4406, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await pressDeeds(page);
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `four-${name}.jpg`), type: 'jpeg', quality: 82 }); };
  const names = ['heist', 'minigames', 'scenes', 'castle', 'player', 'placePlayer'];
  const read = <T>(words: string) => page.evaluate(([words, names]: [string, string[]]) => new Function(...names, `return ${words}`)(...names.map((name) => (window as any).castleChecks[name])), [words, names]) as Promise<T>;
  const until = (words: string, timeout = 120_000) => page.waitForFunction(([words, names]: [string, string[]]) => { const own = (window as any).castleChecks; return own && new Function(...names, `return ${words}`)(...names.map((name) => own[name])); }, [words, names], { timeout, polling: 100 });
  const isDrawn = async () => {
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /cannot be drawn/);
    assert.deepEqual(errors, []);
  };
  const beat = 'heist.plan.beats[heist.clock.beat]';
  const isPlayed = "heist.clock.state === 'running' && !heist.isCutting && !scenes.isPlaying";
  const isShut = () => read<boolean>('castle().shut.has(castle().strongroom.place.door)');
  const toEnd = () => read('(({ x, y, z }) => placePlayer(x, y + 0.02, z, player().yaw))(heist.endOf(heist.clock.beat))');

  await page.goto(`http://localhost:4406/heist/?castle=foxhall&seed=${seed}&tavern=no&try=vault&slack=900&time=noon`);
  await until('heist?.plan', 300_000);
  // Castle `seed` has its vault, or this fails at once, naming the castle the page was sent on to (helpers/sentOn.ts).
  await untilBegunHere(page, 240_000);
  await until(`${isPlayed} && castle()?.strongroom`, 240_000);
  assert.deepEqual(await read('heist.plan.beats.slice(-4).map(({ who, kind }) => [who, kind])'), [['bat', 'pass'], ['mouse', 'lock'], ['dachshund', 'haul'], ['fox', 'pick up']]);
  assert.equal(await read(`${beat}.who`), 'bat');
  assert.equal(await isShut(), true);
  await picture('key');
  // Past what there is on the way: under the key's nail, and then at the door, where Mouse is.
  await toEnd();
  await until('heist.keys.at(-1).handed === 1', 30_000);
  step('Bat has the key');
  await toEnd();
  await until('minigames.isPlaying || heist.keys.at(-1).handed === 2', 30_000);
  await picture('given');
  step('and gives it to Mouse, before the door');

  // What each change between them is made of.
  await page.evaluate(() => { const own = window as any; own.partsSeen = []; setInterval(() => { const { part } = own.castleChecks.scenes; if (part && own.partsSeen.at(-1) !== part) own.partsSeen.push(part); }, 30); });
  for (const [who, kind] of [['mouse', 'lock'], ['dachshund', 'haul'], ['fox', 'pick up']]) {
    await until(`${isPlayed} && ${beat}?.who === '${who}'`, 60_000);
    assert.equal(await read(`${beat}.kind`), kind);
    if (who === 'fox') {
      assert.equal(await isShut(), false);
      await picture('open');
      await toEnd();
    }
    await until('minigames.isPlaying', 60_000);
    await page.waitForTimeout(3500);
    await picture(kind.replace(' ', '-'));
    await isDrawn();
    if (who !== 'fox') assert.equal(await isShut(), true);
    await page.evaluate(() => { (window as any).partsSeen.length = 0; });
    await playOut(page);
    await until('!minigames.isPlaying', 200_000);
    if (who !== 'fox') {
      await until(`${isPlayed} && ${beat}?.who !== '${who}'`, 60_000);
      assert.deepEqual(await page.evaluate(() => (window as any).partsSeen), ['opening'], 'straight on, with no plan between');
    }
    step(`the ${kind} is ${who}’s`);
  }
  await until("heist.taken.includes('Crown')", 30_000);
  await page.waitForTimeout(1500);
  await picture('taken');
  assert.equal(await read('heist.isPrizeOnStand'), false);
  await isDrawn();
  step('and Fox has the crown');
} finally {
  await browser.close();
  await server.close();
}
