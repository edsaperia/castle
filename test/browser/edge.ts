// Bat's way down on his wings (docs/WAYS.md, *Over the edge*), on `vite preview` of the build, at the size of a phone:
//   node test/browser/edge.ts [folder for pictures, or -] [castle:seed]
// He is walked to the edge along the plan's way. On the way there is no *Glide*, and at the edge it comes up (docs/DEEDS.md); Fox tells
// of it there; pressed, it takes him over, and steered he comes down in the room that the plan says, and is told the way on.
// Then the same again and steered nowhere near it: wherever he comes down, there is a way on, or he is back at the edge.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [pictures = '-', which = 'foxhall:3'] = process.argv.slice(2);
const [castle, seed] = which.split(':');
const outDir = mkdtempSync(join(tmpdir(), 'castle-edge-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4413, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures === '-' ? 1 : 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const picture = async (name: string) => { if (pictures !== '-') await page.screenshot({ path: join(pictures, `edge-${name}.jpg`), type: 'jpeg', quality: 82 }); };

await page.goto(`http://localhost:4413/castle/?heist&castle=${castle}&try=edge&seed=${seed}&time=night&weather=clear`);
await page.waitForFunction(() => { const { heist } = (window as any).castleChecks ?? {}; return heist?.clock.state === 'running' && heist.playing === 'bat'; }, null, limit);
const glide = await checks<{ over: string; room: string; at: { x: number; y: number; z: number }; out: [number, number]; lands: { x: number; y: number; z: number; room: string } }>('checks.heist.plan.beats[checks.heist.clock.beat].glide');
assert.ok(glide);
step(`the bat is on his way to ${glide.over} of ${glide.room}, and down to ${glide.lands.room}`);
/** What there is to press now, by the words on it. */
const buttons = () => page.evaluate(() => [...document.querySelectorAll('.deed.is-there')].map((one) => one.getAttribute('aria-label'))) as Promise<string[]>;
assert.ok(!(await buttons()).includes('Glide'), 'no wings before the edge');
assert.equal(await page.isVisible('#jump'), false, 'nothing in the corner');
await picture('before');

/** Steers him to a place, pushing on, until the page says so. */
const steer = async (to: { x: number; z: number }) => page.evaluate(({ x, z }: { x: number; z: number }) => {
  const own = window as any;
  clearInterval(own.steering);
  own.steering = setInterval(() => { const at = own.castleChecks.player(); own.castleChecks.face(Math.atan2(at.x - x, at.z - z)); }, 30);
}, to);
const lookOut = (glide: { out: [number, number] }) => page.evaluate(([ox, oz]: [number, number]) => { const own = window as any; clearInterval(own.steering); own.castleChecks.face(Math.atan2(-ox, -oz)); }, glide.out);
await page.evaluate((glide: any) => {
  const own = window as any;
  const { heist, player, face } = own.castleChecks;
  const { x, y, height } = heist.graph;
  const { path, stretches } = heist.plan.beats[heist.clock.beat].route;
  const { from } = stretches.find((one: any) => one.passage === glide.id);
  const points = [...path.slice(0, from + 1).map((id: number) => ({ x: x[id], z: -y[id], y: height[id] })), glide.at];
  const far = ({ x, z }: any) => Math.hypot(x - player().x, z - player().z);
  let next = points.reduce((best: number, one: any, i: number) => (Math.abs(one.y - player().y) < 0.5 && far(one) <= far(points[best]) + 0.01 ? i : best), 0);
  own.steering = setInterval(() => {
    while (next < points.length - 1 && far(points[next]) < 0.3) next++;
    face(Math.atan2(player().x - points[next].x, player().z - points[next].z));
  }, 30);
}, glide);
await page.keyboard.down('KeyW');
await page.waitForFunction(({ x, z }: any) => { const at = (window as any).castleChecks.player(); return Math.hypot(at.x - x, at.z - z) < 0.3; }, glide.at, limit);
await page.keyboard.up('KeyW');
await lookOut(glide);
await page.waitForFunction(() => document.querySelector('.deed.is-there[aria-label="Glide"]'), null, limit);
await page.waitForFunction(() => /our bat glides down/.test((window as any).castleChecks.heist.guiding?.words), null, { timeout: 20_000 }).catch(() => undefined);
const told = await checks<string>('checks.heist.guiding.words');
assert.match(told, /our bat glides down/, await checks('JSON.stringify([checks.heist.room, checks.heist.guiding, checks.player()])'));
step(`at the edge the button says Glide, and Fox: “${told}”`);
await page.waitForTimeout(1500);
await picture('at');

// What there was in each picture, for the last of them before a press and the first after it: GitHub's machine lost a press twice running (2026-12-29), and nothing here ever has.
await page.evaluate(() => {
  const own = window as any;
  const { heist, player, deeds, scenes, minigames } = own.castleChecks;
  own.seen = [];
  let after = -1;
  const look = () => {
    requestAnimationFrame(look);
    if (after === 0) return;
    const { standing, x, y, z, yaw } = player();
    own.seen.push([Math.round(performance.now()), heist.isGliding ? 'glides' : '', standing ? 'stands' : 'in the air', ...[x, y, z, yaw].map((one) => one.toFixed(2)), deeds().map(({ deed, isShown }: any) => `${deed.word}${isShown ? '' : ' (hidden)'} ${(deed.far ?? 0).toFixed(2)}`).join(' + '), document.querySelector('.deed.is-there') ? 'drawn' : '', scenes.isPlaying ? 'scene' : '', minigames.isPlaying ? 'game' : '', heist.isCutting ? 'cut' : ''].filter(Boolean).join(' '));
    if (after > 0) after--;
    else if (own.seen.length > 15) own.seen.shift();
  };
  look();
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, (event) => {
    const { code, repeat } = event as KeyboardEvent;
    if (code !== 'Space') return;
    if (type === 'keydown') after = 25;
    else { after = -1; own.seen = []; }
    own.seen.push(`${type}${repeat ? ' again' : ''}`);
  }, { capture: true });
});
const press = async () => {
  await page.keyboard.down('Space');
  await page.waitForFunction(() => (window as any).castleChecks.heist.isGliding, null, limit).catch(async (error: unknown) => {
    console.log(`the press was lost:\n${(await page.evaluate(() => (window as any).seen)).join('\n')}`);
    throw error;
  });
  await page.keyboard.up('Space');
};
await press();
await page.waitForFunction(({ at: { x, z }, out: [ox, oz] }: any) => { const at = (window as any).castleChecks.player(); return (at.x - x) * ox + (at.z - z) * oz > 0.9; }, glide, limit);
await steer(glide.lands);
await page.keyboard.down('KeyW');
await page.waitForFunction(({ at, lands }: any) => (window as any).castleChecks.player().y < at.y - (at.y - lands.y) * 0.3, glide, limit);
await picture('air');
// In the air his wings are open by themselves, and there is nothing to press.
assert.deepEqual(await buttons(), []);
await page.waitForFunction(({ x, z }: any) => { const at = (window as any).castleChecks.player(); return Math.hypot(at.x - x, at.z - z) < 0.3; }, glide.lands, limit);
await page.keyboard.up('KeyW');
await page.waitForFunction(() => !(window as any).castleChecks.heist.isGliding, null, limit);
await page.waitForFunction((room: string) => (window as any).castleChecks.heist.room === room, glide.lands.room, limit);
await page.waitForTimeout(700);
const on = await checks<{ words: string; mood: string }>('({ words: checks.heist.guiding.words, mood: checks.heist.guiding.mood })');
assert.notEqual(on.mood, 'wrong', on.words);
assert.doesNotMatch(on.words, /glides down/);
await picture('down');
step(`steered, he comes down in ${glide.lands.room}, and is told the way on: “${on.words}”`);

// And badly: back at the edge, and straight on, on and on.
const beat = await checks<number>('checks.heist.clock.beat');
await page.evaluate(({ at, out: [ox, oz] }: any) => { clearInterval((window as any).steering); (window as any).castleChecks.placePlayer(at.x, at.y + 0.02, at.z, Math.atan2(-ox, -oz)); }, glide);
await page.waitForFunction(() => document.querySelector('.deed.is-there[aria-label="Glide"]'), null, limit);
await press();
await page.keyboard.down('KeyW');
await page.waitForFunction(() => !(window as any).castleChecks.heist.isGliding, null, limit);
await page.keyboard.up('KeyW');
await page.waitForTimeout(500);
const ends = await checks<{ x: number; y: number; z: number; room?: string }>('({ ...checks.player(), room: checks.heist.room })');
const isBack = Math.hypot(ends.x - glide.at.x, ends.z - glide.at.z) < 0.6 && Math.abs(ends.y - glide.at.y) < 0.2;
assert.ok(isBack || ends.room, JSON.stringify(ends));
assert.equal(await checks('checks.heist.clock.beat'), beat);
step(isBack ? 'flown nowhere, he is back at the edge' : `flown past it, he goes on from ${ends.room}`);
assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await server.close();
process.exit(0);
