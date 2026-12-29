// One of the house asleep by day, in a real Chromium (docs/ASLEEP.md):
//   node test/browser/asleep.ts [folder for pictures] [owlscar]
// In Owlscar it is the owls, in their beds, and no sun.
// In Belfry Crag by day three of the bats hang asleep behind drawn curtains. Whoever creeps up to one is not heard; whoever
// runs about there has them stir and wake, and is had up, which takes 12 s off the countdown. It needs a global Playwright.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const limit = { timeout: 180_000 };
const outDir = mkdtempSync(join(tmpdir(), 'castle-asleep-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4394, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' });
await pressDeeds(page);
const errors: string[] = [];
const id = process.argv[3] ?? 'belfry-crag';
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (process.argv[2]) await page.screenshot({ path: join(process.argv[2], `asleep-${id}-${name}.jpg`), type: 'jpeg', quality: 85 }); };
await page.goto(`http://localhost:4394/castle/?castle=${id}&heist&tavern=no&seed=5&slack=300`);
await page.waitForFunction(() => (window as any).castleChecks?.heist.plan && document.querySelector<HTMLElement>('#view')!.dataset.furnished, null, limit);
await page.evaluate(() => {
  (window as any).told = [];
  addEventListener('heist-says', (event) => { const { words } = (event as CustomEvent).detail; if (words) (window as any).told.push(words); });
});
// Past the first beat, for the clock to run.
await page.waitForFunction(() => {
  const { heist, scenes, minigames, placePlayer } = (window as any).castleChecks;
  if (scenes.isPlaying) scenes.skip();
  if (scenes.isPlaying || heist.isCutting || minigames.isPlaying) return false;
  if (heist.clock.beat > 0) { for (const beat of heist.plan.beats) delete beat.game; return true; }
  for (const beat of heist.plan.beats) delete beat.game;
  const { x, y, z } = heist.endOf(heist.clock.beat);
  placePlayer(x, y + 0.02, z);
  return false;
}, null, { ...limit, polling: 300 });

const asleep = await page.evaluate(() => (window as any).castleChecks.castle().dressed.sleepers.asleep.length);
assert.equal(asleep, 3);
/** About two metres from one of them, where they can see each other, with space to run to and fro. */
const byOne = () => page.evaluate((isInBed: boolean) => {
  const { castle, placePlayer } = (window as any).castleChecks;
  const { level, dressed } = castle();
  for (const { room, at: [px, py] } of dressed.sleepers.asleep) for (let k = 0; k < 24; k++) for (const far of [1, 1.3, 0.8, 1.6, 1.9]) {
    const y = (dressed.storeys.plan.rooms.find((one: any) => one.id === room).floor - 1) * 2;
    const [sx, sz] = [px, -py];
    const [x, z] = [sx + Math.cos((k / 12) * Math.PI) * far, sz + Math.sin((k / 12) * Math.PI) * far];
    // One in bed has the bed about them; it is enough to be in their room.
    const isSeen = isInBed ? dressed.storeys.plan.rooms.find((one: any) => one.id === room).cells.includes(dressed.storeys.cellAt(x, -z)) : level.cast(sx, y + 0.65, sz, (x - sx) / far, 0, (z - sz) / far, far) === undefined;
    if (isSeen && !level.nearest(x, z, y + 0.1, y + 0.8, 0.35) && level.surfaceBelow(x, z, y + 0.2, y - 0.2) !== undefined) return placePlayer(x, y + 0.02, z, Math.atan2(x - sx, z - sz));
  }
  throw new Error('no space by anybody asleep');
}, id === 'owlscar');
await byOne();
/** Whoever woke has dropped off again, and forgotten it. */
const allAsleep = () => page.waitForFunction(() => (window as any).castleChecks.sleepers().every(({ own }: any) => own.state === 'asleep' && own.roused === 0), null, { timeout: 60_000 });
const heard = () => page.evaluate(() => (window as any).told.filter((words: string) => /light|stirs|awake|dream/.test(words))) as Promise<string[]>;
await page.waitForFunction(() => (window as any).told.includes('This one sleeps lightly. So nobody runs.'), null, { timeout: 20_000 });
await page.waitForTimeout(1500);
await picture('hangs');
console.log('ok  one is asleep, and it is said that nobody runs');

/** To and fro, `times` half seconds, or until it is seen. */
const goes = async (times: number) => {
  for (let i = 0; i < times && !(await heard()).some((words) => words.startsWith('He has seen us')); i++) {
    const key = i % 2 ? 'KeyS' : 'KeyW';
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
  }
};
// It is pressed to go down, and again to stand up.
await page.keyboard.press('KeyC');
await goes(8);
await page.keyboard.press('KeyC');
assert.deepEqual(await heard(), ['This one sleeps lightly. So nobody runs.']);
console.log('ok  whoever creeps about there is not heard');

// A curtain of theirs, brushed past at a creep: the day comes in, and he stirs.
await page.evaluate(() => {
  const { castle, placePlayer } = (window as any).castleChecks;
  const { level, dressed } = castle();
  for (const { room } of dressed.sleepers.asleep) for (const { cell, side: i, floor } of dressed.windows.filter((one: any) => one.room === room)) {
    const { from, to } = dressed.storeys.cells.get(cell).sides[i];
    const { centre } = dressed.storeys.cells.get(cell);
    const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const far = Math.hypot(centre[0] - mx, centre[1] - my);
    const [x, y, h] = [mx + (centre[0] - mx) * 0.42 / far, my + (centre[1] - my) * 0.42 / far, (floor - 1) * 2];
    // Facing along it.
    if (!level.nearest(x, -y, h + 0.1, h + 0.8, 0.2)) {
      // And from where it is looked at.
      (window as any).before = [centre[0], h + 0.02, -centre[1], Math.atan2(centre[0] - mx, my - centre[1])];
      return placePlayer(x, h + 0.02, -y, Math.atan2(from[0] - to[0], to[1] - from[1]));
    }
  }
  throw new Error('no curtain to go by');
});
await page.keyboard.press('KeyC');
await page.keyboard.down('KeyW');
await page.waitForTimeout(500);
await page.keyboard.up('KeyW');
await page.evaluate(() => (window as any).castleChecks.placePlayer(...(window as any).before));
await page.waitForTimeout(150);
await picture('curtain');
await page.waitForFunction(() => (window as any).told.some((words: string) => words.startsWith('Mind the curtains')) && (window as any).told.includes('He stirs. That was the light on him. We keep out of it.'), null, { timeout: 20_000 });
console.log('ok  a curtain brushed past swings, and the day that comes in has him stir');

const crouches = async (wanted: boolean) => { if (await page.evaluate(() => (window as any).castleChecks.fox().crouching) !== wanted) await page.keyboard.press('KeyC'); };
if (id === 'belfry-crag') {
// The line of sun between two of them, crept through to and fro where nobody is near a curtain: he feels it flicker.
await allAsleep();
await page.evaluate(() => {
  const { castle, placePlayer, sleepers } = (window as any).castleChecks;
  const { level } = castle();
  (window as any).told = [];
  for (const { curtains = [] } of sleepers()) for (const { sun, floor } of curtains) if (sun) for (const far of [1.2, 1.5, 0.9, 1.8, 2.2]) for (const aside of [0.3, -0.3]) {
    const [x, z] = [sun.x + sun.dx * far - sun.dz * aside, sun.z + sun.dz * far + sun.dx * aside];
    if (sun.high - sun.falls * far < floor + 0.3 || level.nearest(x, z, floor + 0.1, floor + 0.8, 0.2) || level.nearest(x + sun.dz * aside * 2, z - sun.dx * aside * 2, floor + 0.1, floor + 0.8, 0.2)) continue;
    // Facing across it.
    (window as any).sideOf = (one: { x: number; z: number }) => ((one.z - sun.z) * sun.dx - (one.x - sun.x) * sun.dz) * Math.sign(aside);
    const [ax, az] = [sun.dz * Math.sign(aside), -sun.dx * Math.sign(aside)];
    return placePlayer(x, floor + 0.02, z, Math.atan2(-ax, -az));
  }
  throw new Error('no line of sun to go through');
});
await page.waitForTimeout(1500);
await picture('sun');
await crouches(true);
const isStirred = () => page.evaluate(() => (window as any).told.includes('He stirs. That was the light on him. We keep out of it.'));
for (let k = 0; k < 14 && !(await isStirred()); k++) {
  // To the other side of it, whichever this is, and no further than there: something may stand there.
  const side = await page.evaluate(() => (window as any).sideOf((window as any).castleChecks.player())) as number;
  const key = side > 0 ? 'KeyW' : 'KeyS';
  await page.keyboard.down(key);
  await page.waitForFunction((side: number) => (window as any).sideOf((window as any).castleChecks.player()) * Math.sign(side) < -0.18, side, { timeout: 8000 });
  await page.keyboard.up(key);
}
await page.waitForFunction(() => (window as any).told.includes('Not through the line of sun. This one feels it flicker.') && (window as any).told.includes('He stirs. That was the light on him. We keep out of it.'), null, { timeout: 20_000 });
await crouches(false);
console.log('ok  the line of sun, gone through again and again, has him stir');
}
// Asleep again, and back beside one.
await allAsleep();
await byOne();
await allAsleep();
await page.evaluate(() => { (window as any).told = ['This one sleeps lightly. So nobody runs.']; });

await crouches(false);
await page.keyboard.down('ShiftLeft');
await goes(20);
await page.keyboard.up('ShiftLeft');
assert.deepEqual(await heard(), ['This one sleeps lightly. So nobody runs.', 'He stirs. We go softly.', 'He’s awake! That wasn’t in the plan.', 'He has seen us. A dream, he decides. It took a while.']);
assert.equal(await page.evaluate(() => (window as any).castleChecks.heist.countdown.lost?.seconds), 12);
await picture('awake');
console.log('ok  whoever runs there wakes him, and 12 s are gone');

// Awake, one sees whoever stands in their room, whatever furniture is in between; of whoever crouches behind it, nothing.
await allAsleep();
const behind = (isCrouched: boolean) => page.evaluate(async (isCrouched: boolean) => {
  const { castle, placePlayer, sleepers, fox } = (window as any).castleChecks;
  const { level, dressed } = castle();
  for (const { room, own } of sleepers()) for (const id of dressed.storeys.plan.rooms.find((one: any) => one.id === room).cells) for (const [ax, ay] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
    const { x, z } = own.body;
    const y = (dressed.storeys.plan.rooms.find((one: any) => one.id === room).floor - 1) * 2;
    const [cx, cy] = dressed.storeys.cells.get(id).centre;
    const [px, pz] = [cx + ax, -(cy + ay)];
    const far = Math.hypot(px - x, pz - z);
    if (far > 3 || level.nearest(px, pz, y + 0.1, y + 0.8, 0.2)) continue;
    // Behind something for whoever stands, and for whoever crouches too.
    if (![0.55, 0.3].every((up) => { const [dx, dy, dz] = [px - x, up - 0.65, pz - z]; const long = Math.hypot(dx, dy, dz); return level.cast(x, y + 0.65, z, dx / long, dy / long, dz / long, long - 0.1) !== undefined; })) continue;
    placePlayer(px, y + 0.02, pz);
    if (isCrouched) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c' }));
    await new Promise((done) => setTimeout(done, 1200));
    (window as any).told = [];
    own.reset();
    for (let k = 0; k < 3; k++) own.hears(1);
    await new Promise((done) => setTimeout(done, 4000));
    return { isCrouching: fox().crouching, isAwake: own.state === 'awake', isSeen: (window as any).told.some((words: string) => words.startsWith('He has seen us')) };
  }
  throw new Error('nothing to be behind');
}, isCrouched);
assert.deepEqual(await behind(false), { isCrouching: false, isAwake: true, isSeen: true });
assert.deepEqual(await behind(true), { isCrouching: true, isAwake: true, isSeen: false });
console.log('ok  awake, he sees whoever stands behind his bed, and nobody who crouches there');
assert.deepEqual(errors, []);
await browser.close();
await server.close();
rmSync(outDir, { recursive: true, force: true });
