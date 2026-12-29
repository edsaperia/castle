// The heist's music in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heistMusic.ts [folder for pictures, or -] [short]
// Nothing sounds before a tap, or without a heist; the road, the gate, being ahead, the crown room and the end are each
// heard; the tune goes over to another of the crew; the cog turns it down and off, and it is kept; it stops while the
// page is hidden; it takes next to nothing of the picture's time. Then, unless `short`, standing still until the plan is
// blown, which takes some two minutes. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const isShort = process.argv[3] === 'short';
const outDir = mkdtempSync(join(tmpdir(), 'castle-heist-music-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4394, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
await pressDeeds(page);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
await page.addInitScript(() => {
  // The music alone: the sounds of the world and Fox's voice have switches and checks of their own (sounds.ts, narrator.ts).
  localStorage.setItem('castle sounds', '{"isOn":false,"volume":0.7}');
  localStorage.setItem('castle narrator', '{"voice":false}');
  // How loud what goes to the speaker is, and how long the player's own work on the page's thread takes.
  const own = ((window as any).sound = { contexts: [] as AudioContext[], meters: [] as AnalyserNode[], ticks: [] as number[] });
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
  const every = window.setInterval;
  window.setInterval = ((act: () => void, ms: number, ...rest: any[]) => every(ms !== 100 ? act : () => {
    const began = performance.now();
    act();
    own.ticks.push(performance.now() - began);
  }, ms, ...rest)) as typeof window.setInterval;
});
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const heard = async (name: string, timeout = 20_000) => {
  try {
    await page.waitForFunction((name: string) => (window as any).castleChecks.music.heard === name, name, { timeout });
  } catch {
    throw new Error(`“${name}” is not heard but “${await checks('checks.music.heard')}”, with the clock at ${JSON.stringify(await checks('checks.heist.clock'))}`);
  }
};
/** How loud it is over the next seconds, in decibels: longer than any rest in the music. */
const level = (seconds = 4) => page.evaluate(async (seconds: number) => {
  let [sum, count] = [0, 0];
  for (let k = 0; k < seconds / 0.4; k++) {
    await new Promise((next) => setTimeout(next, 400));
    const meter = (window as any).sound.meters.at(-1) as AnalyserNode;
    const samples = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    sum += samples.reduce((total, v) => total + v * v, 0);
    count += samples.length;
  }
  return 10 * Math.log10(sum / count + 1e-12);
}, seconds) as Promise<number>;
const place = ({ x, y, z }: { x: number; y: number; z: number }) => page.evaluate(([x, y, z]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, 0), [x, y, z]);
const intoTheGateHall = () => page.evaluate(() => {
  const { castle, placePlayer } = (window as any).castleChecks;
  const [x, y] = castle().dressed.storeys.cells.get(castle().plan.gate.cell).centre;
  placePlayer(x, 0.02, -y, 0);
});
const contexts = () => page.evaluate(() => (window as any).sound.contexts.length) as Promise<number>;
const tap = () => page.touchscreen.tap(422, 120);

try {
  await page.goto('http://localhost:4394/castle/?seed=3&time=noon&season=summer&weather=clear&tavern=no');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  await tap();
  await page.waitForTimeout(500);
  assert.equal(await contexts(), 0);
  step('without a heist, and with the sounds off, nothing is made to sound, whatever is tapped');

  await page.tap('#cog');
  await page.locator('#heist-switch').scrollIntoViewIfNeeded();
  await page.tap('#heist-switch');
  await page.locator('#music-kind').scrollIntoViewIfNeeded();
  if (pictures) await page.screenshot({ path: join(pictures, 'music-in-the-cog.jpg'), type: 'jpeg', quality: 85 });
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
  await page.waitForTimeout(500);
  assert.equal(await checks('checks.music.heard'), undefined, 'heard before a tap');
  await tap();
  const began = Date.now();
  await heard('The road');
  const ready = (Date.now() - began) / 1000;
  await page.waitForTimeout(1000);
  const road = await level();
  assert.ok(road > -55, `the road at ${road.toFixed(1)} dB`);
  step(`after a tap, the road is heard in ${ready.toFixed(1)} s, at ${road.toFixed(1)} dB`);

  await intoTheGateHall();
  await heard('On plan');
  await page.waitForTimeout(2000);
  const inPlay = await level();
  assert.ok(inPlay > road + 1, `in play at ${inPlay.toFixed(1)} dB`);
  step(`at the gate the band comes in, at ${inPlay.toFixed(1)} dB`);

  await page.locator('#cog[aria-expanded="false"]').tap();
  await page.locator('#play-as').selectOption('mouse');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(3000);
  assert.equal(await checks('checks.music.heard'), 'On plan');
  assert.ok(await level() > -45, 'nothing after the tune went over to the mouse');
  step('the tune goes over to the mouse without a break');

  // Each beat at once, which is far ahead of the plan.
  const count = await checks<number>('checks.heist.plan.beats.length');
  for (let i = 0; i < count - 1; i++) {
    await letBatIn(page);
    while (await playBeat(page, i) === 'minigame') {
      if (await letBatIn(page)) continue;
      await playOut(page);
      await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 120_000 });
    }
    await skipChange(page);
  }
  await heard('Swagger');
  step('far ahead, the band swaggers');

  await page.locator('#cog[aria-expanded="false"]').tap();
  const loud = await level();
  await page.locator('#music-volume').fill('10');
  await page.waitForTimeout(1200);
  const quiet = await level();
  assert.ok(quiet < loud - 8, `turned down from ${loud.toFixed(1)} to ${quiet.toFixed(1)} dB`);
  await page.locator('#music-on').uncheck();
  await page.waitForTimeout(1500);
  assert.ok(await level(1) < -90, 'heard when turned off');
  assert.equal(await page.evaluate(() => localStorage.getItem('castle music')), '{"isOn":false,"volume":0.1}');
  await page.locator('#music-volume').isDisabled().then((is: boolean) => assert.equal(is, true));
  await page.locator('#music-on').check();
  await page.locator('#music-volume').fill('70');
  await page.keyboard.press('Escape');
  // As before, unless what was in hand has run down meanwhile: it swaggers with 45 s more than the scene was given (`AHEAD`), and no more than 75 s are carried on.
  await heard(await checks('checks.heist.countdown.left > checks.heist.given + 46') ? 'Swagger' : 'On plan');
  step(`the cog turns it down (${loud.toFixed(1)} to ${quiet.toFixed(1)} dB), off and on, and keeps the choice`);

  const hide = (hidden: boolean) => page.evaluate((hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await hide(true);
  await page.waitForFunction(() => (window as any).sound.contexts.at(-1).state === 'suspended', null, { timeout: 5000 });
  await hide(false);
  await page.waitForFunction(() => (window as any).sound.contexts.at(-1).state === 'running', null, { timeout: 5000 });
  assert.equal(await contexts(), 1);
  step('it stops while the page is hidden, and goes on after');

  // Into the crown room, but not within reach of the crown.
  await page.evaluate(() => {
    const { castle, placePlayer, heist } = (window as any).castleChecks;
    const { where, item } = heist.plan.beats.at(-1);
    const { storeys } = castle().dressed;
    const own = storeys.plan.rooms.find(({ id }: { id: string }) => id === where.room);
    const away = (key: string) => { const [x, y] = storeys.cells.get(key).centre; return Math.hypot(x - item.at.x, -y - item.at.z); };
    const cell = [...own.cells].sort((a: string, b: string) => away(b) - away(a))[0];
    const [x, y] = storeys.cells.get(cell).centre;
    placePlayer(x, (own.floor - 1) * 2 + 0.02, -y, 0);
  });
  await heard('The crown room');
  step('the crown room has its own hush');
  await place(await checks(`checks.heist.endOf(${count - 1})`));
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'done', null, { timeout: 10_000 });
  await heard('Done');
  await skipChange(page);
  await page.waitForTimeout(2000);
  const done = await level();
  assert.ok(done > -40, `the finale at ${done.toFixed(1)} dB`);
  step(`with the crown taken, everyone plays, at ${done.toFixed(1)} dB`);

  await page.click('#heist button');
  await heard('The road');
  step('Start again goes back to the road');

  const ticks = (await page.evaluate(() => (window as any).sound.ticks) as number[]).sort((a, b) => a - b);
  const at = (share: number) => ticks[Math.floor((ticks.length - 1) * share)].toFixed(1);
  console.log(`    the player's own work, ten times a second: half under ${at(0.5)} ms, 95% under ${at(0.95)} ms, the longest ${at(1)} ms`);

  if (!isShort) {
    await intoTheGateHall();
    const order: string[] = [];
    // Blown, it is over in some four seconds, by the collar (#161): the two bars in which it all falls down go on through
    // the scramble and the guard's hand, and the band stops dead as the picture does. There is no chase to play under.
    for (const name of ['On plan', 'Slipping', 'Nearly blown', 'It all falls down']) {
      await heard(name, 180_000);
      // A scene has minutes, in which nothing changes: all but the last of them pass in one go, and those are stood through.
      if (name === 'On plan') await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.advance(Math.max(0, heist.left - 50), heist.player); });
      order.push(`${name} (${(await checks<number>('checks.heist.clock.elapsed')).toFixed(0)} s)`);
    }
    step(`standing still: ${order.join(', ')}, with the first beat's target at ${await checks('checks.heist.plan.beats[0].target')} s`);
    await page.waitForFunction(() => (window as any).castleChecks.music.heard === undefined, null, { timeout: 15_000 });
    const stoppedAt = await checks<{ state: string; isCutting: boolean }>('({ state: checks.heist.clock.state, isCutting: checks.heist.isCutting })');
    assert.deepEqual(stoppedAt, { state: 'done', isCutting: true }, 'the band stops with the picture, in the scene of the collar');
    step('it all falls down through the scramble and the collar, and stops dead with the picture');
  }
  assert.deepEqual(errors, []);
  step('no errors');
} finally {
  await browser.close();
  await new Promise<void>((done) => server.httpServer.close(() => done()));
}
