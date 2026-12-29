// *Peek* (docs/PEEK.md), held with a real touch in the real castle, on `vite preview` of the build, on a phone held sideways:
//   node test/browser/peek.ts [folder for pictures, or -] [walk]
// Past a guard, from where he is out of sight, the eye comes up; held, the picture goes round the corner to him, and whoever
// peeks stands where they stood, unseen; let go, it is back. With `walk`, the same on a walk, at somebody asleep.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const isOnWalk = process.argv[3] === 'walk';
const port = isOnWalk ? 4424 : 4423;
const outDir = mkdtempSync(join(tmpdir(), 'castle-peek-'));
const limit = { timeout: 60_000 };
const step = (text: string) => console.log(`ok  ${text}`);
type Spot = { x: number; y: number; z: number };

await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: pictures ? 2 : 1, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const session = await context.newCDPSession(page);
const touch = (type: string, at?: { x: number; y: number }) => session.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y, id: 1 }] : [] });

async function open(query: string) {
  await page.goto(`http://localhost:${port}/castle/?heist&tavern=no&slack=900&${query}`);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan?.beats.length && !document.body.classList.contains('making'), null, { timeout: 120_000 });
}
const eye = () => page.evaluate(() => {
  const box = document.querySelector('.deed.is-there[aria-label="Peek"]')?.getBoundingClientRect();
  return box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}) as Promise<{ x: number; y: number } | undefined>;
/** Once it has come up whole, and is there still: a guard who walks on may be in plain sight by then, and it goes. */
const eyeWithin = async (ms: number) => {
  for (const until = Date.now() + ms; Date.now() < until; await page.waitForTimeout(100)) {
    if (!await eye()) continue;
    await page.waitForTimeout(300);
    const at = await eye();
    if (at) return at;
  }
  return undefined;
};
const camera = (): Promise<number[]> => page.evaluate(() => document.querySelector<HTMLElement>('#view')!.dataset.camera!.split(' ').slice(-4).map(Number));
const player = (): Promise<Spot> => page.evaluate(() => { const { x, y, z } = (window as any).castleChecks.minigames.playing?.body ?? (window as any).castleChecks.player(); return { x, y, z }; });
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((one, i) => one - b[i]));

/** Held for a while, and let go: the picture goes and comes back, and nobody has moved. */
async function peek(at: { x: number; y: number }, name: string): Promise<boolean> {
  const [from, stood] = [await camera(), Object.values(await player())];
  await touch('touchStart', at);
  // It was gone by then, as he came in sight: a player tries again.
  if (!await page.waitForSelector('.deed.is-held', { timeout: 5000 }).catch(() => undefined)) {
    await touch('touchEnd');
    return false;
  }
  await page.waitForTimeout(1200);
  await picture(`${name}-held`);
  const [out, stands] = [await camera(), Object.values(await player())];
  await touch('touchEnd');
  await page.waitForTimeout(1500);
  assert.ok(apart(out.slice(0, 3), from.slice(0, 3)) > 0.3, `the picture goes: ${from} to ${out}`);
  assert.ok(apart(stands, stood) < 0.02, `whoever peeks stands where they stood: ${stood}, ${stands}`);
  // Not in the very same place: past the guards it goes by who there is to be seen.
  const back = await camera();
  assert.ok(apart(out.slice(0, 3), back.slice(0, 3)) > 0.3, `and it is back: ${out}, ${back}`);
  return true;
}

let isDone = false;
if (!isOnWalk) for (const seed of [5, 9, 3]) {
  await open(`castle=owlscar&seed=${seed}&try=evade`);
  await page.waitForFunction(() => { const { heist } = (window as any).castleChecks; return heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat].game?.name === 'evade'; }, null, { timeout: 120_000 });
  await page.evaluate(() => { const { heist, minigames, placePlayer } = (window as any).castleChecks; const { x, y, z } = heist.plan.beats[heist.clock.beat].game.watch.start; if (!minigames.isPlaying) placePlayer(x, y + 0.02, z, 0); });
  await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, limit);
  let isHeld = false;
  for (let i = 0; i < 5 && !isHeld; i++) {
    const at = await eyeWithin(40_000);
    if (!at) break;
    // No picture before it is pressed, for that takes a while, and he walks on.
    isHeld = await peek(at, 'peek');
  }
  if (!isHeld) continue;
  if (await eye()) await picture('peek-eye');
  assert.ok(await page.evaluate(() => (window as any).castleChecks.minigames.playing.run.guards.every(({ state }: any) => state === 'patrolling')), 'nobody has seen them');
  isDone = true;
  step('out of a guard’s sight the eye comes up; held, one sees round the corner and is not seen; let go, one is back');
  break;
} else {
  await open('castle=mousehold&seed=42');
  /** The places of the plan's ways within some metres of somebody asleep, each with the way on from it. */
  const places = await page.evaluate(() => {
    const { heist, sleepers } = (window as any).castleChecks;
    const { graph } = heist;
    const asleep = sleepers().map(({ own }: any) => own.body);
    return heist.plan.beats.flatMap(({ route: { path } }: any) => path.slice(0, -1).flatMap((id: number, k: number) => {
      const [x, y, z] = [graph.x[id], graph.height[id], -graph.y[id]];
      const next = path[k + 1];
      return Number.isNaN(y) || !asleep.some((one: any) => Math.abs(one.y - y) < 1 && Math.hypot(one.x - x, one.z - z) < 8) ? [] : [{ x, y, z, yaw: Math.atan2(x - graph.x[next], z + graph.y[next]) }];
    }));
  }) as (Spot & { yaw: number })[];
  for (const { x, y, z, yaw } of places) {
    await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, yaw), [x, y, z, yaw]);
    if (await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying || (window as any).castleChecks.scenes.isPlaying)) break;
    const at = await eyeWithin(1600);
    if (!at) continue;
    await picture('peek-walk-eye');
    if (!await peek(await eye() ?? at, 'peek-walk')) continue;
    isDone = true;
    step(`on a walk, at one of ${places.length} places near somebody asleep, the eye comes up, and shows who lies there`);
    break;
  }
}
assert.ok(isDone, 'there is somewhere to peek');
assert.deepEqual(errors, [], 'no errors on the page');
step('no errors on the page');
await browser.close();
server.httpServer.close();
