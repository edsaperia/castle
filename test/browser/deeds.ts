// The buttons at the things themselves (docs/DEEDS.md), pressed with real touches in the real castle, on `vite preview` of
// the build: on a phone held sideways, on one held upright, whose page is drawn sideways, and with a keyboard.
//   node test/browser/deeds.ts [folder for pictures, or -]
// Nothing is done by itself: up to a key, *Take* comes up beside it, clear of all else on the page; a swipe beside it looks
// round; turned away from, it goes; a tap takes the key. A window's shutters are dragged open, and only all the way.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { skipChange } from '../helpers/skipChange.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-deeds-'));
const limit = { timeout: 60_000 };
const step = (text: string) => console.log(`ok  ${text}`);
type Spot = { x: number; y: number };
interface Offered { deed: { id: string; word: string; at: { x: number; y: number; z: number } | string }; isShown: boolean; at?: Spot }

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4418, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
/** A heist of castle 6, whose first scene goes by a key on a nail and whose second opens a window. */
async function opened(how: object) {
  const page = await (await browser.newContext({ deviceScaleFactor: pictures ? 2 : 1, serviceWorkers: 'block', ...how })).newPage();
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto('http://localhost:4418/castle/?heist&tavern=no&seed=6&slack=900&time=noon&season=summer&weather=clear');
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && !document.body.classList.contains('making'), null, { timeout: 120_000 });
  const [key, unlatches] = await page.evaluate(() => { const { plan } = (window as any).castleChecks.heist; return [plan.keys?.[0]?.hands[0].beat === 0, plan.beats[1]?.kind === 'unlatch']; });
  assert.ok(key && unlatches, 'castle 6 has no key in its first scene, or no window in its second: give this check another');
  return page;
}
const offered = (page: any): Promise<Offered[]> => page.evaluate(() => (window as any).castleChecks.deeds());
/** Where a scene ends, facing the first thing that can be done there, or `aside` of it. */
const toEnd = async (page: any, beat: number, aside = 0) => {
  await page.evaluate((beat: number) => { const { heist, placePlayer } = (window as any).castleChecks; const { x, y, z } = heist.endOf(beat); placePlayer(x, y + 0.02, z, 0); }, beat);
  await page.waitForFunction(() => (window as any).castleChecks.deeds().length > 0, null, limit);
  await page.evaluate((aside: number) => { const { deeds, player, placePlayer } = (window as any).castleChecks; const { x, y, z } = player(); const { at } = deeds()[0].deed; placePlayer(x, y + 0.02, z, Math.atan2(x - at.x, z - at.z) + aside); }, aside);
};
const button = async (page: any, word: string) => {
  await page.waitForFunction((word: string) => [...document.querySelectorAll('.deed.is-there')].some((one) => one.getAttribute('aria-label') === word), word, limit);
  // It has come up whole: what makes it grow is over, however slow the pictures are.
  await page.waitForFunction((word: string) => [...document.querySelectorAll('.deed.is-there')].some((one) => one.getAttribute('aria-label') === word && one.getAnimations().length === 0), word, limit);
  return (await page.locator(`.deed.is-there[aria-label="${word}"]`).boundingBox())!;
};
const middle = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }): Spot => ({ x: x + width / 2, y: y + height / 2 });
const touching = async (page: any) => {
  const session = await page.context().newCDPSession(page);
  const send = (type: string, at?: Spot) => session.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y, id: 1 }] : [] });
  const nextPicture = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  return async (from: Spot, to = from, steps = 1) => {
    await send('touchStart', from);
    await nextPicture();
    if (to !== from) for (let i = 1; i <= steps; i++) { await send('touchMove', { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }); await nextPicture(); }
    await send('touchEnd');
    await nextPicture();
  };
};
const hasKey = (page: any): Promise<number> => page.evaluate(() => (window as any).castleChecks.heist.keys[0].handed);

const phone = await opened({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
{
  const touch = await touching(phone);
  for (const corner of ['#jump', '#crouch']) assert.equal(await phone.isVisible(corner), false, `${corner} in a heist`);
  assert.deepEqual(await offered(phone), []);
  step('on a walk with nothing to do nothing is offered, and nothing stands in the corner');
  await toEnd(phone, 0);
  const take = await button(phone, 'Take');
  assert.ok(Math.min(take.width, take.height) >= 56, `large enough for a thumb: ${JSON.stringify(take)}`);
  const over = await phone.evaluate(({ x, y, width, height }: any) => ['#move-stick', '#cog', '#heist-countdown', '#heist'].filter((selector) => {
    const own = document.querySelector(selector)!.getBoundingClientRect();
    return own.width && x < own.right && own.left < x + width && y < own.bottom && own.top < y + height;
  }), take);
  assert.deepEqual(over, [], 'clear of all else on the page');
  if (pictures) await phone.screenshot({ path: join(pictures, 'deeds-take.jpg'), type: 'jpeg', quality: 85 });
  await phone.waitForTimeout(1500);
  assert.equal(await hasKey(phone), 0);
  step('up to the key *Take* comes up beside it, a thumb wide and clear of all else, and nothing goes by itself');
  // A swipe that begins beside it.
  const yaw = () => phone.evaluate(() => (window as any).castleChecks.player().yaw) as Promise<number>;
  const [before, at] = [await yaw(), middle(take)];
  await touch({ x: at.x + 60, y: at.y }, { x: at.x + 260, y: at.y }, 4);
  assert.ok(Math.abs(await yaw() - before) > 1, 'the swipe turned the view');
  assert.equal(await hasKey(phone), 0);
  // And on, until the key is behind them.
  await touch({ x: 520, y: 200 }, { x: 740, y: 200 }, 4);
  await phone.waitForFunction(() => document.querySelectorAll('.deed.is-there[aria-label="Take"]').length === 0, null, limit);
  step('a swipe beside it looks round and takes nothing, and turned away from the button is gone');
  await toEnd(phone, 0);
  const again = middle(await button(phone, 'Take'));
  await touch(again);
  await phone.waitForFunction(() => (window as any).castleChecks.heist.keys[0].handed === 1, null, limit);
  step('a thumb on it takes the key');

  await phone.waitForFunction(() => (window as any).castleChecks.heist.clock.beat === 1, null, limit);
  await skipChange(phone);
  await toEnd(phone, 1);
  const isOpen = () => phone.evaluate(() => (window as any).castleChecks.heist.windows[0].share > 0) as Promise<boolean>;
  const open = middle(await button(phone, 'Open'));
  const line = await phone.evaluate(() => { const { style } = document.querySelector<HTMLElement>('.deed.has-line')!; return { long: parseFloat(style.getPropertyValue('--long')), way: parseFloat(style.getPropertyValue('--goes')) }; });
  const along = (share: number): Spot => ({ x: open.x + Math.cos(line.way) * line.long * share, y: open.y + Math.sin(line.way) * line.long * share });
  if (pictures) await phone.screenshot({ path: join(pictures, 'deeds-open.jpg'), type: 'jpeg', quality: 85 });
  const looked = await yaw();
  await touch(open);
  await touch(open, along(0.5), 3);
  assert.equal(await isOpen(), false);
  assert.equal(await yaw(), looked, 'a thumb on a button does not turn the view');
  await phone.waitForTimeout(600);
  await touch(open, along(1.1), 5);
  await phone.waitForFunction(() => (window as any).castleChecks.heist.windows[0].share > 0, null, limit);
  step('a window opens as its shutters are dragged all the way, and neither at a tap nor half way; and none of it turns the view');
}
await phone.context().close();

const upright = await opened({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await toEnd(upright, 0);
const turned = await button(upright, 'Take');
if (pictures) await upright.screenshot({ path: join(pictures, 'deeds-upright.jpg'), type: 'jpeg', quality: 85 });
await (await touching(upright))(middle(turned));
await upright.waitForFunction(() => (window as any).castleChecks.heist.keys[0].handed === 1, null, limit);
step('on a phone held upright, whose page is drawn sideways, it is taken where it is drawn');
await upright.context().close();

const computer = await opened({ viewport: { width: 1000, height: 600 } });
await toEnd(computer, 0);
await button(computer, 'Take');
assert.equal(await computer.textContent('.deed.is-there .deed-key'), 'E');
if (pictures) await computer.screenshot({ path: join(pictures, 'deeds-computer.jpg'), type: 'jpeg', quality: 85 });
await computer.keyboard.press('KeyE');
await computer.waitForFunction(() => (window as any).castleChecks.heist.keys[0].handed === 1, null, limit);
step('on a computer it shows its key, and that takes it');

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await server.close();
process.exit(0);
