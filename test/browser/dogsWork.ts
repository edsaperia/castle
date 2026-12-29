// Dog's push on the castle's own cells in a whole heist (#94), on `vite preview` of the build, at the size of a phone held
// sideways: in the first Bearbridge that has it, from the start to home.
//   node test/browser/dogsWork.ts [folder for pictures, or -] [push]
// With `push`, it stops once the push is over, for its pictures.
// On the heist's own site, by its address (`?castle=bearbridge&seed=7`, or DOGS=owlscar:2 for another of the four large castles, which have crossings), from the tavern's table, through the opening. The sacks stand across Mouse's way and the grille is down from the start, solid; Dog's beat begins the push on the cells
// where their ways meet; played out, the things stay where Dog left them and the grille is up; Mouse comes through after;
// and the heist goes on to home. Other minigames are left out. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { castleWith } from '../helpers/castleWith.ts';
import { playGlideOut } from '../helpers/playGlide.ts';
import { playOut as playAnyOut } from '../helpers/playOut.ts';
import { playCellsOut } from '../helpers/playPush.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { playClimbOut } from '../helpers/playClimb.ts';
import { skipTalk } from '../helpers/skipTalk.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const isPushOnly = process.argv[3] === 'push';
const outDir = mkdtempSync(join(tmpdir(), 'castle-dogs-work-'));
const step = (text: string) => console.log(`ok  ${text}`);

process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4395, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
await pressDeeds(page);
const limit = { timeout: 120_000 };
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
let shot = 0;
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `dogs-${String(++shot).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 82 }); };
const read = <T>(words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words) as Promise<T>;
const until = (words: string, timeout = 60_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words, { timeout, polling: 200 });
const stage = (wanted: string) => page.waitForFunction((wanted: string) => (window as any).castleChecks?.opening.stage === wanted, wanted, limit);
/** The player stands at a place of the navigation graph, facing the next one along a way. */
const standAt = (node: number, toward?: number) => page.evaluate(([node, toward]: [number, number | undefined]) => {
  const { heist, placePlayer } = (window as any).castleChecks;
  const { x, y, height } = heist.graph;
  const yaw = toward === undefined ? 0 : Math.atan2(-(x[toward] - x[node]), y[toward] - y[node]);
  placePlayer(x[node], height[node] + 0.02, -y[node], yaw);
}, [node, toward] as [number, number | undefined]);
/** Whichever minigame is under way but Dog's push, played out, quicker than by hand. */
async function playGame() {
  if (await read('minigames.playing.run?.glide !== undefined')) await playGlideOut(page);
  else await playAnyOut(page);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 2; });
  await until('!minigames.isPlaying', 300_000);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
}
const now = () => read<{ beat: number; state: string; isOffered: boolean }>('({ beat: heist.clock.beat, state: heist.clock.state, isOffered: heist.offer !== undefined })');
/** A beat played until it is over, going deeper at an offer. */
async function doBeat(i: number) {
  for (const end = Date.now() + 300_000; Date.now() < end;) {
    await skipChange(page);
    const { beat, state } = await now();
    if (beat > i || state !== 'running') return;
    if (await playBeat(page, i) !== 'minigame') continue;
    // Dog's push, begun where one beat ends and Dog's begins, is played by itself.
    if (await read('minigames.playing.run?.board !== undefined')) return;
    await playGame();
  }
  assert.fail(`beat ${i} is never over`);
}

const [castleId, seedText] = (process.env.DOGS ?? 'bearbridge:').split(':');
const seed = await castleWith(page, (seed) => `http://localhost:4395/heist/?castle=${castleId}&seed=${seed}${process.env.DOGS_MORE ?? ''}`, seedText ? [Number(seedText)] : [10, 9, 12, 14, 19, 1], 'heist.plan.beats.some((beat) => beat.game?.work)');
assert.equal(await page.evaluate(() => (window as any).castleChecks.castle().plan.seed), seed);
// Every minigame but Dog's push is left out, as a playtest of the walking alone leaves them out: the heist goes on past one
// that does not begin. The bat's flight in and the opening climb are not begun so, and are played.
await page.evaluate(() => {
  const { minigames } = (window as any).castleChecks;
  const begin = minigames.begin.bind(minigames);
  minigames.begin = (...asked: unknown[]) => ((asked[5] as { work?: unknown } | undefined)?.work ? begin(...asked) : false);
});
await page.waitForTimeout(1500);
await picture('the-table');
await page.tap('.tavern-go');
await skipTalk(page);
const next = await (await page.waitForFunction(() => { const { stage } = (window as any).castleChecks.opening; return ['air', 'wall', 'over'].includes(stage) && stage; }, null, limit)).jsonValue() as string;
if (next === 'air') await page.touchscreen.tap(600, 200);
await page.waitForFunction(() => ['wall', 'over'].includes((window as any).castleChecks.opening.stage), null, limit);
if (await page.evaluate(() => (window as any).castleChecks.opening.stage === 'wall')) await playClimbOut(page);
await stage('over');
await skipChange(page);
const cdp = await context.newCDPSession(page);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 300 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 230 }] });
await until('heist.clock.state === "running"', 120_000);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
step('from the table, by the opening, into the castle');

await until('heist.plan?.beats.some((beat) => beat.game?.work)', 300_000);
const { dogBeat, forBeat, room, moves } = await read<{ dogBeat: number; forBeat: number; room: string; moves: number }>('(({ dogBeat, forBeat, room, moves }) => ({ dogBeat, forBeat, room, moves }))(heist.plan.beats.find((beat) => beat.game?.work).game.work)');
const forWho = await read<string>(`heist.plan.beats[${forBeat}].who`);
assert.ok(['mouse', 'bat'].includes(forWho), forWho);
assert.equal(await read(`heist.plan.beats[${dogBeat}].who`), 'dachshund');
const shut = await page.evaluate(() => (window as any).castleChecks.castle().shut.size) as number;
assert.ok(shut >= 2, `${shut} ways shut`);
step(`Dog's beat ${dogBeat} has the push in ${room}, ${moves} moves, for ${forWho}'s beat ${forBeat}; ${shut} ways shut by its things from the start`);

// Mouse's way where it crosses the board, to be seen after.
const across = await read<number[]>(`(() => {
  const work = heist.plan.beats[${dogBeat}].game.work;
  const ids = new Set(work.board.cells.map(({ id }) => id));
  const { storeys } = window.castleChecks.castle().dressed;
  const path = heist.plan.beats[${forBeat}].route.path;
  return path.filter((node) => ids.has(storeys.cellAt(heist.graph.x[node], heist.graph.y[node])));
})()`);
assert.ok(across.length >= 2, `Mouse's way crosses ${across.length} places of the board`);

for (let i = 0; i < dogBeat; i++) await doBeat(i);
step(`played to Dog's beat`);
// Dog's beat, up to the push: in at the cell Dog comes on to the board by.
await page.waitForFunction((dogBeat: number) => {
  const { scenes, heist, minigames, placePlayer } = (window as any).castleChecks;
  if (minigames.isPlaying) return true;
  if (scenes.isPlaying) return void scenes.skip();
  if (heist.isCutting || heist.clock.beat !== dogBeat) return undefined;
  const { board, entry } = heist.plan.beats[dogBeat].game.work;
  const { x, y, z } = board.cells[entry];
  placePlayer(x, y + 0.02, z, 0);
  return undefined;
}, dogBeat, { timeout: 120_000, polling: 300 });
assert.ok(await read('minigames.playing.run?.board'), 'the push on the cells begins');
await picture('dog-comes-in');
await until('minigames.playing.run.time > 1.4');
await picture('the-lid-off');
assert.equal(await read('minigames.playing.run.isStuck'), false);
step(`the push begins: "${await read<string>('minigames.playing.says.task')}"`);
// The castle held still a moment into the grille's going up, for its picture, on a machine that draws slowly.
await page.evaluate(() => {
  const { castleChecks } = window as any;
  const watch = () => {
    const run = castleChecks.minigames.playing?.run;
    if (run && run.took < run.time && run.time - run.took > 1.2) {
      castleChecks.hold(true);
      (window as any).heldForGrille = true;
    } else requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
});
await playCellsOut(page);
await until('minigames.playing.run.moves >= 2', 120_000);
await picture('dragging');
await until('minigames.playing.run.took < minigames.playing.run.time', 180_000);
await page.waitForFunction(() => (window as any).heldForGrille, null, { timeout: 120_000 });
await picture('the-grille-goes-up');
// Done, there is nothing to take hold of, nothing to undo and nowhere to go, and their buttons and the stick are gone (#466).
assert.deepEqual(await page.evaluate(() => ['#jump', '#minigame-actions', '#move-stick'].map((one) => { const at = document.querySelector(one) as HTMLElement | null; return !at || at.hidden || getComputedStyle(at).display === 'none'; })), [true, true, true], 'Take hold, Undo, Again and the stick gone once it is done');
await page.evaluate(() => (window as any).castleChecks.hold(false));
if (isPushOnly) {
  await until('!minigames.isPlaying', 120_000);
  assert.deepEqual(errors, []);
  step('the push played out, and no errors on the page');
  await browser.close();
  await new Promise<void>((done) => server.httpServer.close(() => done()));
  process.exit(0);
}
await until('!minigames.isPlaying', 120_000);
const result = await read<{ moves: number; clean: number }>('({ moves: minigames.playing.run.moves, clean: minigames.playing.result.clean })');
assert.equal(result.moves, moves);
const things = await page.evaluate(() => (window as any).castleChecks.castle().shut.size) as number;
step(`done in ${result.moves} moves; ${things} ways shut by the things where Dog left them`);

for (let i = dogBeat; i < forBeat; i++) await doBeat(i);
await skipChange(page);
// Mouse through the passage Dog cleared.
for (let k = 0; k < across.length; k++) {
  await standAt(across[k], across[Math.min(across.length - 1, k + 1)]);
  await page.waitForTimeout(250);
  if (k === 0 || k === across.length - 1) await picture(k ? 'mouse-through' : 'mouse-comes');
}
const blocked = await page.evaluate((nodes: number[]) => {
  const { castle, heist } = (window as any).castleChecks;
  const { level } = castle();
  const { x, y, height } = heist.graph;
  return nodes.filter((node) => (level.nearest(x[node], -y[node], height[node] + 0.1, height[node] + 1, 0.15)?.distance ?? 1) < 0.1);
}, across);
assert.deepEqual(blocked, [], 'nothing stands on Mouse’s way across the board now');
step(`${forWho} comes through after, and nothing stands in the way`);

for (;;) {
  await skipChange(page);
  const { beat, state } = await now();
  if (state !== 'running') break;
  await doBeat(beat);
}
await skipChange(page);
await stage('home');
await page.waitForSelector('.tavern-outcome', limit);
await page.waitForTimeout(1500);
await picture('home');
step(`and home: "${(await page.textContent('.tavern-outcome'))?.trim().slice(0, 120)}"`);

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));
