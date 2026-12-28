// The castle as far as an iPhone can be imitated in Chromium, held sideways, on `vite preview` of the build:
//   node test/browser/iphone.ts [folder for screenshots, or -] [swipes | prototypes | crown | views | heist | sideways | form | leave]
// With `swipes`, only looking round is tried; with `prototypes`, only the prototypes' controls; with `crown`, only the
// crown; with `views`, only the third-person view and its switch; with `heist`, only the
// heist's words; with `sideways`, only the page drawn sideways; with `form`, only the
// form that chooses a castle.
// Touches are numbered below 0 as Safari's often are, and there is no full screen. It is not Safari: only a real iPhone
// can prove that. CI does not run it, and it needs a global Playwright, as `offline.ts` does.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-iphone-'));
const limit = { timeout: 60_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4395, strictPort: true } });
const address = 'http://localhost:4395/castle/?seed=12&floors=2&paths=1&rooms=1&tavern=no&symmetry=none&wall=square';
const browser = await chromium.launch();

/** Runs in the page before its own scripts. */
function actAsIPhone() {
  const { get } = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerId')!;
  Object.defineProperty(PointerEvent.prototype, 'pointerId', { get() { return get!.call(this) - 1_438_265_983; } });
  // There is no pointer lock, and a click does not say that it was a touch.
  delete (Element.prototype as { requestPointerLock?: unknown }).requestPointerLock;
  Object.defineProperty(PointerEvent.prototype, 'pointerType', { get() { return this.type === 'click' ? undefined : 'touch'; } });
  const capture = Element.prototype.setPointerCapture;
  Element.prototype.setPointerCapture = function (id) { capture.call(this, id + 1_438_265_983); };
  Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
  Object.defineProperty(navigator, 'standalone', { value: false });
  // Safari may not tell of a lift. This comes before the page's own scripts hear of anything.
  for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) {
    window.addEventListener(type, (event) => { if ('losesLifts' in window) event.stopImmediatePropagation(); }, { capture: true });
  }
}

async function openPhone(isIPhone: boolean, more = '', viewport = { width: 844, height: 340 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  if (isIPhone) await context.addInitScript(actAsIPhone);
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  return {
    context, page, session,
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

/** Half a turn is 422 px. */
const turnOf = (pixels: number) => (-pixels / 422) * Math.PI;

async function swipes() {
  const phone = await openPhone(true);
  const { page, touch, place, context } = phone;
  await phone.open();
  await phone.made();
  /** Waits for a picture that was begun after now, so that all that was done shows in it. */
  const drawn = () => page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))); }));
  const yaw = async () => {
    await drawn();
    return (await place())[3];
  };
  /** From -half a turn to half a turn. */
  const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const isNear = (value: number, expected: number, what: string) => assert.ok(Math.abs(value - expected) < 0.01, `${what}: turned ${value.toFixed(3)}, not ${expected.toFixed(3)}`);
  const swipe = async (from: number, to: number) => {
    await touch('touchStart', { x: from, y: 150 });
    await touch('touchMove', { x: (from + to) / 2, y: 150 });
    await touch('touchMove', { x: to, y: 150 });
  };

  await phone.picture('look-hint');
  assert.ok(await page.isVisible('#look-hint'));
  const start = await yaw();
  await swipe(600, 700);
  const after = await yaw();
  isNear(turned(start, after), turnOf(100), 'a swipe of 100 px');
  // The finger rests on the glass, far from where it came down.
  for (let i = 0; i < 5; i++) await drawn();
  assert.equal(await yaw(), after);
  await touch('touchEnd');
  assert.equal(await yaw(), after);
  assert.equal(await page.isVisible('#look-hint'), false);
  step('a swipe on the right turns as far as it goes, and a still finger does not turn');

  for (let i = 0; i < 4; i++) {
    await swipe(500, 711);
    await touch('touchEnd');
  }
  isNear(turned(after, await yaw()), 0, 'four swipes of a quarter turn');
  await swipe(700, 600);
  await touch('touchEnd');
  isNear(turned(start, await yaw()), 0, 'and one back');
  step('swipes add up: four of a quarter turn come right round');

  const [x, , z, facing] = await place();
  await touch('touchStart', { x: 100, y: 250 });
  await touch('touchMove', { x: 100, y: 190 });
  await touch('touchStart', { x: 100, y: 190 }, { x: 600, y: 150 });
  await touch('touchMove', { x: 100, y: 190 }, { x: 640, y: 150 });
  await page.waitForFunction(([fromX, fromZ]: number[]) => {
    const [nowX, , nowZ] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return Math.hypot(nowX - fromX, nowZ - fromZ) > 0.5;
  }, [x, z], { timeout: 20_000 });
  isNear(turned(facing, await yaw()), turnOf(40), 'walking, a swipe of 40 px');
  await touch('touchEnd');
  step('one thumb walks while the other looks');

  await page.evaluate(() => { Object.assign(window, { losesLifts: true }); });
  await swipe(600, 620);
  await touch('touchEnd');
  await page.evaluate(() => { delete (window as { losesLifts?: boolean }).losesLifts; });
  const lost = await yaw();
  await swipe(500, 600);
  isNear(turned(lost, await yaw()), turnOf(100), 'after a lost lift, a swipe of 100 px');
  await touch('touchEnd');
  step('after a lift that is never told of, the next swipe looks');

  await page.tap('#cog');
  assert.equal(await page.textContent('#look-percent'), '100%');
  await page.locator('#look-sensitivity').fill('200');
  await page.locator('#move-sensitivity').fill('70');
  assert.deepEqual([await page.textContent('#look-percent'), await page.textContent('#move-percent')], ['200%', '70%']);
  await page.locator('#sensitivities').scrollIntoViewIfNeeded();
  await phone.picture('sensitivities');
  await page.reload();
  await phone.made();
  assert.equal(await page.textContent('#look-percent'), '200%');
  assert.equal(await page.isVisible('#look-hint'), false);
  const again = await yaw();
  await swipe(600, 650);
  isNear(turned(again, await yaw()), turnOf(100), 'at 200%, a swipe of 50 px');
  await touch('touchEnd');
  // 80 px is a full push now, so 60 is not.
  await touch('touchStart', { x: 120, y: 250 });
  await touch('touchMove', { x: 120, y: 190 });
  assert.equal(await page.evaluate(() => document.querySelector('#move-stick')!.getBoundingClientRect().width), 160);
  await touch('touchEnd');
  step('the sensitivities hold at once, and are kept for the next visit, as is the hint that has been of use');
  await context.close();
}

/** The prototypes' buttons: off at first, on by the cog's switch and kept on, and out of the way of the thumbs. */
async function prototypes() {
  const phone = await openPhone(true);
  const { page, touch, place, context } = phone;
  await phone.open();
  await phone.made();
  const playing = async () => JSON.parse((await page.getAttribute('#view', 'data-play')) ?? 'null');
  const drawn = () => page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))); }));
  const yaw = async () => {
    await drawn();
    return (await place())[3];
  };
  const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  assert.equal(await page.isVisible('#play-buttons'), false);
  assert.equal(await page.isVisible('#crosshair'), false);
  assert.equal(await playing(), null);
  step('the prototypes are off at first: no buttons, no crosshair');

  await page.tap('#cog');
  await page.locator('#prototypes').scrollIntoViewIfNeeded();
  await phone.picture('prototypes-switch');
  await page.tap('#prototypes');
  await page.tap('#view', { position: { x: 300, y: 40 } });
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')!.dataset.play?.includes('quiver'));
  assert.ok(await page.isVisible('#play-buttons'));
  assert.ok(await page.isVisible('#crosshair'));
  await page.reload();
  await phone.made();
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')!.dataset.play?.includes('quiver'));
  assert.ok(await page.isVisible('#play-buttons'));
  step('the cog\'s Prototypes switch turns them on, and they stay on at the next visit');

  const buttons = await page.locator('.play-button').evaluateAll((all: Element[]) => all.map((one) => { const { left, top, right, bottom } = one.getBoundingClientRect(); return { left, top, right, bottom }; }));
  assert.equal(buttons.length, 4);
  for (const { left, top, right, bottom } of buttons) {
    assert.ok(left > 844 / 2 + 250 && right <= 844 && top > 340 / 2 - 30 && bottom <= 340, `a button in the corner: ${left}, ${top}, ${right}, ${bottom}`);
    assert.ok(right - left >= 44 && bottom - top >= 44, 'a button big enough for a thumb');
  }
  await phone.picture('prototypes-buttons');
  step('four round buttons, each at least 44 px, sit in the bottom right corner');

  const start = await yaw();
  await touch('touchStart', { x: 560, y: 120 });
  await touch('touchMove', { x: 610, y: 120 });
  await touch('touchMove', { x: 660, y: 120 });
  assert.ok(Math.abs(turned(start, await yaw()) - turnOf(100)) < 0.01, 'a swipe of 100 px above the buttons still looks');
  await touch('touchEnd');
  const fire = (await page.locator('.play-fire').boundingBox())!;
  const before = await yaw();
  await touch('touchStart', { x: fire.x + fire.width / 2, y: fire.y + fire.height / 2 });
  await touch('touchMove', { x: fire.x + fire.width / 2 - 60, y: fire.y + fire.height / 2 - 60 });
  await touch('touchEnd');
  assert.equal(await yaw(), before);
  await page.waitForFunction(() => /"quiver":11/.test(document.querySelector<HTMLElement>('#view')!.dataset.play!));
  step('a swipe beside the buttons looks round; a press on Fire shoots, and a drag from it does not look');

  // Aim: pressed on, the fox raises the crossbow and the camera closes in; pressed again, it goes back.
  const cameraDistance = async () => Number((await page.getAttribute('#view', 'data-camera'))!.split(' ').at(-1));
  const fox = () => page.evaluate(() => (window as unknown as { castleChecks: { fox(): { pose: { bow: number } } } }).castleChecks.fox().pose.bow);
  await page.tap('.play-aim');
  assert.ok(await page.locator('.play-aim').evaluate((one: Element) => one.classList.contains('held')));
  await page.waitForFunction(() => Number(document.querySelector('#view')!.getAttribute('data-camera')!.split(' ').at(-1)) < 0.8, null, limit);
  assert.ok(await fox() > 0.9);
  await phone.picture('aiming-down-the-sights');
  await page.tap('.play-aim');
  await page.waitForFunction(() => Number(document.querySelector('#view')!.getAttribute('data-camera')!.split(' ').at(-1)) > 1.2, null, limit);
  assert.ok(await cameraDistance() > 1.2);
  step('Aim, pressed on, raises the crossbow and brings the camera in over the shoulder; pressed again, it goes back');

  // Jump, with one thumb walking: the feet leave the ground and come down again.
  const [x, y0, z] = await place();
  await touch('touchStart', { x: 100, y: 250 });
  await touch('touchMove', { x: 100, y: 190 });
  const jump = (await page.locator('#jump').boundingBox())!;
  // Watched for from before the press: on a slow machine the leap is over before a script could begin to look.
  const leapt = page.waitForFunction((from: number) => Number(document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ')[1]) > from + 0.05, y0, limit);
  await touch('touchStart', { x: 100, y: 190 }, { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2 });
  await touch('touchEnd', { x: 100, y: 190 });
  await leapt;
  await page.waitForFunction(([fromX, fromZ]: number[]) => {
    const [nowX, , nowZ] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return Math.hypot(nowX - fromX, nowZ - fromZ) > 0.5;
  }, [x, z], { timeout: 20_000 });
  await touch('touchEnd');
  step('one thumb walks while the other presses Jump, and the fox leaves the ground');

  await page.tap('#cog');
  await page.locator('#prototypes').scrollIntoViewIfNeeded();
  await page.tap('#prototypes');
  await page.reload();
  await phone.made();
  assert.equal(await page.isVisible('#play-buttons'), false);
  await page.goto(`${phone.page.url()}&play`);
  await phone.made();
  assert.ok(await page.isVisible('#play-buttons'));
  step('the switch turns them off again, for the next visit too; ?play turns them on');
  await context.close();
}

/** The crown, in the prototypes: Use on it puts it on the head; Use with nothing to pick up takes it off; it goes home at a new start. */
async function wearsCrown() {
  const phone = await openPhone(true, '&play&hoard=foxhall');
  const { page, place, context } = phone;
  await phone.open();
  await phone.made();
  const playing = async () => JSON.parse((await page.getAttribute('#view', 'data-play')) ?? 'null');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')!.dataset.play?.includes('quiver'));
  // First person, where the crosshair is the eye's.
  await page.tap('#cog');
  await page.locator('#view-kind input[value="first"]').check();
  await page.tap('#view', { position: { x: 300, y: 40 } });
  /** The crown, and a place to stand 0.65 from it on its floor, facing it. */
  const found = await page.evaluate(() => {
    const checks = (window as unknown as { playChecks: { abilities(): { things: { all: { kind: string; at: { x: number; y: number; z: number } }[] } } }; castleChecks: { castle(): { level: { surfaceBelow(x: number, z: number, top: number, bottom: number): number | undefined; nearest(...args: number[]): unknown } } } });
    const crown = checks.playChecks.abilities().things.all.find(({ kind }) => kind === 'Crown')!.at;
    const { level } = checks.castleChecks.castle();
    for (let k = 0; k < 8; k++) {
      const [x, z] = [crown.x + Math.sin((k * Math.PI) / 4) * 0.65, crown.z + Math.cos((k * Math.PI) / 4) * 0.65];
      const floor = level.surfaceBelow(x, z, crown.y - 0.3, crown.y - 0.7);
      if (floor !== undefined && !level.nearest(x, z, floor + 0.1, floor + 0.875, 0.125)) return { crown, x, y: floor, z };
    }
    return undefined;
  });
  assert.ok(found, 'somewhere to stand by the crown');
  const lookAt = (x: number, y: number, z: number) => page.evaluate(([tx, ty, tz]: number[]) => {
    const [px, py, pz] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    (window as unknown as { playChecks: { look(yaw: number, pitch: number): void } }).playChecks.look(Math.atan2(-(tx - px), -(tz - pz)), Math.atan2(ty - (py + 0.8), Math.hypot(tx - px, tz - pz)));
  }, [x, y, z]);
  await page.evaluate(({ x, y, z }: { x: number; y: number; z: number }) => (window as unknown as { playChecks: { put(...args: number[]): void } }).playChecks.put(x, y, z), found!);
  await page.waitForFunction(([x, z]: number[]) => {
    const [nowX, , nowZ] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return Math.hypot(nowX - x, nowZ - z) < 0.05;
  }, [found!.x, found!.z]);
  await lookAt(found!.crown.x, found!.crown.y + 0.11, found!.crown.z);
  await page.tap('.play-use');
  await page.waitForFunction(() => /"worn":"Crown"/.test(document.querySelector<HTMLElement>('#view')!.dataset.play!));
  assert.equal((await playing()).held, null);
  await phone.picture('crown-worn-first-person');
  step('Use on the crown puts it on the head, and the hands stay free');

  // Down at the floor before the feet, where there is nothing to pick up.
  const [px, py, pz] = await place();
  await lookAt(px + (found!.crown.x - px) * -0.4, py, pz + (found!.crown.z - pz) * -0.4);
  await page.tap('.play-use');
  await page.waitForFunction(() => /"worn":null,?.*/.test(document.querySelector<HTMLElement>('#view')!.dataset.play!) && /"held":"Crown"/.test(document.querySelector<HTMLElement>('#view')!.dataset.play!));
  await page.tap('.play-use');
  await page.waitForFunction(() => /"held":null/.test(document.querySelector<HTMLElement>('#view')!.dataset.play!));
  const putAt = await page.evaluate(() => (window as unknown as { playChecks: { abilities(): { things: { all: { kind: string; at: { y: number } }[] } } } }).playChecks.abilities().things.all.find(({ kind }) => kind === 'Crown')!.at.y);
  assert.ok(Math.abs(putAt - py) < 0.01, `put down on the floor: ${putAt}, the floor at ${py}`);
  step('Use with nothing to pick up takes it off into the hands, and Use again puts it down');

  await page.tap('.play-use');
  await page.tap('#cog');
  await page.tap('#start-again');
  await page.waitForFunction(() => /"worn":null/.test(document.querySelector<HTMLElement>('#view')!.dataset.play!));
  const home = await page.evaluate(() => (window as unknown as { playChecks: { abilities(): { things: { all: { kind: string; state: string; at: { x: number; y: number; z: number } }[] } } } }).playChecks.abilities().things.all.find(({ kind }) => kind === 'Crown')!);
  assert.deepEqual([home.state, home.at], ['resting', found!.crown]);
  step('starting again sends the crown back to its stand');
  await context.close();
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
  // A castle this small goes without great arches, a stairwell and a descent by itself, so its address need not say so.
  assert.match(text, /^Castle: seed 12, \?seed=12&floors=2&paths=1&rooms=1&tavern=no&symmetry=none&wall=square$/m);
  assert.match(text, /^Errors: none$/m);
  assert.match(text, /^Last walk: told for \d+\.\d s, until \d+\.\d s ago, went (?!0\.00)\d+\.\d\d$/m);
  assert.match(text, /^Look: by swiping, free\nSensitivity: look 100%, move 100%, up and down not inverted$/m);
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

/** Third person to begin with; the fox turns to the way the stick sends it; the cog's switch to first person is kept. */
async function views() {
  const phone = await openPhone(true);
  const { page, touch, context } = phone;
  await phone.open();
  await phone.made();
  const camera = async () => (await page.getAttribute('#view', 'data-camera'))!;
  assert.match(await camera(), /^third /);
  await page.waitForFunction(() => document.querySelector('#view')!.getAttribute('data-camera')!.startsWith('third behind'), null, limit);
  // Straight to the right on the stick: the fox turns to face that way, a quarter turn right of where the camera looks.
  const [, , , yaw] = (await page.getAttribute('#view', 'data-player'))!.split(' ').map(Number);
  await touch('touchStart', { x: 100, y: 250 });
  await touch('touchMove', { x: 150, y: 250 });
  await page.waitForFunction((look: number) => {
    const fox = (window as unknown as { castleChecks: { fox(): { facing: number } } }).castleChecks.fox();
    const off = Math.atan2(Math.sin(fox.facing - (look - Math.PI / 2)), Math.cos(fox.facing - (look - Math.PI / 2)));
    return Math.abs(off) < 0.05;
  }, yaw, { timeout: 20_000 });
  await phone.picture('fox-walking-right');
  await touch('touchEnd');
  const [, , , after] = (await page.getAttribute('#view', 'data-player'))!.split(' ').map(Number);
  assert.equal(after, yaw);
  step('third person to begin with, and the fox turns to the way the stick sends it while the camera looks on');

  // The crouch button: the fox goes down, and the camera with it; pressed again, it stands.
  const crouched = () => page.evaluate(() => (window as unknown as { castleChecks: { fox(): { crouching: boolean } } }).castleChecks.fox().crouching);
  const cameraHeight = async () => Number((await camera()).split(' ')[3]);
  const high = await cameraHeight();
  assert.equal(await page.isVisible('#crouch'), true);
  await page.tap('#crouch');
  await page.waitForFunction(() => document.querySelector('#crouch')!.classList.contains('held'));
  assert.equal(await crouched(), true);
  await page.waitForFunction((was: number) => Number(document.querySelector('#view')!.getAttribute('data-camera')!.split(' ')[3]) < was - 0.1, high, limit);
  await phone.picture('fox-crouching');
  await page.tap('#crouch');
  await page.waitForFunction(() => !document.querySelector('#crouch')!.classList.contains('held'));
  assert.equal(await crouched(), false);
  step('the crouch button puts the fox down, the camera with it, and up again');

  // Play as: the fox to begin with; another of the crew at once, where the fox stood, and kept for the next visit.
  const playedAs = () => page.evaluate(() => (window as unknown as { castleChecks: { fox(): { animal: string } } }).castleChecks.fox().animal);
  assert.equal(await playedAs(), 'fox');
  const stood = await page.getAttribute('#view', 'data-player');
  await page.tap('#cog');
  await page.locator('#play-as').scrollIntoViewIfNeeded();
  assert.deepEqual(await page.locator('#play-as option').allTextContents(), ['Fox', 'Mouse', 'Bat', 'Dachshund']);
  assert.ok((await page.locator('#play-as').boundingBox())!.height >= 44);
  await phone.picture('play-as-switch');
  for (const name of ['mouse', 'bat', 'dachshund']) {
    await page.selectOption('#play-as', name);
    assert.equal(await playedAs(), name);
  }
  assert.equal(await page.getAttribute('#view', 'data-player'), stood);
  await page.tap('#cog');
  await phone.picture('as-the-dachshund');
  await page.reload();
  await phone.made();
  assert.equal(await playedAs(), 'dachshund');
  step('Play as in the cog changes the fox for the mouse, the bat or the dachshund at once, where it stands, and it is kept');

  await page.tap('#cog');
  assert.equal(await page.inputValue('#play-as'), 'dachshund');
  assert.equal(await page.isChecked('#view-kind input[value="third"]'), true);
  await page.locator('#view-kind').scrollIntoViewIfNeeded();
  await phone.picture('view-switch');
  await page.tap('#view-kind input[value="first"]');
  await page.waitForFunction(() => document.querySelector('#view')!.getAttribute('data-camera')!.startsWith('first at the eye'), null, limit);
  await page.reload();
  await phone.made();
  assert.match(await camera(), /^first at the eye/);
  await page.tap('#cog');
  assert.equal(await page.isChecked('#view-kind input[value="first"]'), true);
  step('the cog switches to first person at once, and it is kept for the next visit');
  await context.close();
}

/** Ed's phone: its page as the home-screen app has it, upright, and held sideways. */
const [LONG, SHORT] = [874, 402];
const [UPRIGHT, WIDE] = [{ width: SHORT, height: LONG }, { width: LONG, height: SHORT }];
/** Where the glass is touched for a place on the drawn page, whose top is along the right edge of the upright phone. */
const onGlass = (x: number, y: number) => ({ x: SHORT - y, y: x });

type Box = { left: number; top: number; right: number; bottom: number };
type Phone = Awaited<ReturnType<typeof openPhone>>;

/** Where everything that shows is, on the page as it is drawn. */
const boxes = ({ page }: Phone, isTurned: boolean, inside = 'body') => page.evaluate(([turned, within, across]: [boolean, string, number]) => Object.fromEntries([...document.querySelectorAll(`${within} [id], ${within} .play-button`)]
  .filter((one) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !['diagnostic', 'version', 'this-castle'].includes(one.id) && !one.closest('svg'))
  .map((one) => {
    const { left, top, right, bottom } = one.getBoundingClientRect();
    return [one.id || one.className, turned ? { left: top, top: across - right, right: bottom, bottom: across - left } : { left, top, right, bottom }];
  })), [isTurned, inside, SHORT]) as Promise<Record<string, Box>>;

/** Waits for a picture that was begun after now, so that all that was done shows in it. */
const drawnAfresh = ({ page }: Phone) => page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))); }));

/** Swipes 100 px to the right, then walks with a push straight up the drawn page, 4 px past the ring's rim. */
async function lookAndWalk(phone: Phone, isTurned: boolean) {
  const at = (x: number, y: number) => (isTurned ? onGlass(x, y) : { x, y });
  const [x, , z, yaw] = await phone.place();
  for (const [type, along] of [['touchStart', 600], ['touchMove', 650], ['touchMove', 700]] as const) await phone.touch(type, at(along, 150));
  await phone.touch('touchEnd');
  await drawnAfresh(phone);
  const turnedTo = (await phone.place())[3];
  await phone.touch('touchStart', at(200, 300));
  await phone.touch('touchMove', at(200, 240));
  await phone.page.waitForFunction(([fromX, fromZ]: number[]) => {
    const [nowX, , nowZ] = document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ').map(Number);
    return Math.hypot(nowX - fromX, nowZ - fromZ) > 0.5;
  }, [x, z], { timeout: 20_000 });
  const stick = (await boxes(phone, isTurned))['move-stick'];
  await phone.touch('touchEnd');
  const [toX, , toZ] = await phone.place();
  return { yaw: turnedTo, turned: Math.atan2(Math.sin(turnedTo - yaw), Math.cos(turnedTo - yaw)), heading: Math.atan2(-(toX - x), -(toZ - z)), stick };
}

/** What the page of a phone held sideways is like when the phone has turned it itself. */
async function widePage() {
  const phone = await openPhone(true, '&debug', WIDE);
  await phone.session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 62, right: 34 } });
  await phone.open();
  await phone.made();
  const shown = await boxes(phone, false);
  await phone.picture('sideways-wide-page');
  const walked = await lookAndWalk(phone, false);
  await phone.page.tap('#cog');
  await phone.page.tap('#hint-read');
  const menu = await boxes(phone, false, '#options');
  await phone.page.locator('#choose').scrollIntoViewIfNeeded();
  await phone.page.tap('#choose');
  const chooser = await boxes(phone, false, '#chooser');
  await phone.context.close();
  return { shown, walked, menu, chooser };
}

/** With the rotation locked, the page is upright and the phone is not: all of it is drawn sideways, and works so. */
async function sideways() {
  // One castle at a time, or a machine without a graphics chip draws too few pictures to see a jump.
  const wide = await widePage();
  const upright = await openPhone(true, '&debug', UPRIGHT);
  const { page, touch } = upright;
  // The notch is at the top of the phone, and the home bar at its foot: on its side, at the left and the right.
  await upright.session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } });
  await upright.open();
  await page.waitForFunction(() => document.querySelector('#blueprint')!.classList.contains('shown'));
  await upright.picture('sideways-blueprint');
  await upright.made();

  async function areSame(what: string, expected: Record<string, Box>, inside?: string) {
    const all = await boxes(upright, true, inside);
    assert.deepEqual(Object.keys(all), Object.keys(expected), what);
    for (const [name, box] of Object.entries(all)) for (const side of ['left', 'top', 'right', 'bottom'] as const) {
      assert.ok(Math.abs(box[side] - expected[name][side]) < 1, `${what}: ${name} has its ${side} at ${box[side]}, not ${expected[name][side]}`);
    }
    return all;
  }
  const shown = await areSame('the page', wide.shown);
  assert.deepEqual(shown.view, { left: 0, top: 0, right: LONG, bottom: SHORT });
  for (const name of ['cog', 'move-stick', 'crouch', 'jump', 'look-hint']) assert.ok(shown[name], `${name} shows`);
  assert.equal(shown.cog.right, LONG - 8 - 34);
  await upright.picture('sideways-upright-page');
  step(`an upright page is drawn sideways, just as a wide one is: ${Object.keys(shown).length} parts in the same places, clear of the notch`);

  const clear = (all: Record<string, Box>) => {
    for (const [name, { left, top, right, bottom }] of Object.entries(all)) {
      if (!/^(crouch|jump|cog|play-button.*)$/.test(name)) continue;
      const hint = all['look-hint'];
      assert.ok(right <= hint.left || left >= hint.right || bottom <= hint.top || top >= hint.bottom, `${name} is clear of the hint to swipe`);
    }
  };
  clear(shown);

  // The same thumbs in the same drawn places.
  const [a, b] = [await lookAndWalk(upright, true), wide.walked];
  assert.ok(Math.abs(a.turned - turnOf(100)) < 0.01, `a swipe of 100 px along the drawn page turned ${a.turned}`);
  assert.equal(a.yaw, b.yaw);
  assert.ok(Math.abs(Math.sin(a.heading - a.yaw)) < 0.05 && Math.cos(a.heading - a.yaw) > 0, `forward is where the player looks: ${a.heading}, ${a.yaw}`);
  assert.ok(Math.abs(Math.sin(a.heading - b.heading)) < 0.05 && Math.cos(a.heading - b.heading) > 0, `the same way: ${a.heading}, ${b.heading}`);
  // The ring has followed the thumb a little.
  assert.deepEqual(a.stick, b.stick);
  assert.ok(Math.abs((a.stick.left + a.stick.right) / 2 - 200) < 1, 'the ring is under the thumb');
  step('a swipe along the drawn page turns the head, a push up the drawn stick walks forward, and both pages walk the same way');

  // Everything that can be pressed is hit where it is drawn, by a finger on the glass.
  const press = async (name: string) => {
    const { left, right, top, bottom } = (await boxes(upright, true))[name];
    const at = onGlass((left + right) / 2, (top + bottom) / 2);
    assert.equal(await page.evaluate(({ x, y }: { x: number; y: number }) => document.elementFromPoint(x, y)!.closest('[id], .play-button')!.id.replace(/^t(ee|oo)th$/, 'cog'), at), name);
    await touch('touchStart', at);
    await touch('touchEnd');
  };
  await press('crouch');
  await page.waitForFunction(() => document.querySelector('#crouch')!.classList.contains('held'));
  await press('crouch');
  const ground = (await upright.place())[1];
  // Watched from before the press: a slow machine draws only a picture or two of a jump.
  const jumped = page.waitForFunction((from: number) => Number(document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ')[1]) > from + 0.05, ground, limit);
  await press('jump');
  await jumped;
  await press('cog');
  await page.waitForSelector('#start-again');
  await press('hint-read');
  await areSame('the menu', wide.menu, '#options');
  await upright.picture('sideways-menu');
  step('the buttons are hit where they are drawn, and the menu is where a wide page has it');

  // The menu is scrolled up the drawn page, and a slider is dragged along it.
  const scrolled = (selector: string) => page.evaluate((one: string) => document.querySelector(one)!.scrollTop, selector);
  const drag = async (from: [number, number], to: [number, number]) => {
    await touch('touchStart', onGlass(...from));
    for (let k = 1; k <= 8; k++) await touch('touchMove', onGlass(from[0] + ((to[0] - from[0]) * k) / 8, from[1] + ((to[1] - from[1]) * k) / 8));
    await touch('touchEnd');
  };
  const menu = (await boxes(upright, true)).controls;
  await drag([menu.left + 4, 330], [menu.left + 4, 150]);
  await page.waitForFunction(() => document.querySelector('#controls')!.scrollTop > 50, null, limit);
  await page.locator('#look-sensitivity').scrollIntoViewIfNeeded();
  const slider = (await boxes(upright, true))['look-sensitivity'];
  const [middle, kept] = [(slider.top + slider.bottom) / 2, await scrolled('#controls')];
  assert.equal(await page.textContent('#look-percent'), '100%');
  await drag([slider.left + (slider.right - slider.left) * 0.3, middle], [slider.right - 2, middle]);
  assert.equal(await page.textContent('#look-percent'), '300%');
  assert.equal(await scrolled('#controls'), kept);
  await drag([slider.right - 2, middle], [slider.left + 2, middle]);
  assert.equal(await page.textContent('#look-percent'), '25%');
  await upright.picture('sideways-slider');
  await drag([(slider.left + slider.right) / 2, middle], [(slider.left + slider.right) / 2, middle - 90]);
  await page.waitForFunction((was: number) => document.querySelector('#controls')!.scrollTop > was + 30, kept, limit);
  assert.equal(await page.textContent('#look-percent'), '25%');
  step('a drag up the drawn menu scrolls it, and one along a slider moves the slider, and one up from it scrolls');

  // The phone turns its own page, and back, with the menu open.
  const before = { player: await upright.place(), made: await page.getAttribute('#view', 'data-made'), scroll: await scrolled('#controls') };
  for (const size of [WIDE, UPRIGHT]) {
    await page.setViewportSize(size);
    await drawnAfresh(upright);
    assert.deepEqual(await page.evaluate(() => { const { clientWidth, clientHeight } = document.querySelector('#view')!; return [clientWidth, clientHeight]; }), [LONG, SHORT]);
    assert.deepEqual({ player: await upright.place(), made: await page.getAttribute('#view', 'data-made'), scroll: await scrolled('#controls') }, before);
    assert.ok(await page.isVisible('#start-again'));
  }
  step('when the phone turns its own page, and back again, the player, the castle and the open menu stay');

  // The box that asks for a castle is lifted out of the page by the browser, and is turned all the same.
  await page.locator('#choose').scrollIntoViewIfNeeded();
  await press('choose');
  const asks = await areSame('the chooser', wide.chooser, '#chooser');
  assert.ok(asks['close-chooser'] && asks.floors.left > 0 && asks.floors.right < LONG);
  await upright.picture('sideways-chooser');
  await drag([300, 330], [300, 100]);
  await page.waitForFunction(() => document.querySelector('#chooser')!.scrollTop > 50, null, limit);
  await page.locator('#close-chooser').scrollIntoViewIfNeeded();
  await page.tap('#close-chooser');
  step('the box to choose a castle is drawn sideways too, fits, and scrolls');

  // With the prototypes on there are four more buttons, and the heist has its words in the top left.
  await page.evaluate(() => { for (const id of ['#prototypes', '#heist-switch']) document.querySelector<HTMLElement>(id)!.click(); });
  await page.reload();
  await upright.made();
  await page.evaluate(() => { document.querySelector<HTMLElement>('#look-hint')!.hidden = false; });
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')!.dataset.play?.includes('quiver'));
  await page.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts as you set out'), null, limit);
  // On the road the words fade after a few seconds, which may have passed: shown again, to see where they are.
  await page.evaluate(() => document.querySelector('#heist')!.classList.remove('faded'));
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#heist')!).opacity === '1', null, limit);
  const playing = await boxes(upright, true);
  assert.equal(Object.keys(playing).filter((name) => name.startsWith('play-button')).length, 5);
  clear(playing);
  assert.deepEqual([playing.heist.left, playing.heist.top], [62 + 10, 10]);
  assert.ok(playing.heist.right < playing.cog.left && playing.heist.right - playing.heist.left > playing.heist.bottom - playing.heist.top, 'the words of the heist');
  await upright.picture('sideways-prototypes');
  step('the hint to swipe is clear of every button, with the prototypes on and off, and the words of the heist are clear of the notch');

  // What goes wrong is told the right way up as well.
  await page.evaluate(() => document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await page.waitForFunction(() => /stopped the graphics/.test(document.querySelector('#making')!.textContent!), null, limit);
  const notice = (await boxes(upright, true)).making;
  assert.ok(notice.right - notice.left > notice.bottom - notice.top && notice.left > 0 && notice.right < LONG, `the notice: ${JSON.stringify(notice)}`);
  await upright.picture('sideways-notice');
  assert.match(await upright.panel(), /^Errors: none$/m);
  step('a notice of what went wrong is drawn sideways, and none of this threw an error');
  await upright.context.close();
}

async function heist() {
  const phone = await openPhone(true);
  const { page, context } = phone;
  await phone.open();
  await phone.made();
  assert.equal(await page.isVisible('#heist'), false);
  step('the heist is off at first: no words over the view');

  await page.tap('#cog');
  await page.locator('#heist-switch').scrollIntoViewIfNeeded();
  await page.tap('#heist-switch');
  await page.tap('#view', { position: { x: 420, y: 200 } });
  await page.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts as you set out'), null, limit);
  await phone.picture('heist-the-road');
  const box = (selector: string) => page.locator(selector).first().evaluate((one: Element) => {
    const { left, top, right, bottom } = one.getBoundingClientRect();
    return { left, top, right, bottom };
  });
  const words = await box('#heist');
  assert.ok(words.left >= 0 && words.top >= 0 && words.right <= 844 && words.bottom <= 340, `the words on the screen: ${JSON.stringify(words)}`);
  for (const other of ['#cog', '#move-stick', '#crouch', '#look-hint']) {
    if (!await page.isVisible(other)) continue;
    const them = await box(other);
    const overlaps = words.left < them.right && them.left < words.right && words.top < them.bottom && them.top < words.bottom;
    assert.ok(!overlaps, `the words ${JSON.stringify(words)} are clear of ${other} ${JSON.stringify(them)}`);
  }
  const size = await page.locator('#heist p').first().evaluate((one: Element) => parseFloat(getComputedStyle(one).fontSize));
  assert.ok(size >= 14, `words ${size} px high`);
  step('the cog\'s Heist switch turns it on: one line in the top left, clear of the cog, the stick and the buttons');

  // At its tallest while the clock runs: a step just ticked, the line, and the beat with where it goes.
  await page.evaluate(() => {
    const { castle, placePlayer } = (window as any).castleChecks;
    const [x, y] = castle().dressed.storeys.cells.get(castle().plan.gate.cell).centre;
    placePlayer(x, 0.02, -y, 0);
  });
  await page.waitForFunction(() => (window as any).castleChecks.heist.guiding?.segments.length > 2, null, limit);
  await page.evaluate(() => {
    const { castle, placePlayer, heist } = (window as any).castleChecks;
    const { storeys } = castle().dressed;
    // Not one with a shot in it, which puts the heist's words away.
    const { game } = heist.plan.beats[heist.clock.beat];
    const next = heist.guiding.segments.find(({ room }: { room: string }, i: number) => i > 0 && room !== game?.room);
    const room = storeys.plan.rooms.find(({ id }: { id: string }) => id === next.room);
    const [x, y] = storeys.cells.get(room.cells[0]).centre;
    placePlayer(x, (next.floor - 1) * 2 + 0.02, -y, 0);
  });
  // Measured as it shows: the tick is gone again after a few seconds.
  const tallest = await (await page.waitForFunction(() => {
    if (!document.querySelector('#heist .heist-done')) return false;
    const { left, top, right, bottom } = document.querySelector('#heist')!.getBoundingClientRect();
    return { left, top, right, bottom };
  }, null, limit)).jsonValue() as { left: number; top: number; right: number; bottom: number };
  await phone.picture('heist-a-step-ticked');
  assert.ok(tallest.left >= 0 && tallest.top >= 0 && tallest.right <= 844 && tallest.bottom <= 340, `the words on the screen: ${JSON.stringify(tallest)}`);
  for (const other of ['#cog', '#move-stick', '#crouch', '#look-hint']) {
    if (!await page.isVisible(other)) continue;
    const them = await box(other);
    const overlaps = tallest.left < them.right && them.left < tallest.right && tallest.top < them.bottom && them.top < tallest.bottom;
    assert.ok(!overlaps, `the words ${JSON.stringify(tallest)} are clear of ${other} ${JSON.stringify(them)}`);
  }
  step(`with a step ticked, the line and the beat, three lines, the words are still clear of the cog, the stick and the buttons: ${Math.round(tallest.bottom - tallest.top)} px high`);

  // Each transition between the crew on its own, as the cog's *Cuts* and *Try a cut* play it, on a phone held sideways;
  // and the copy of the last picture, taken in the picture it is drawn in, has a picture in it: an iPhone hands back an
  // empty one otherwise.
  for (const kind of ['wipe', 'iris', 'straight'] as const) {
    await page.evaluate((kind: string) => {
      const select = document.querySelector<HTMLSelectElement>('#heist-cuts')!;
      select.value = kind;
      select.dispatchEvent(new Event('change'));
      document.querySelector<HTMLButtonElement>('#heist-try-cut')!.click();
    }, kind);
    // Held as it begins, and put part of its way for its picture: a slow machine draws too few pictures to catch it.
    await page.waitForFunction(() => { const checks = (window as any).castleChecks; if (!checks.cut().isPlaying) return false; checks.hold(true); return true; }, null, { ...limit, polling: 'raf' });
    await page.evaluate((t: number) => (window as any).castleChecks.seekCut(t), kind === 'straight' ? 0.2 : 0.4);
    await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    await phone.picture(`heist-cut-${kind}`);
    await page.evaluate(() => (window as any).castleChecks.hold(false));
    const copied = await page.evaluate(() => (window as any).castleChecks.cut().copied);
    assert.equal(copied, true, `the copy of the picture for a ${kind} has nothing in it`);
    await page.waitForFunction(() => !(window as any).castleChecks.cut().isPlaying && !(window as any).castleChecks.heist.isCutting, null, limit);
  }
  step('each transition plays on its own from the cog, over the whole picture, and its copy of the last picture is not empty');

  await page.reload();
  await phone.made();
  await page.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts as you set out'), null, limit);
  await page.tap('#cog');
  await page.locator('#heist-switch').scrollIntoViewIfNeeded();
  await page.tap('#heist-switch');
  await page.tap('#view', { position: { x: 420, y: 200 } });
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#heist')?.hidden !== false);
  step('it stays on at the next visit, and the switch turns it off again');
  await context.close();
}

/** The form that chooses a castle, on a page whose address asks for a seed alone. */
/** A rough minigame can be left: its button is large enough, and not where the thumb on the big button comes. */
async function leavesIt() {
  for (const viewport of [{ width: 844, height: 340 }, UPRIGHT]) {
    const phone = await openPhone(true, '', viewport);
    const { page, context } = phone;
    await phone.open();
    await phone.made();
    const said = await page.evaluate(() => (window as any).castleChecks.minigames.begin('barge', 2, 3, () => { document.body.dataset.left = 'yes'; }, undefined, { isRough: true }));
    assert.equal(said, true);
    const leave = page.locator('#minigame-actions [data-action="leave it"]');
    await leave.waitFor({ timeout: 90_000 });
    await phone.picture(`leave-it-${viewport.width}`);
    const boxOf = (selector: string) => page.locator(selector).evaluate((one: Element) => { const { left, top, right, bottom } = one.getBoundingClientRect(); return { left, top, right, bottom }; });
    const own = await boxOf('#minigame-actions [data-action="leave it"]');
    const across = [own.right - own.left, own.bottom - own.top];
    assert.ok(Math.min(...across) >= 44, `large enough for a thumb: ${across}`);
    assert.ok(own.left >= 0 && own.top >= 0 && own.right <= viewport.width && own.bottom <= viewport.height, `on the screen: ${JSON.stringify(own)}`);
    /** Between the nearest edges of the two, in pixels. */
    const apart = (other: typeof own) => Math.hypot(Math.max(0, other.left - own.right, own.left - other.right), Math.max(0, other.top - own.bottom, own.top - other.bottom));
    for (const [other, least] of [['#jump', 60], ['#cog', 4], ['#minigame-actions [data-action="again"]', 8], ['#minigame', 4]] as const) {
      const far = apart(await boxOf(other));
      assert.ok(far >= least, `${other} is ${far.toFixed(0)} px from it, and at least ${least}`);
    }
    await leave.tap();
    await page.waitForFunction(() => document.body.dataset.left === 'yes', null, limit);
    await context.close();
    step(`a rough minigame is left by a button of ${across.map(Math.round).join(' by ')} px, away from the thumb, on a page ${viewport.width} px wide`);
  }
}

async function form() {
  const phone = await openPhone(true);
  const { page, context } = phone;
  await page.goto('http://localhost:4395/castle/?seed=8863');
  await phone.made();
  const madeOf = async () => new URL(await page.locator('#this-castle').evaluate((link: HTMLAnchorElement) => link.href)).searchParams;
  const first = await madeOf();
  assert.deepEqual([first.get('seed'), first.get('symmetry') !== null, first.get('wall') !== null], ['8863', true, true]);
  step(`a castle asked for by its seed alone has a link that names its symmetry and wall: ${first}`);

  const open = async () => {
    await page.tap('#cog');
    await page.locator('#choose').scrollIntoViewIfNeeded();
    await page.tap('#choose');
  };
  const value = (id: string) => page.locator(`#${id}`).inputValue() as Promise<string>;
  await open();
  assert.deepEqual([await value('symmetry'), await value('wall'), await value('site'), await value('magic')], ['any', 'any', 'any', '2']);
  for (const id of ['symmetry', 'wall']) assert.equal(await page.locator(`#${id} option`).first().textContent(), 'Any');
  assert.equal(await page.isEnabled('#build'), true);
  await phone.picture('form-any');
  step('the form offers any symmetry and any wall first, and magic 2');

  await page.selectOption('#symmetry', 'quarterTurn');
  assert.equal(await page.isVisible('#without'), false);
  await page.selectOption('#wall', 'square');
  assert.equal(await page.textContent('#without'), 'With this symmetry and wall there is no space for routes that go down or open stairwells, so this castle will have none.');
  assert.equal(await page.isEnabled('#build'), true);
  await page.locator('#without').scrollIntoViewIfNeeded();
  await phone.picture('form-without');
  step('it says what a castle with that symmetry and wall goes without');

  // Set by hand, both are kept, and four stairwells leave no path to go down.
  await page.locator('#descents ~ [data-step="1"]').tap();
  await page.locator('#descents').locator('xpath=preceding-sibling::button').tap();
  await page.locator('#wells ~ [data-step="1"]').tap();
  await page.locator('#wells').locator('xpath=preceding-sibling::button').tap();
  assert.deepEqual([await value('descents'), await value('wells')], ['1', '1']);
  assert.match((await page.textContent('#refusal'))!, /^A path that climbs by an open stairwell does not go down again/);
  assert.equal(await page.isEnabled('#build'), false);
  step('what is set by hand is not given up: it is refused, with the reason');

  await page.locator('#descents').locator('xpath=preceding-sibling::button').tap();
  await page.locator('#wells').locator('xpath=preceding-sibling::button').tap();
  await page.tap('#build');
  await page.waitForFunction(() => document.body.classList.contains('making'));
  await phone.made();
  const built = await madeOf();
  assert.deepEqual([built.get('symmetry'), built.get('wall')], ['quarterTurn', 'square']);
  step(`the castle built is the one chosen: ${built}`);
  await open();
  assert.deepEqual([await value('symmetry'), await value('wall'), await value('site'), await value('wells')], ['quarterTurn', 'square', 'any', '0']);
  step('the form opens again with what was chosen');

  // A link names the symmetry and the wall of its castle, and *New castle* has others.
  await page.goto('http://localhost:4395/castle/?seed=8863&symmetry=mirror&wall=square');
  await phone.made();
  await page.tap('#cog');
  await page.tap('#new-castle');
  await page.waitForFunction(() => document.body.classList.contains('making'));
  await phone.made();
  await open();
  assert.deepEqual([await value('symmetry'), await value('wall')], ['any', 'any']);
  step('after a link, New castle leaves the symmetry and the wall to the seed again');
  await context.close();
}

try {
  if (process.argv[3] === 'heist') await heist();
  else if (process.argv[3] === 'sideways') await sideways();
  else if (process.argv[3] === 'prototypes') await prototypes();
  else if (process.argv[3] === 'crown') await wearsCrown();
  else if (process.argv[3] === 'views') await views();
  else if (process.argv[3] === 'form') await form();
  else if (process.argv[3] === 'leave') await leavesIt();
  else if (process.argv[3] !== 'swipes') {
    // More castles at a time than this, and a machine without a graphics chip takes minutes for each.
    await Promise.all([walks(false), walks(true), hintsOnce()]);
    await Promise.all([copies(), saysWhatFails()]);
    await prototypes();
    await wearsCrown();
    await views();
    await form();
    await heist();
    await leavesIt();
    await sideways();
  }
  if (!['prototypes', 'crown', 'views', 'heist', 'sideways', 'form', 'leave'].includes(process.argv[3])) await swipes();
} finally {
  await browser.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}
