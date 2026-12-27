// Weather, water and guards heard in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/weather.ts
// In a storm by a river: the rain and the river are heard, duller and quieter indoors; only what the castle needs is made,
// and it says how long that took and how much memory it holds. Then on a dry day with the prototypes on: a guard's boots
// near by, and his shout as he gives chase; and the gaoler's snoring. CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const outDir = mkdtempSync(join(tmpdir(), 'castle-weather-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4390, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
await page.addInitScript(() => {
  // How long the other thread takes to make each lot, and how much of the memory the page then holds.
  const made = ((window as any).made = [] as { asked: string; seconds: number; megabytes: number }[]);
  const Own = window.Worker;
  window.Worker = class extends Own {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      if (!String(url).includes('worldWorker')) return;
      const began = performance.now();
      const post = this.postMessage;
      let asked = '';
      this.postMessage = (message: any) => { asked = `${message.loops.join(', ') || 'no loops'} and ${message.effects.length} sounds`; post.call(this, message); };
      this.addEventListener('message', ({ data }) => {
        const all = [...Object.values(data.effects).flat(), ...Object.values(data.loops), ...(data.echo ?? [])] as Float32Array[];
        made.push({ asked, seconds: (performance.now() - began) / 1000, megabytes: all.reduce((sum, one) => sum + one.byteLength, 0) / 1e6 });
      });
    }
  };
  // How loud what goes to the speaker is.
  const own = ((window as any).sound = { contexts: [] as AudioContext[], meters: [] as AnalyserNode[] });
  const Context = window.AudioContext;
  window.AudioContext = class extends Context { constructor(options?: AudioContextOptions) { super(options); own.contexts.push(this); } };
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...rest: any[]) => any;
  AudioNode.prototype.connect = function (this: AudioNode, ...rest: any[]) {
    if (rest[0] === this.context.destination) {
      const meter = new AnalyserNode(this.context, { fftSize: 32768 });
      own.meters.push(meter);
      connect.call(this, meter);
    }
    return connect.apply(this, rest);
  } as typeof AudioNode.prototype.connect;
});
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
/** What goes to the speaker over the next seconds, in decibels: on average, and at its highest. */
const level = (seconds = 3) => page.evaluate(async (seconds: number) => {
  let [sum, count, peak] = [0, 0, 0];
  for (let k = 0; k < seconds / 0.4; k++) {
    await new Promise((next) => setTimeout(next, 400));
    const samples = new Float32Array(32768);
    (window as any).sound.meters.at(-1).getFloatTimeDomainData(samples);
    for (const v of samples) [sum, peak] = [sum + v * v, Math.max(peak, Math.abs(v))];
    count += samples.length;
  }
  return { average: 10 * Math.log10(sum / count + 1e-12), peak: 20 * Math.log10(peak + 1e-6) };
}, seconds) as Promise<{ average: number; peak: number }>;
const wait = (seconds: number) => page.waitForTimeout(seconds * 1000);
/** Puts the player somewhere, in the plan's coordinates, z up. */
const stand = (x: number, y: number, z: number) => page.evaluate(([x, y, z]: number[]) => (window as any).castleChecks.placePlayer(x, z + 0.02, -y, 0), [x, y, z]);
const open = async (search: string) => {
  await page.goto(`http://localhost:4390/castle/?${search}`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  await page.touchscreen.tap(422, 120);
  await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 60_000 });
};
const cost = async () => { for (const { asked, seconds, megabytes } of await page.evaluate(() => (window as any).made)) console.log(`    made ${asked}: ${seconds.toFixed(1)} s on the other thread, ${megabytes.toFixed(1)} MB`); };

try {
  await open('seed=5&site=river&time=noon&season=summer&weather=storm');
  const spots = await page.evaluate(() => {
    const { waters, dressed: { storeys }, start } = (window as any).castleChecks.castle();
    const { x, y, z } = start;
    const off = (one: any) => Math.hypot(one.x - x, one.z - z);
    const bank = [...waters.river].sort((a: any, b: any) => off(a) - off(b))[0];
    const room = storeys.plan.rooms.filter(({ openToSky }: any) => !openToSky).sort((a: any, b: any) => b.cells.length - a.cells.length)[0];
    const [u, v] = storeys.cells.get(room.cells[0]).centre;
    return { count: waters.river.length, bank, room: [u, v, (room.floor - 1) * 2], start: [x, -z, y] };
  }) as { count: number; bank: { x: number; y: number; z: number }; room: [number, number, number]; start: [number, number, number] };
  assert.ok(spots.count > 20);
  // In the air over the water, for the banks are steep: it falls while it is listened to, and is put back.
  const byWater = async () => { await stand(spots.bank.x, -spots.bank.z, spots.bank.y + 1); await wait(0.8); };
  await byWater();
  // Heard soon, not at once: a slow machine draws a picture or two in the wait above, and waters are looked for between them.
  await page.waitForFunction(() => (window as any).castleChecks.sounds.waters.includes('river'), null, { timeout: 5000 });
  await wait(2);
  const outside = (await level()).average;
  await stand(...spots.room);
  await wait(3);
  const inside = (await level()).average;
  assert.ok(outside > -45, `outside at ${outside.toFixed(1)} dB`);
  assert.ok(inside < outside - 5 && inside > -65, `${inside.toFixed(1)} dB indoors, ${outside.toFixed(1)} outside`);
  step(`a storm by a river: ${outside.toFixed(1)} dB outside, ${inside.toFixed(1)} indoors`);
  await cost();

  await open('seed=3&play&time=noon&season=summer&weather=clear');
  assert.equal(await page.evaluate(() => (window as any).made[0].asked.includes('rain')), false, 'rain made on a dry day');
  await page.waitForFunction(() => (window as any).castleChecks.guards.bodies().length > 0, null, limit);
  await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 60_000 });
  // A little behind him, where he does not look.
  await page.evaluate(() => {
    const { guards, placePlayer } = (window as any).castleChecks;
    const { x, y, z, yaw } = guards.bodies()[0];
    placePlayer(x + 1.6 * Math.sin(yaw), y + 0.02, z + 1.6 * Math.cos(yaw), yaw);
  });
  await page.waitForFunction(() => (window as any).castleChecks.sounds.heard.some((name: string) => name.startsWith('step on')), null, { timeout: 20_000 });
  step('a guard’s boots are heard, with the player standing still');
  // Before him, in full sight.
  await page.waitForFunction(() => {
    const { guards, placePlayer, sounds } = (window as any).castleChecks;
    const spot = guards.spotAhead(0);
    if (sounds.heard.includes('guard shouts')) return true;
    if (spot && !(window as any).isPut) {
      (window as any).isPut = true;
      placePlayer(spot.x, spot.y + 0.02, spot.z);
    }
    return false;
  }, null, { timeout: 60_000, polling: 200 });
  step(`he gives chase with a shout: ${(await checks<string[]>('checks.guards.changes()')).join(', ')}`);
  await cost();

  // Drool's gaoler, asleep at the dungeon's table: a snore for each breath, and none from far off.
  await open('heist&tavern=no&seed=3&house=drool&time=night&season=summer&weather=clear');
  const table = await page.evaluate(() => { const { x, y, z, yaw } = (window as any).castleChecks.castle().dungeon.gaoler; return [x + Math.sin(yaw) * 0.6, -(z + Math.cos(yaw) * 0.6), y]; }) as [number, number, number];
  assert.equal((await checks<string[]>('checks.sounds.heard')).includes('drool snores'), false, 'he is heard from the wall');
  await stand(...table);
  await page.waitForFunction(() => (window as any).castleChecks.sounds.heard.filter((name: string) => name === 'drool snores').length >= 2, null, { timeout: 90_000 });
  step('the gaoler is heard snoring by his table, and not from the wall');
  await cost();
  assert.deepEqual(errors, []);
  step('no errors');
} finally {
  await browser.close();
  await new Promise<void>((done) => server.httpServer.close(() => done()));
}
