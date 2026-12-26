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
  await Promise.all([walks(false), walks(true), hintsOnce(), saysWhatFails()]);
} finally {
  await browser.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}
