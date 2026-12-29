// The opening of a heist in the built castle page, on `vite preview`, at the size of a phone held sideways:
//   node test/browser/tavernStart.ts [folder for pictures, or -] [seed] [a castle of the campaign, such as mousehold, for its table]
// With `?heist` the four are at their table while the castle is made; every setting works by touch and is kept; *Let's go*
// is told by the narrator, goes down to the plan, flies round the castle and leaves the player with the fox on the wall, whom the minigame of the
// climb takes over the top, where the clock starts; a press in the air skips it; and it says how much graphics memory each part holds, counted
// from what is asked of the browser's graphics. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playClimbOut } from '../helpers/playClimb.ts';
import { letBatIn } from '../helpers/playGlide.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { playOut } from '../helpers/playOut.ts';
import type { CrewName } from '../../src/heist/ask.ts';
import { labelOf } from '../../src/heist/crewNames.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = !process.argv[2] || process.argv[2] === '-' ? undefined : process.argv[2];
const seed = process.argv[3] ?? '54';
const castle = process.argv[4] ? `&castle=${process.argv[4]}` : '';
const outDir = mkdtempSync(join(tmpdir(), 'castle-tavern-start-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4393, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
await pressDeeds(page);
const limit = { timeout: 90_000 };
const step = (text: string) => console.log(`ok  ${text}`);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
page.on('console', (message: any) => { if (message.type() === 'error') errors.push(message.text()); });
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const stage = () => page.evaluate(() => (window as any).castleChecks.opening.stage) as Promise<string>;
const until = (wanted: string) => page.waitForFunction((wanted: string) => (window as any).castleChecks?.opening.stage === wanted, wanted, limit);

/** Counts, for each canvas, the bytes of the pictures and buffers its graphics hold. Runs before the page's own scripts. */
function countGraphics() {
  const held = new Map<HTMLCanvasElement, Map<object | string, number>>();
  const at = (gl: any) => held.get(gl.canvas) ?? held.set(gl.canvas, new Map()).get(gl.canvas)!;
  const gl2 = WebGL2RenderingContext.prototype as any;
  const size = (format: number) => ({ 0x881a: 8, 0x8814: 16, 0x88f0: 4, 0x8cac: 4, 0x81a6: 4, 0x8229: 1, 0x822b: 2 } as Record<number, number>)[format] ?? 4;
  const bound: Record<number, any> = {};
  const wrap = (name: string, act: (gl: any, args: any[]) => void) => { const own = gl2[name]; gl2[name] = function (...args: any[]) { act(this, args); return own.apply(this, args); }; };
  wrap('bindTexture', (gl, [target, texture]) => { gl.__bound = { ...gl.__bound, [target]: texture }; });
  wrap('bindRenderbuffer', (gl, [, buffer]) => { gl.__render = buffer; });
  wrap('texStorage2D', (gl, [target, levels, format, w, h]) => { const texture = gl.__bound?.[target]; if (texture) at(gl).set(texture, w * h * size(format) * (levels > 1 ? 4 / 3 : 1) * (target === 0x8513 ? 6 : 1)); });
  wrap('texImage2D', (gl, args) => { const texture = gl.__bound?.[args[0]]; const [w, h] = args.length > 6 ? [args[3], args[4]] : [args[5]?.width ?? 0, args[5]?.height ?? 0]; if (texture && args[1] === 0) at(gl).set(texture, w * h * size(args[2])); });
  wrap('renderbufferStorage', (gl, [, format, w, h]) => { if (gl.__render) at(gl).set(gl.__render, w * h * size(format)); });
  wrap('renderbufferStorageMultisample', (gl, [, samples, format, w, h]) => { if (gl.__render) at(gl).set(gl.__render, w * h * size(format) * Math.max(1, samples)); });
  wrap('deleteTexture', (gl, [texture]) => { if (texture) at(gl).delete(texture); });
  wrap('deleteRenderbuffer', (gl, [buffer]) => { if (buffer) at(gl).delete(buffer); });
  void bound;
  Object.assign(window, { graphicsHeld: () => [...held].map(([canvas, all]) => ({ canvas: canvas.className || canvas.id, isThere: canvas.isConnected, mb: Math.round([...all.values()].reduce((sum, bytes) => sum + bytes, 0) / 1e6) })) });
}
await page.addInitScript(countGraphics);
// When each stage began, and what the heist's words were a moment after the wall was reached.
await page.addInitScript(() => {
  const w = window as any;
  [w.began, w.cuts] = [{}, []];
  addEventListener('heist-cut', (event) => { w.cuts.push({ ...(event as CustomEvent).detail, at: performance.now(), clock: w.castleChecks.heist.clock.state }); });
  addEventListener('castle opening', (event) => {
    const stage = (event as CustomEvent<string>).detail;
    w.began[stage] = performance.now();
    if (stage !== 'wall' || w.onWall) return;
    // In the picture it is reached in, and after the next two.
    // The minigame's words, while the heist's own wait.
    const words = () => { const box = document.querySelector<HTMLElement>('#minigame')!; return { words: box.hidden ? '' : box.textContent, isFaded: false }; };
    const heist = document.querySelector<HTMLElement>('#heist')!;
    const atOnce = { ...words(), heist: heist.hidden ? '' : heist.textContent };
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { w.onWall = { ...words(), atOnce: atOnce.heist }; })));
  });
});
const held = async (when: string) => console.log(`    graphics memory ${when}: ${(await page.evaluate(() => (window as any).graphicsHeld()) as { canvas: string; isThere: boolean; mb: number }[]).map(({ canvas, isThere, mb }) => `${canvas} ${mb} MB${isThere ? '' : ' (gone)'}`).join(', ')}`);

await page.goto(`http://localhost:4393/castle/?heist&seed=${seed}&weather=clear${castle}`);
await page.waitForSelector('.tavern-go', limit);
assert.equal(await stage(), 'table');
for (const hidden of ['#cog', '#help', '#making', '#jump']) assert.equal(await page.isVisible(hidden), false, hidden);
await page.waitForFunction((seed: string) => document.querySelector('.by-plan .tavern-now')?.textContent === `Seed ${seed}`, seed, limit);
await held('at the table, the castle on its way');
// The plan's lines are hidden at the table, and so not drawn over it, nor in the way of a press (#534).
assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>('#tavern canvas[hidden]')].map((one) => getComputedStyle(one).display)), ['none']);
step('with ?heist the four are at their table, and the castle’s page is out of sight');

// Every setting is on the picture, large enough for a thumb, and off the others.
const boxes = await page.locator('.tavern-words, .tavern-go').evaluateAll((all: Element[]) => all.map((one) => { const { left, top, right, bottom } = one.getBoundingClientRect(); return { left, top, right, bottom }; })) as { left: number; top: number; right: number; bottom: number }[];
assert.equal(boxes.length, 5);
boxes.forEach((one, i) => {
  assert.ok(one.left >= 0 && one.top >= 0 && one.right <= 844 && one.bottom <= 390 && one.bottom - one.top >= 44, JSON.stringify(one));
  for (const other of boxes.slice(i + 1)) assert.ok(one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top, `${JSON.stringify(one)} over ${JSON.stringify(other)}`);
});
await page.waitForTimeout(1800); // The scene comes up from black; only the picture waits for it.
await picture('start-table');
step('five things to press, each at least 44 px high and clear of the rest');

await page.tap('.tavern-words.by-dice');
await picture('start-how-hard');
await page.tap('.tavern-choice:has-text("Hard")');
assert.equal(await page.textContent('.by-dice .tavern-now'), 'Hard');
assert.equal(await page.evaluate(() => localStorage.getItem('castle heist hardness')), 'hard');
assert.equal(await page.isVisible('.tavern-card'), false);
step('how hard: chosen, shown and kept');

await page.tap('.tavern-words.by-window');
await picture('start-hour');
await page.tap('.tavern-choice:has-text("Dusk")');
assert.match((await page.textContent('.by-window .tavern-now'))!, /^Dusk, clear$/);
assert.equal(await page.textContent('.by-plan .tavern-now'), `Seed ${seed}`);
await page.tap('.tavern-choice:has-text("Night")');
await page.touchscreen.tap(560, 210);
assert.equal(await page.isVisible('.tavern-card'), false);
step('the hour changes, the castle stays, and a press beside the card closes it');

await page.tap('.tavern-words.by-corner');
assert.ok(await page.isVisible('#controls'));
assert.ok(await page.isVisible('#music-on'));
await picture('start-controls');
await page.touchscreen.tap(420, 200);
assert.equal(await page.isVisible('#controls'), false);
step('the controls and the music open over the table, and close');

await page.tap('.tavern-words.by-plan');
await page.tap('.tavern-choice:has-text("Another castle")');
await page.waitForFunction((seed: string) => /^Seed \d+$/.test(document.querySelector('.by-plan .tavern-now')!.textContent!) && document.querySelector('.by-plan .tavern-now')!.textContent !== `Seed ${seed}`, seed, limit);
step('another castle is drawn');

// Back to a castle that is known, and off.
await page.goto(`http://localhost:4393/castle/?heist&seed=${seed}&weather=clear${castle}`);
await page.waitForSelector('.tavern-go', limit);
await page.waitForFunction(() => (window as any).castleChecks?.heist.plan, null, limit);
await page.tap('.tavern-words.by-dice');
await page.waitForSelector('.tavern-choice:has-text("Easy")');
// All in one picture, for the plan is made again once its minigames are placed, with their times in it.
const { hard, easy } = await page.evaluate(() => {
  const inAll = () => (window as any).castleChecks.heist.plan.beats.reduce((sum: number, { target }: { target: number }) => sum + target, 0) as number;
  const hard = inAll();
  [...document.querySelectorAll<HTMLElement>('.tavern-choice')].find(({ textContent }) => textContent!.includes('Easy'))!.click();
  return { hard, easy: inAll() };
});
// 1.35 of the plan's own times, where Hard was 0.8.
assert.ok(Math.abs(easy / hard - 1.35 / 0.8) < 0.001, `${hard} s in all, then ${easy} s`);
step('how hard, chosen when the plan is ready, changes the times that are played');
// Every line as it comes: some go on by themselves, between the check's own looks.
await page.evaluate(() => {
  const w = window as any;
  w.said = [];
  new MutationObserver(() => {
    const words = document.querySelector('.tavern-line')?.textContent;
    if (words && w.said.at(-1)?.words !== words) w.said.push({ who: document.querySelector('.tavern-who')?.textContent ?? '', words });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
});
await page.tap('.tavern-go');
assert.equal(await stage(), 'briefing');
await page.waitForTimeout(500); // The words at the table fade from under the narrator's.
const plan = await page.evaluate(() => { const { plan } = (window as any).castleChecks.heist; return { crew: plan.crew, first: plan.beats[0].who }; }) as { crew: string[]; first: string };
for (let i = 0; await stage() === 'briefing'; i++) {
  assert.ok(i < 16, 'the briefing never ends');
  await page.waitForSelector('.tavern-line', limit);
  const [line, skip] = await Promise.all(['.tavern-said', '.tavern-skip'].map((selector) => page.locator(selector).boundingBox()));
  assert.ok(line!.x >= 0 && line!.y + line!.height <= 390 && line!.x + line!.width <= skip!.x && skip!.height >= 44, `${JSON.stringify(line)} and ${JSON.stringify(skip)}`);
  await page.waitForTimeout(pictures ? 2500 : 300);
  await picture(`briefing-${i + 1}`);
  await page.touchscreen.tap(300, 140);
}
const told = await page.evaluate(() => (window as any).said) as { who: string; words: string }[];
assert.deepEqual(told.filter(({ who }) => who).map(({ who }) => who).sort(), plan.crew.map((who) => labelOf(who as CrewName)).sort());
assert.equal(told.find(({ who }) => who)!.who, labelOf(plan.first as CrewName));
step(`the briefing: ${told.length} lines, one for each of the crew, whoever is first first; a press goes on`);
assert.ok(['waiting', 'down'].includes(await stage()));
// By what the page noted in each picture: the way down is two or three pictures long on a slow machine, and is over before it is asked for.
await page.waitForFunction(() => (window as any).began.down, null, limit);
await held('with the castle behind the table');
await until('air');
await picture('start-air');
await page.waitForFunction(() => !document.querySelector('#tavern'), null, limit);
await held('in the air');
// Longer than the heist's words stand before they fade: they are for the wall, and not for the way there.
await page.waitForFunction(() => performance.now() - (window as any).began.air > 5500, null, limit);
await page.touchscreen.tap(600, 200);
await page.waitForFunction(() => ['wall'].includes((window as any).castleChecks.opening.stage), null, limit);
await page.waitForTimeout(500);
const onWall = await (await page.waitForFunction(() => (window as any).onWall, null, limit)).jsonValue() as { words: string; isFaded: boolean; atOnce: string };
assert.equal(onWall.atOnce, '', 'something said for the flight is seen on the wall');
assert.match(onWall.words, /^Up the wall, to the open window: \d+ m to go\./);
assert.equal(onWall.isFaded, false, 'the words on the wall have faded before they are seen');
assert.equal(await page.isVisible('#heist'), false);
assert.ok(!(await page.evaluate(() => (window as any).castleChecks.drawn()) as string[]).includes('fox'), 'there are two foxes');
await picture('start-wall');
const low = await page.evaluate(() => Number(document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ')[1]));
const playedAs = () => page.evaluate(() => (window as any).castleChecks.fox().animal) as Promise<string>;
assert.equal(await playedAs(), 'fox');
step('*Let’s go*: down to the plan, into the air, and a press goes straight to the wall');

const cdp = await context.newCDPSession(page);
/** Once the fox is in at the window, whoever's beat is first sets out, by the stick. */
async function setOut() {
  await until('over');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 300 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 230 }] });
  // Whoever came in at the end of a passage has a wall before them, and turns first, as a player would.
  for (let turns = 0; await page.evaluate(() => (window as any).castleChecks.heist.clock.state) !== 'running'; turns++) {
    assert.ok(turns < 60, 'nobody sets out, whichever way they turn');
    await page.waitForTimeout(1500);
    if (turns % 3 === 2) await page.evaluate(() => { const { face, player } = (window as any).castleChecks; face(player().yaw + Math.PI / 2); });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
await page.evaluate(() => { (window as any).firstSaid = []; addEventListener('heist-says', (event) => (window as any).firstSaid.push((event as CustomEvent).detail.words)); });
// Up by the minigame, which a script plays well.
await playClimbOut(page);
await page.evaluate(() => {
  const at = () => { const w = window as any; if (w.castleChecks.opening.stage === 'wall') w.highest = Number(document.querySelector<HTMLElement>('#view')!.dataset.player!.split(' ')[1]); requestAnimationFrame(at); };
  at();
});
await page.waitForFunction(() => (window as any).castleChecks.opening.stage === 'over', null, limit);
const climbed = await page.evaluate(() => (window as any).castleChecks.sounds.heard) as string[];
// By the climb's own sounds, and not by the walk's as well.
assert.ok(climbed.includes('leap') && climbed.includes('paws catch') && !climbed.includes('step on grass'), `heard on the wall: ${climbed.join(', ')}`);
console.log(`    heard on the wall: ${[...new Set(climbed)].join(', ')}`);
const first = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats[0].who) as string;
// By the plan, whoever is first: that is the wall, and what is next, told before the clock runs (Ed, 2026-12-29, #614).
{
  await page.waitForFunction(() => (window as any).castleChecks.scenes.isPlaying, null, limit);
  await page.evaluate(() => {
    const w = window as any;
    w.parts = [];
    const at = () => { const { scenes } = w.castleChecks; if (w.parts.at(-1)?.[0] !== scenes.part) w.parts.push([scenes.part, scenes.time]); if (scenes.isPlaying) requestAnimationFrame(at); };
    at();
  });
  await picture('from-the-wall-1-the-fox');
  // Played through, and not put on to where the next one is pointed at: the plan's first picture can take a second to draw,
  // and with little of the plan left the line was then never due.
  const said = await (await page.waitForFunction(() => { const said: string[] = (window as any).firstSaid; return said.some((words) => /^(First,|Next,|Then|Here|Meanwhile,) (?:the|our) (?:mouse|bat|dog)(?: friend)? will .+\.$|^In by the window, .+\.$|^First, I’ll (?!scale the wall).+\.$/.test(words)) && said; }, null, limit).catch(async () => {
    throw new Error(`the first scene is never told of: ${JSON.stringify(await page.evaluate(() => { const { scenes, heist } = (window as any).castleChecks; return { said: (window as any).firstSaid, parts: (window as any).parts, time: scenes.time, isPlaying: scenes.isPlaying, isChanging: heist.isChanging }; }))}`);
  })).jsonValue() as string[];
  await picture('from-the-wall-2-the-plan');
  assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.clock.state), 'waiting');
  await skipChange(page);
  assert.equal(await page.evaluate(() => (window as any).castleChecks.cut().copied), true);
  console.log(`    the plan goes on to the ${first}, whose beat is first: "${said.filter(Boolean).join(' ')}"`);
}
assert.equal(await playedAs(), first);
// Whoever it is sets out.
await setOut();
const high = await page.evaluate(() => (window as any).highest) as number;
assert.ok(high > low + 0.5, `from ${low} to ${high}`);
await picture('start-over');
step(`the climb takes the fox in at the open window, from ${(low * 2).toFixed(1)} m to ${(high * 2).toFixed(1)} m, and the clock starts`);
assert.equal(await page.isVisible('#cog'), true);

await page.tap('#cog');
await page.tap('#start-again');
await page.waitForFunction(() => (window as any).castleChecks.opening.stage === 'wall' && (window as any).castleChecks.heist.clock.state === 'waiting', null, limit);
assert.equal(await playedAs(), 'fox');
step('*Start again* puts the fox back on the wall');

// The whole heist, by putting the player where each beat's way ends; then home.
await playClimbOut(page);
await setOut();
const beats = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.length) as number;
await page.evaluate(() => { (window as any).ways = []; addEventListener('heist-says', (event) => (window as any).ways.push((event as CustomEvent).detail.words)); });
for (let i = 0; i < beats; i++) {
  // A shot in that room is played first, and then the player walks on to where the beat ends.
  while (await playBeat(page, i) === 'minigame') {
    if (await letBatIn(page)) continue;
    await playOut(page);
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
  }
}
await skipChange(page);
await until('home');
// Each of them is seen to get away first, and the finished plan is on the picture until the table is under it.
await page.waitForFunction(() => !(window as any).castleChecks.scenes.isPlaying, null, limit);
assert.equal(await page.isVisible('#heist-plan'), false);
const waysOut = await page.evaluate(() => (window as any).ways) as string[];
for (const name of ['I ', 'mouse', 'bat', 'dog']) assert.ok(waysOut.some((words) => words.includes(name)), `${name} is seen to get away: ${waysOut.join(' ')}`);
await page.waitForSelector('.tavern-outcome', limit);
assert.match((await page.textContent('.tavern-outcome h2'))!, /^We have the [A-Za-z ]+\. \d+:\d\d to spare\.$/);
assert.equal(await page.locator('.tavern-outcome ol li').count(), beats);
// Fox says how it went, and then one of them has a word of their own (src/narrator/crew.ts).
await page.waitForFunction(() => /^“.+” says (old fox|the (mouse|bat|dog))\.$/.test((window as any).castleChecks.narrator.voice.last), null, { timeout: 40_000 });
step(`home: ${await page.evaluate(() => (window as any).castleChecks.narrator.voice.last)}`);
// What was carried out; a line for what each of the crew did, and one that nothing was knocked over.
assert.match((await page.textContent('.tavern-haul'))!, /(Vintage cheese|Jewelled bell|Duke’s hunting cup|Golden egg|Golden honey pot|Sun and planets)$/);
assert.equal(await page.locator('.tavern-deeds p').count(), plan.crew.length + 1);
assert.equal(await page.locator('.tavern-deeds p').last().textContent(), 'Nobody knocked anything over.');
assert.equal(await page.isVisible('#heist'), false);
// The castle's fires, torches and steps are not heard from the tavern.
assert.equal(await page.evaluate(() => (window as any).castleChecks.sounds.lamps), 0);
const soFar = await page.evaluate(() => (window as any).castleChecks.sounds.heard.length);
await page.waitForTimeout(1500);
assert.equal(await page.evaluate(() => (window as any).castleChecks.sounds.heard.length), soFar);
await page.waitForTimeout(pictures ? 4000 : 500);
await picture('home-crown');
await held('home at the table, beside the castle');
step('the crown taken, each of them is seen to get away, and then they are back at the table, with each beat and its time');
await page.tap('.tavern-outcome button:has-text("Again")');
await until('wall');
assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.clock.state), 'waiting');
assert.equal(await playedAs(), 'fox');
assert.equal(await page.locator('#tavern').count(), 0);
step('*Again*: the same heist, from the wall');

// Blown: hardly anywhere, for longer than the plan allows.
await playClimbOut(page);
await setOut();
await page.evaluate(() => { const { heist } = (window as any).castleChecks; heist.advance(1000, heist.player); });
// Blown is not the end: each of the crew who has moved scrambles out, by being put where their way out ends.
assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.isLeaving), true);
while (await page.evaluate(() => (window as any).castleChecks.heist.clock.state) === 'running') {
  await skipChange(page);
  if (await page.evaluate(() => (window as any).castleChecks.heist.clock.state) !== 'running') break;
  const j = await page.evaluate(() => { const { heist, placePlayer } = (window as any).castleChecks; const { x, y, z } = heist.endOf(heist.clock.beat); placePlayer(x, y + 0.02, z); return heist.clock.beat; });
  await page.waitForFunction((j: number) => (window as any).castleChecks.heist.clock.beat > j || (window as any).castleChecks.heist.clock.state !== 'running', j, limit);
}
await skipChange(page);
await until('home');
await page.waitForSelector('.tavern-outcome', limit);
// Blown, it was never tried: nothing is added up, but where the time ran out is said.
assert.match((await page.textContent('.tavern-outcome h2'))!, /^(So\. Instead…|Right\. A clean sheet\.|So here’s what we do instead\.)$/);
assert.match((await page.textContent('.tavern-deeds p'))!, /^That one ran out of time /);
assert.equal(await page.locator('.tavern-outcome li').count(), 0);
assert.equal(await page.textContent('.tavern-choices small'), 'Play another castle');
await page.waitForTimeout(pictures ? 4000 : 500);
await picture('home-blown');
await page.tap('.tavern-outcome button:has-text("What did we do instead?")');
await until('table');
await page.waitForFunction((seed: string) => { const now = document.querySelector('.by-plan .tavern-now')?.textContent; return now && /^Seed \d+$/.test(now) && now !== `Seed ${seed}`; }, seed, limit);
step('blown, they are still at the table, with a new sheet; *What did we do instead?* draws another castle on it');
assert.deepEqual(errors, []);
await browser.close();
await new Promise((done) => server.httpServer.close(done));
rmSync(outDir, { recursive: true, force: true });
