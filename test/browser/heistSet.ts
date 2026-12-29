// A set (src/heist/sets.ts): gold candlesticks over a floor in the last round of a larger castle, played in the real
// castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heistSet.ts [folder for pictures, or -]
// Each stands on furniture in a room that a way of that round goes through; walked up to, it is taken, and it is said how
// many of how many are had. CI does not run it; it needs a global Playwright, as `heist.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-set-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4412, strictPort: true } });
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

// Castle 6 of the page's own wishes (whose Bat glides; seed 3's comes over the roofs, which the checks do not play), large enough for a set in its last round.
await page.goto('http://localhost:4412/castle/?heist&tavern=no&seed=6&time=day&season=summer&weather=clear&offer=walk');
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.set, null, { timeout: 300_000 });
const set = await heist<{ kind: string; round: number; pieces: { at: { x: number; y: number; z: number }; turn: number; room: string; floor: number }[] }>('heist.plan.set');
assert.equal(set.kind, 'Gold candlestick');
assert.ok(set.pieces.length >= 3 && set.pieces.length <= 6, `${set.pieces.length} pieces`);
step(`castle 6 has ${set.pieces.length} gold candlesticks in round ${set.round}, in its things to take`);
assert.equal(await heist<number>(`heist.things.filter(({ kind }) => kind === 'Gold candlestick').length`), set.pieces.length);
const starts = await heist<{ at: { x: number; y: number; z: number } }[]>('heist.plan.starts');
await placeAt({ x: starts[0].at.x + 0.4, y: starts[0].at.y, z: starts[0].at.z });
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
// Through the rounds before it, walking further in at each offer.
const first = await heist<number>(`heist.plan.beats.findIndex(({ round }) => round === ${set.round})`);
for (let i = 0; i < first; i++) await play(i);
await letBatIn(page);
await skipChange(page);
assert.equal(await heist<number>('heist.plan.beats[heist.clock.beat].round'), set.round);
// A piece, seen from a step off, standing on its furniture.
const [piece, second] = set.pieces;
const off = { x: piece.at.x + Math.sin(piece.turn) * 1.4, y: piece.at.y - 0.9, z: piece.at.z + Math.cos(piece.turn) * 1.4 };
const floorY = await page.evaluate(([x, y, z]: number[]) => (window as any).castleChecks.castle().level.surfaceBelow(x, z, y + 0.5, y - 2), [off.x, piece.at.y, off.z]) as number | undefined;
const stepOff = () => placeAt({ ...off, y: floorY ?? Math.floor(piece.at.y / 2) * 2 }, Math.atan2(off.x - piece.at.x, off.z - piece.at.z));
await stepOff();
await page.waitForTimeout(1200);
// A scene may end just there, and the next of the crew is then put where theirs begins.
await skipChange(page);
await stepOff();
await page.waitForTimeout(1200);
assert.equal(await heist<boolean>(`heist.things.find(({ at }) => at.x === ${piece.at.x} && at.z === ${piece.at.z}).isTaken`), false, 'not taken from a step off');
await picture('heist-set-a-candlestick');
// Walked up to, it is taken, whoever is played, and it is said how many of how many.
const here = await page.evaluate(([x, y, z]: number[]) => (window as any).castleChecks.castle().level.surfaceBelow(x, z, y, y - 2), [piece.at.x, piece.at.y, piece.at.z]) as number | undefined;
await placeAt({ x: piece.at.x + Math.sin(piece.turn) * 0.5, y: here ?? floorY ?? 0, z: piece.at.z + Math.cos(piece.turn) * 0.5 });
await page.waitForFunction(([x, z]: number[]) => (window as any).castleChecks.heist.things.find(({ at }: any) => at.x === x && at.z === z).isTaken, [piece.at.x, piece.at.z], limit);
const said = await page.waitForFunction(() => { const text = document.querySelector('#heist')?.textContent ?? ''; return /One of (three|four|five|six) \w/.test(text) && document.querySelectorAll('.heist-pieces .is-ours').length === 1 && text.match(/One of [\w ]+?s(?=[A-Z]|$)/)?.[0]; }, null, limit);
step(`walked up to, one is taken, and it is said: "${await said.jsonValue()}"`);
// And Fox says once what a whole set is for.
const says = await page.waitForFunction(() => { const says = document.querySelector<HTMLElement>('#heist-says')!; return !says.hidden && /^One is an? .+ is a fortune\. Eyes open\.$/.test(says.textContent!) && says.textContent; }, null, limit);
step(`and Fox says what they are for: "${await says.jsonValue()}"`);
assert.equal(await heist<boolean>(`heist.things.find(({ at }) => at.x === ${second.at.x} && at.z === ${second.at.z}).isTaken`), false, 'the others are still where they were');

assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
