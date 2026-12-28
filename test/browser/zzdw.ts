// The wall that Dog breaks in Goosemere (docs/WAYS.md, *The weak wall*), on `vite preview` of the build, at the size of a phone:
//   node test/browser/dogsWall.ts [seed, or 3] [folder for pictures, or -]
// The heist begins at her scene with it. The wall stands and nobody walks through it; it is broken by the button; then she
// walks on through it, as the plan has her, and is told the way beyond. CI does not run it.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [seed = '3', pictures = '-'] = process.argv.slice(2);
const outDir = mkdtempSync(join(tmpdir(), 'castle-dogs-wall-'));
const limit = { timeout: 180_000 };
const step = (text: string) => console.log(`ok  ${text}`);
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4399, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', deviceScaleFactor: 2 })).newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const checks = <T>(read: string) => page.evaluate((read: string) => new Function('checks', `return ${read}`)((window as any).castleChecks), read) as Promise<T>;
const shoot = async (name: string) => { if (pictures !== '-') await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 84 }); };

await page.goto(`http://localhost:4399/castle/?heist&castle=goosemere&try=ram&seed=${seed}&time=day&weather=clear`);
await page.waitForFunction(() => (window as any).castleChecks?.heist.clock.state === 'running', null, limit);
const { game, path } = await checks<{ game: { name: string; room: string; laid: { shut: string; place: { at: { x: number; y: number; z: number }; out: { x: number; z: number }; beyond: string } } }; path: number[] }>('(({ game, route }) => ({ game, path: route.path }))(checks.heist.plan.beats[checks.heist.clock.beat])');
console.log(await page.evaluate(() => { const { heist } = (window as any).castleChecks; return JSON.stringify({ seed: heist.plan.seed, beats: heist.plan.beats.map((b: any) => [b.who, b.kind, b.where.room, b.game?.name, b.game?.laid?.shut, b.game?.room]) }); }));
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
    const isEnough = run.wound !== undefined && run.force >= (run.need ?? 1);
    if (isDown && isEnough) { press('keyup'); isDown = false; } else if (!isDown && run.wound === undefined && run.throughAt === undefined) { press('keydown'); isDown = true; }
  }, 30);
});
await page.waitForFunction(() => ((window as any).castleChecks.minigames.playing?.run.given ?? 9) >= 1, null, limit);
await page.waitForTimeout(300);
await shoot('blow');
await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
await page.evaluate(() => clearInterval((window as any).ramming));
await page.waitForTimeout(600);
await shoot('through');
step('it is broken by the button alone');
const line = await checks<string>('checks.heist.stage');
await walkOn(`(({ x, z }) => (x - ${at.x}) * ${out.x} + (z - ${at.z}) * ${out.z} > 1.2 || checks.heist.clock.state !== 'running')(checks.player())`);
assert.equal(await checks('checks.heist.clock.state'), 'running');
await page.waitForTimeout(400);
await shoot('beyond');
step(`she walks on through it, into ${await checks<string>('checks.heist.room')}; told as she stood there: "${line}", and beyond: "${await checks<string>('checks.heist.stage')}"`);
assert.deepEqual(errors, []);
step('no errors on the page');
await browser.close();
await server.close();
