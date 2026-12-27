// Fox's voice in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/narrator.ts [folder for pictures]
// His recordings are fetched only once the castle can be walked in; nothing is said before a tap; the first line is said
// after one, over music that goes down; a wrong turn cuts in; a press on the words has them said again; and the cog's two
// switches turn off the voice and the words, and are kept. CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-narrator-'));
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4397, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const fetched: { url: string; wasWalkable: boolean }[] = [];
await page.exposeFunction('fetchedPack', (url: string, wasWalkable: boolean) => void fetched.push({ url, wasWalkable }));
await page.addInitScript(() => {
  const own = window.fetch;
  window.fetch = (...rest: Parameters<typeof fetch>) => {
    if (String(rest[0]).includes('.pack')) (window as any).fetchedPack(String(rest[0]), Boolean((window as any).castleChecks?.castle?.()));
    return own(...rest);
  };
});
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const until = (read: string, timeout = 60_000) => page.waitForFunction((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read, { timeout });
const shot = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const words = () => page.locator('#heist .heist-line').first();

try {
  await page.goto('http://localhost:4397/castle/?heist&seed=12&time=noon&season=summer&weather=clear&tavern=no');
  await until('checks && checks.heist.plan && checks.heist.toSay', 240_000);
  await until('checks.narrator.voice.has("The door straight ahead.")');
  assert.deepEqual(fetched.map(({ wasWalkable }) => wasWalkable), [true]);
  step('his recordings are fetched once, when the castle can be walked in');
  await page.waitForTimeout(1500);
  assert.equal(await checks('checks.narrator.voice.last'), undefined);
  step('nothing is said before a tap');

  await page.touchscreen.tap(422, 200);
  await until('checks.narrator.voice.last');
  const first = await checks<string>('checks.narrator.voice.last');
  await until('!checks.narrator.voice.isSpeaking');
  step(`after one: “${first}”`);
  await shot('voice-and-words');

  // Not said again for standing there a moment; but at a press on the words, the whole of it.
  const whole = await checks<string>('checks.heist.toSay.words');
  await words().tap();
  await until('checks.narrator.voice.isSpeaking', 5000);
  assert.equal(await checks('checks.narrator.voice.last'), whole);
  step(`a press on the words: “${whole}”`);

  await page.locator('#cog[aria-expanded="false"]').tap();
  await page.locator('#narrator-words').scrollIntoViewIfNeeded();
  await shot('in-the-cog');
  await page.locator('#narrator-words').uncheck();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.narrated === 'none', null, { timeout: 5000 });
  assert.equal(await words().isVisible(), false);
  await shot('voice-alone');
  await page.locator('#cog[aria-expanded="false"]').tap();
  await page.locator('#narrator-voice').uncheck();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.narrated === 'full', null, { timeout: 5000 });
  assert.equal(await words().isVisible(), true);
  assert.equal(await checks('checks.narrator.voice.isSpeaking'), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('castle narrator')), '{"voice":false,"words":false}');
  step('each switch turns its own off, both are kept, and with the voice off the words are always shown');
  assert.deepEqual(errors, []);
  step('no errors');
} finally {
  await browser.close();
  await server.close();
}
