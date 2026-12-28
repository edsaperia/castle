// An instrument for playtests of a heist by fresh eyes, from one scene to the next (docs/MINIGAMES.md; `playtest.ts` keeps one
// minigame): the page's whole clock stands still between moves, and what they do goes in as touches, as a thumb's would.
//   node test/browser/heistPlaytest.ts [port] [folder of the build]     keeps the page
//   curl -s "localhost:4800/new?heist&try=ram&seed=1&out=/tmp/a"     begins, from the beat that has the ram, and gives a picture.
//     `&upright` is a phone held upright whose rotation is locked: its picture is shown as it is held
//   curl -s "localhost:4800/do?out=/tmp/a&stick=0,1&for=1.5"     walks on for 1.5 s, and gives four pictures of it in one
//     `swipe=100,0` looks round, `button=0-0.9` holds the round button, `tap=420,150` taps, in a picture of 844 by 390
// It asserts nothing.
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const port = Number(process.argv[2] ?? 4800);
let outDir = process.argv[3];
if (!outDir) await build({ logLevel: 'silent', build: { outDir: outDir = mkdtempSync(join(tmpdir(), 'castle-heist-playtest-')), emptyOutDir: true } });
await preview({ logLevel: 'silent', build: { outDir }, preview: { port: port + 1, strictPort: true } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
interface Session { page: any; cdp: any; isUpright: boolean; count: number }
interface Taken { image: string; state: object; at?: number }
const sessions = new Map<string, Session>();
const settle = (page: any) => page.clock.runFor(34);
async function begin(q: URLSearchParams): Promise<string> {
  const out = q.get('out')!, isUpright = q.has('upright'); q.delete('out'); q.delete('upright');
  await sessions.get(out)?.page.context().close();
  const page = await (await browser.newContext({ viewport: isUpright ? { width: 390, height: 844 } : { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  page.on('pageerror', (error: Error) => console.log(out, 'ERR', error.message));
  await page.clock.install();
  await page.goto(`http://localhost:${port + 1}/castle/?${q}&tavern=no&time=day&weather=clear`);
  await page.waitForFunction(() => { const { heist } = (window as any).castleChecks ?? {}; return heist?.clock?.state === 'running' && !heist.isCutting && !document.body.classList.contains('making'); }, null, { timeout: 260000, polling: 200 });
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1500)));
  await page.addStyleTag({ content: '#help { display: none !important; }' });
  await page.evaluate(() => { const c = (window as any).castleChecks; const { at, stand } = c.heist.plan.beats[c.heist.clock.beat].item; const e = c.heist.endOf(c.heist.clock.beat) ?? at; c.placePlayer(stand.x, e.y + 0.02, -stand.y, Math.atan2(stand.x - at.x, -stand.y - at.z)); });
  await page.clock.runFor(6000);
  await page.evaluate(() => { const c = (window as any).castleChecks; const l = c.castle().dressed.machines[0].parts.find((q: any) => q.id === 'dumb waiter'); c.placePlayer(l.at.x + Math.sin(l.yaw) * 0.55, l.at.y + 0.02, l.at.z + Math.cos(l.yaw) * 0.55, l.yaw); });
  for (let k = 0; k < 40 && !(await page.evaluate(() => (window as any).castleChecks.minigames.isPlaying)); k++) await page.clock.runFor(200);
  const cdp = await page.context().newCDPSession(page);
  const own = { page, cdp, isUpright, count: 0 };
  sessions.set(out, own);
  return shoot(out, [await picture(own)]);
}
const state = (page: any): Promise<object> => page.evaluate(() => { const { heist, minigames } = (window as any).castleChecks; return { beat: heist.clock.beat, state: heist.clock.state, who: heist.plan.beats[heist.clock.beat]?.who, room: heist.room, game: Boolean(minigames.isPlaying), doing: minigames.playing?.doing, s: minigames.playing?.seconds, res: minigames.playing?.result?.mistakes, cut: heist.isCutting }; });
async function picture({ page }: Session): Promise<Taken> { return { image: (await page.screenshot({ type: 'jpeg', quality: 75 })).toString('base64'), state: await state(page) }; }
async function shoot(out: string, taken: Taken[]): Promise<string> {
  const s = sessions.get(out)!, file = `${out}-${String(++s.count).padStart(3, '0')}.jpg`, many = taken.length > 1;
  const sheet = await browser.newPage({ viewport: { width: many ? 1688 : 844, height: 390 } });
  // An upright phone's page is drawn a quarter round, and shown here as it is held.
  const turn = s.isUpright ? 'position:absolute;left:0;top:390px;width:390px;height:844px;transform-origin:0 0;transform:rotate(-90deg)' : 'width:844px;height:390px;display:block';
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${many ? 2 : 1},844px)}div{position:relative;width:844px;height:390px;overflow:hidden}img{${turn}}b{position:absolute;left:46%;bottom:2px;font:12px sans-serif;background:#000;color:#fff;padding:2px 5px}</style>${taken.map(({ image, at }) => `<div><img src="data:image/jpeg;base64,${image}">${at === undefined ? '' : `<b>after ${at.toFixed(1)} s</b>`}</div>`).join('')}`);
  await sheet.waitForFunction(() => [...document.images].every((image) => image.complete));
  writeFileSync(file, await sheet.screenshot({ type: 'jpeg', quality: 78, fullPage: true })); await sheet.close();
  // Where they are by the game's own reckoning is for whoever runs this, and not told to the tester.
  console.log(file, JSON.stringify(taken.at(-1)!.state));
  return JSON.stringify({ picture: file });
}
async function move(q: URLSearchParams): Promise<string> {
  const out = q.get('out')!, s = sessions.get(out)!, { page, cdp } = s;
  const at = ([x, y]: number[]) => (s.isUpright ? { x: 390 - y, y: x } : { x, y });
  const pair = (name: string) => q.get(name)?.split(',').map(Number);
  const long = Math.min(6, Math.max(0.1, Number(q.get('for') ?? 1)));
  const [stick, swipe, tap] = [pair('stick'), pair('swipe'), pair('tap')];
  const button = q.get('button')?.split('-').map(Number);
  const down = new Map<number, number[]>();
  const send = async (type: string) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, p]) => ({ id, ...at(p) })) }); };
  const events: [number, () => Promise<void>][] = [];
  if (stick) { events.push([0, async () => { down.set(1, [78, 306]); await send('touchStart'); }], [0.03, async () => { down.set(1, [78 + stick[0] * 60, 306 - stick[1] * 60]); await send('touchMove'); }], [long - 0.02, async () => { down.delete(1); await send('touchEnd'); }]); }
  if (button) { const own = [777, 324]; events.push([button[0], async () => { down.set(2, own); await send('touchStart'); }], [Math.min(long - 0.01, Math.max(button[1], button[0] + 0.05)), async () => { down.delete(2); await send('touchEnd'); }]); }
  if (tap) events.push([0, async () => { down.set(3, tap); await send('touchStart'); }], [0.08, async () => { down.delete(3); await send('touchEnd'); }]);
  if (swipe) { const from = [600 - Math.sign(swipe[0]) * 60, 160]; const n = 8; events.push([0, async () => { down.set(4, from); await send('touchStart'); }]); for (let i = 1; i <= n; i++) events.push([0.05 * i, async () => { down.set(4, [from[0] + (swipe[0] * i) / n, from[1] + (swipe[1] * i) / n]); await send('touchMove'); }]); events.push([0.05 * n + 0.05, async () => { down.delete(4); await send('touchEnd'); }]); }
  const count = 4, taken: Taken[] = [];
  for (let i = 1; i <= count; i++) events.push([(long * i) / count, async () => { taken.push({ ...(await picture(s)), at: (long * i) / count }); }]);
  events.sort((a, b) => a[0] - b[0]);
  let now = 0;
  for (const [when, act] of events) { const wait = Math.round((when - now) * 1000); if (wait > 0) { await page.clock.runFor(wait); now = when; } await act(); }
  await settle(page);
  return shoot(out, taken);
}
createServer((request, response) => { const { pathname, searchParams } = new URL(request.url!, 'http://localhost'); (pathname === '/new' ? begin(searchParams) : move(searchParams)).then((t) => response.end(`${t}\n`), (error: Error) => { response.statusCode = 500; response.end(`${error.message}\n`); }); }).listen(port, () => console.log('ready'));
