// An instrument for playtests by fresh eyes (docs/minigames/shared.md): it keeps the built page open with a minigame in it, and
// time held still between one move and the next, so that somebody who sees only pictures and words can play it.
//   node test/browser/playtest.ts serve [port] [folder of the build]     keeps the page
//   curl -s "localhost:4390/new?minigame=climb&round=1&seed=6&out=/tmp/a"     begins, and gives a picture
//   curl -s "localhost:4390/do?out=/tmp/a&stick=1,0.5&press=0,0.6&for=1.2"    points the stick right and a little up, presses
//     at 0 s and 0.6 s, for 1.2 s in all, and gives six pictures of it in one, and the words that were on the screen
//   curl -sG localhost:4390/do -d out=/tmp/a --data-urlencode "touch=tap 120,200; drag 120,200 400,180"    for a minigame that is
//     played on the picture: a finger's taps, holds (`hold 120,200`) and drags, one after another, in pixels of the picture, 844 by 390 from its top left
//     `draw x,y x,y x,y x,y` goes through as many places as there are without lifting. Where things have buttons (docs/DEEDS.md) it is on those
//   curl -s "localhost:4390/do?out=/tmp/a&press=0,0.6&deed=pull%201&for=1"    presses one of several buttons at their things, by its
//     name, as the words after a picture have it; with one alone it needs no name
//   curl -s "localhost:4390/do?out=/tmp/a&act=again&for=0.5"    presses one of the minigame's own small buttons first
//   curl -s "localhost:4390/new?heist&castle=goosemere&seed=12&dogs&out=/tmp/a"    a heist, played by script up to Dog's push on
//     the castle's own cells, which is then the tester's (a few minutes before the first picture)
//   curl -s "localhost:4390/new?minigame=evade&seed=40&dark&out=/tmp/a"    the same with the lamps of its room put out
//   curl -s "localhost:4390/new?heist&castle=belfry-crag&seed=2&watch&out=/tmp/a"    the same, up to its first scene past the guards
//   curl -s "localhost:4390/new?heist&try=ram&seed=9&out=/tmp/a"    a rough minigame where a heist has it, walked up to
//   curl -s "localhost:4390/new?heist&seed=113&ledge&out=/tmp/a"    a heist whose castle has a ledge for Fox, begun at its window
//   curl -s "localhost:4390/on?out=/tmp/a"    once a minigame in a heist is won: on to the scene past the guards that its plan has next
// For one that is walked, `turn=-45` looks 45° round to the left first, as a swipe does, and `run=1` and `crouch=1` go so.
// What is pressed goes in where the thumbs' presses do. It asserts nothing.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { toDogsPush } from '../helpers/toDogsPush.ts';
import { beginWatch } from '../helpers/toWatch.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const port = Number(process.argv[3] ?? 4390);
let outDir = process.argv[4];
if (!outDir) await build({ logLevel: 'silent', build: { outDir: outDir = mkdtempSync(join(tmpdir(), 'castle-playtest-')), emptyOutDir: true } });
await preview({ logLevel: 'silent', build: { outDir }, preview: { port: port + 1, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
/** So many of a move, unless it asks for others: `pictures=2` is quicker. */
const PICTURES = 6;

interface Session { page: any; count: number }
const sessions = new Map<string, Session>();

async function begin(own: URLSearchParams): Promise<string> {
  const out = own.get('out')!;
  own.delete('out');
  await sessions.get(out)?.page.context().close();
  // One that is over draws on for nobody, and slows down the rest.
  for (const [other, { page }] of sessions) {
    if (other === out || !await page.evaluate(() => (window as any).castleChecks?.minigames.playing?.result !== undefined)) continue;
    sessions.delete(other);
    await page.context().close();
  }
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  sessions.set(out, { page, count: 0 });
  const isDogs = own.has('dogs');
  own.delete('dogs');
  const isDark = own.has('dark');
  own.delete('dark');
  const isWatch = own.has('watch');
  own.delete('watch');
  const isLedge = own.has('ledge');
  own.delete('ledge');
  // It begins at the beat that has the scene.
  if (isWatch || isLedge) own.set('try', isWatch ? 'evade' : 'balance');
  // One in a heist, begun just before it: walked up to, and then the tester's.
  const isTried = !isDogs && !isWatch && !isLedge && own.has('heist') && own.has('try');
  await page.goto(`http://localhost:${port + 1}/castle/?${own}${isDogs || isWatch || isLedge || isTried ? '&tavern=no&slack=36000' : ''}`);
  if (isLedge) {
    await page.waitForFunction(() => { const { heist } = (window as any).castleChecks ?? {}; return heist?.clock?.state === 'running' && !heist.isCutting; }, null, { timeout: 300_000 });
    // Two steps back from its window, and turned to it.
    await page.evaluate(() => {
      const { heist, placePlayer } = (window as any).castleChecks;
      const { x, y, z, yaw } = heist.plan.beats[heist.clock.beat].game.from;
      placePlayer(x + Math.sin(yaw) * 0.85, y, z + Math.cos(yaw) * 0.85, yaw);
    });
  }
  if (isDogs || isWatch || isTried) {
    await page.waitForFunction(() => (window as any).castleChecks?.heist.clock && !document.body.classList.contains('making'), null, { timeout: 300_000 });
    if (isDogs) await toDogsPush(page);
    else if (isTried) {
      await page.waitForFunction(() => { const { heist } = (window as any).castleChecks; return heist.clock.state === 'running' && !heist.isCutting; }, null, { timeout: 120_000 });
      await page.keyboard.down('KeyW');
      await page.waitForFunction(() => (window as any).castleChecks.minigames.isPlaying, null, { timeout: 60_000 });
      await page.keyboard.up('KeyW');
    } else {
      await page.waitForFunction(() => { const { heist } = (window as any).castleChecks; return heist.clock.state === 'running' && !heist.isCutting; }, null, { timeout: 120_000 });
      await beginWatch(page);
    }
  }
  await page.waitForFunction(() => (window as any).castleChecks?.minigames.playing && !document.body.classList.contains('making'), null, { timeout: 120_000 });
  if (isDark) await page.evaluate(() => {
    const { castle, minigames } = (window as any).castleChecks;
    // Begun again in it, as a heist begins one in a room that is dark already.
    const { round, run: { watch: { room } } } = minigames.playing;
    castle().snuffed.putRoom(room);
    minigames.stop();
    if (!minigames.begin('evade', round, castle().plan.seed) || minigames.playing.run.watch.room !== room) throw new Error('It does not begin again in the dark');
  });
  await page.evaluate(() => {
    const { minigames } = (window as any).castleChecks;
    /** What is asked for, by a clock of its own, which goes as the minigame's ticks do, though its own may wait for a first press: the stick, and the moments at which the button goes down and up. */
    const asked = (window as any).playtest = { right: 0, up: 0, presses: [] as number[], holds: [] as [number, number][], clock: 0, deed: '', turn: 0, fast: false, crouch: false, touches: [] as { at: number; kind: string; x: number; y: number }[] };
    const clock = () => asked.clock;
    const wrap = () => {
      const { playing } = minigames;
      if (!playing || playing.isWrapped) return;
      playing.isWrapped = true;
      const tick = playing.tick;
      playing.tick = (seconds: number, { deeds }: { deeds?: ReadonlyMap<string, unknown> }) => {
        asked.clock += seconds;
        const press = asked.presses.length > 0 && clock() >= asked.presses[0] - 1e-6;
        if (press) asked.presses.shift();
        const isHeld = press || asked.holds.some(([from, to]) => clock() >= from && clock() < to);
        // Three radians in a second, as a swipe goes.
        const turnLeft = Math.sign(asked.turn) * Math.min(Math.abs(asked.turn), 3 * seconds);
        asked.turn -= turnLeft;
        const touches = [];
        while (asked.touches.length > 0 && clock() >= asked.touches[0].at - 1e-6) {
          const { kind, x, y } = asked.touches.shift()!;
          const type = kind === 'down' ? 'pointerdown' : kind === 'move' ? 'pointermove' : 'pointerup';
          // On a button, or beside one, as a finger's own events are: what it comes to is told in the next picture.
          if (playing.deeds?.length) (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { pointerId: 78, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y }));
          else touches.push({ kind, id: 1, x: (x - innerWidth / 2) / (innerHeight / 2), y: (innerHeight / 2 - y) / (innerHeight / 2), isFinger: true });
        }
        // A press is on the button that was named, or on the only one there is; held, on whichever that is by then.
        const deed = (playing.deeds ?? []).find(({ id }: { id: string }, _: number, all: unknown[]) => (asked.deed ? id === asked.deed : all.length === 1));
        const pressed = new Map<string, unknown>([...(deeds ?? []), ...(deed && isHeld ? [[deed.id as string, { isShown: true, isPressed: press, isHeld, isDone: press, isLetGo: false, isTap: false, heldFor: 0, share: 0 }] as const] : [])]);
        tick.call(playing, seconds, { right: asked.right, up: asked.up, press, isHeld, deeds: pressed, turnLeft, fast: asked.fast, crouch: asked.crouch, touches, wide: innerWidth / innerHeight });
      };
    };
    // A guard out of the picture is only heard: in words, for whoever has no ears here.
    const boots = (window as any).playtestBoots = [] as { side: string; far: number }[];
    const listen = () => {
      const { playing } = minigames;
      if (!playing?.heard || !playing.run?.guards || playing.hasEars) return;
      playing.hasEars = true;
      const heard = playing.heard;
      playing.heard = (...own: unknown[]) => {
        const all = heard.apply(playing, own);
        const { x, z, yaw } = playing.run.player;
        for (const { name, at, near } of all) {
          if (!at || near === undefined) continue;
          const turn = Math.atan2(x - at.x, z - at.z) - yaw;
          const round = Math.atan2(Math.sin(turn), Math.cos(turn));
          if (Math.abs(round) < 0.9) continue;
          boots.push({ side: `${name.startsWith('step on') ? 'a guard’s boots' : 'a guard’s voice'} ${Math.abs(round) > 2.3 ? 'right behind you' : round > 0 ? 'on your left' : 'on your right'}`, far: Math.hypot(at.x - x, at.z - z) });
        }
        return all;
      };
    };
    listen();
    setInterval(() => { wrap(); listen(); }, 50);
  });
  // Its first tick puts the body in its place.
  await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.seconds > 0);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 0; });
  return shoot(out, [await picture(page)]);
}

/** From a minigame won in a heist to the scene past the guards that comes next in its plan. */
async function goOn(own: URLSearchParams): Promise<string> {
  const out = own.get('out')!;
  const { page } = sessions.get(out)!;
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 1; });
  await page.waitForFunction(() => { const { heist, minigames } = (window as any).castleChecks; return !minigames.isPlaying && !heist.isCutting && heist.plan.beats[heist.clock.beat].game?.watch; }, null, { timeout: 60_000 });
  await beginWatch(page);
  await page.waitForFunction(() => (window as any).castleChecks.minigames.playing?.seconds > 0);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 0; });
  return shoot(out, [await picture(page)]);
}

const picture = async (page: any): Promise<{ image: string; words: string }> => {
  // Two pictures on, so that what is shown is as it is now.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const words = await page.evaluate(() => ['#minigame', '#minigame-now.shown', '#minigame-card:not([hidden])', '#minigame-actions:not([hidden])', '#jump'].map((one) => ([...document.querySelectorAll(one)] as HTMLElement[]).find((own) => getComputedStyle(own).display !== 'none')?.innerText.replace(/\n+/g, ' / '))
    // The buttons at the things themselves, by their names.
    .concat(((window as any).castleChecks.deeds() as { deed: { id: string }; isShown: boolean }[]).filter(({ isShown }) => isShown).map(({ deed }) => `(${deed.id})`)).filter(Boolean).join(' | '));
  return { words, image: (await page.screenshot({ type: 'jpeg', quality: 72 })).toString('base64') };
};

/** Several pictures in one, left to right and down, each with its time. */
async function shoot(out: string, taken: { image: string; words: string; at?: number }[]): Promise<string> {
  const session = sessions.get(out)!;
  const file = `${out}-${String(++session.count).padStart(3, '0')}.jpg`;
  const sheet = await browser.newPage({ viewport: { width: taken.length > 1 ? 1300 : 844, height: 390 } });
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${taken.length > 1 ? 2 : 1},1fr)}div{position:relative}img{width:100%;display:block}b{position:absolute;left:40%;bottom:4px;font:12px sans-serif;background:#000;color:#fff;padding:2px 5px}</style>${taken.map(({ image, at }) => `<div><img src="data:image/jpeg;base64,${image}">${at === undefined ? '' : `<b>after ${at.toFixed(2)} s</b>`}</div>`).join('')}`);
  await sheet.waitForFunction(() => [...document.images].every((image) => image.complete));
  writeFileSync(file, await sheet.screenshot({ type: 'jpeg', quality: 75, fullPage: true }));
  await sheet.close();
  return JSON.stringify({ picture: file, words: taken.map(({ words, at }) => (at === undefined ? words : `${at.toFixed(2)} s: ${words}`)) }, null, 1);
}

/** How long a tap, a finger that stays and a drag take, with a moment after each. */
const [TAP, HOLD, DRAG, AFTER] = [0.1, 0.8, 0.7, 0.35];

/** What a finger does for `tap x,y; hold x,y; drag x,y x,y; draw x,y x,y x,y …`, each with its moment. */
function fingers(words: string): { all: { at: number; kind: string; x: number; y: number }[]; takes: number } {
  let at = 0.05;
  const all = words.split(';').map((one) => one.trim()).filter(Boolean).flatMap((one) => {
    const [verb, ...places] = one.split(/\s+/);
    const all = places.map((place) => place.split(',').map(Number));
    // A line through many places, without lifting: 0.15 s from each to the next.
    if (verb === 'draw') {
      if (all.length < 2 || all.some((place) => place.length !== 2 || place.some(Number.isNaN))) throw new Error(`Not a line: ${one}`);
      const begins = at;
      const line = all.flatMap(([x, y], i) => (i === 0 ? [{ at: begins, kind: 'down', x, y }] : Array.from({ length: 5 }, (_, k) => ({ at: begins + (i - 1 + (k + 1) / 5) * 0.15, kind: 'move', x: all[i - 1][0] + ((x - all[i - 1][0]) * (k + 1)) / 5, y: all[i - 1][1] + ((y - all[i - 1][1]) * (k + 1)) / 5 }))));
      at += (all.length - 1) * 0.15 + 0.1;
      const [x, y] = all.at(-1)!;
      const up = { at, kind: 'up', x, y };
      at += AFTER;
      return [...line, up];
    }
    const [from, to = from] = all;
    if (!['tap', 'hold', 'drag'].includes(verb) || [from, to].some((place) => place?.length !== 2 || place.some(Number.isNaN))) throw new Error(`Not a tap, a hold or a drag: ${one}`);
    const [start, takes] = [at, verb === 'tap' ? TAP : verb === 'hold' ? HOLD : DRAG];
    at += takes + AFTER;
    const between = verb !== 'drag' ? [] : [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map((k) => ({ at: start + takes * k, kind: 'move', x: from[0] + (to[0] - from[0]) * Math.min(1, k / 0.7), y: from[1] + (to[1] - from[1]) * Math.min(1, k / 0.7) }));
    return [{ at: start, kind: 'down', x: from[0], y: from[1] }, ...between, { at: start + takes, kind: 'up', x: to[0], y: to[1] }];
  });
  return { all, takes: at };
}

async function play(own: URLSearchParams): Promise<string> {
  const out = own.get('out')!;
  const { page } = sessions.get(out)!;
  const [right, up] = (own.get('stick') ?? '0,0').split(',').map(Number);
  const moments = (own.get('press') ?? '').split(',').filter(Boolean);
  const touched = fingers(own.get('touch') ?? '');
  const long = Math.min(6, Math.max(0.1, Number(own.get('for') ?? (own.has('touch') ? touched.takes : 1))));
  const act = own.get('act');
  if (act) await page.evaluate((name: string) => (window as any).castleChecks.minigames.playing.act?.(name), act);
  const [turn, fast, crouch] = [(-Number(own.get('turn') ?? 0) * Math.PI) / 180, own.has('run'), own.has('crouch')];
  // As on the page, the hint to swipe goes once they have looked round.
  if (turn) await page.evaluate(() => { const hint = document.querySelector<HTMLElement>('#look-hint'); if (hint) hint.hidden = true; });
  const start = await page.evaluate(({ moments, touches, ...how }: { touches: { at: number; kind: string; x: number; y: number }[]; right: number; up: number; deed: string; turn: number; fast: boolean; crouch: boolean; moments: string[] }) => {
    const from = (window as any).playtest.clock;
    // A press is a moment, or, held, two with a dash between.
    const each = moments.map((one) => one.split('-').map((value) => from + Number(value)));
    Object.assign((window as any).playtest, { ...how, presses: each.map(([at]) => at), holds: each.filter((one) => one.length === 2), touches: touches.map((one) => ({ ...one, at: from + one.at })) });
    return from;
  }, { right, up, deed: own.get('deed') ?? '', turn, fast, crouch, moments, touches: touched.all });
  const count = Math.min(PICTURES, Math.max(1, Number(own.get('pictures') ?? PICTURES)));
  const taken = [];
  for (let i = 1; i <= count; i++) {
    const at = (long * i) / count;
    await page.evaluate((until: number) => new Promise<void>((done) => {
      const { minigames } = (window as any).castleChecks;
      const look = () => {
        const { playing } = minigames;
        const now = (window as any).playtest.clock;
        if (playing.result || now >= until - 1e-6) {
          minigames.pace = playing.result ? 1 : 0;
          done();
          return;
        }
        // Never past the moment: a slow computer's pictures are far apart.
        minigames.pace = Math.min(1, Math.max(0.02, (until - now) / 0.12));
        requestAnimationFrame(look);
      };
      look();
    }), start + at);
    taken.push({ ...(await picture(page)), at });
  }
  const boots: { side: string; far: number }[] = await page.evaluate(() => (window as any).playtestBoots.splice(0));
  const [first, last] = [boots[0], boots.at(-1)];
  const hears = last && `${last.side}, ${last.far * 2 < 3 ? 'very close' : last.far * 2 < 7 ? 'some steps off' : 'far off'}${boots.length < 2 ? '' : last.far > first.far + 0.15 ? ', going away' : last.far < first.far - 0.15 ? ', coming nearer' : ''}`;
  const answer = await shoot(out, taken);
  return hears ? JSON.stringify({ ...JSON.parse(answer), 'you hear': hears }, null, 1) : answer;
}

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
  (pathname === '/new' ? begin(searchParams) : pathname === '/on' ? goOn(searchParams) : play(searchParams))
    .then((text) => response.end(`${text}\n`), (error: Error) => { response.statusCode = 500; response.end(`${error.message}\n`); });
}).listen(port, () => console.log(`playtests at http://localhost:${port}`));
