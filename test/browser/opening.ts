// The music before a heist, on the tavern's page in the built site, on `vite preview`, at a phone's size:
//   node test/browser/opening.ts
// Nothing sounds before a tap; then the band in its corner, with the fire; the candle stops the band dead and not the
// fire; the flight is larger, and its last hit falls when it was asked to; a flight cut short goes straight to the hit;
// and leaving is quiet. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const outDir = mkdtempSync(join(tmpdir(), 'castle-opening-'));
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4392, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
await page.addInitScript(() => {
  // When each sound is set to start, exactly: this page's thread is too often busy for a meter on it to tell the time.
  const starts = ((window as any).starts = [] as number[]);
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, when = 0, ...rest) {
    starts.push(when);
    return start.call(this, when, ...rest);
  };
  // Everything sent to the speaker, as its loudness in each hundredth of a second or so, by the mixer's own clock.
  const heard = ((window as any).heard = [] as { at: number; power: number }[]);
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...rest: any[]) => any;
  let tap: ScriptProcessorNode | undefined;
  AudioNode.prototype.connect = function (this: AudioNode, ...rest: any[]) {
    const audio = this.context as AudioContext;
    if (rest[0] === audio.destination && this !== tap) {
      (window as any).audio = audio;
      if (!tap) {
        tap = audio.createScriptProcessor(2048, 2, 2);
        tap.onaudioprocess = ({ inputBuffer, playbackTime }) => {
          const [left, right] = [inputBuffer.getChannelData(0), inputBuffer.getChannelData(1)];
          const block = 512;
          for (let from = 0; from < left.length; from += block) {
            let power = 0;
            for (let k = from; k < from + block; k++) power += left[k] ** 2 + right[k] ** 2;
            heard.push({ at: playbackTime + from / audio.sampleRate, power: power / block });
          }
        };
        connect.call(tap, audio.destination);
      }
      connect.call(this, tap);
    }
    return connect.apply(this, rest);
  } as typeof AudioNode.prototype.connect;
});
const seconds = (count: number) => page.waitForTimeout(count * 1000);
/** How loud it is over the next seconds, in decibels. */
const level = async (count: number) => {
  await page.evaluate(() => { (window as any).heard.length = 0; });
  await seconds(count);
  return page.evaluate(() => { const { heard } = window as any; return 10 * Math.log10(heard.reduce((sum: number, own: any) => sum + own.power, 0) / Math.max(1, heard.length) + 1e-12); }) as Promise<number>;
};
const opening = (call: string) => page.evaluate((call: string) => new Function('opening', call)((window as any).music.opening), call);
const heard = (name: string, timeout = 20_000) => page.waitForFunction((name: string) => (window as any).music.heard === name, name, { timeout });

try {
  await page.goto('http://localhost:4392/castle/tavern.html?seed=12&drawn');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.shown && (window as any).music, null, { timeout: 60_000 });
  await seconds(4);
  assert.equal(await page.evaluate(() => (window as any).audio === undefined), true, 'a mixer before any tap');
  await page.touchscreen.tap(400, 200);
  const began = Date.now();
  await heard('In the corner');
  step(`the band is heard ${((Date.now() - began) / 1000).toFixed(1)} s after the first tap`);
  await seconds(3);
  const corner = await level(5);
  assert.ok(corner > -45 && corner < -22, `the corner at ${corner.toFixed(1)} dB`);

  await opening('opening.candleOut()');
  await seconds(1.6);
  const dark = await level(2);
  assert.ok(dark < corner - 6 && dark > -65, `the fire at ${dark.toFixed(1)} dB`);
  step(`in its corner at ${corner.toFixed(1)} dB; the candle out, and only the fire and the voices at ${dark.toFixed(1)} dB`);

  // The last hit is the last moment that several start at together, before the road's drone.
  const hit = async (length: number) => {
    const called = await page.evaluate((length: number) => {
      const { audio, music, heard, starts } = window as any;
      heard.length = starts.length = 0;
      const at = audio.currentTime;
      music.opening.flight(length);
      return at;
    }, length);
    await heard('The flight');
    await seconds(length + 0.6);
    const { all, starts } = await page.evaluate(() => ({ all: (window as any).heard, starts: (window as any).starts })) as { all: { at: number; power: number }[]; starts: number[] };
    const during = all.filter(({ at }) => at > called + 1 && at < called + length);
    const together = starts.filter((at) => starts.filter((other) => Math.abs(other - at) < 0.03).length >= 5);
    return { late: Math.max(...together) - called - length, loud: 10 * Math.log10(during.reduce((sum, { power }) => sum + power, 0) / during.length) };
  };
  // As long as the tavern was told it would be, which is how long it is with nothing said, so its sounds are made.
  const own = await hit(11);
  assert.ok(Math.abs(own.late) < 0.12, `the hit is ${own.late.toFixed(2)} s off`);
  assert.ok(own.loud > corner + 5, `the flight at ${own.loud.toFixed(1)} dB`);
  await opening('opening.landed()');
  await heard('The road');
  step(`the flight at ${own.loud.toFixed(1)} dB, its last hit ${(own.late * 1000).toFixed(0)} ms from when it was asked for, and then the road`);

  await opening('opening.tavern({ flight: 8 })');
  await heard('In the corner');
  await seconds(1);
  await opening('opening.flight(8)');
  await seconds(3);
  await opening('opening.landed()');
  await heard('On the wall', 3000);
  await heard('The road', 5000);
  step('a flight cut short goes straight to the hit, and to the road');

  await opening('opening.tavern()');
  await heard('In the corner');
  await opening('opening.end()');
  await seconds(3);
  const left = await level(1);
  assert.ok(left < -80, `after leaving, ${left.toFixed(1)} dB`);
  assert.deepEqual(errors, []);
  step('leaving is quiet, and there were no errors');
} finally {
  await browser.close();
  await new Promise<void>((done) => server.httpServer.close(() => done()));
}
