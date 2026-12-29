// What one of the crew leaves for another, as a player sees it (#94: the links that one player in ten sees): campaign heists
// played to their last round as `campaign.ts` plays them, on `vite preview` of the build, at the size of a phone held sideways:
//   node test/browser/linksSeen.ts <folder for pictures> castle:seed [castle:seed…]
// For each link of each plan it records whether it is told as it is made (its words, said at the change after), told again
// where it is used (the line shown there), and pictures of it from where its maker stood: as their scene ends, and as the
// one it is for comes to it. It writes links.json in the folder, and asserts nothing but that the heists are played through.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { playClimbOut } from '../helpers/playClimb.ts';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { skipChange } from '../helpers/skipChange.ts';
import { skipTalk } from '../helpers/skipTalk.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const folder = process.argv[2];
assert.ok(folder, 'a folder for the pictures');
mkdirSync(folder, { recursive: true });
const outDir = mkdtempSync(join(tmpdir(), 'links-seen-'));
process.env.SITE = 'heist';
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: 'silent', build: { outDir }, preview: { port: 4415, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
await context.addInitScript(() => {
  localStorage.setItem('castle controls', JSON.stringify({ view: 'first' }));
  // Everything said and every line shown, in order, with the beat it came in.
  const heard: { beat: number; said?: string; shown?: string }[] = [];
  (window as any).heardLines = heard;
  const beat = () => (window as any).castleChecks?.heist?.clock?.beat ?? -1;
  addEventListener('heist-says', (event) => { const { words } = (event as CustomEvent<{ words: string }>).detail; if (words) heard.push({ beat: beat(), said: words }); });
  let last = '';
  setInterval(() => { const now = document.querySelector('#heist .heist-line')?.textContent ?? ''; if (now && now !== last) heard.push({ beat: beat(), shown: now }); last = now; }, 150);
});
const page = await context.newPage();
await pressDeeds(page);
const limit = { timeout: 90_000 };
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(`${error.message}\n${error.stack ?? ''}`));
page.on('console', async (message: any) => { if (message.type() === 'error') errors.push(`${message.text()} ${(await Promise.all(message.args().map((arg: any) => arg.evaluate((one: unknown) => (one instanceof Error ? one.stack : String(one))).catch(() => '')))).join(' ')}`); });
const picture = (name: string) => page.screenshot({ path: join(folder, `${name}.jpg`), type: 'jpeg', quality: 80 });
const until = (wanted: string) => page.waitForFunction((wanted: string) => (window as any).castleChecks?.opening.stage === wanted, wanted, limit);
const now = () => page.evaluate(() => { const { heist, minigames } = (window as any).castleChecks; return { beat: heist.clock.beat, state: heist.clock.state, isOffered: heist.offer !== undefined, isInMinigame: minigames.isPlaying }; }) as Promise<{ beat: number; state: string; isOffered: boolean; isInMinigame: boolean }>;

async function setOff() {
  await page.waitForFunction(() => (window as any).castleChecks?.heist.plan, null, limit);
  await page.tap('.tavern-go');
  await skipTalk(page);
  const next = await (await page.waitForFunction(() => { const { stage } = (window as any).castleChecks.opening; return ['air', 'wall', 'over'].includes(stage) && stage; }, null, limit)).jsonValue() as string;
  if (next === 'air') await page.touchscreen.tap(600, 200);
  await page.waitForFunction(() => ['wall', 'over'].includes((window as any).castleChecks.opening.stage), null, limit);
  if (await page.evaluate(() => (window as any).castleChecks.opening.stage === 'wall')) await playClimbOut(page);
  await until('over');
  await skipChange(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 300 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100, y: 230 }] });
  await page.waitForFunction(() => (window as any).castleChecks.heist.clock.state === 'running', null, limit);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function playGame() {
  if (await letBatIn(page)) return;
  // A bar lifted by hand, or anything else with no run of its own: its button held until it is done.
  if (await page.evaluate(() => !(window as any).castleChecks.minigames.playing?.run)) {
    await page.keyboard.down('Space');
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, { timeout: 120_000 });
    await page.keyboard.up('Space');
    return;
  }
  const name = await page.evaluate(() => (window as any).castleChecks.minigames.playing?.name ?? (window as any).castleChecks.minigames.playing?.meterName ?? 'a minigame') as string;
  await page.evaluate(() => { (window as any).gameNow = (window as any).castleChecks.minigames.playing; });
  await playOut(page);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 2; });
  // Until this one is over: another that begins straight after it (the guard on the stairs) is played in its turn.
  // One that is not over in two minutes is stopped, and that is noted: this looks at the links, not at the games.
  const isOver = await page.waitForFunction(() => { const { minigames } = (window as any).castleChecks; return !minigames.isPlaying || minigames.playing !== (window as any).gameNow; }, null, { timeout: 120_000 }).then(() => true, () => false);
  if (!isOver) {
    stuck.push(name);
    await page.evaluate(() => (window as any).castleChecks.minigames.stop());
    await page.waitForFunction(() => !(window as any).castleChecks.minigames.isPlaying, null, limit);
  }
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
}

/** Whatever is shown between two scenes, seen through as a player sees it (nothing skipped, for its words are what is looked for); an offer gone deeper at. */
const watchChange = (): Promise<unknown> => page.waitForFunction(() => {
  const { scenes, heist, opening } = (window as any).castleChecks;
  if (opening.stage === 'home') return true;
  if (scenes.isAsking) return void scenes.answer('deeper');
  return !scenes.isPlaying && !heist.isCutting;
}, null, { timeout: 120_000, polling: 300 });

/** Until beat `i` is over, as `playBeat` plays it, but with every change seen through. */
const playOn = async (i: number): Promise<'over' | 'minigame'> => (await page.waitForFunction((i: number) => {
  const { scenes, heist, minigames, castle, placePlayer } = (window as any).castleChecks;
  const met = (window as any).guardsMet ??= new Set<number>();
  if (minigames.isPlaying) { if (minigames.playing?.run?.watch) met.add(heist.clock.beat); return 'minigame'; }
  if (scenes.isAsking) return void scenes.answer('deeper');
  if (scenes.isPlaying || heist.isCutting) return undefined;
  if (heist.offer) {
    const deeper = heist.offerWays?.deeper;
    if (!deeper) return undefined;
    if (deeper.at > 0 && deeper.at === deeper.segments.length - 1) { const { x, y, z } = heist.offerWays.deeperAt; return void placePlayer(x, y + 0.02, z); }
    const { room, floor } = deeper.segments[Math.min(deeper.segments.length - 1, deeper.at + 1)];
    const { storeys } = castle().dressed;
    const [x, y] = storeys.cells.get(storeys.plan.rooms.find(({ id }: { id: string }) => id === room).cells[0]).centre;
    return void placePlayer(x, (floor - 1) * 2 + 0.02, -y, 0);
  }
  if (heist.clock.beat > i || heist.clock.state === 'done') return 'over';
  // A scene past the guards begins only for whoever comes in where it begins: there, until it has (as `campaign.ts` does).
  const watch = heist.plan.beats[i].game?.watch;
  if (watch && !met.has(i) && heist.clock.beat === i) return void placePlayer(watch.start.x, watch.start.y + 0.02, watch.start.z);
  const { x, y, z } = heist.endOf(i);
  placePlayer(x, y + 0.02, z);
  return undefined;
}, i, { timeout: 180_000, polling: 300 })).jsonValue();

interface Spot { x: number; y: number; z: number }
/** Where to see a link from: the place of the graph about 2 m from it, on its own floor, in a room, and not at the end of beat `not`'s way, which would finish it. */
const viewOf = (at: Spot, not: number): Promise<Spot | undefined> => page.evaluate(([at, not]: [Spot, number]) => {
  const { heist } = (window as any).castleChecks;
  const { x, y, height, room, kind } = heist.graph;
  const end = heist.plan.beats[not].route.path.at(-1);
  const isCell = (id: number) => id !== end && kind[id] === 'cell' && room[id] && !Number.isNaN(height[id]) && Math.abs(height[id] - at.y) <= 1.6;
  const farOf = (id: number) => Math.hypot(x[id] - at.x, -y[id] - at.z);
  // In the room of the place nearest it, so that no wall stands between.
  let nearest = -1;
  for (let id = 0; id < x.length; id++) if (isCell(id) && (nearest < 0 || farOf(id) < farOf(nearest))) nearest = id;
  let best: { id: number; off: number } | undefined;
  for (let id = 0; id < x.length; id++) {
    if (!isCell(id) || room[id] !== room[nearest]) continue;
    const far = farOf(id);
    const off = Math.abs(far - 2.5);
    if (far >= 1.2 && far <= 5 && (!best || off < best.off)) best = { id, off };
  }
  return best && { x: x[best.id], y: height[best.id], z: -y[best.id] };
}, [at, not]);
interface Link { kind: string; words: string; by: number; beat: number; who: string; forWho: string; at: Spot; till?: Spot }
/** Stands at `from`, looking at `at`, for a moment, and takes a picture; and the line shown there. */
async function lookAt(from: Spot, at: Spot, name: string): Promise<string> {
  const yaw = Math.atan2(-(at.x - from.x), -(at.z - from.z));
  await page.evaluate(([x, y, z, yaw]: number[]) => (window as any).castleChecks.placePlayer(x, y + 0.02, z, yaw), [from.x, from.y, from.z, yaw]);
  await page.waitForTimeout(1500);
  await picture(name);
  return page.evaluate(() => document.querySelector('#heist .heist-line')?.textContent ?? '') as Promise<string>;
}

const found: unknown[] = [];
/** Minigames that the rig could not play out, and stopped. */
const stuck: string[] = [];
try {
  for (const own of process.argv.slice(3)) {
    const [id, seed] = own.split(':');
    await page.goto(`http://localhost:4415/heist/?castle=${id}&seed=${seed}`);
    await page.waitForSelector('.tavern-go', limit);
    await setOff();
    const links = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.flatMap((beat: any, by: number) => (beat.links ?? []).map((link: any) => ({ kind: link.kind, words: link.words, by, beat: link.beat, who: beat.who, forWho: link.for, at: link.at, till: link.till })))) as Link[];
    const count = await page.evaluate(() => (window as any).castleChecks.heist.plan.beats.length) as number;
    const views: (Spot | undefined)[] = [];
    for (const link of links) views.push(await viewOf(link.till ?? link.at, link.by));
    const seen: Record<number, { made?: string; used?: string }> = {};
    // The plan as it is now: one that goes wrong may lose a scene on the way.
    const left = () => page.evaluate(() => { const { heist } = (window as any).castleChecks; return heist.clock.state === 'running' ? heist.plan.beats.length : 0; }) as Promise<number>;
    for (let i = 0; i < await left(); i++) {
      await watchChange();
      if (i >= await left()) break;
      // The one it is for, as their scene begins: from where the maker stood, as they come to it.
      for (const [k, link] of links.entries()) if (link.beat === i && views[k]) {
        const state = await now();
        if (state.beat === i && state.state === 'running' && !state.isOffered && !state.isInMinigame) (seen[k] ??= {}).used = await lookAt(views[k]!, link.at, `${id}-${seed}-${k}-${link.kind}-used`);
      }
      // Its maker, about to finish the scene that makes it.
      for (const [k, link] of links.entries()) if (link.by === i && views[k]) {
        const state = await now();
        if (state.beat === i && state.state === 'running' && !state.isOffered && !state.isInMinigame) (seen[k] ??= {}).made = await lookAt(views[k]!, link.at, `${id}-${seed}-${k}-${link.kind}-made`);
      }
      console.log(`    ${id} ${seed}, scene ${i + 1} of ${count}: ${await page.evaluate((i: number) => { const beat = (window as any).castleChecks.heist.plan.beats[i]; return `${beat.who} ${beat.kind}${beat.game ? ` + ${beat.game.name}` : ''}`; }, i)}`);
      try {
        while (await playOn(i) === 'minigame') await playGame();
      } catch (error) {
        const state = await page.evaluate(() => { const { heist, minigames, scenes, player } = (window as any).castleChecks; return { beat: heist.clock.beat, clock: heist.clock.state, cutting: heist.isCutting, scenes: scenes.isPlaying, asking: scenes.isAsking, offer: heist.offer !== undefined, game: minigames.playing && { name: minigames.playing.name, meter: minigames.playing.meterName, task: minigames.playing.says?.task }, at: player(), line: document.querySelector('#heist .heist-line')?.textContent, failure: document.body.innerText.match(/cannot be drawn[^\n]*/)?.[0] }; });
        await picture(`${id}-${seed}-stuck-${i}`);
        throw new Error(`${id} ${seed}: scene ${i + 1} is never over: ${JSON.stringify(state)} (${(error as Error).message.split('\n')[0]})`);
      }
    }
    const heard = await page.evaluate(() => (window as any).heardLines) as { beat: number; said?: string; shown?: string }[];
    for (const [k, link] of links.entries()) {
      const saidMade = heard.some(({ said, beat }) => said?.includes(link.words) && beat > link.by && beat <= link.beat + 1);
      found.push({ castle: id, seed, k, ...link, saidWhenMade: saidMade, lineWhereMade: seen[k]?.made, lineWhereUsed: seen[k]?.used, pictures: [`${id}-${seed}-${k}-${link.kind}-made.jpg`, `${id}-${seed}-${k}-${link.kind}-used.jpg`] });
    }
    writeFileSync(join(folder, `heard-${id}-${seed}.json`), JSON.stringify(heard, null, 1));
    writeFileSync(join(folder, 'links.json'), JSON.stringify(found, null, 1));
    console.log(`ok  ${id} ${seed}: ${links.length} links, played to its last round${stuck.length ? `; stopped: ${stuck.splice(0).join(', ')}` : ''}`);
  }
  console.log(errors.length ? `errors: ${errors.length}, in errors.txt` : 'ok  no errors on the page');
} finally {
  writeFileSync(join(folder, 'errors.txt'), errors.join('\n\n'));
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
  rmSync(outDir, { recursive: true, force: true });
}
