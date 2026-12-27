// The music page in a real browser, on `vite preview` of the build, at the size of a phone:
//   node test/browser/music.ts [folder for pictures, or -]
// Nothing sounds before a tap; each theme and each player alone is heard, at a sensible loudness and with no peak near
// the top; a player taken out is not heard; it stops when told, and when the page is hidden.
// CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-music-'));
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4397, strictPort: true } });
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];
const context = await browser.newContext({ ...phone, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
page.on('console', (message: { type(): string; text(): string }) => { if (message.type() === 'error') errors.push(message.text()); });
// Everything sent to the speaker is kept as well, a block at a time, by tapping what is connected to it.
await page.addInitScript(() => {
  const heard: { time: number; power: number; most: number }[] = (window as any).heard = [];
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...rest: any[]) => any;
  const taps = new WeakMap<BaseAudioContext, ScriptProcessorNode>();
  AudioNode.prototype.connect = function (this: AudioNode, ...rest: any[]) {
    const audio = this.context as AudioContext;
    if (rest[0] === audio.destination && !(this instanceof ScriptProcessorNode)) {
      (window as any).audio = audio;
      let tap = taps.get(audio);
      if (!tap) {
        taps.set(audio, tap = audio.createScriptProcessor(4096, 2, 2));
        tap.onaudioprocess = ({ inputBuffer }) => {
          let [power, most] = [0, 0];
          for (const channel of [0, 1]) for (const v of inputBuffer.getChannelData(channel)) { power += v * v; most = Math.max(most, Math.abs(v)); }
          heard.push({ time: performance.now(), power: power / inputBuffer.length, most });
        };
        connect.call(tap, audio.destination);
      }
      connect.call(this, tap);
    }
    return connect.apply(this, rest);
  } as typeof AudioNode.prototype.connect;
});
/** Listens for some seconds, and gives the power (both ears) in decibels and the highest sample. */
const listen = async (seconds: number) => {
  await page.evaluate(() => { (window as any).heard.length = 0; });
  await page.waitForTimeout(seconds * 1000);
  const { power, most, blocks } = await page.evaluate(() => {
    const { heard } = window as any;
    return { power: heard.reduce((sum: number, own: any) => sum + own.power, 0) / Math.max(1, heard.length), most: heard.reduce((m: number, own: any) => Math.max(m, own.most), 0), blocks: heard.length };
  });
  return { db: 10 * Math.log10(power + 1e-12), most, blocks };
};
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85, fullPage: true }); };

try {
  await page.goto('http://localhost:4397/castle/music.html');
  await page.waitForSelector('.theme');
  assert.equal(await page.evaluate(() => (window as any).audio === undefined), true, 'an audio context before any tap');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'the page is wider than the phone');
  // Scrolled as a person does, with a wheel or a finger: a script can scroll even a page that is stuck.
  await page.mouse.move(195, 300);
  await page.mouse.wheel(0, 100_000);
  await page.waitForFunction(() => document.querySelector('#band li:last-child')!.getBoundingClientRect().bottom <= innerHeight, null, { timeout: 5000 });
  await page.evaluate(() => scrollTo(0, 0));
  await picture('music-page');
  step('nothing starts before a tap, and the page fits a phone and scrolls to its end');

  for (const [i, id] of ['soft-paws', 'nimble-fingers', 'crooked-stair'].entries()) {
    const began = Date.now();
    await page.tap(`#${id} .play`);
    await page.waitForFunction((id: string) => !['Tuning up…'].includes(document.querySelector(`#${id} .now`)!.textContent!), id, { timeout: 30_000 });
    const ready = (Date.now() - began) / 1000;
    const { db, most } = await listen(8);
    assert.ok(db > -45 && db < -12, `${id}: ${db.toFixed(1)} dB`);
    assert.ok(most < 0.95, `${id}: a peak of ${most}`);
    assert.equal(await page.locator('.theme.on').count(), 1);
    if (i === 1) await picture('music-page-playing');
    step(`${id}: ready in ${ready.toFixed(1)} s, heard at ${db.toFixed(1)} dB, peak ${most.toFixed(2)}`);
  }

  // As in the heist: the level follows the slider, the plan is blown and falls apart, and the crew take over.
  const [play, now, slider] = ['.heist .play', '.heist .now', '.heist input'].map((own) => page.locator(`#nimble-fingers ${own}`));
  const slide = (seconds: number) => slider.evaluate((input: HTMLInputElement, value: number) => { input.value = String(value); input.dispatchEvent(new Event('input')); }, seconds);
  const reaches = (text: string) => page.waitForFunction((text: string) => document.querySelector('#nimble-fingers .heist .now')!.textContent === text, text, { timeout: 12_000 });
  await play.tap();
  await reaches('On plan');
  assert.equal(await page.locator('.theme.on').count(), 0, 'the whole piece still on');
  for (const [seconds, text] of [[-20, 'Swagger'], [8, 'Slipping'], [20, 'Nearly blown'], [31, 'It all falls down'], [31, 'Blown'], [0, 'On plan']] as const) {
    await slide(seconds);
    const began = Date.now();
    await reaches(text);
    const waited = (Date.now() - began) / 1000;
    const { db, most } = await listen(1.2);
    assert.ok(db > -40 && most < 0.95, `${text}: ${db.toFixed(1)} dB, peak ${most}`);
    step(`${seconds} s behind: ${text} after ${waited.toFixed(1)} s, at ${db.toFixed(1)} dB`);
    if (text === 'Nearly blown') await picture('music-page-heist');
  }
  for (const name of ['The fox', 'The mouse', 'Fox and mouse']) {
    await page.locator('#nimble-fingers .who button', { hasText: name }).tap();
    await page.waitForTimeout(1500);
    assert.ok((await listen(1)).db > -45, name);
  }
  assert.equal(await now.textContent(), 'On plan');
  step('the fox, the mouse, and both');
  await page.tap('#crooked-stair .play');
  await page.waitForFunction(() => document.querySelector('#crooked-stair .now')!.textContent === 'The first steps', null, { timeout: 12_000 });

  // Every player out, one by one: silence, then back.
  for (const chip of await page.locator('#crooked-stair .players button').all()) await chip.tap();
  await page.waitForTimeout(2500);
  const without = await listen(1.5);
  assert.ok(without.db < -70, `with everyone out, ${without.db.toFixed(1)} dB`);
  for (const chip of await page.locator('#crooked-stair .players button').all()) await chip.tap();
  await page.waitForTimeout(500);
  assert.ok((await listen(2)).db > -45);
  step('players can be taken out and put back');

  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => (window as any).audio.state), 'suspended');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => (window as any).audio.state === 'running');
  assert.ok((await listen(2)).db > -45);
  step('it stops while the page is hidden, and goes on after');

  await page.tap('#crooked-stair .play');
  await page.waitForTimeout(2500);
  assert.ok((await listen(1)).db < -90, 'still sounding after Stop');
  step('it stops when told');

  const players = await page.locator('#band button').all();
  assert.equal(players.length, 14);
  for (const button of players) {
    const name = await button.getAttribute('aria-label');
    await button.tap();
    await page.waitForFunction(() => (window as any).heard.at(-1)?.power > 1e-9, null, { timeout: 15_000 });
    const { db } = await listen(0.9);
    assert.ok(db > -60, `${name}: ${db.toFixed(1)} dB`);
    await button.tap();
    await page.waitForTimeout(100);
  }
  step('each of the 14 players is heard alone');
  assert.deepEqual(errors, []);
  step('no errors');
} finally {
  await browser.close();
  await server.close();
}
