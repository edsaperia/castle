// Film strips of the crew's movement as the game draws it, from `crew.html`, for judging movement in stills:
//   node test/browser/crewFilm.ts out.png [who] [turn] [frames] pose[@from/step] ...
// `turn` is in radians: 3.64 is three-quarters on, 1.57 from its right side, 0 from behind. A pose is a name on the page's
// menu. `Name^` looks close at its head. It asserts nothing. CI does not run it, and it needs a global Playwright, as `offline.ts` does.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [out, asked = 'fox', turn = '3.64', frames = '8', ...poses] = process.argv.slice(2);
// `fox5` is the fox in its fifth outfit.
const [, who, outfit] = /^([a-z]*)([1-5]?)$/.exec(asked)!;
const films = poses.map((asked) => {
  const [name, times = ''] = asked.split('@');
  const [from, step] = times.split('/').map(Number);
  const isNear = name.endsWith('^');
  return { pose: name.replace('^', ''), who, turn: Number(turn), from: from || 1, step: step || 0.1, frames: Number(frames), size: [200, isNear ? 170 : 260], ...(isNear && { nearer: 3.5 }) };
});
const server = await createServer({ logLevel: 'error', server: { port: 4400 + Math.floor(Math.random() * 500) } });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
page.on('pageerror', (error: Error) => console.log('error', error.message));
page.on('console', (said: { type(): string; text(): string }) => { if (said.type() !== 'debug' && !said.text().includes('GPU stall')) console.log(said.type(), said.text()); });
await page.goto(`${server.resolvedUrls!.local[0]}crew.html#who=${who}${outfit && `&outfit=${outfit}`}`);
await page.waitForFunction(() => document.documentElement.dataset.models === 'here', null, { timeout: 60_000 });
// The painted cloth is read by the browser in its own time.
await page.waitForTimeout(500);
const words = await page.evaluate((asked: unknown) => (window as unknown as { crewFilm(films: unknown): string }).crewFilm(asked), films);
writeFileSync(out, Buffer.from(words.split(',')[1], 'base64'));
await browser.close();
await server.close();
