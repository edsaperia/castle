// An instrument for playtests by fresh eyes (docs/MINIGAMES.md): it keeps the built page open with a minigame in it, and
// time held still between one move and the next, so that somebody who sees only pictures and words can play it.
//   node test/browser/playtest.ts serve [port] [folder of the build]     keeps the page
//   curl -s "localhost:4390/new?minigame=climb&round=1&seed=6&out=/tmp/a"     begins, and gives a picture
//   curl -s "localhost:4390/do?out=/tmp/a&stick=1,0.5&press=0,0.6&for=1.2"    points the stick right and a little up, presses
//     at 0 s and 0.6 s, for 1.2 s in all, and gives six pictures of it in one, and the words that were on the screen
//   curl -s "localhost:4390/do?out=/tmp/a&act=again&for=0.5"    presses one of the minigame's own small buttons first
// For one that is walked, `turn=-45` looks 45° round to the left first, as a swipe does, and `run=1` and `crouch=1` go so.
// What is pressed goes in where the thumbs' presses do. It asserts nothing.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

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
  await page.goto(`http://localhost:${port + 1}/castle/?${own}`);
  await page.waitForFunction(() => (window as any).castleChecks?.minigames.playing && !document.body.classList.contains('making'), null, { timeout: 120_000 });
  await page.evaluate(() => {
    const { minigames } = (window as any).castleChecks;
    /** What is asked for, by the minigame's own clock: the stick, and the moments at which the button goes down and up. */
    const asked = (window as any).playtest = { right: 0, up: 0, presses: [] as number[], holds: [] as [number, number][], turn: 0, fast: false, crouch: false };
    const clock = () => minigames.playing.run?.time ?? minigames.playing.seconds;
    const wrap = () => {
      const { playing } = minigames;
      if (!playing || playing.isWrapped) return;
      playing.isWrapped = true;
      const tick = playing.tick;
      playing.tick = (seconds: number) => {
        const press = asked.presses.length > 0 && clock() >= asked.presses[0] - 1e-6;
        if (press) asked.presses.shift();
        const isHeld = press || asked.holds.some(([from, to]) => clock() >= from && clock() < to);
        // Three radians in a second, as a swipe goes.
        const turnLeft = Math.sign(asked.turn) * Math.min(Math.abs(asked.turn), 3 * seconds);
        asked.turn -= turnLeft;
        tick.call(playing, seconds, { right: asked.right, up: asked.up, press, isHeld, turnLeft, fast: asked.fast, crouch: asked.crouch });
      };
    };
    wrap();
    setInterval(wrap, 50);
  });
  // Its first tick puts the body in its place.
  await page.waitForFunction(() => (window as any).castleChecks.minigames.playing.seconds > 0);
  await page.evaluate(() => { (window as any).castleChecks.minigames.pace = 0; });
  return shoot(out, [await picture(page)]);
}

const picture = async (page: any): Promise<{ image: string; words: string }> => {
  // Two pictures on, so that what is shown is as it is now.
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const words = await page.evaluate(() => ['#minigame', '#minigame-now.shown', '#minigame-card:not([hidden])', '#minigame-actions:not([hidden])', '#jump'].map((one) => (document.querySelector(one) as HTMLElement | null)?.innerText?.replace(/\n+/g, ' / ')).filter(Boolean).join(' | '));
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

async function play(own: URLSearchParams): Promise<string> {
  const out = own.get('out')!;
  const { page } = sessions.get(out)!;
  const [right, up] = (own.get('stick') ?? '0,0').split(',').map(Number);
  const moments = (own.get('press') ?? '').split(',').filter(Boolean);
  const long = Math.min(6, Math.max(0.1, Number(own.get('for') ?? 1)));
  const act = own.get('act');
  if (act) await page.evaluate((name: string) => (window as any).castleChecks.minigames.playing.act?.(name), act);
  const [turn, fast, crouch] = [(-Number(own.get('turn') ?? 0) * Math.PI) / 180, own.has('run'), own.has('crouch')];
  const start = await page.evaluate(({ moments, ...how }: { right: number; up: number; turn: number; fast: boolean; crouch: boolean; moments: string[] }) => {
    const { playing } = (window as any).castleChecks.minigames;
    const from = playing.run?.time ?? playing.seconds;
    // A press is a moment, or, held, two with a dash between.
    const each = moments.map((one) => one.split('-').map((value) => from + Number(value)));
    Object.assign((window as any).playtest, { ...how, presses: each.map(([at]) => at), holds: each.filter((one) => one.length === 2) });
    return from;
  }, { right, up, turn, fast, crouch, moments });
  const count = Math.min(PICTURES, Math.max(1, Number(own.get('pictures') ?? PICTURES)));
  const taken = [];
  for (let i = 1; i <= count; i++) {
    const at = (long * i) / count;
    await page.evaluate((until: number) => new Promise<void>((done) => {
      const { minigames } = (window as any).castleChecks;
      const look = () => {
        const { playing } = minigames;
        const now = playing.run?.time ?? playing.seconds;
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
  return shoot(out, taken);
}

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
  (pathname === '/new' ? begin(searchParams) : play(searchParams))
    .then((text) => response.end(`${text}\n`), (error: Error) => { response.statusCode = 500; response.end(`${error.message}\n`); });
}).listen(port, () => console.log(`playtests at http://localhost:${port}`));
