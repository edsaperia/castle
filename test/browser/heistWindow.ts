// The heist's fourth link, the window (src/heist/links.ts), played in the real castle, on `vite preview` of the build, at
// the size of a phone held sideways:
//   node test/browser/heistWindow.ts [folder for pictures, or -]
// Castle 8 of the page's own wishes has it: the window that Bat glides in at is shut, with shutters across it inside,
// until another of the crew comes up to it from inside, in a scene of their own just before his. GitHub runs it (docs/CHECKS.md); it
// needs a global Playwright, as `heist.ts`.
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
const outDir = mkdtempSync(join(tmpdir(), 'castle-window-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4408, strictPort: true } });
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

const seed = await castleWith(page, (seed) => `http://localhost:4408/castle/?heist&tavern=no&seed=${seed}&time=day&season=summer&weather=clear`, [8, 6, 9, 12, 3, 17], 'heist.plan.windows?.length');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.beats.length, null, { timeout: 300_000 });
const window_ = await heist<{ room: string; by: number; for: number; at: { x: number; y: number; z: number }; out: [number, number]; inside: { x: number; y: number; z: number }; words: string; who: string }>(
  '(heist.plan.windows ?? []).map(({ room, by, for: need, at, out, inside }) => ({ room, by, for: need, at, out, inside, words: heist.plan.beats[by].links.find(({ kind }) => kind === "window").words, who: heist.plan.beats[by].who }))[0]');
assert.ok(window_, `castle ${seed} has a window for Bat, opened from inside`);
assert.match(window_.words, /^(I open|I let|(?:The|Our) (?:mouse|dog)(?: friend)? (?:opens|lets)) (?:a window, so that (?:the|our) bat(?: friend)? can come in|a window for (?:the|our) bat(?: friend)?|(?:the|our) bat(?: friend)? in at a window)\.$/);
const name = (who: string) => (who === 'fox' ? 'Fox' : who === 'dachshund' ? 'Dog' : who[0].toUpperCase() + who.slice(1));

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
for (let i = 0; i < window_.by; i++) await play(i);
await letBatIn(page);
await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
assert.equal(await heist<number>('heist.clock.beat'), window_.by);
assert.equal(await heist<number>('heist.windows[0].share'), 0, 'shut until it is opened');
// In its room, two steps back from it and facing it, out of reach: shut, and the line is the told one.
const back = { x: window_.inside.x - window_.out[0] * 1.6, y: window_.inside.y, z: window_.inside.z - window_.out[1] * 1.6 };
await placeAt(back, Math.atan2(-window_.out[0], -window_.out[1]));
await page.waitForFunction(() => document.querySelector('#heist .heist-line')?.textContent === 'We open the window.', null, { timeout: 10_000 });
await frames();
assert.equal(await heist<number>('heist.windows[0].share'), 0, 'not opened from out of reach');
await page.waitForTimeout(1200);
await picture('heist-link-window-shut');
step(`${name(window_.who)} comes into the room, and the window is shut, its shutters across it, with Bat not yet in: "We open the window."`);
// Up to it: its shutters swing back, and the scene is done.
assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.others().some(({ who }: { who: string }) => who === 'bat')), false, 'Bat is not seen inside before he flies in');
await placeAt(window_.inside, Math.atan2(-window_.out[0], -window_.out[1]));
await page.waitForFunction(() => (window as any).castleChecks.heist.windows[0].share >= 1, null, limit);
await page.waitForFunction((by: number) => (window as any).castleChecks.heist.clock.beat > by, window_.by, limit);
step('up to it, its shutters swing back into the room, and the scene is done');
await skipChange(page);
// Bat glides in at it, open.
await letBatIn(page);
await page.waitForFunction((need: number) => (window as any).castleChecks.heist.clock.beat === need && !(window as any).castleChecks.heist.isCutting, window_.for, limit);
assert.equal(await heist<string>('heist.plan.beats[heist.clock.beat].who'), 'bat');
assert.equal(await heist<number>('heist.windows[0].share'), 1);
// From where the opener stood, the window open, its shutters back against the room.
await placeAt(back, Math.atan2(-window_.out[0], -window_.out[1]));
await frames();
await page.waitForTimeout(1200);
await picture('heist-link-window-open');
step(`and then Bat comes in at it: "${window_.words}"`);

assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
