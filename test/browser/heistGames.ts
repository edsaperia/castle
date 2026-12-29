// The minigames of a heist in the real castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heistGames.ts [folder for pictures, or -]
// Coming into the room of a beat's shot begins it, with the heist's words away; played out, the heist goes on from there
// with the same beat, its clock on by what the shot took; and *Start again* in the middle of one stops it. GitHub runs
// it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { castleWith } from '../helpers/castleWith.ts';
import { playGlideOut } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { playShotOut } from '../helpers/playShot.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-heist-games-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4389, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
await pressDeeds(page);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const read = <T>(words: string) => page.evaluate((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words) as Promise<T>;
const until = (words: string, timeout = 30_000) => page.waitForFunction((words: string) => new Function('heist', 'minigames', `return ${words}`)((window as any).castleChecks.heist, (window as any).castleChecks.minigames), words, { timeout });
/** Puts the player in the middle of a room. */
const goInto = (room: string) => page.evaluate((room: string) => {
  const { castle, placePlayer } = (window as any).castleChecks;
  const { storeys } = castle().dressed;
  const own = storeys.plan.rooms.find(({ id }: { id: string }) => id === room);
  const [x, y] = storeys.cells.get(own.cells[0]).centre;
  placePlayer(x, (own.floor - 1) * 2 + 0.02, -y, 0);
}, room);

const at = (seed: number) => `http://localhost:4389/castle/?heist&tavern=no&seed=${seed}&time=night&season=summer&weather=clear`;
await castleWith(page, at, [17, 3, 6, 9, 12, 8], 'heist.plan.beats[0].game?.name === "shot"');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await until('heist.plan?.beats[0].game', 120_000);
const { round, room } = await read<{ round: number; room: string }>('heist.plan.beats[0].game');
assert.equal(await read('minigames.isPlaying'), false);
step(`the first beat has a shot on its way, at round ${round}`);

await goInto(room);
await until('minigames.isPlaying');
await page.waitForFunction(() => document.querySelector('#minigame-task')?.textContent || document.querySelector('#minigame .minigame-task')?.textContent);
assert.equal(await page.locator('#heist').isVisible(), false);
const before = await read<number>('heist.clock.elapsed');
await page.waitForTimeout(900);
await picture('heist-games-1-the-shot');
assert.equal(await read<number>('heist.clock.elapsed'), before);
step('coming into its room begins it, with the heist’s words away and its clock standing');

// The heist's clock in the picture the shot is over in: by the time a script asks, it may have gone on a good while.
await page.evaluate(() => {
  const { heist, minigames } = (window as any).castleChecks;
  const at = () => { if (minigames.isPlaying) requestAnimationFrame(at); else (window as any).atItsEnd = heist.clock.elapsed; };
  requestAnimationFrame(at);
});
await playShotOut(page);
await until('!minigames.isPlaying', 120_000);
const [took, noises] = await read<[number, number]>('[minigames.playing.result.seconds, minigames.playing.result.noises]');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#minigame-now')?.classList.contains('shown'));
await picture('heist-games-2-and-on');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#heist')!.hidden);
const beat = await read<number>('heist.clock.beat');
const elapsed = await page.evaluate(() => (window as any).atItsEnd) as number;
assert.equal(beat, 0);
assert.ok(elapsed >= before + took + noises * 3 && elapsed < before + took + noises * 3 + 2, `${elapsed} s, after ${before} s and a shot of ${took} s with ${noises} bolts wide`);
assert.equal(await page.locator('#minigame-card').isVisible(), false);
step(`the heist goes on with the same beat, ${took.toFixed(0)} s on: "${await page.textContent('#minigame-now')}"`);

await page.evaluate(() => (document.querySelector('#start-again') as HTMLElement).click());
await until('heist.clock.state === "waiting"');
await goInto(room);
await until('minigames.isPlaying');
await page.evaluate(() => (document.querySelector('#start-again') as HTMLElement).click());
await until('!minigames.isPlaying && heist.clock.state === "waiting"');
await page.waitForFunction(() => !document.querySelector<HTMLElement>('#heist')!.hidden);
assert.equal(await page.locator('#minigame').isVisible(), false);
step('Start again begins it afresh, and stops one that is under way');

// The bat's first scene begins in the sky. In castle 9 he glides in, after Fox's first beat and Fox's opening of his window
// (seed 3, before, has its Bat over the roofs by his rope since night batch 29).
await castleWith(page, at, [9, 6, 12, 3, 17, 8], 'heist.plan.beats.some(({ comesIn }) => comesIn?.name === "glide")');
await until('heist.plan?.beats.some(({ comesIn }) => comesIn?.name === "glide")', 120_000);
const flies = await read<number>('heist.plan.beats.findIndex(({ comesIn }) => comesIn?.name === "glide")');
assert.equal(await read(`heist.plan.beats[${flies}].who`), 'bat');
const own = await read<{ x: number; y: number; z: number }>('heist.spotOf("bat")');
await page.evaluate(() => {
  // What was so in the picture in which the cut begins.
  const { heist, minigames } = (window as any).castleChecks;
  const at = () => { if (!minigames.isPlaying || !heist.isCutting) return requestAnimationFrame(at); return ((window as any).atTheCut = { isHeld: minigames.isHeld, seconds: minigames.playing.seconds, high: minigames.playing.run.at.y }); };
  requestAnimationFrame(at);
  const { x, y, z } = heist.player;
  (window as any).castleChecks.placePlayer(x + 0.6, y, z, 0);
});
await until('heist.clock.state === "running"');
// Past what is shown between the scenes, and further in at an offer, to the bat's. A beat may have a shot on its way, which is
// played first.
for (let i = 0; i < flies; i++) {
  while (await playBeat(page, i) === 'minigame' && await read('minigames.playing.who !== "bat"')) {
    await playOut(page);
    await until('!minigames.isPlaying', 120_000);
  }
  await skipChange(page);
}
await page.waitForFunction(() => (window as any).atTheCut, null, limit);
const atTheCut = await page.evaluate(() => (window as any).atTheCut) as { isHeld: boolean; seconds: number; high: number };
assert.ok(atTheCut.isHeld && atTheCut.seconds === 0 && atTheCut.high > 20, JSON.stringify(atTheCut));
await until('!minigames.isHeld && minigames.playing.seconds > 1');
const clockBefore = await read<number>('heist.clock.elapsed');
await picture('heist-games-3-the-bat-flies-in');
await playGlideOut(page);
await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1.6; });
// The heist's clock in the first picture after the flight: on a slow machine some seconds of walking are over before it is asked for.
await page.evaluate(() => {
  const { heist, minigames } = (window as any).castleChecks;
  const look = () => { if (minigames.isPlaying || document.querySelector<HTMLElement>('#heist')!.hidden) requestAnimationFrame(look); else (window as any).afterFlight = [heist.clock.elapsed, heist.player]; };
  requestAnimationFrame(look);
});
await until('!minigames.isPlaying', 120_000);
const flight = await read<{ seconds: number; noises: number }>('minigames.playing.result');
const [clockAfter, player] = await (await page.waitForFunction(() => (window as any).afterFlight, null, limit)).jsonValue() as [number, { x: number; y: number; z: number }];
assert.ok(clockAfter >= clockBefore + flight.seconds + flight.noises * 3 && clockAfter < clockBefore + flight.seconds + flight.noises * 3 + 3, `${clockAfter} s, after ${clockBefore} s and a flight of ${flight.seconds} s`);
assert.ok(Math.hypot(player.x - own.x, player.y - own.y, player.z - own.z) < 0.6, `the bat is at ${JSON.stringify(player)}, and its way begins at ${JSON.stringify(own)}`);
assert.equal(await read('heist.clock.beat'), flies);
await picture('heist-games-4-and-walks-on');
step(`the bat's first scene begins with its flight in, ${flight.seconds.toFixed(0)} s, held till the cut is over, and goes on from the window`);

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));
