// The wall that Dog breaks in Goosemere (docs/WAYS.md, *The weak wall*), on `vite preview` of the build, at the size of a phone:
//   node test/browser/dogsWall.ts [seed, or -] [folder for pictures, or -]
// The heist begins at her scene with it. The wall stands and nobody walks through it; it is broken by the button; then she
// walks on through it, as the plan has her, and is told the way beyond; and whoever she broke it for is told whose work it is,
// near it on their side. GitHub runs it (docs/CHECKS.md).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { untilBegunHere } from '../helpers/sentOn.ts';
import { playOut } from '../helpers/playOut.ts';
import { playBeat, skipChange } from '../helpers/skipChange.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [asked = '-', pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-dogs-wall-'));
const limit = { timeout: 180_000 };
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4399, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', deviceScaleFactor: 2 })).newPage();
await pressDeeds(page);
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const shoot = async (name: string) => { if (pictures !== '-') await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 84 }); };

// The first Goosemere whose dog breaks through stones for somebody who comes after: in most she does, by a wall or by a jammed door. It begins with 7, which had it, for each takes a while to make.
let seed = '';
for (const one of asked === '-' ? Array.from({ length: 12 }, (_, i) => String(((i + 6) % 12) + 1)) : [asked]) {
  await page.goto(`http://localhost:4399/castle/?heist&castle=goosemere&try=ram&seed=${one}&time=day&weather=clear`);
  // A castle asked for by its seed has the ram, or this fails at once, naming the castle the page was sent on to (helpers/sentOn.ts).
  if (asked !== '-') await untilBegunHere(page, limit.timeout);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.clock.state === 'running' || (window as any).castleChecks?.heist.plan?.beats.every(({ game }: { game?: { name: string } }) => game?.name !== 'ram'), null, limit);
  if (await checks<boolean>("((heist) => heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat].game?.laid?.shut === 'stones' && (heist.plan.doors ?? []).some(({ lock, by }) => lock === 'ram' && by === heist.clock.beat))(checks.heist)")) { seed = one; break; }
}
assert.ok(seed, 'there is a Goosemere whose dog breaks a wall for somebody who comes after her');
const hers = await checks<number>('checks.heist.clock.beat');
const { game, path } = await checks<{ game: { name: string; room: string; laid: { shut: string; place: { at: { x: number; y: number; z: number }; out: { x: number; z: number }; beyond: string } } }; path: number[] }>('(({ game, route }) => ({ game, path: route.path }))(checks.heist.plan.beats[checks.heist.clock.beat])');
assert.equal(game.name, 'ram');
assert.equal(game.laid.shut, 'stones');
const { at, out, beyond } = game.laid.place;
const wall = await checks<{ x: number; y: number }[]>(`[...checks.heist.graph.x.keys()].filter((id) => checks.heist.graph.kind[id] === 'way' && Math.hypot(checks.heist.graph.x[id] - ${at.x}, checks.heist.graph.y[id] + ${at.z}) < 0.01)`) as unknown as number[];
assert.ok(path.some((id) => wall.includes(id)), 'her way goes through it');
step(`her way in Goosemere ${seed} goes through the wall between ${game.room} and ${beyond}`);

/** Along the plan's way with the stick held, only turned by the check, until something is so. */
async function walkOn(until: string) {
  await page.evaluate(() => {
    const { heist, player, face } = (window as any).castleChecks;
    const { x, y, height, floor } = heist.graph;
    const { path } = heist.plan.beats[heist.clock.beat].route as { path: number[] };
    const far = (id: number) => { const at = player(); return Math.hypot(x[id] - at.x, -y[id] - at.z, ((Number.isNaN(height[id]) ? (floor[id] - 1) * 2 : height[id]) - at.y) * 0.8); };
    let next = path.reduce((best, id, i) => (far(id) <= far(path[best]) + 0.01 ? i : best), 0);
    (window as any).steering = setInterval(() => {
      while (next < path.length - 1 && Math.hypot(x[path[next]] - player().x, y[path[next]] + player().z) < 0.3) next++;
      const at = player();
      face(Math.atan2(-(x[path[next]] - at.x), y[path[next]] + at.z));
    }, 50);
  });
  await page.keyboard.down('KeyW');
  await page.waitForFunction((until: string) => new Function('checks', `return ${until}`)((window as any).castleChecks), until, { timeout: 60_000 });
  await page.keyboard.up('KeyW');
  await page.evaluate(() => clearInterval((window as any).steering));
}
await walkOn('checks.minigames.isPlaying');
await page.waitForTimeout(1500);
await shoot('wall');
step('it begins as she comes into the room, the wall before her');

// Wound up by the button, and let go at as many spots as it needs.
await page.evaluate(() => {
  const press = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' }));
  let isDown = false;
  (window as any).ramming = setInterval(() => {
    const run = (window as any).castleChecks.minigames.playing?.run;
    if (!run) return;
    // The button is let go while she is dizzy from a blow that was too loud, and not pressed before the last blow is over: held through that, it would not wind her up again.
    const isReady = run.wound === undefined && run.runs === undefined && run.back === undefined && !run.isDown && run.throughAt === undefined;
    const isEnough = run.wound !== undefined && run.force >= (run.need ?? 1);
    if (isDown && (isEnough || run.isDown)) { press('keyup'); isDown = false; } else if (!isDown && isReady) { press('keydown'); isDown = true; }
  }, 30);
});
await page.waitForFunction(() => ((window as any).castleChecks.minigames.playing?.run.given ?? 9) >= 1, null, limit);
await page.waitForTimeout(300);
await shoot('blow');
await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
await page.evaluate(() => clearInterval((window as any).ramming));
await page.waitForTimeout(600);
await shoot('through');
assert.equal(await checks('checks.heist.leaving'), undefined, 'it is broken before the time is out');
step('it is broken by the button alone');
// Once it is broken she comes through it, and with nothing more to do there her scene may be over, and somebody else's begun.
const line = await checks<string>('checks.heist.stage');
const through = `(({ x, z }) => (x - ${at.x}) * ${out.x} + (z - ${at.z}) * ${out.z} > 0.5)(checks.player())`;
if (!await checks<boolean>(through)) await walkOn(through);
assert.equal(await checks('checks.heist.room'), beyond);
assert.equal(await checks('checks.heist.clock.state'), 'running');
await page.waitForTimeout(400);
await shoot('beyond');
step(`she walks on through it, into ${await checks<string>('checks.heist.room')}; told as she stood there: "${line}", and beyond: "${await checks<string>('checks.heist.stage')}"`);

/** What is said at a way that Dog broke open (`BEEN_HERE` in src/heist/dogBreaks.ts, which node cannot import). */
const BEEN_HERE = 'The dog has been here.';
// Whoever she broke it for, in their own scene, is told whose work the way is, on their side of it and near it (the rammed way's link).
const own = await checks<{ for: number; other: string; at: [number, number, number] } | undefined>(`checks.heist.plan.doors.find(({ lock, by }) => lock === 'ram' && by === ${hers})`);
assert.ok(own, 'somebody comes through it after her');
{
  assert.ok(own.for > hers, 'the wall is broken for somebody whose scene comes later');
  while (await checks<number>('checks.heist.clock.beat') < own.for) {
    if (await playBeat(page, await checks<number>('checks.heist.clock.beat')) === 'minigame') {
      await playOut(page);
      await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
    }
  }
  await skipChange(page);
  const after = await checks<string>(`checks.heist.plan.beats[${own.for}].who`);
  await page.waitForFunction((who: string) => (window as any).castleChecks.heist.playing === who && !(window as any).castleChecks.heist.isCutting, after, limit);
  // Her own minigame first, if her scene begins with it, as it would on the way.
  await page.waitForTimeout(1000);
  if (await checks<boolean>('checks.minigames.isPlaying')) {
    await playOut(page);
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
  }
  await page.evaluate(({ other, at: [x, y, z] }: { other: string; at: [number, number, number] }) => {
    const { heist, placePlayer } = (window as any).castleChecks;
    const { graph } = heist;
    const far = (id: number) => Math.hypot(graph.x[id] - x, graph.y[id] - y);
    const near = [...graph.x.keys()].filter((id: number) => graph.room[id] === other && graph.floor[id] === Math.round(z / 2) + 1).sort((a: number, b: number) => far(a) - far(b))[0];
    placePlayer(graph.x[near], (Number.isNaN(graph.height[near]) ? (graph.floor[near] - 1) * 2 : graph.height[near]) + 0.02, -graph.y[near], 0);
  }, own);
  // The line on the screen, which begins with it, before the way's own (`heist.stage` is only the way's).
  await page.waitForFunction((words: string) => document.querySelector('#heist .heist-line')?.textContent?.startsWith(words), BEEN_HERE, { timeout: 10_000 }).catch(async (error: unknown) => {
    console.log('near it:', JSON.stringify(await page.evaluate(() => ({ line: document.querySelector('#heist .heist-line')?.textContent, room: (window as any).castleChecks.heist.room }))));
    throw error;
  });
  await shoot('been-here');
  step(`and ${after}, whose way it is, is told near it from ${own.other}: "${await page.evaluate(() => document.querySelector('#heist .heist-line')?.textContent)}"`);
}
assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await server.close();
