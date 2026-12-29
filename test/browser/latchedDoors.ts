// The doors on a heist's ways that are only shut (docs/heist/latched.md), opened with real touches in the real castle, on
// `vite preview` of the build, on a phone held sideways:
//   node test/browser/latchedDoors.ts [folder for pictures, or -] [guard]
// Up to one, it stops them, and *Open* is at its handle. Drawn slowly it is silent, and let go half way it stays ajar; a tap
// shoves it open, which costs 3 seconds where somebody hears. Begun again it is shut again, and E held opens it gently. With
// `guard`, before a room with a guard: the scene waits for the door, and he has heard it banged.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const isAtGuard = process.argv[3] === 'guard';
const outDir = mkdtempSync(join(tmpdir(), 'castle-latched-'));
const limit = { timeout: 60_000 };
const step = (text: string) => console.log(`ok  ${text}`);
type Spot = { x: number; y: number };

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: isAtGuard ? 4422 : 4421, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: pictures ? 2 : 1, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const session = await context.newCDPSession(page);
const touch = (type: string, at?: Spot) => session.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y, id: 1 }] : [] });
const nextPicture = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));

async function open(query: string) {
  await page.goto(`http://localhost:${isAtGuard ? 4422 : 4421}/castle/?heist&tavern=no&slack=900&${query}`);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan?.beats.length && !document.body.classList.contains('making'), null, { timeout: 120_000 });
}
/** So far before the last door, facing it. */
const stand = (off: number) => page.evaluate((off: number) => {
  const { heist, placePlayer } = (window as any).castleChecks;
  const { at: [x, y, z], out: [ox, oy] } = heist.latched.at(-1).door;
  placePlayer(x - ox * off, z + 0.02, -(y - oy * off), Math.atan2(-ox, oy));
}, off);
const share = (): Promise<number> => page.evaluate(() => (window as any).castleChecks.heist.latched.at(-1).share);
const line = (): Promise<string> => page.evaluate(() => document.querySelector('#heist .heist-line')?.textContent ?? '');
const lost = (): Promise<unknown> => page.evaluate(() => { const own = (window as any).castleChecks.heist.countdown.lost; return own && own.ago < 5; });
/** Its button: with its line to be drawn along, or, for a tap, in whichever form it is there (the handle of one that is ajar may be out of sight). */
async function button(form = '.has-line'): Promise<Spot & { long: number; way: number }> {
  await page.waitForSelector(`.deed.is-there${form}[aria-label="Open"]`, limit);
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    const own = document.querySelector<HTMLElement>('.deed.is-there[aria-label="Open"]')!;
    const { x, y, width, height } = own.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2, long: parseFloat(own.style.getPropertyValue('--long')), way: parseFloat(own.style.getPropertyValue('--goes')) };
  });
}
/** Down on it and up again at once, whatever the pictures take. */
async function tap() {
  const at = await button('');
  await Promise.all([touch('touchStart', at), touch('touchEnd')]);
  await nextPicture();
}
/** Goes on to the scene after the one that lets our mouse out: she is let out, as a player does it, and what is told is skipped. From then on nobody presses for them (pressDeeds.ts). */
async function toHers() {
  await page.evaluate(() => { const checks = (window as any).castleChecks; checks.deeds ??= (window as any).keptDeeds; });
  await page.waitForFunction(() => {
    const { heist, scenes, minigames, player, placePlayer } = (window as any).castleChecks;
    const { beat } = heist.clock;
    // What is played on the way to the door is not what is looked at here.
    delete heist.plan.beats[beat].game;
    if (beat > heist.plan.beats.findIndex(({ friend }: any) => friend)) { if (scenes.isAsking) scenes.answer('deeper'); else if (scenes.isPlaying) scenes.skip(); return !scenes.isPlaying && !heist.isChanging; }
    if (scenes.isPlaying) scenes.skip();
    else if (!minigames.isPlaying && !heist.isChanging) {
      const own = heist.plan.beats[beat];
      if (own.friend) own.friend.by = 'keys';
      const [at, to] = [player(), heist.endOf(beat)];
      if (to && Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z) > 0.6) placePlayer(to.x, to.y + 0.02, to.z);
    }
    return false;
  }, null, { timeout: 120_000, polling: 150 });
  await page.evaluate(() => { const checks = (window as any).castleChecks; [(window as any).keptDeeds, checks.deeds] = [checks.deeds, undefined]; });
  // Whoever goes on stands where the last scene ended, which may be by the door: it is asked for, as below.
  const has = await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.shutNow(); return { many: heist.latched.length, beat: heist.clock.beat, kinds: heist.plan.beats.map(({ kind }: any) => kind) }; });
  assert.ok(has.many > 0, `no door of her first scene can be shut: ${JSON.stringify(has)}; give this check another castle`);
  // Nobody of this house sleeps by it: one of them is laid three metres behind it, to be heard by.
  await page.evaluate(() => {
    const { heist, sleepers } = (window as any).castleChecks;
    const { at: [x, y, z], out: [ox, oy] } = heist.latched.at(-1).door;
    const [{ own }] = sleepers();
    Object.defineProperty(own, 'body', { configurable: true, value: { ...own.body, x: x + ox * 1.5, y: z, z: -(y + oy * 1.5) } });
  });
}
const setsOut = async () => {
  await stand(0.8);
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
};

if (!isAtGuard) {
  await pressDeeds(page);
  await open('castle=mousehold&seed=3');
  await toHers();
  await stand(1.4);
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');
  const past = await page.evaluate(() => { const { heist, player } = (window as any).castleChecks; const { at: [x, y], out: [ox, oy] } = heist.latched.at(-1).door; const own = player(); return (own.x - x) * ox + (-own.z - y) * oy; });
  assert.ok(past < 0, `whoever walks at it is stopped by it: ${past}`);
  assert.equal(await share(), 0);
  step('a door on the way is shut, and stops whoever walks at it');

  await setsOut();
  const at = await button();
  // What was said as they walked at it stays a little.
  await page.waitForFunction(() => /^It’s shut, and somebody’s asleep near it\. (We|I) draw it open slowly\. ./.test(document.querySelector('#heist .heist-line')?.textContent ?? ''), null, limit);
  await picture('door-shut');
  step(`*Open* is at its handle, and it is told that somebody would hear: "${await line()}"`);

  await touch('touchStart', at);
  await nextPicture();
  for (let i = 1; i <= 16; i++) {
    await touch('touchMove', { x: at.x + (Math.cos(at.way) * at.long * 0.42 * i) / 16, y: at.y + (Math.sin(at.way) * at.long * 0.42 * i) / 16 });
    await page.waitForTimeout(90);
  }
  await nextPicture();
  await touch('touchEnd');
  await page.waitForTimeout(1200);
  const ajar = await share();
  assert.ok(ajar > 0.3 && ajar < 0.5, `it stays where it is let go: ${ajar}`);
  assert.ok(!(await lost()), 'drawn slowly it is silent');
  await picture('door-ajar');
  step(`drawn slowly it follows the thumb without a sound, and let go half way it stays ajar (${ajar.toFixed(2)})`);

  await tap();
  await page.waitForFunction(() => (window as any).castleChecks.heist.latched.at(-1).share === 1, null, limit);
  assert.ok(await lost(), 'the bang is heard, and costs time');
  step('a tap shoves it open, and the bang costs seconds, for somebody sleeps near by');

  await page.evaluate(() => (window as any).castleChecks.heist.reset());
  await toHers();
  await page.waitForFunction(() => (window as any).castleChecks.heist.latched.at(-1)?.share === 0, null, limit);
  await setsOut();
  await button();
  await page.keyboard.down('KeyE');
  await page.waitForFunction(() => (window as any).castleChecks.heist.latched.at(-1).share === 1, null, limit);
  await page.keyboard.up('KeyE');
  assert.ok(!(await lost()), 'a key held opens it gently');
  step('begun again it is shut again, and E held opens it without a sound');
} else {
  // The first of these castles with a door that can be shut before the guard's room.
  let isFound = false;
  for (const seed of [9, 3, 5, 7, 11]) {
    await open(`castle=belfry-crag&seed=${seed}&try=evade`);
    isFound = await page.waitForFunction(() => {
      const { heist, minigames } = (window as any).castleChecks;
      const beat = heist.plan.beats[heist.clock.beat];
      if (heist.clock.state !== 'running' || beat.game?.name !== 'evade') return undefined;
      heist.shutNow();
      return minigames.isPlaying || heist.latched.at(-1)?.door.room !== beat.game.room ? 'no' : 'yes';
    }, null, { timeout: 120_000 }).then(async (one: any) => await one.jsonValue() === 'yes');
    if (isFound) break;
  }
  assert.ok(isFound, 'one of the castles has a door to shut before a guard');
  await stand(0.8);
  await button();
  assert.match(await line(), /^It’s shut, with a guard near\. We draw it open slowly\. ./);
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying), false);
  await tap();
  for (const off of [0.3, -0.3, -0.8, -1.3, -1.8]) {
    if (await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying)) break;
    await stand(off);
    await page.waitForTimeout(400);
  }
  await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, limit);
  assert.ok(await page.evaluate(() => (window as any).castleChecks.minigames.playing.run.guards.some(({ state }: any) => state !== 'patrolling')), 'the guard has heard it');
  step('before a guard’s room the scene waits for the door, and a bang has him looking that way as it begins');
}

assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
