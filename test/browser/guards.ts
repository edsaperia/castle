// The guards of the prototype mode in the real castle, on `vite preview` of the build:
//   node test/browser/guards.ts [folder for pictures, or -] [time of day]
// A guard walks its round; one spots a player who stands in its cone, chases and catches them, and "Caught!" puts them back
// at the start; another spots a player who then vanishes, searches, and goes back to its round; and a crossbow bolt (G)
// knocks one down, and it gets up searching. With a folder, it keeps
// pictures from the player's eye, the chase among them. GitHub runs it (docs/CHECKS.md); it needs a global Playwright, as `iphone.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const time = process.argv[3] ?? 'noon';
const outDir = mkdtempSync(join(tmpdir(), 'castle-guards-'));
const limit = { timeout: 120_000 };
const step = (text: string) => console.log(`ok  ${text}`);

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4396, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));

interface Body { x: number; y: number; z: number; yaw: number; state: string }
const bodies = () => page.evaluate(() => (window as any).castleChecks.guards.bodies()) as Promise<Body[]>;
/** Where they are now: what is written on the page is where they were in the last picture. */
const player = () => page.evaluate(() => { const { x, y, z, yaw } = (window as any).castleChecks.player(); return [x, y, z, yaw]; }) as Promise<number[]>;
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 82 }); };
/** Waits for the page's own time to pass: its pictures are drawn on its own clock. */
const wait = (ms: number) => page.evaluate((ms: number) => new Promise((done) => setTimeout(done, ms)), ms);

// The help along the foot of the view, which would hide the guards' feet in the pictures.
await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = '#help { display: none !important; }';
  document.head.append(style);
}));
await page.goto(`http://localhost:4396/castle/?play&seed=1&time=${time}&season=summer&weather=clear`);
await page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
await page.waitForFunction(() => !/clearing|off/.test((window as any).castleChecks.guards.describe()), null, limit);
const first = await bodies();
assert.ok(first.length >= 2, `${first.length} guards`);
step(`${first.length} guards are set going once the castle can be walked in`);

// A guard walks its round.
await wait(4000);
const later = await bodies();
const walked = later.map((body, i) => Math.hypot(body.x - first[i].x, body.z - first[i].z));
assert.ok(walked.filter((far) => far > 0.5).length >= 1, `walked ${walked.map((far) => far.toFixed(2)).join(', ')}`);
assert.ok(later.every(({ state }) => state === 'patrolling'), later.map(({ state }) => state).join(', '));
step(`they walk their rounds: ${walked.map((far) => far.toFixed(1)).join(', ')} units in 4 s`);

/** Stands the player a few steps ahead of a guard, facing it, and says which guard: one no further off than `within`, in units. */
async function standBefore(within = Infinity): Promise<number> {
  // A guard has one only while it walks on along its round, in sight of the next places: some do at any moment.
  for (let tries = 0; tries < (within < Infinity ? 240 : 40); tries++) {
    const now = await bodies();
    for (let i = 0; i < now.length; i++) {
      const spot = await page.evaluate((i: number) => (window as any).castleChecks.guards.spotAhead(i), i);
      if (!spot || Math.hypot(spot.x - now[i].x, spot.z - now[i].z) > within) continue;
      const yaw = Math.atan2(spot.x - now[i].x, spot.z - now[i].z);
      await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y, z, yaw), [spot.x, spot.y, spot.z, yaw]);
      return i;
    }
    await wait(250);
  }
  throw new Error('no guard has a place ahead of it');
}

// One spots the player in its cone, chases, and catches them: a picture sequence from the player's eye.
const start = await player();
let i = await standBefore();
/** What one guard has had in mind since a moment, as the page logged it. */
const changesOf = async (i: number, from: number) => (await page.evaluate(() => (window as any).castleChecks.guards.changes()) as string[])
  .slice(from).filter((line) => line.startsWith(`${i} `)).map((line) => line.split(' ')[1]);
const logged = async () => (await page.evaluate(() => (window as any).castleChecks.guards.changes()) as string[]).length;
let since = await logged();
for (let k = 0; k < 60; k++) {
  const state = (await bodies())[i].state;
  if (process.env.GUARDS_DEBUG) console.log(i, await page.evaluate(() => (window as any).castleChecks.guards.describe()), await player());
  await picture(`chase-${String(k).padStart(2, '0')}-${state}`);
  if (await page.isVisible('.guards-caught')) break;
  await wait(250);
}
const states = ['patrolling', ...await changesOf(i, since)];
assert.ok(states.includes('suspicious') || states.includes('chasing'), states.join(' → '));
assert.ok(states.includes('chasing'), states.join(' → '));
await page.waitForSelector('.guards-caught', { state: 'visible', timeout: 10_000 });
await picture('chase-caught');
const after = await player();
assert.ok(Math.hypot(after[0] - start[0], after[2] - start[2]) < 0.5, `back at ${after.join(' ')}, the start is ${start.join(' ')}`);
step(`guard ${i} spots a player in its cone and catches them (${states.join(' → ')}); "Caught!" puts them back at the start`);

// Another spots the player, who is gone at once: it searches, and goes back to its round.
await page.waitForSelector('.guards-caught', { state: 'hidden', timeout: 10_000 });
i = await standBefore();
await page.waitForFunction((i: number) => ['suspicious', 'chasing'].includes((window as any).castleChecks.guards.bodies()[i].state), i, { timeout: 15_000 });
await picture('spotted');
await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y, z, yaw), [start[0], start[1], start[2], start[3]]);
since = await logged();
for (let k = 0; k < 160 && (await bodies())[i].state !== 'patrolling'; k++) await wait(250);
const lost = await changesOf(i, since);
assert.equal(lost.at(-1), 'patrolling', lost.join(' → '));
assert.ok(lost.includes('searching') || lost.includes('returning'), lost.join(' → '));
step(`guard ${i} loses a player who gets away: ${lost.join(' → ')}`);

// A crossbow bolt (src/play/, G) at a guard ahead knocks it down; it gets up searching.
let struck = -1;
const misses: string[] = [];
for (let tries = 0; tries < 6 && struck < 0; tries++) {
  await page.waitForFunction(() => (window as any).castleChecks.guards.bodies().every((body: Body) => body.state === 'patrolling'), null, { timeout: 30_000 });
  // From near by: a bolt shot level falls short of a guard some 5 units off, which is how far ahead some of the places are.
  i = await standBefore(3);
  // The bolt leaves from where the last picture had them. Aimed in one picture and shot in the next, however few are drawn a
  // second. The clock is held while it aims, so that the guard stands where it was aimed at (on GitHub's slow machines it
  // walked on between the two pictures, and five or six bolts in a row passed it); and it goes again as the bolt is shot,
  // which in that picture is before the guards walk.
  since = await logged();
  const [x, z, target] = await page.evaluate((i: number) => new Promise((done) => {
    const { player, guards, face, hold } = (window as any).castleChecks;
    hold(true);
    requestAnimationFrame(() => {
      const [{ x, z }, at] = [player(), { ...guards.bodies()[i] }];
      face(Math.atan2(x - at.x, z - at.z));
      requestAnimationFrame(() => requestAnimationFrame(() => {
        hold(false);
        for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyG', key: 'g' }));
        done([x, z, { x: at.x, z: at.z }]);
      }));
    });
  }), i) as [number, number, { x: number; z: number }];
  for (let k = 0; k < 20 && struck < 0; k++) {
    if ((await changesOf(i, since)).includes('stunned')) struck = i;
    else await wait(100);
  }
  if (struck < 0) misses.push(`guard ${i}, ${Math.hypot(x - target.x, z - target.z).toFixed(1)} off: ${(await changesOf(i, since)).join(' → ') || 'nothing'}`);
  // Missed, or caught first: back to the start, and again.
  if (struck < 0) await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y, z, yaw), [start[0], start[1], start[2], start[3]]);
}
assert.ok(struck >= 0, `no bolt hit a guard: ${misses.join('; ')}`);
await wait(1500);
await picture('stunned');
await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y, z, yaw), [start[0], start[1], start[2], start[3]]);
await page.waitForFunction((i: number) => (window as any).castleChecks.guards.bodies()[i].state !== 'stunned', struck, { timeout: 15_000 });
const up = await changesOf(struck, since);
assert.equal(up[up.indexOf('stunned') + 1], 'searching', up.join(' → '));
step(`a bolt knocks guard ${struck} down, and it gets up searching (${up.join(' → ')})`);

assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await new Promise<void>((done) => server.httpServer.close(() => done()));
