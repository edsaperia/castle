// The heist's third link, the lamps out (src/heist/links.ts), played in the real castle, on `vite preview` of the build, at
// the size of a phone held sideways:
//   node test/browser/heistDark.ts [folder for pictures, or -]
// Castle 9 of the page’s own wishes has it (5 did before night batch 28): a shot in one of the crew's scenes, in a room with lamps that another goes
// through later. The room is lit as the shot begins; once that scene is done its lamps are out (snuffed.ts), and the other
// crosses it dark. Seen from where the shot began, in the first-person view, so that nobody stands in the picture. CI does
// not run it; it needs a global Playwright, as `heist.ts`. At night, when the castle is lit only by its lamps.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { castleWith } from '../helpers/castleWith.ts';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-dark-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4398, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
// Looking out of the player's own eyes: with the camera behind them, the one played would be in the picture.
await context.addInitScript(() => localStorage.setItem('castle controls', JSON.stringify({ view: 'first' })));
const page = await context.newPage();
await pressDeeds(page);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const heist = <T>(read: string) => page.evaluate((read: string) => new Function('heist', `return ${read}`)((window as any).castleChecks.heist), read) as Promise<T>;
const placeAt = (spot: { x: number; y: number; z: number }, yaw = 0) => page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, yaw), [spot.x, spot.y, spot.z, yaw]);
const frames = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));

await castleWith(page, (seed) => `http://localhost:4398/castle/?heist&tavern=no&seed=${seed}&time=night&season=summer&weather=clear`, [9, 6, 12, 3, 17, 8], 'heist.plan.darks?.length');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
// Its shots are placed while it waits, and the link with them.
await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.darks, null, { timeout: 300_000 });
const dark = await heist<{ room: string; by: number; for: number; at: { x: number; y: number; z: number }; words: string; who: string; other: string }>(
  '(({ room, by, for: need }) => ({ room, by, for: need, ...(({ at, words }) => ({ at, words }))(heist.plan.beats[by].links.find(({ kind }) => kind === "dark")), who: heist.plan.beats[by].who, other: heist.plan.beats[need].who }))(heist.plan.darks[0])');
assert.ok(dark.by < dark.for && dark.who !== dark.other, `a shot in one of the crew's scenes, for another's later: ${JSON.stringify(dark)}`);
assert.match(dark.words, /^(I shoot|(?:The|Our) (?:mouse|bat|dog)(?: friend)? shoots) out the lamps, so that (I|(?:the|our) (?:mouse|bat|dog)(?: friend)?) can cross unseen\.$/);

/** A scene played to its end by putting the player where it ends, a minigame on the way played out. */
async function play(i: number) {
  await letBatIn(page);
  while (await playBeat(page, i) === 'minigame') {
    if (await letBatIn(page)) continue;
    await playOut(page);
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
  }
  await skipChange(page);
}

const starts = await heist<{ at: { x: number; y: number; z: number } }[]>('heist.plan.starts');
await placeAt({ x: starts[0].at.x + 0.4, y: starts[0].at.y, z: starts[0].at.z });
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
for (let i = 0; i < dark.by; i++) await play(i);
// Into the room in the scene with the shot: it begins, with the lamps alight.
await letBatIn(page);
await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
await placeAt(dark.at, 0.6);
await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, limit);
assert.equal(await heist<boolean>(`heist.dark.has('${dark.room}')`), false, 'lit before the shot');
await page.waitForTimeout(1500);
await picture('heist-link-dark-lit');
// Where the shot is taken from, and the way it looks, to see the room from again.
const stand = await page.evaluate(() => (window as any).castleChecks.player()) as { x: number; y: number; z: number; yaw: number };
step(`${dark.who === 'fox' ? 'Fox' : dark.who === 'dachshund' ? 'Dog' : dark.who[0].toUpperCase() + dark.who.slice(1)} comes into the room with its lamps alight, and the shot begins`);
await playOut(page);
await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
await play(dark.by);
assert.equal(await heist<boolean>(`heist.dark.has('${dark.room}')`), true, 'dark once the shot’s scene is done');
for (let i = dark.by + 1; i < dark.for; i++) await play(i);
// The one who crosses it: dark, seen from where the shot was taken.
await letBatIn(page);
await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
assert.equal(await heist<number>('heist.clock.beat'), dark.for);
await placeAt(stand, stand.yaw);
await frames();
assert.equal(await heist<boolean>(`heist.dark.has('${dark.room}')`), true, 'still dark as they cross it');
await page.waitForTimeout(1500);
await picture('heist-link-dark-out');
step(`the one it was for crosses it dark: "${dark.words}"`);

assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
