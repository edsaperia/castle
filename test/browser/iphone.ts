// The castle as far as an iPhone can be imitated in Chromium, held sideways, on `vite preview` of the build:
//   node test/browser/iphone.ts [folder for screenshots]
// Touches are numbered below 0 as Safari's often are, and there is no full screen. It is not Safari: only a real iPhone
// can prove that. CI does not run it, and it needs a global Playwright, as `offline.ts` does.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-iphone-'));
const limit = { timeout: 60_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4395, strictPort: true } });
const address = 'http://localhost:4395/castle/?seed=12&floors=2&paths=1&rooms=1';
const browser = await chromium.launch();

/** Runs in the page before its own scripts. */
function actAsIPhone() {
  const { get } = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerId')!;
  Object.defineProperty(PointerEvent.prototype, 'pointerId', { get() { return get!.call(this) - 1_438_265_983; } });
  const capture = Element.prototype.setPointerCapture;
  Element.prototype.setPointerCapture = function (id) { capture.call(this, id + 1_438_265_983); };
  Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
  Object.defineProperty(navigator, 'standalone', { value: false });
  // Safari may not tell of a lift. This comes before the page's own scripts hear of anything.
  for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) {
    window.addEventListener(type, (event) => { if ('losesLifts' in window) event.stopImmediatePropagation(); }, { capture: true });
  }
}

async function openPhone(isIPhone: boolean, more = '') {
  const context = await browser.newContext({ viewport: { width: 844, height: 340 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  if (isIPhone) await context.addInitScript(actAsIPhone);
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  return {
    context, page,
    open: () => page.goto(address + more),
    made: () => page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit),
    place: async () => (await page.getAttribute('#view', 'data-player')).split(' ').map(Number) as number[],
    touch: (type: string, ...touchPoints: { x: number; y: number }[]) => session.send('Input.dispatchTouchEvent', { type, touchPoints }),
    panel: () => page.textContent('#diagnostic') as Promise<string>,
    picture: async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 80 }); },
  };
}

async function walks(isIPhone: boolean) {
  const phone = await openPhone(isIPhone, '&debug');
  const { page, touch, place, panel } = phone;
  await phone.open();
  await page.waitForFunction(() => document.querySelector('#diagnostic')?.textContent?.includes('drawing: yes'), null, limit);
  await phone.made();
  await page.waitForFunction(() => document.querySelector('#diagnostic')!.textContent!.startsWith('Stage: done'), null, limit);
  const [x, , z] = await place();
  await touch('touchStart', { x: 100, y: 250 });
  await touch('touchMove', { x: 100, y: 190 });
  await page.waitForFunction(([fromX, fromZ]: number[]) => {
    const [nowX, , nowZ] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return Math.hypot(nowX - fromX, nowZ - fromZ) > 1;
  }, [x, z], { timeout: 20_000 });
  await page.waitForFunction(() => /forward 1\.00, fast/.test(document.querySelector('#diagnostic')!.textContent!));
  const text = await panel();
  assert.match(text, /^Errors: none$/m);
  assert.match(text, /^Walk: yes {2}drawing: no {2}making: no/m);
  assert.match(text, isIPhone ? /^Stick: touch -\d+, right 0\.00, up 1\.00$/m : /^Stick: touch \d+, right 0\.00, up 1\.00$/m);
  assert.match(text, /^Graphics: (?!not started).+$/m);
  await phone.picture(isIPhone ? 'debug-walking-iphone-touches' : 'debug-walking-chrome-touches');
  await touch('touchEnd');
  await page.waitForFunction(() => /Stick: free/.test(document.querySelector('#diagnostic')!.textContent!));
  step(`a drag of the move stick walks, ${isIPhone ? 'with touches numbered as an iPhone does' : 'as Chrome numbers touches'}; ?debug says so`);
  if (isIPhone) console.log(text.replace(/^/gm, '    '));
  await phone.context.close();
}

/** The cog can be used while the castle is made, so none of this waits for one. */
async function hintsOnce() {
  const iPhone = await openPhone(true);
  await iPhone.open();
  assert.equal(await iPhone.page.locator('#diagnostic').count(), 0);
  step('without ?debug there is no panel');
  await iPhone.page.tap('#cog');
  assert.ok(await iPhone.page.isVisible('#full-screen-hint'));
  assert.equal(await iPhone.page.isVisible('#full-screen'), false);
  const box = (await iPhone.page.locator('#controls').boundingBox())!;
  assert.ok(box.y + box.height <= 340, `the panel fits the screen: ${box.y + box.height}`);
  await iPhone.picture('full-screen-hint');
  await iPhone.page.tap('#hint-read');
  assert.equal(await iPhone.page.isVisible('#full-screen-hint'), false);
  assert.ok(await iPhone.page.isVisible('#new-castle'));
  await iPhone.page.reload();
  await iPhone.page.tap('#cog');
  assert.equal(await iPhone.page.isVisible('#full-screen-hint'), false);
  step('with no full screen, the cog holds a hint, which fits, and once read it stays away');
  await iPhone.context.close();

  const other = await openPhone(false);
  await other.open();
  await other.page.tap('#cog');
  assert.ok(await other.page.isVisible('#full-screen'));
  assert.equal(await other.page.isVisible('#full-screen-hint'), false);
  assert.equal((await other.page.locator('#controls').boundingBox())!.width, 176);
  step('Chrome keeps its Full screen button, and has no hint');
  await other.context.close();
}

/** Drags the move stick up, and waits for the player to have gone somewhere. */
async function dragUp({ page, touch, place }: Awaited<ReturnType<typeof openPhone>>) {
  const [x, , z] = await place();
  await touch('touchStart', { x: 100, y: 250 });
  await touch('touchMove', { x: 100, y: 190 });
  await page.waitForFunction(([fromX, fromZ]: number[]) => {
    const [nowX, , nowZ] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return Math.hypot(nowX - fromX, nowZ - fromZ) > 0.5;
  }, [x, z], { timeout: 20_000 });
}

async function copies() {
  const phone = await openPhone(true);
  const { page, context, touch } = phone;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await phone.open();
  await phone.made();

  await dragUp(phone);
  await page.evaluate(() => { Object.assign(window, { losesLifts: true }); });
  await touch('touchEnd');
  await page.evaluate(() => { delete (window as { losesLifts?: boolean }).losesLifts; });
  await page.waitForFunction(() => document.querySelector('#move-stick')!.classList.contains('held'));
  // Down again elsewhere, and pulled back this time.
  await touch('touchStart', { x: 150, y: 150 });
  await touch('touchMove', { x: 150, y: 210 });
  await page.waitForFunction(() => /translate\(0px, 5\d/.test((document.querySelector('#move-stick')!.firstElementChild as HTMLElement).style.transform));
  await touch('touchEnd');
  assert.equal(await page.evaluate(() => document.querySelector('#move-stick')!.classList.contains('held')), false);
  await dragUp(phone);
  await touch('touchEnd');
  step('after a lift that is never told of, the next touch walks');

  await page.tap('#cog');
  const box = (await page.locator('#controls').boundingBox())!;
  assert.ok(box.y + box.height <= 340, `the panel fits the screen: ${box.y + box.height}`);
  await page.locator('#copy-debug').scrollIntoViewIfNeeded();
  await phone.picture('copy-debug-button');
  await page.tap('#copy-debug');
  await page.waitForFunction(() => document.querySelector('#copy-debug')!.textContent === 'Copied');
  await phone.picture('copied');
  const text = await page.evaluate(() => navigator.clipboard.readText()) as string;
  assert.match(text, /^Castle debug info, 20/);
  // So small a castle has none of the grand parts that the page asks for by itself, and its address says so.
  assert.match(text, /^Castle: seed 12, \?seed=12&floors=2&paths=1&rooms=1&arches=0&wells=0&descents=0$/m);
  assert.match(text, /^Errors: none$/m);
  assert.match(text, /^Last walk: told for \d+\.\d s, until \d+\.\d s ago, went (?!0\.00)\d+\.\d\d$/m);
  assert.match(text, /move let go of touch -\d+, never lifted/);
  assert.match(text, /in the browser$/);
  step(`the debug info is copied: ${text.split('\n').length} lines, ${text.length} letters`);
  console.log(text.replace(/^/gm, '    '));
  await page.waitForFunction(() => document.querySelector('#copy-debug')!.textContent === 'Copy debug info');

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await page.tap('#copy-debug');
  await page.waitForSelector('#copy-by-hand textarea');
  assert.match(await page.evaluate(() => String(getSelection()) || document.querySelector('textarea')!.value), /^Castle debug info/);
  await phone.picture('copy-by-hand');
  await page.tap('#copy-by-hand button');
  assert.equal(await page.isVisible('#copy-by-hand'), false);
  step('where the browser will not copy, the text is shown to be copied by hand');
  await context.close();
}

async function saysWhatFails() {
  const thread = await openPhone(true, '&debug');
  await thread.context.route(/\/worker-[^/]*\.js/, (route: { abort(): void }) => route.abort());
  await thread.open();
  await thread.page.waitForFunction(() => /This castle cannot be made\. ./.test(document.querySelector('#making')!.textContent!), null, limit);
  assert.ok(await thread.page.isVisible('#making'));
  await thread.page.waitForFunction(() => /^Stage: failed while making the stone/.test(document.querySelector('#diagnostic')!.textContent!));
  assert.match(await thread.panel(), /^Errors: \n {2}Error: The browser stopped the work\.\nWalk: no/m);
  await thread.picture('thread-that-cannot-start');
  step(`a thread that cannot start is told: "${await thread.page.textContent('#making')}"`);
  await thread.context.close();

  const graphics = await openPhone(true, '&debug');
  await graphics.open();
  await graphics.made();
  await graphics.page.evaluate(() => {
    const lose = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    Object.assign(window, { giveBack: () => lose.restoreContext() });
    lose.loseContext();
  });
  await graphics.page.waitForFunction(() => /stopped the graphics/.test(document.querySelector('#making')!.textContent!) && /stopped by the browser/.test(document.querySelector('#diagnostic')!.textContent!), null, limit);
  assert.ok(await graphics.page.isVisible('#making'));
  await graphics.picture('graphics-taken-away');
  await graphics.page.evaluate(() => (window as unknown as { giveBack(): void }).giveBack());
  await graphics.page.waitForFunction(() => !document.body.classList.contains('making'), null, limit);
  step('graphics taken away are told, and the notice goes when they come back');

  // One picture that fails must not be the last.
  await graphics.page.evaluate(() => {
    const { hypot } = Math;
    Math.hypot = () => { throw new Error('a broken picture'); };
    Object.assign(window, { mend: () => { Math.hypot = hypot; } });
  });
  await graphics.page.waitForFunction(() => document.querySelector('#making')!.textContent === 'The castle cannot be drawn. a broken picture', null, limit);
  await graphics.page.evaluate(() => (window as unknown as { mend(): void }).mend());
  const drawn = Number(/pictures: (\d+)/.exec(await graphics.panel())![1]);
  await graphics.page.waitForFunction((count: number) => Number(/pictures: (\d+)/.exec(document.querySelector('#diagnostic')!.textContent!)![1]) > count + 5, drawn, limit);
  step('a picture that fails is told, and the walk goes on after it');
  await graphics.context.close();
}

try {
  // More castles at a time than this, and a machine without a graphics chip takes minutes for each.
  await Promise.all([walks(false), walks(true), hintsOnce()]);
  await Promise.all([copies(), saysWhatFails()]);
} finally {
  await browser.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}
