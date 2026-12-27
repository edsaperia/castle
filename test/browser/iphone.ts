// The castle as far as an iPhone can be imitated in Chromium, held sideways, on `vite preview` of the build:
//   node test/browser/iphone.ts [folder for screenshots, or -] [swipes | prototypes | crown | views | form]
// With `swipes`, only looking round is tried; with `prototypes`, only the prototypes' controls; with `crown`, only the
// crown; with `views`, only the third-person view and its switch; with `form`, only the form that chooses a castle.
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
const address = 'http://localhost:4395/castle/?seed=12&floors=2&paths=1&rooms=1&symmetry=none&wall=square';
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
  await touch('touchStart', { x: 100, y: 190 }, { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2 });
  await touch('touchEnd', { x: 100, y: 190 });
  await page.waitForFunction((from: number) => Number(document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ')[1]) > from + 0.05, y0, limit);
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
  const phone = await openPhone(true, '&play');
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
  assert.match(text, /^Castle: seed 12, \?seed=12&floors=2&paths=1&rooms=1&symmetry=none&wall=square$/m);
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

  await page.tap('#cog');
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
  await page.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts at the gate'), null, limit);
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

  await page.reload();
  await phone.made();
  await page.waitForFunction(() => document.querySelector('#heist')?.textContent?.includes('The clock starts at the gate'), null, limit);
  await page.tap('#cog');
  await page.locator('#heist-switch').scrollIntoViewIfNeeded();
  await page.tap('#heist-switch');
  await page.tap('#view', { position: { x: 420, y: 200 } });
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#heist')?.hidden !== false);
  step('it stays on at the next visit, and the switch turns it off again');
  await context.close();
}

/** The form that chooses a castle, on a page whose address asks for a seed alone. */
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
  await context.close();
}

try {
  if (process.argv[3] === 'heist') await heist();
  else if (process.argv[3] === 'prototypes') await prototypes();
  else if (process.argv[3] === 'crown') await wearsCrown();
  else if (process.argv[3] === 'views') await views();
  else if (process.argv[3] === 'form') await form();
  else if (process.argv[3] !== 'swipes') {
    // More castles at a time than this, and a machine without a graphics chip takes minutes for each.
    await Promise.all([walks(false), walks(true), hintsOnce()]);
    await Promise.all([copies(), saysWhatFails()]);
    await prototypes();
    await wearsCrown();
    await views();
    await form();
    await heist();
  }
  if (!['prototypes', 'crown', 'views', 'heist', 'form'].includes(process.argv[3])) await swipes();
} finally {
  await browser.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}
