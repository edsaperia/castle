// The minigames in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/minigames.ts [folder for pictures, or -]
// `minigames.html` opens the climb it is asked for; the holds in reach have a button each, a thumb wide, clear of the words
// and of each other, with no stick and nothing in the corner, and one thumb after the other takes the climber up by them, and
// so does a key; a climb played by a script through what those tell goes over the top on to the wall-walk, with its card, and is heard on the way, each thing once; *Again*
// begins it afresh; and with no minigame asked for there is nothing of it on the page. The shot steadies while the right
// thumb is held, and looses when it lets go. The drop is played out,
// with what comes down on the floor told to the guards. The lock's pieces go in by touch, on an upright page too. Dog's push: the
// stick walks a square, a thumb on an arrow of a crate moves it one, *Begin again* by thumb,
// and played out it ends with every plate held, heard. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playClimbOut } from '../helpers/playClimb.ts';
import { playDropOut } from '../helpers/playDrop.ts';
import { playGlideOut } from '../helpers/playGlide.ts';
import { playPushOut } from '../helpers/playPush.ts';
import { playShotOut } from '../helpers/playShot.ts';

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

// The words keep clear of the cog and of each other.
await page.evaluate(() => { document.querySelector('#minigame-now')!.textContent = 'The paws are tired. Find a ledge. The paws are.'; document.querySelector('#minigame-now')!.classList.add('shown'); });
const boxes = await Promise.all(['#minigame', '#minigame-now', '#minigame-meter', '#cog'].map(async (selector) => ({ selector, ...(await page.locator(selector).boundingBox())! })));
boxes.forEach((a, i) => boxes.slice(0, i).forEach((b) => {
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.selector} lies over ${b.selector}`);
}));
step('the words, the grip and the cog keep clear of each other');

// By thumbs, one after the other, each on the button of a hold.
for (const corner of ['#jump', '#crouch', '#move-stick']) assert.equal(await page.isVisible(corner), false, `${corner} on the wall`);
const touch = await page.context().newCDPSession(page);
const point = (type: string, touchPoints: { x: number; y: number; id: number }[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
interface Hold { id: string; key: string; x: number; y: number }
const holds = (of = page): Promise<Hold[]> => of.evaluate(() => (window as any).castleChecks.deeds().filter(({ isShown }: any) => isShown).map(({ deed, at }: any) => ({ id: deed.id, key: deed.key, ...at })));
/** Until those that can be pressed now are up: for a picture after a leap the last ones still are. */
const aHold = (of = page) => of.waitForFunction(() => { const { playing } = (window as any).castleChecks.minigames; return ['holds', 'swings'].includes(playing.run.doing.kind) && playing.run.offers.length > 0 && playing.run.offers.every(({ hold }: any) => (window as any).castleChecks.deeds().some(({ deed, isShown }: any) => isShown && deed.id === `hold ${hold}`)); }, null, { timeout: 20_000 });
const leaps = (of = page): Promise<number> => of.evaluate(() => (window as any).castleChecks.minigames.playing.run.leaps);
await aHold();
// They have come up whole.
await page.waitForTimeout(400);
interface Edges { left: number; right: number; top: number; bottom: number }
const drawn: Edges[] = await page.evaluate(() => [...document.querySelectorAll('.deed.is-there')].map((one) => { const { left, right, top, bottom } = one.getBoundingClientRect(); return { left, right, top, bottom }; }));
const kept = await page.evaluate(() => ['#minigame', '#minigame-now.shown', '#minigame-meter.shown', '#cog'].flatMap((one) => { const own = document.querySelector(one)?.getBoundingClientRect(); return own ? [{ left: own.left, right: own.right, top: own.top, bottom: own.bottom }] : []; }));
assert.ok(drawn.length >= 1 && drawn.length <= 3, `${drawn.length} buttons`);
drawn.forEach((one: Edges, i: number) => {
  assert.ok(one.right - one.left >= 56 && one.left >= 0 && one.top >= 0 && one.right <= 844 && one.bottom <= 390, JSON.stringify(one));
  for (const other of kept) assert.ok(one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top, `${JSON.stringify(one)} over ${JSON.stringify(other)}`);
  // Round ones, whose middles are further apart than either is wide.
  for (const other of drawn.slice(0, i)) assert.ok(Math.hypot(one.left - other.left, one.top - other.top) >= one.right - one.left, 'two buttons touch');
});
await picture('minigames-2-holds');
for (let i = 0; i < 2; i++) {
  await aHold();
  const [before, [{ x, y }]] = [await leaps(), await holds()];
  await point('touchStart', [{ x, y, id: i + 1 }]);
  await point('touchEnd', []);
  // On the rope a press at the wrong time is a fumble, and no leap.
  await page.waitForFunction((before: number) => { const { run } = (window as any).castleChecks.minigames.playing; return run.leaps > before || run.happenings.some(({ kind }: { kind: string }) => ['fumble', 'lets go'].includes(kind)); }, before, { timeout: 10_000 });
}
assert.ok(await leaps() > 0);
step(`the holds in reach have a button each (${drawn.length} at first), clear of all else, and one thumb after the other presses them`);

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
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 30_000 });
await playClimbOut(page);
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
// One castle at a time: the first page would go on drawing its own.
await page.goto('about:blank');
const upright = await (await phone(390, 844)).newPage();
upright.on('pageerror', (error: Error) => errors.push(`upright: ${error.message}`));
await upright.goto('http://localhost:4396/castle/?minigame=climb&round=1&seed=6&time=noon');
await upright.waitForFunction(() => (window as any).castleChecks?.minigames.isPlaying && !document.body.classList.contains('making'), null, limit);
await picture('minigames-5-upright', upright);
await aHold(upright);
await upright.waitForTimeout(400);
// Where it is drawn on the glass, whichever way the page is turned.
const glass = (await upright.locator('.deed.is-there').first().boundingBox())!;
await upright.touchscreen.tap(glass.x + glass.width / 2, glass.y + glass.height / 2);
await upright.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.happenings.length > 0, null, { timeout: 10_000 });
await upright.close();
step('on an upright phone it is drawn sideways, and a tap on a hold leaps to it');

// On a computer: by the key that is written on it, and by a click, for the mouse is free.
const desk = await (await browser.newContext({ viewport: { width: 1100, height: 620 }, serviceWorkers: 'block' })).newPage();
desk.on('pageerror', (error: Error) => errors.push(`computer: ${error.message}`));
await desk.goto('http://localhost:4396/castle/?minigame=climb&round=1&seed=6&time=noon');
await desk.waitForFunction(() => (window as any).castleChecks?.minigames.isPlaying && !document.body.classList.contains('making'), null, limit);
await aHold(desk);
await desk.waitForTimeout(400);
await picture('minigames-6-computer', desk);
const [{ key }] = await holds(desk);
assert.equal(await desk.locator('.deed.is-there .deed-key').first().textContent(), key.replace('Key', ''));
await desk.keyboard.press(key);
await desk.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.leaps === 1, null, { timeout: 10_000 });
await aHold(desk);
const [clicked] = await holds(desk);
await desk.mouse.click(clicked.x, clicked.y);
await desk.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.leaps === 2, null, { timeout: 10_000 });
assert.equal(await desk.evaluate(() => document.pointerLockElement), null);
await desk.close();
step(`on a computer a hold is pressed by its own key (${key.replace('Key', '')} at first), or clicked`);

// The glide: the bat flies it, whoever is played, and the left thumb steers.
await page.goto('http://localhost:4396/castle/?minigame=glide&round=1&seed=6&time=night');
await isBegun();
await page.waitForFunction(() => (window as any).castleChecks.fox()?.animal === 'bat' && (window as any).castleChecks.minigames.playing.seconds > 0.3, null, limit);
const words = await Promise.all(['#minigame', '#minigame-now', '#cog', '#jump', '#move-stick'].map(async (selector) => ({ selector, ...(await page.locator(selector).boundingBox())! })));
words.forEach((a, i) => words.slice(0, i).forEach((b) => {
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.selector} lies over ${b.selector}`);
}));
await point('touchStart', [{ x: 120, y: 280, id: 5 }]);
await point('touchMove', [{ x: 172, y: 280, id: 5 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.right > 0.6, null, { timeout: 10_000 });
await point('touchStart', [{ x: 172, y: 280, id: 5 }, { x: 600, y: 200, id: 6 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.flaps === 4, null, { timeout: 10_000 });
await point('touchEnd', []);
step('the glide is the bat’s: the left thumb steers, a tap on the right flaps, and its words keep clear');
await picture('minigames-g1-the-glide');
await playGlideOut(page);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.seconds > 9, null, limit);
await picture('minigames-g2-by-the-castle');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('minigames-g3-in');
const glideCard = await page.textContent('#minigame-card');
assert.match(glideCard!, /In at the window.*in the plan.*middle.*Again.*Round 2.*Another window/s);
const [inside, landed] = [await run<{ x: number; y: number; z: number }>('minigames.playing.ends'), (await page.getAttribute('#view', 'data-player'))!.split(' ').map(Number)];
assert.ok(Math.hypot(inside.x - landed[0], inside.y - landed[1], inside.z - landed[2]) < 0.1, `the bat is at ${landed}, and the glide ends at ${JSON.stringify(inside)}`);
step(`a glide played out ends inside: "${glideCard!.slice(0, 80)}…"`);

// The drop: the bat flies round by itself, a tap lets go, and somebody below is brought something.
await page.goto('http://localhost:4396/castle/?minigame=drop&round=1&seed=6&time=night');
await isBegun();
await page.waitForFunction(() => (window as any).castleChecks.fox()?.animal === 'bat' && (window as any).castleChecks.minigames.playing.seconds > 0.3, null, limit);
const dropWords = await Promise.all(['#minigame', '#minigame-now', '#cog', '#move-stick'].map(async (selector) => ({ selector, ...(await page.locator(selector).boundingBox())! })));
dropWords.forEach((a, i) => dropWords.slice(0, i).forEach((b) => {
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.selector} lies over ${b.selector}`);
}));
assert.equal(await page.isVisible('#jump'), false, 'nothing in the corner');
await page.evaluate(() => { (window as any).noises = []; window.addEventListener('heist-noise', (event: any) => (window as any).noises.push(event.detail)); });
await picture('minigames-d1-the-drop');
// *Let go* comes up beside whom it is for as the bat comes over them; pressed there, it lets go. It is there for a moment each time round, which a slow machine can miss.
for (let i = 0; i < 6 && !await run('run.happenings.some(({ kind }) => kind === "lets go")'); i++) {
  const { x, y } = await page.waitForFunction(() => (window as any).castleChecks.deeds().find(({ deed, isShown }: any) => isShown && deed.id === 'let go' && deed.word === 'Let go')?.at, null, { timeout: 60_000 }).then((found: any) => found.jsonValue()) as { x: number; y: number };
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(400);
}
assert.equal(await run('run.happenings.some(({ kind }) => kind === "lets go")'), true, 'pressed, it lets go');
// The left thumb leans them to a side of their way, and let go they come back to it.
await point('touchStart', [{ x: 120, y: 280, id: 8 }]);
await point('touchMove', [{ x: 172, y: 280, id: 8 }]);
await page.waitForFunction(() => Math.abs((window as any).castleChecks.minigames.playing.run.right) > 0.25, null, { timeout: 10_000 });
await point('touchEnd', []);
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 30_000 });
await listen();
await playDropOut(page);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.friend.doing === 'caught', null, limit);
assert.deepEqual(await run('minigames.playing.friends.map(({ who }) => who)'), ['dachshund']);
await picture('minigames-d2-caught');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('minigames-d3-dropped');
const dropCard = await page.textContent('#minigame-card');
assert.match(dropCard!, /in the plan.*on the mark.*Again.*Round 2.*Another hall/s);
const dropped = await page.evaluate(() => (window as any).kept) as Record<'told' | 'heard', string[]>;
assert.ok(count(dropped.heard, 'taken') >= 1 && count(dropped.heard, 'guard groans') >= 1, said(dropped.heard));
// Each that came down on the floor was told to the castle's guards, and no other.
assert.equal(await page.evaluate(() => (window as any).noises.length), await run('run.happenings.filter(({ kind }) => kind === "missed" || kind === "beside").length'));
const [below, down] = [await run<{ x: number; y: number; z: number }>('minigames.playing.ends'), (await page.getAttribute('#view', 'data-player'))!.split(' ').map(Number)];
assert.ok(Math.hypot(below.x - down[0], below.y - down[1], below.z - down[2]) < 0.1, `the bat is at ${down}, and the drop ends at ${JSON.stringify(below)}`);
step(`the drop is the bat’s: played out by the same controls, heard, and it comes down beside them: "${dropCard!.slice(0, 80)}…"`);

// The shot: held to steady, let go to shoot.
await page.goto('http://localhost:4396/castle/?minigame=shot&round=1&seed=6&time=night');
await isBegun();
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.seconds > 0.5, null, limit);
await picture('minigames-6-the-shot');
await point('touchStart', [{ x: 650, y: 200, id: 3 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.steady > 0.95, null, { timeout: 10_000 });
assert.equal(await run('run.bolts'), 5);
await picture('minigames-7-steady');
// A thumb that drifts a little as it lifts still shoots; one that slides 6 px or more is looking about (#449).
await point('touchMove', [{ x: 647, y: 200, id: 3 }]);
await point('touchEnd', [{ x: 647, y: 200, id: 3 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.bolts === 4, null, { timeout: 10_000 });
await point('touchStart', [{ x: 650, y: 200, id: 4 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.sight > 0.95, null, { timeout: 10_000 });
await point('touchMove', [{ x: 610, y: 200, id: 4 }]);
await point('touchEnd', [{ x: 610, y: 200, id: 4 }]);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.sight === 0, null, { timeout: 10_000 });
assert.equal(await run('run.bolts'), 4, 'a swipe is a look, and looses nothing');
step('the shot steadies while the right thumb is held, and looses a bolt when it lets go, but not when it swipes');
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 30_000 });
await listen();
await playShotOut(page);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.hitAt.some((at: number | undefined) => at !== undefined), null, limit);
await picture('minigames-8-a-hit');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('minigames-9-shot-out');
assert.equal(await run('run.hitAt.every((at) => at !== undefined)'), true);
assert.match((await page.textContent('#minigame-card'))!, /Out goes the light|Every one|Done/);
step(`the lanterns are put out: "${(await page.textContent('#minigame-card'))!.slice(0, 60)}…"`);

const shot = await page.evaluate(() => (window as any).kept) as Record<'told' | 'heard', string[]>;
for (const [kinds, name] of [[['loosed'], 'bow looses'], [['wound'], 'bow is ready'], [['missed'], 'bolt on stone'], [['hit', 'centre'], 'glass breaks']] as const) {
  assert.ok(Math.abs(count(shot.told, ...kinds) - count(shot.heard, name)) <= 1, `${kinds} ${count(shot.told, ...kinds)} times, and “${name}” ${count(shot.heard, name)} times`);
}
assert.ok(count(shot.heard, 'glass breaks') >= 1 && count(shot.heard, 'heart beats') >= 1);
step(`the shot is heard: ${said(shot.heard)}`);

// Dog's push: the dog plays it, the stick walks it a square at a time, an arrow moves a crate one, and its own buttons keep clear.
await page.goto('http://localhost:4396/castle/?minigame=push&round=1&seed=6&time=night');
await isBegun();
await page.waitForFunction(() => (window as any).castleChecks.fox()?.animal === 'dachshund' && (window as any).castleChecks.minigames.playing.seconds > 0.3, null, limit);
const pushBoxes = await Promise.all(['#minigame', '#minigame-now', '#minigame-actions', '#cog', '#move-stick'].map(async (selector) => ({ selector, ...(await page.locator(selector).boundingBox())! })));
pushBoxes.forEach((a, i) => pushBoxes.slice(0, i).forEach((b) => {
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.selector} lies over ${b.selector}`);
}));
await picture('minigames-p1-the-push');
const start = await run<{ dog: number; crates: number[] }>('run.puzzle.start');
// A step by the left thumb, along the first step of the best solution.
const first = await run<{ way: number }>('run.solution()[0]');
const [sx, sy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][first.way];
await point('touchStart', [{ x: 120, y: 280, id: 7 }]);
await point('touchMove', [{ x: 120 + sx * 52, y: 280 + sy * 52, id: 7 }]);
await page.waitForFunction((dog: number) => (window as any).castleChecks.minigames.playing.run.state.dog !== dog, start.dog, { timeout: 10_000 });
await point('touchEnd', []);
await page.waitForFunction(() => !(window as any).castleChecks.minigames.playing.run.moving, null, { timeout: 10_000 });
// *Begin again* by thumb puts it back.
await page.locator('#minigame-actions button[data-action="again"]').tap();
assert.deepEqual(await run('run.state'), start);
assert.equal(await run('run.again'), 1);
// Walked up to the first crate, there are arrows on it: one pressed where it is drawn moves the crate a square.
while (await run('run.arrows.length === 0')) {
  const { dog } = await run<{ dog: number }>('run.state');
  const [x, y] = [[0, -1], [1, 0], [0, 1], [-1, 0]][(await run<{ way: number }>('run.solution()[0]')).way];
  await point('touchStart', [{ x: 120, y: 280, id: 7 }]);
  await point('touchMove', [{ x: 120 + x * 52, y: 280 + y * 52, id: 7 }]);
  await page.waitForFunction((dog: number) => (window as any).castleChecks.minigames.playing.run.state.dog !== dog, dog, { timeout: 10_000 });
  await point('touchEnd', []);
  await page.waitForFunction(() => !(window as any).castleChecks.minigames.playing.run.moving, null, { timeout: 10_000 });
}
const arrow = await page.waitForFunction(() => (window as any).castleChecks.deeds().find(({ isShown }: { isShown: boolean }) => isShown)?.at, null, { timeout: 10_000 }).then((found: any) => found.jsonValue()) as { x: number; y: number };
await picture('minigames-p1-arrows');
await page.touchscreen.tap(arrow.x, arrow.y);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.moves === 1, null, { timeout: 10_000 });
await page.locator('#minigame-actions button[data-action="again"]').tap();
step('the push is the dog’s: the left thumb walks it a square, a thumb on an arrow moves a crate one, *Begin again* puts it back, and its words and buttons keep clear');
await page.waitForFunction(() => (window as any).castleChecks.sounds.isReady, null, { timeout: 30_000 });
await listen();
await playPushOut(page);
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
await picture('minigames-p2-pushed');
assert.equal(await run('run.puzzle.board.plates.every((plate) => run.state.crates.includes(plate))'), true);
assert.match((await page.textContent('#minigame-card'))!, /The way is clear.*in the plan.*Again.*Round 2.*Another room/s);
const pushed = await page.evaluate(() => (window as any).kept) as Record<'told' | 'heard', string[]>;
assert.ok(count(pushed.told, 'push', 'pull') >= 3, `moved ${count(pushed.told, 'push', 'pull')} times`);
assert.equal(count(pushed.heard, 'paws scrabble'), count(pushed.told, 'push', 'pull'));
assert.ok(count(pushed.told, 'plate') >= 2);
assert.ok(count(pushed.heard, 'stone lands') >= 2);
step(`a push played out holds every plate, and is heard: ${said(pushed.heard)}`);
// The lock, by real touches: a drag puts a piece in, on a phone held sideways and on one whose own page is upright, and the
// page's stick and view hear nothing of it. The first page draws nothing meanwhile, so that there is one castle at a time.
await page.goto('about:blank');
for (const [wide, high] of [[844, 390], [390, 844]]) {
  const own = await (await phone(wide, high)).newPage();
  own.on('pageerror', (error: Error) => errors.push(error.message));
  await own.goto('http://localhost:4396/castle/?minigame=fit&round=1&seed=6');
  await own.waitForFunction(() => (window as any).castleChecks?.minigames.playing?.run.time > 0.1, null, limit);
  // The eye is where Mouse's head is, so nothing of Mouse is before the lock.
  await own.waitForFunction(() => (window as any).castleChecks.fox().isDrawn === false, null, limit);
  if (wide > high) await picture('minigames-l1-the-lock', own);
  const finger = await own.context().newCDPSession(own);
  // The page is drawn 844 by 390 on both: turned a quarter clockwise on the upright one.
  const onScreen = ({ x, y }: { x: number; y: number }) => (wide > high ? { x, y, id: 1 } : { x: wide - y, y: x, id: 1 });
  const send = (type: string, ...places: { x: number; y: number }[]) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: places.map(onScreen) });
  const { from, to } = await own.evaluate(() => {
    const { run } = (window as any).castleChecks.minigames.playing;
    const [{ turned: [shape], home }, { at }] = [run.puzzle.pieces[0], run.pieces[0]];
    const { x, y } = shape.quarters.find((one: any) => shape.quarters.filter((other: any) => other.x === one.x && other.y === one.y).length === 4);
    const onPage = (u: number, v: number) => ({ x: 422 + (u / run.back) * 195, y: 195 - (v / run.back) * 195 });
    return { from: onPage(at.x + (x + 0.5 - shape.wide / 2) * run.square, at.y + (y + 0.5 - shape.high / 2) * run.square), to: onPage(run.corner.x + (home.x + shape.wide / 2) * run.square, run.corner.y + home.y * run.square - 0.17) };
  });
  await send('touchStart', from);
  for (const k of [0.3, 0.6, 1]) await send('touchMove', { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
  await own.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.over?.piece === 0, null, { timeout: 20_000 });
  await send('touchEnd');
  await own.waitForFunction(() => (window as any).castleChecks.minigames.playing.run.homes === 1, null, { timeout: 20_000 });
  assert.equal(await own.locator('#jump').isVisible(), false);
  assert.equal(await own.locator('#move-stick').isVisible(), false);
  step(`the lock: a finger puts a piece in, with the phone's own page ${wide > high ? 'sideways' : 'upright'}`);
  if (wide > high) {
    // Left to itself, it opens in the end, and nothing is shut then.
    await own.evaluate(() => {
      const { playing } = (window as any).castleChecks.minigames;
      // Not to the very end, which the page has to see.
      for (let i = 0; i < 60 * 120 && playing.run.door < 0.5; i++) playing.tick(1 / 60, { right: 0, up: 0, press: false, isHeld: false });
    });
    await own.waitForFunction(() => !document.querySelector<HTMLElement>('#minigame-card')!.hidden, null, limit);
    assert.match((await own.textContent('#minigame-card'))!, /^Open/);
    assert.equal(await own.locator('#jump').isVisible(), true);
    step(`the lock opens: "${(await own.textContent('#minigame-card'))!.slice(0, 60)}…"`);
  }
  await own.context().close();
}

// A cell's door in a dungeon: shut until it is over, and open then.
{
  const own = await (await phone(844, 390)).newPage();
  own.on('pageerror', (error: Error) => errors.push(error.message));
  await own.goto('http://localhost:4396/castle/?minigame=fit&cell&round=1&seed=7');
  await own.waitForFunction(() => (window as any).castleChecks?.minigames.playing?.run.time > 0.1, null, limit);
  await picture('minigames-l2-the-cell', own);
  const opened = await own.evaluate(() => {
    const { playing } = (window as any).castleChecks.minigames;
    const isCell = playing.locked.cell !== undefined;
    for (let i = 0; i < 60 * 120 && playing.run.door < 0.5; i++) playing.tick(1 / 60, { right: 0, up: 0, press: false, isHeld: false });
    (window as any).castleChecks.minigames.pace = 0;
    return isCell;
  });
  assert.equal(opened, true);
  await own.waitForTimeout(1500);
  await picture('minigames-l3-the-cell-opens', own);
  step('the lock is on a cell’s door in a castle with a dungeon');
  await own.context().close();
}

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
