// A whole castle played by a stranger: somebody who sees only pictures of a phone's screen, and
// plays with two thumbs. The page's own clock stands still between turns, whatever is on it: the tavern, a cut, a minigame.
//   node test/browser/strangers.ts <port> <folder> <castle> <seed> [upright|sideways] [more of the address, as &tavern=no&try=cogs, to begin at the scene that has Mouse's clockwork]
//     with `&scene=3` among it, the scenes before the plan's third (counted from 0) are done by themselves, and it begins as that one is told
//   node test/browser/strangers.ts <port> <folder> map <the castles won, as mousehold,belfry-crag> [upright|sideways], to begin at the map
//   curl -sG localhost:<port>/play --data-urlencode "left=100,300>100,240" --data-urlencode "right=tap 700,300" -d for=1.5
//     `left` is a thumb put down at a place and slid to another, and held for the whole turn, `for` seconds (0.1 to 5)
//     `right` is what another does meanwhile, one after another: `tap x,y`, `hold x,y 0.8`, `drag x,y>x,y 0.5`, `wait 0.3`; with ; between
//     either can be left out: `for=2` alone waits. `keep=1` lifts nothing at the turn's end: held at the same place in the next, it is one press
//     `pictures=6` gives more on the way than the usual 2, for something quick
// It answers with the path of a picture of the screen as it is after, one of what came between, and every word that was on
// the screen meanwhile. The log (log.json in the folder) has besides where the player was, and the heist's clock. Whatever
// a turn sets making, another page (the map, a castle from it) or another castle, is waited for with the clock running,
// and the turn ends with it made.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { letBatIn } from '../helpers/playGlide.ts';
import { playOut } from '../helpers/playOut.ts';
import { pressDeeds } from '../helpers/pressDeeds.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [portText, folder, castle, seed, held, more = ''] = process.argv.slice(2);
if (!folder || !castle || !seed) throw new Error('usage: node test/browser/strangers.ts <port> <folder> <castle> <seed> [upright]');
const port = Number(portText);
mkdirSync(folder, { recursive: true });
process.env.SITE = 'heist';
const outDir = mkdtempSync(join(tmpdir(), 'castle-strangers-'));
await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
await preview({ logLevel: 'silent', build: { outDir }, preview: { port: port + 1, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const [width, height] = held === 'upright' ? [390, 844] : [844, 390];
const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
// Twenty pictures a second are enough to be played by, and take a third of the time to draw.
await page.clock.install();
await page.addInitScript(() => { window.requestAnimationFrame = (act) => setTimeout(() => act(performance.now()), 50) as unknown as number; window.cancelAnimationFrame = (id) => clearTimeout(id); });
// From the map, with the castles that are named in place of the seed won, as whoever has come so far along the road has it.
if (castle === 'map') {
  await page.addInitScript((entry: string) => { if (!localStorage.getItem('castle campaign')) localStorage.setItem('castle campaign', entry); }, JSON.stringify({ version: 1, stars: Object.fromEntries(seed.split(',').map((id) => [id, 1])) }));
}
/** The scene that it begins at, if one is asked for. */
const scene = Number(new URLSearchParams(more).get('scene') ?? 0);
if (scene) await pressDeeds(page);
await page.goto(castle === 'map' ? `http://localhost:${port + 1}/heist/map.html${more.replace(/^&/, '?')}` : `http://localhost:${port + 1}/heist/?castle=${castle}&seed=${seed}${more}`);

/**
 * Whether the page is making something that a stranger would only wait for, which needs the clock to run: another page
 * (the map, or a castle's from it), or another castle in this one ("Play another castle"). A page being left is too.
 */
const isMaking = () => page.evaluate(() => {
  const checks = (window as any).castleChecks;
  if (document.readyState !== 'complete') return true;
  if (!checks) return !location.pathname.endsWith('map.html');
  return !checks.heist.plan || document.body.classList.contains('drawing');
}).catch(() => true) as Promise<boolean>;
/** Until it is made, with the clock running as it would; then it stands still again between turns, as at the start. */
async function settle() {
  if (!(await isMaking())) return;
  await page.clock.resume();
  for (const until = Date.now() + 400_000; await isMaking();) {
    if (Date.now() > until) throw new Error('the page was still being made after 400 s');
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(3000);
  await standStill(2000);
}
/** The page's clock stands still, so far from now. On a busy machine that moment is past before the clock has heard of it: then one further off. */
async function standStill(first: number) {
  for (const ahead of [first, 6000, 20_000]) {
    try { return await page.clock.pauseAt(await page.evaluate((ms: number) => Date.now() + ms, ahead)); } catch (error) { if (ahead === 20_000) throw error; }
  }
}
if (scene) await toScene(scene);
await settle();

/** Does all before a scene, with the clock running and the minigames on the way left out, until what came of the one before it is seen. */
async function toScene(last: number) {
  await page.waitForFunction(() => { const c = (window as any).castleChecks; return c?.heist.plan?.beats.length && !c.heist.isPlacing && !document.body.classList.contains('drawing'); }, null, { timeout: 200_000 });
  for (const until = Date.now() + 400_000; Date.now() < until; await page.waitForTimeout(120)) {
    const now = await page.evaluate((end: number) => {
      const { heist, scenes, minigames, player, placePlayer } = (window as any).castleChecks;
      const { beat } = heist.clock;
      const isThere = beat >= end && (scenes.isPlaying || !heist.isChanging);
      if (isThere) return { isThere };
      if (scenes.isAsking) scenes.answer('deeper');
      else if (scenes.isPlaying) scenes.skip();
      else if (!minigames.isPlaying && !heist.isChanging) {
        const own = heist.plan.beats[beat];
        delete own.game; delete own.onStairs;
        if (own.friend) own.friend.by = 'keys';
        const [at, to] = [player(), heist.endOf(beat)];
        if (to && Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z) > 0.6) placePlayer(to.x, to.y + 0.02, to.z);
      }
      return { isThere, isGame: minigames.isPlaying };
    }, last);
    if (now.isThere) break;
    // Bat's way in by the air is his own.
    if (now.isGame && await letBatIn(page)) continue;
    if (now.isGame) await playOut(page);
  }
  // From here on nobody presses for them (pressDeeds.ts).
  await page.evaluate(() => { delete (window as any).castleChecks.deeds; });
  await standStill(400);
}

const touch = await context.newCDPSession(page);
interface Finger { id: number; x: number; y: number }
let down: Finger[] = [];
/** All the fingers there are now. One that is no longer among them has been lifted, and the rest have not. */
async function fingers(now: Finger[]) {
  const isNew = now.some(({ id }) => !down.some((one) => one.id === id));
  if (now.length || down.length) await touch.send('Input.dispatchTouchEvent', { type: now.length === 0 ? 'touchEnd' : isNew ? 'touchStart' : 'touchMove', touchPoints: now });
  down = now;
}

const place = (text: string): [number, number] => { const [x, y] = text.split(',').map(Number); if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`"${text}" is no place: write x,y`); return [x, y]; };
interface Act { from: [number, number]; to: [number, number]; begins: number; ends: number }
function actsOf(text: string): Act[] {
  let at = 0;
  return text.split(';').map((one) => one.trim()).filter(Boolean).flatMap((one): Act[] => {
    const [what, where, long] = one.split(/\s+/);
    if (what === 'wait') { at += Number(where) || 0; return []; }
    const [from, to = from] = where.split('>').map(place);
    const seconds = what === 'tap' ? 0.1 : Math.max(0.1, Number(long) || 0.4);
    const own = { from, to, begins: at, ends: at + seconds };
    at = own.ends + 0.1;
    return [own];
  });
}
const between = ({ from, to }: Pick<Act, 'from' | 'to'>, k: number) => ({ x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k });

/** What can be read on the screen, line by line, from the top. */
const words = () => page.evaluate(() => {
  const lines: string[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const own = node.parentElement!;
    const text = node.textContent!.replace(/\s+/g, ' ').trim();
    if (!text || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(own.tagName) || !own.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const box = own.getBoundingClientRect();
    if (box.width > 1 && box.height > 1 && box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight) lines.push(text);
  }
  return lines.join(' ');
}) as Promise<string>;
const where = () => page.evaluate(() => {
  // The map has none of a castle's.
  if (!(window as any).castleChecks) return { page: location.pathname.split('/').at(-1) };
  const { castle, player, heist, minigames, scenes, opening } = (window as any).castleChecks;
  const me = player();
  const { storeys } = castle().dressed;
  const floor = me && Math.floor(me.y / 2 + 0.2) + 1;
  const here = me && storeys.at(floor, storeys.cellAt(me.x, -me.z));
  return { stage: opening.stage, room: here?.id, floor, at: me && [me.x, me.y, me.z, me.yaw], beat: heist.clock.beat, state: heist.clock.state, left: heist.countdown?.left, minigame: minigames.isPlaying, scene: scenes.isPlaying };
});

const log: object[] = [];
let [turn, played] = [0, 0];
const STEP = 0.1;
async function play(own: URLSearchParams): Promise<string> {
  const [left, right] = [own.get('left'), actsOf(own.get('right') ?? '')];
  const slid = left ? left.split('>').map(place) : undefined;
  const seconds = Math.min(5, Math.max(0.1, Number(own.get('for')) || 1, ...right.map(({ ends }) => ends)));
  const pictures = Math.min(8, Math.max(1, Number(own.get('pictures')) || 2));
  const name = `turn-${String(++turn).padStart(3, '0')}`;
  const seen: string[] = [];
  const read: string[] = [];
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const at = i * STEP;
    const now: Finger[] = [];
    if (slid) now.push({ id: 1, ...between({ from: slid[0], to: slid[1] ?? slid[0] }, Math.min(1, i / 2)) });
    right.forEach((act, k) => { if (at >= act.begins - 1e-6 && at < act.ends - 1e-6) now.push({ id: 2 + k, ...between(act, Math.min(1, (at - act.begins + STEP) / (act.ends - act.begins))) }); });
    // Put down where it begins, and then moved.
    const fresh = now.filter(({ id }) => id > 1 && !down.some((one) => one.id === id));
    if (fresh.length) await fingers(now.map((one) => (fresh.includes(one) ? { id: one.id, x: right[one.id - 2].from[0], y: right[one.id - 2].from[1] } : one)));
    await fingers(now);
    await page.clock.runFor(STEP * 1000);
    // A page left in the middle of a turn: the rest of it is the waiting for the next.
    if (await isMaking()) break;
    if ((i + 1) % Math.max(1, Math.floor(steps / pictures)) === 0 && i < steps - 1) { const path = join(folder, `${name}-${seen.length + 1}.jpg`); await page.screenshot({ path, type: 'jpeg', quality: 70 }); seen.push(path); }
    if (i % 3 === 0 || i === steps - 1) { const now = await words(); if (now !== read.at(-1)) read.push(now); }
  }
  // Kept, they are still down as the next turn begins, for what is held longer than one.
  if (!own.has('keep')) await fingers([]).catch(() => { down = []; });
  if (await isMaking()) await settle();
  else await page.clock.runFor(50);
  played += seconds;
  const path = join(folder, `${name}.jpg`);
  await page.screenshot({ path, type: 'jpeg', quality: 80 });
  log.push({ turn, played: +played.toFixed(1), act: own.toString(), think: own.get('think') ?? undefined, words: read, ...(await where()) });
  writeFileSync(join(folder, 'log.json'), JSON.stringify({ castle, seed, held, more, errors, log }, null, 1));
  return `the screen now: ${path}\non the way: ${seen.join(' ') || 'nothing'}\nwords on the screen meanwhile:\n${read.map((one) => `  ${one}`).join('\n')}\nplayed so far: ${Math.floor(played / 60)}:${String(Math.floor(played % 60)).padStart(2, '0')}\n`;
}

let busy = Promise.resolve('');
createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const go = () => (url.pathname === '/play' ? play(url.searchParams) : Promise.resolve('/play is all there is\n'));
  busy = busy.then(go, go);
  busy.then((text) => response.end(text), (error: Error) => { response.statusCode = 500; response.end(`${error.message}\n`); });
}).listen(port, () => console.log(`${castle}, seed ${seed}, ready on port ${port}`));
