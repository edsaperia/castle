// Pushing at something shut (#462: turns were spent pushing at a gate that gave no sign), played in the real castle, on
// `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/heistShut.ts [folder for pictures, or -]
// Walked into a link's shut door from its far side, it gives: the line says what it wants or that it is not the way, and
// the player is still on their own side. CI does not run it; it needs a global Playwright, as `heist.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { SHUT_WORDS } from '../../src/heist/shutWords.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const outDir = mkdtempSync(join(tmpdir(), 'castle-shut-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4413, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
// Looking from behind with `third` after the folder, to see the dust; from the player's own eyes otherwise.
await context.addInitScript((view: string) => localStorage.setItem('castle controls', JSON.stringify({ view })), process.argv[3] === 'third' ? 'third' : 'first');
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
const heist = <T>(read: string) => page.evaluate((read: string) => new Function('heist', `return ${read}`)((window as any).castleChecks.heist), read) as Promise<T>;
const placeAt = (spot: { x: number; y: number; z: number }, yaw = 0) => page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, yaw), [spot.x, spot.y, spot.z, yaw]);
const lineNow = () => page.evaluate(() => document.querySelector('#heist .heist-line')?.textContent ?? '');

// The first of these castles with a link's door, barred or locked, that is shut as the heist begins.
type Door = { at: [number, number, number]; out: [number, number]; by: number; lock?: string; isMouses?: true };
let door: Door | undefined;
for (const seed of [9, 4, 6, 1, 2, 10]) {
  await page.goto(`http://localhost:4413/castle/?heist&tavern=no&seed=${seed}&time=day&season=summer&weather=clear`);
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan?.beats.length, null, { timeout: 300_000 });
  door = await heist<Door | undefined>("(heist.plan.doors ?? []).find(({ lock, by }) => (!lock || lock === 'key') && by > 0)");
  if (door) { step(`castle ${seed} has a ${door.lock === 'key' ? 'locked' : 'barred'} door, opened in scene ${door.by + 1}`); break; }
}
assert.ok(door, 'one of the castles has a link door');
const starts = await heist<{ at: { x: number; y: number; z: number } }[]>('heist.plan.starts');
await placeAt({ x: starts[0].at.x + 0.4, y: starts[0].at.y, z: starts[0].at.z });
await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
await page.waitForFunction(() => !(window as any).castleChecks.heist.isCutting, null, limit);

// From the side away from its bar (or either, if locked), half a step off, facing it, walking on into it.
const [x, y, z] = door.at;
const [ox, oy] = door.out;
const facing = Math.atan2(ox, -oy) + Math.PI;
await placeAt({ x: x - ox * 0.45, y: z, z: -(y - oy * 0.45) }, facing);
const before = await lineNow();
await page.keyboard.down('KeyW');
const said = await (await page.waitForFunction((said: string[]) => { const now = document.querySelector('#heist .heist-line')?.textContent ?? ''; return said.includes(now) && now; }, Object.values(SHUT_WORDS), { timeout: 10_000 })).jsonValue() as string;
await picture('heist-shut-gives');
// Held there, it stays said: looked at again and again over three seconds, the line is the same.
for (let k = 0; k < 6; k++) { await page.waitForTimeout(500); assert.equal(await lineNow(), said, 'the line stays while they push'); }
await page.keyboard.up('KeyW');
const onScene = await heist<number>('heist.clock.beat');
const expected = door.lock === 'key' ? [SHUT_WORDS.key, SHUT_WORDS['not ours']] : door.isMouses ? [SHUT_WORDS.mouse, SHUT_WORDS['not ours']] : [SHUT_WORDS['other side'], SHUT_WORDS['not ours']];
assert.ok(expected.includes(said), `"${said}" is one of ${expected.join(' / ')}`);
step(`walked into it in scene ${onScene + 1}, it gives and says so: "${said}" (before, "${before}")`);
// Still on this side: it did not let them through.
const player = await page.evaluate(() => (window as any).castleChecks.player());
if (player) {
  const across = (player.x - x) * ox + (-player.z - y) * oy;
  assert.ok(across < 0, `still on the near side (${across.toFixed(2)})`);
  step(`still on the near side, ${(-across).toFixed(2)} from its middle`);
}
// And the line goes once they stop pushing.
await page.waitForFunction((said: string) => document.querySelector('#heist .heist-line')?.textContent !== said, said, { timeout: 6_000 });
step(`let go, the line goes back after a moment: "${await lineNow()}"`);

assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
