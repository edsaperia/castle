// Put before a browser check by `run.ts` (node --import). The castle is drawn less sharply, for a machine with no graphics
// card draws it three times as fast so, and what a check looks at is what happens and where things lie on the page, which
// is all as it was: only the pictures are coarse (SHARP=1 has them sharp). BROWSER=<file> has it in another browser. And when it fails, a picture of every page that is open is kept, with
// its address, what it said in its console, and where its heist was. The check itself knows nothing of it.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const folder = process.env.KEEP_IN!;
const pages = new Map<any, string[]>();
const limit = <T>(what: Promise<T>) => Promise.race([what, new Promise<undefined>((done) => { setTimeout(done, 15_000); })]).catch(() => undefined);
let kept = 0;
/** Of what the page would have. */
const SHARPNESS = 0.4;

async function keep() {
  await Promise.all([...pages].map(async ([page, said]) => {
    if (page.isClosed()) return;
    const name = join(folder, `page-${++kept}`);
    const state = await limit(page.evaluate(() => {
      const { heist, minigames, opening } = (window as any).castleChecks ?? {};
      return { heist: heist && { clock: heist.clock, room: heist.room, says: heist.stage, isCutting: heist.isCutting, isChanging: heist.isChanging }, minigame: minigames?.playing?.says, opening: opening?.stage };
    }));
    await limit(page.screenshot({ path: `${name}.jpg`, type: 'jpeg', quality: 70, timeout: 14_000 }));
    writeFileSync(`${name}.txt`, [page.url(), JSON.stringify(state), ...said.slice(-200)].join('\n'));
  }));
}

const launch = chromium.launch.bind(chromium);
chromium.launch = async (asked?: object) => {
  const browser = await launch({ ...asked, ...(process.env.BROWSER && { executablePath: process.env.BROWSER }) });
  const [newContext, close] = [browser.newContext.bind(browser), browser.close.bind(browser)];
  browser.newContext = async (...own: unknown[]) => {
    const context = await newContext(...own);
    if (!process.env.SHARP) await context.addInitScript((share: number) => {
      const own = window.devicePixelRatio;
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => own * share });
    }, SHARPNESS);
    context.on('page', (page: any) => {
      const said: string[] = [];
      pages.set(page, said);
      page.on('console', (one: any) => said.push(`${one.type()}: ${one.text()}`));
      page.on('pageerror', (error: Error) => said.push(`error on the page: ${error.stack ?? error}`));
      page.on('close', () => pages.delete(page));
    });
    return context;
  };
  // One that closes its browser as it fails, before the failure is known here.
  browser.close = async () => { await keep(); await close(); };
  return browser;
};

process.on('uncaughtException', async (error) => {
  console.error(error);
  await keep();
  process.exit(1);
});
