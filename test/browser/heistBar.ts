// A barred door, lifted by hand (#366: "Unbar the door": which, and with what? It then unbarred itself), played in the real
// castle, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heistBar.ts [folder for pictures, or -]
// In the door's room the line says which door, by the room beyond it; up to it, the one who unbars it takes hold of the
// bar, and it comes up for as long as the button is held. CI does not run it; it needs a global Playwright, as `heist.ts`.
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
const outDir = mkdtempSync(join(tmpdir(), 'castle-bar-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4409, strictPort: true } });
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

// The first of these castles of the page's own wishes with a door barred for one of the crew that is not Mouse's own.
type Door = { at: [number, number, number]; out: [number, number]; by: number; for: number; room: string; other: string };
let door: Door | undefined;
for (const seed of [9, 4, 6, 1, 2, 10]) {
  await page.goto(`http://localhost:4409/castle/?heist&tavern=no&seed=${seed}&time=day&season=summer&weather=clear`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.beats.length, null, { timeout: 300_000 });
  door = await heist<Door | undefined>('(heist.plan.doors ?? []).find(({ lock, isMouses, by, for: need }) => !lock && !isMouses && heist.plan.beats[by].who !== heist.plan.beats[need].who)');
  if (door) { step(`castle ${seed} has a door barred for another, which ${await heist<string>(`heist.plan.beats[${door.by}].who`)} opens`); break; }
}
assert.ok(door, 'one of the castles has a barred door, not Mouse’s');
const starts = await heist<{ at: { x: number; y: number; z: number } }[]>('heist.plan.starts');
await placeAt({ x: starts[0].at.x + 0.4, y: starts[0].at.y, z: starts[0].at.z });
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
for (let i = 0; i < door.by; i++) await play(i);
await letBatIn(page);
await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);
const [x, y, z] = door.at;
const facing = Math.atan2(door.out[0], -door.out[1]);
// In its room, a step back from it: which door, by the room beyond it.
await placeAt({ x: x + door.out[0] * 1.2, y: z, z: -(y + door.out[1] * 1.2) }, facing);
await page.waitForFunction(() => /^We unbar the door to .+\.$/.test(document.querySelector('#heist .heist-line')?.textContent ?? ''), null, { timeout: 10_000 });
const line = await page.evaluate(() => document.querySelector('#heist .heist-line')?.textContent ?? '');
await page.waitForTimeout(1000);
await picture('heist-bar-which-door');
step(`in its room, the line says which door: "${line}"`);
// Up to it: the bar is taken hold of, and the door stays shut until the button is held.
await placeAt({ x: x + door.out[0] * 0.36, y: z, z: -(y + door.out[1] * 0.36) }, facing);
await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.button === 'Lift', null, limit);
await page.waitForTimeout(1500);
assert.equal(await heist<number>(`heist.doors.find(({ door }) => door.by === ${door.by}).share`), 0, 'it does not open by itself');
const forWho = await heist<string>(`({ fox: 'old fox', mouse: 'our mouse', bat: 'our bat', dachshund: 'our dog' })[heist.plan.beats[${door.for}].who]`);
assert.equal(await page.evaluate(() => (window as any).castleChecks.minigames.playing.says.task), `Hold to lift the bar for ${forWho}.`);
await picture('heist-bar-hold');
step(`up to it, the bar is taken hold of, and it stays shut until the button is held: "Hold to lift the bar for ${forWho}."`);
await page.keyboard.down('Space');
await page.waitForFunction((by: number) => (window as any).castleChecks.heist.doors.find(({ door }: any) => door.by === by).share > 0.2, door.by, limit);
await page.waitForTimeout(250);
await picture('heist-bar-lifted');
await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
await page.keyboard.up('Space');
await page.waitForFunction((by: number) => (window as any).castleChecks.heist.doors.find(({ door }: any) => door.by === by).share === 1, door.by, limit);
// One sent to it has done their scene; one whose way only goes through it walks on to where it ends.
if (await heist<string>(`heist.plan.beats[${door.by}].kind`) !== 'unbar') await placeAt(await heist<{ x: number; y: number; z: number }>(`heist.endOf(${door.by})`));
await page.waitForFunction((by: number) => (window as any).castleChecks.heist.clock.beat > by, door.by, limit);
step('held, the bar comes up, the door swings open, and the scene goes on to its end');

assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
