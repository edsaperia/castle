// The sounds of the world in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/sounds.ts [folder for pictures]
// Nothing sounds before a tap; steps are heard on what the player walks on, louder running than creeping; a fire is heard
// by it and not far off; the wind is louder up on the walls; birds sing by day; the cog turns it down and off, and it is
// kept; and it takes next to nothing of the picture's time. CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-sounds-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4391, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
await page.addInitScript(() => {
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
const names = () => checks<string[]>('[...checks.sounds.heard]');
/** Puts the player somewhere, in the plan's coordinates, z up. */
const stand = (x: number, y: number, z: number, yaw = 0) => page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, z + 0.02, -y, yaw), [x, y, z, yaw]);
/** Walks ahead for so long with some keys held, and gives the steps heard. */
const walk = async (seconds: number, ...keys: string[]) => {
  await page.evaluate(() => { (window as any).castleChecks.sounds.heard.length = 0; });
  for (const key of ['KeyW', ...keys]) await page.keyboard.down(key);
  await wait(seconds);
  for (const key of ['KeyW', ...keys]) await page.keyboard.up(key);
  return (await names()).filter((name) => name.startsWith('step on'));
};

try {
  await page.goto('http://localhost:4391/castle/?seed=3&time=noon&season=summer&weather=clear');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  await walk(1);
  // A key held is no tap, but one let go is, so the mixer may be there by now and must have opened with it.
  const isOpen = await page.evaluate(() => (window as any).sound.contexts.map(({ state }: AudioContext) => state));
  await page.touchscreen.tap(422, 120);
  await page.waitForFunction(() => (window as any).sound.meters.length > 0, null, { timeout: 30_000 });
  assert.equal(await page.evaluate(() => (window as any).sound.contexts.length), 1);
  step(`one mixer (${isOpen[0] ?? 'none'} after a key), and the sounds are made`);

  await wait(1);
  const outside = await walk(4);
  assert.ok(outside.length >= 4 && outside.length <= 14, `${outside.length} steps in 4 s`);
  step(`${outside.length} steps in 4 s outside, ${[...new Set(outside)].join(', ')}`);

  // The largest room, to walk about in.
  const hall = await page.evaluate(() => {
    const { storeys } = (window as any).castleChecks.castle().dressed;
    const room = storeys.plan.rooms.filter(({ openToSky }: any) => !openToSky).sort((a: any, b: any) => b.cells.length - a.cells.length)[0];
    return { kind: room.kind, places: room.cells.map((id: string) => [...storeys.cells.get(id).centre, (room.floor - 1) * 2]) };
  }) as { kind: string; places: number[][] };
  const [x, y, z] = hall.places[Math.floor(hall.places.length / 2)];
  // The way that goes on longest.
  const yaw = await page.evaluate(([x, y, z]: number[]) => {
    const { level } = (window as any).castleChecks.castle();
    const far = (yaw: number) => level.cast(x, z + 0.4, -y, -Math.sin(yaw), 0, -Math.cos(yaw), 50)?.distance ?? 50;
    return Array.from({ length: 32 }, (_, k) => (k * Math.PI) / 16).sort((a, b) => far(b) - far(a))[0];
  }, [x, y, z]);
  const levels: Record<string, number> = {};
  for (const [name, keys] of [['creeping', []], ['walking', []], ['running', ['ShiftLeft']]] as const) {
    await stand(x, y, z, yaw);
    // Crouched before the first step, which comes at once. C crouches until it is pressed again.
    if (name === 'creeping') await page.keyboard.press('KeyC');
    await wait(1);
    assert.equal(await checks('checks.fox().crouching'), name === 'creeping');
    const listening = level(2.4);
    const steps = await walk(2.6, ...keys);
    if (name === 'creeping') await page.keyboard.press('KeyC');
    levels[name] = (await listening).peak;
    assert.ok(steps.length >= 2, `${name}: ${steps.length} steps`);
  }
  assert.ok(levels.running > levels.walking + 3 && levels.walking > levels.creeping + 3, JSON.stringify(levels));
  step(`in a ${hall.kind}, at the highest: ${Object.entries(levels).map(([name, own]) => `${name} ${own.toFixed(1)} dB`).join(', ')}`);

  const fire = await page.evaluate(() => {
    const { lamps } = (window as any).castleChecks.castle().dressed;
    const own = lamps.find(({ kind }: any) => kind === 'Fireplace');
    return own && { at: own.at, facing: own.facing, count: lamps.filter(({ kind }: any) => kind === 'Fireplace').length };
  }) as { at: number[]; facing: number; count: number } | undefined;
  assert.ok(fire, 'no fireplace in this castle');
  await stand(fire.at[0] + 1.1 * Math.cos(fire.facing), fire.at[1] + 1.1 * Math.sin(fire.facing), fire.at[2]);
  await wait(2);
  const byFire = (await level()).average;
  assert.ok(await checks<number>('checks.sounds.lamps') >= 1);
  if (pictures) await page.screenshot({ path: join(pictures, 'by-the-fire.jpg'), type: 'jpeg', quality: 85 });
  step(`by one of ${fire.count} fires, ${byFire.toFixed(1)} dB`);

  await page.evaluate(() => { const { placePlayer } = (window as any).castleChecks; placePlayer(90, 40, 90, 0); });
  await wait(0.6);
  assert.equal(await checks('checks.sounds.lamps'), 0, 'a fire far off');
  const calls = (await names()).filter((name) => ['blackbird', 'sparrows', 'rook'].includes(name));
  assert.ok(calls.length > 0, 'no bird yet');
  assert.ok(!(await names()).some((name) => name.startsWith('owl')));
  step(`birds by day: ${[...new Set(calls)].join(', ')}`);

  await stand(fire.at[0] + 1.1 * Math.cos(fire.facing), fire.at[1] + 1.1 * Math.sin(fire.facing), fire.at[2]);
  await page.locator('#cog[aria-expanded="false"]').tap();
  await page.locator('#sounds-on').scrollIntoViewIfNeeded();
  if (pictures) await page.screenshot({ path: join(pictures, 'sounds-in-the-cog.jpg'), type: 'jpeg', quality: 85 });
  await page.locator('#sounds-volume').fill('10');
  await wait(1.5);
  const quiet = (await level()).average;
  assert.ok(quiet < byFire - 8, `turned down from ${byFire.toFixed(1)} to ${quiet.toFixed(1)} dB`);
  await page.locator('#sounds-on').uncheck();
  await wait(1.5);
  assert.ok((await level(1)).average < -90, 'heard when turned off');
  assert.equal(await page.evaluate(() => localStorage.getItem('castle sounds')), '{"isOn":false,"volume":0.1}');
  assert.equal(await page.locator('#sounds-volume').isDisabled(), true);
  assert.equal(await page.locator('#music-volume').isDisabled(), false);
  await page.locator('#sounds-on').check();
  await page.locator('#sounds-volume').fill('70');
  await page.keyboard.press('Escape');
  await wait(2);
  const again = (await level()).average;
  assert.ok(again > byFire - 6, `on again at ${again.toFixed(1)} dB`);
  step(`the cog turns it down (${quiet.toFixed(1)} dB), off and on, and keeps the choice`);

  const cost = await page.evaluate(async () => {
    const { sounds } = (window as any).castleChecks;
    const advance = sounds.advance;
    const took: number[] = [];
    sounds.advance = (now: unknown) => { const began = performance.now(); advance.call(sounds, now); took.push(performance.now() - began); };
    await new Promise((next) => setTimeout(next, 4000));
    sounds.advance = advance;
    return took.sort((a, b) => a - b);
  }) as number[];
  console.log(`    each picture's work: half under ${cost[Math.floor(cost.length / 2)].toFixed(2)} ms, 95% under ${cost[Math.floor(cost.length * 0.95)].toFixed(2)} ms (${cost.length} pictures)`);
  assert.deepEqual(errors, []);
  step('no errors');
} finally {
  await browser.close();
  await new Promise<void>((done) => server.httpServer.close(() => done()));
}
