// The minigames in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/minigames.ts [folder for pictures, or -]
// `minigames.html` opens the climb it is asked for; the right thumb's tap anywhere on its half of the picture leaps and
// the left thumb's stick points; the words keep clear of the cog and the thumbs; a climb played by a script through the
// same controls goes over the top on to the wall-walk, with its card, and is heard on the way, each thing once; *Again*
// begins it afresh; and with no minigame asked for there is nothing of it on the page. The shot steadies while the right
// thumb is held, and looses when it lets go. CI does not run it; it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-minigames-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4396, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const phone = async (width: number, height: number) => browser.newContext({ viewport: { width, height }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const errors: string[] = [];
const page = await (await phone(844, 390)).newPage();
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string, of = page) => { if (pictures) await of.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const run = <T>(read: string) => page.evaluate((read: string) => new Function('minigames', 'run', `return ${read}`)((window as any).castleChecks.minigames, (window as any).castleChecks.minigames.playing?.run), read) as Promise<T>;
const isBegun = () => page.waitForFunction(() => (window as any).castleChecks?.minigames.isPlaying && !document.body.classList.contains('making'), null, limit);

// The page that chooses one.
await page.goto('http://localhost:4396/castle/minigames.html');
await page.locator('#rounds .choice', { hasText: '3' }).click();
await page.fill('#seed', '6');
await page.selectOption('#time', 'night');
await picture('minigames-1-choosing');
await page.click('#play');
await isBegun();
assert.equal(await run('minigames.playing.round'), 3);
assert.match(page.url(), /minigame=climb&round=3&seed=6&time=night/);
step('minigames.html opens the climb at the round, in the castle and at the hour asked for');

// The words keep clear of the cog, the stick and the button, and of each other.
await page.evaluate(() => { document.querySelector('#minigame-now')!.textContent = 'The paws are tired. Find a ledge. The paws are.'; document.querySelector('#minigame-now')!.classList.add('shown'); });
const boxes = await Promise.all(['#minigame', '#minigame-now', '#minigame-meter', '#cog', '#jump', '#move-stick'].map(async (selector) => ({ selector, ...(await page.locator(selector).boundingBox())! })));
boxes.forEach((a, i) => boxes.slice(0, i).forEach((b) => {
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.selector} lies over ${b.selector}`);
}));
step('the words, the grip, the cog, the stick and the button keep clear of each other');

// By thumb: the left one points, and the right one taps the picture, not the button.
const touch = await page.context().newCDPSession(page);
const point = (type: string, touchPoints: { x: number; y: number; id: number }[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
const aim = await run<{ x: number; y: number }>(`(() => { const [a, b] = run.climb.holds; const far = Math.hypot(b.u - a.u, b.v - a.v); return { x: (b.u - a.u) / far, y: (b.v - a.v) / far }; })()`);
await point('touchStart', [{ x: 120, y: 280, id: 1 }]);
await point('touchMove', [{ x: 120 + aim.x * 52, y: 280 - aim.y * 52, id: 1 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.aim?.hold === 1, null, { timeout: 10_000 });
await picture('minigames-2-pointing');
await point('touchStart', [{ x: 120 + aim.x * 52, y: 280 - aim.y * 52, id: 1 }, { x: 600, y: 200, id: 2 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.happenings.some(({ kind }: { kind: string }) => kind === 'leap' || kind === 'hook'), null, { timeout: 10_000 });
await point('touchEnd', []);
step('the left thumb points and a tap anywhere on the right leaps');

/** Writes down what the minigame tells of and what is played, from now on. */
const listen = () => page.evaluate(() => {
  const { minigames, sounds } = (window as any).castleChecks;
  const { run } = minigames.playing;
  const kept = ((window as any).kept = { told: [] as string[], heard: [] as string[] });
  let last = run.happenings.at(-1)?.number ?? 0;
  const { heard } = sounds;
  const push = heard.push;
  heard.push = (...names: string[]) => { kept.heard.push(...names); return push.apply(heard, names); };
  const look = () => {
    for (const { kind, number } of run.happenings) if (number > last) kept.told.push(kind);
    last = run.happenings.at(-1)?.number ?? last;
    if (!run.result) requestAnimationFrame(look);
  };
  look();
});
const count = (all: string[], ...names: string[]) => all.filter((one) => names.includes(one)).length;
const said = (all: string[]) => [...new Set(all)].map((name) => `${name} ${count(all, name)}`).join(', ');
/** Plays it to its end, well, through what the stick and the button ask for: along the way up, waiting for the guard. */
const playItOut = () => page.evaluate(() => {
  const { minigames } = (window as any).castleChecks;
  const { playing } = minigames;
  const { run } = playing;
  const { holds } = run.climb;
  const way = holds.map((_: unknown, i: number) => i).filter((i: number) => holds[i].isOnWay);
  const tick = playing.tick;
  let pressed = -1;
  playing.tick = (seconds: number) => {
    const { doing } = run;
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    if (doing.kind === 'swings') asked.press = run.aim?.hold === way[way.indexOf(doing.beam) + 1];
    else if (doing.kind === 'holds') {
      const next = holds[way[way.indexOf(doing.hold) + 1] ?? 0];
      const [du, dv] = [next.u - run.spot.u, next.v - run.spot.v];
      const far = Math.hypot(du, dv);
      const isWatched = run.guard && Math.abs(run.guard.u - run.spot.u) < 1.7;
      Object.assign(asked, { right: du / far, up: dv / far, press: !isWatched && run.time - doing.since > 0.3 && run.time - pressed > 0.4 });
      if (asked.press) pressed = run.time;
    }
    tick.call(playing, seconds, asked);
  };
});
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 30_000 });
await playItOut();
await listen();
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.seconds > 6, null, limit);
await picture('minigames-3-climbing');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('minigames-4-over-the-top');
const [grade, card] = [await run<string>('minigames.playing.result.grade'), await page.textContent('#minigame-card')];
assert.notEqual(grade, 'badly');
assert.match(card!, /Over the top.*in the plan.*Again.*Round 4.*Round 2.*Another wall/s);
const [onWalk, player] = [await run<{ x: number; y: number; z: number }>('minigames.playing.ends'), (await page.getAttribute('#view', 'data-player'))!.split(' ').map(Number)];
assert.ok(Math.hypot(onWalk.x - player[0], onWalk.y - player[1], onWalk.z - player[2]) < 0.1, `the player is at ${player}, and the climb ends at ${JSON.stringify(onWalk)}`);
step(`a climb played out ends on the wall-walk, ${grade}: "${card!.slice(0, 80)}…"`);

const { told, heard } = await page.evaluate(() => (window as any).kept) as Record<'told' | 'heard', string[]>;
// The two are looked at one after the other in a picture, so that one may be on this side of the beginning for either.
for (const [kind, name] of [['catch', 'paws catch'], ['hook', 'hook thrown'], ['swing', 'hook bites'], ['crumbles', 'stone lands'], ['heard', 'who is there']]) {
  assert.ok(Math.abs(count(told, kind) - count(heard, name)) <= 1, `${kind} ${count(told, kind)} times, and “${name}” ${count(heard, name)} times`);
}
assert.ok(count(heard, 'paws catch') > 3);
step(`it is heard: ${said(heard)}`);

await page.locator('#minigame-card button', { hasText: 'Again' }).click();
await isBegun();
assert.ok(await run<number>('run.time') < 5);
assert.equal(await page.locator('#minigame-card').isVisible(), false);
step('Again begins it afresh');

// On a phone whose own page is upright, the page is drawn sideways, and the right thumb is towards its foot.
const upright = await (await phone(390, 844)).newPage();
upright.on('pageerror', (error: Error) => errors.push(`upright: ${error.message}`));
await upright.goto('http://localhost:4396/castle/?minigame=climb&round=1&seed=6&time=noon');
await upright.waitForFunction(() => (window as any).castleChecks?.minigames.isPlaying && !document.body.classList.contains('making'), null, limit);
await picture('minigames-5-upright', upright);
const seen = (await upright.locator('#jump').boundingBox())!;
assert.ok(seen.x < 200 && seen.y > 600, `the button is at ${JSON.stringify(seen)}`);
await upright.touchscreen.tap(200, 600);
await upright.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.happenings.length > 0, null, { timeout: 10_000 });
await upright.close();
step('on an upright phone it is drawn sideways, and a tap on its right half presses the button');

// The shot: held to steady, let go to shoot.
await page.goto('http://localhost:4396/castle/?minigame=shot&round=1&seed=6&time=night');
await isBegun();
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.seconds > 0.5, null, limit);
await picture('minigames-6-the-shot');
await point('touchStart', [{ x: 650, y: 200, id: 3 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.steady > 0.95, null, { timeout: 10_000 });
assert.equal(await run('run.bolts'), 5);
await picture('minigames-7-steady');
await point('touchMove', [{ x: 610, y: 200, id: 3 }]);
await point('touchEnd', []);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.bolts === 4, null, { timeout: 10_000 });
step('the shot steadies while the right thumb is held, and looses a bolt when it lets go');
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 30_000 });
await listen();
/** Turns the bow to each mark, over it by the bolt's fall, and lets go when the ring says that it would hit. */
await page.evaluate(() => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  let heldFor = 0;
  playing.tick = (seconds: number) => {
    const mark = run.hitAt.findIndex((at: number | undefined) => at === undefined);
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    if (mark >= 0) {
      const [at, from] = [run.middle(mark), run.camera];
      const [dx, dy, dz] = [at.x - from.x, at.y + 0.04 - from.y, at.z - from.z];
      const side = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - run.yaw), Math.cos(Math.atan2(-dx, -dz) - run.yaw));
      const up = Math.atan2(dy, Math.hypot(dx, dz)) - run.pitch;
      const gap = Math.hypot(side, up) || 1;
      const push = Math.min(1, gap / 0.04);
      heldFor = run.winding === 0 && gap < 0.1 && !(heldFor > 0.5 && run.isOn) ? heldFor + seconds : 0;
      Object.assign(asked, { right: (-side / gap) * push, up: (up / gap) * push, isHeld: heldFor > 0 });
    }
    tick.call(playing, seconds, asked);
  };
});
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.hitAt.some((at: number | undefined) => at !== undefined), null, limit);
await picture('minigames-8-a-hit');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('minigames-9-shot-out');
assert.equal(await run('run.hitAt.every((at) => at !== undefined)'), true);
assert.match((await page.textContent('#minigame-card'))!, /Every one|Done/);
step(`the lanterns are put out: "${(await page.textContent('#minigame-card'))!.slice(0, 60)}…"`);

const shot = await page.evaluate(() => (window as any).kept) as Record<'told' | 'heard', string[]>;
for (const [kinds, name] of [[['loosed'], 'bow looses'], [['wound'], 'bow is ready'], [['missed'], 'bolt on stone'], [['hit', 'centre'], 'glass breaks']] as const) {
  assert.ok(Math.abs(count(shot.told, ...kinds) - count(shot.heard, name)) <= 1, `${kinds} ${count(shot.told, ...kinds)} times, and “${name}” ${count(shot.heard, name)} times`);
}
assert.ok(count(shot.heard, 'glass breaks') >= 1 && count(shot.heard, 'heart beats') >= 1);
step(`the shot is heard: ${said(shot.heard)}`);

// With none asked for, nothing of it.
await page.goto('http://localhost:4396/castle/?seed=6&time=noon');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
assert.equal(await run('minigames.isPlaying'), false);
assert.equal(await page.locator('#minigame').isVisible(), false);
assert.equal(await page.textContent('#jump'), 'Jump');
step('with no minigame asked for, there is none');

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));
