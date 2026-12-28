// Offline mode in a real Chromium, at the size of a phone held sideways, on `vite preview` of the build:
//   node test/browser/offline.ts [folder for screenshots, or -] [button]
// With `button`, only the cog's Check for updates is tried. All of it takes some two minutes without a graphics card, so GitHub runs it (docs/CHECKS.md). It needs Playwright, which this
// project does not list: a global one will do, found through NODE_PATH.
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview, type Plugin } from 'vite';
import { SITES } from '../../src/site/sites.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = process.argv[2] === '-' ? undefined : process.argv[2];
const temporary = mkdtempSync(join(tmpdir(), 'castle-offline-browser-'));
const limit = { timeout: 60_000 };

/** A site of its own on a port of its own. Each build marks the castle page, so the page says which it is. */
function createSite(port: number) {
  const outDir = join(temporary, String(port));
  let server: Awaited<ReturnType<typeof preview>>;
  return {
    address: `http://localhost:${port}/castle/`,
    async deploy(name: string, withOffline = true) {
      const mark: Plugin = {
        name: 'mark-the-build',
        transform: (code, id) => (id.endsWith('/src/castlePage.ts') ? `${code}\ndocument.body.dataset.build = '${name}';` : undefined),
      };
      const plain = { configFile: false as const, base: SITES.castle.base, define: { 'import.meta.env.VITE_SITE': JSON.stringify(JSON.stringify(SITES.castle)) } };
      await build({ logLevel: 'silent', ...(withOffline ? {} : plain), build: { outDir, emptyOutDir: true }, plugins: [mark] });
    },
    // `mpa`, so that a missing file is a 404 as on GitHub Pages, and not the front page.
    async start() { server = await preview({ logLevel: 'silent', appType: 'mpa', build: { outDir }, preview: { port, strictPort: true } }); },
    stop: () => server.close(),
    /** As in the middle of a deploy: one file is not the one that the version says. */
    breakOneFile: () => appendFileSync(join(outDir, 'index.html'), '<!-- half deployed -->'),
  };
}

const browser = await chromium.launch();
async function openPhone() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error: Error) => errors.push(error.message));
  page.on('console', (message: { type(): string; text(): string }) => { if (message.type() === 'error') errors.push(message.text()); });
  const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.png`) }); };
  return { context, page, errors, picture };
}
const step = (text: string) => console.log(`ok  ${text}`);

async function checkCastle() {
  const site = createSite(4391);
  await site.deploy('first');
  await site.start();
  const { context, page, errors, picture } = await openPhone();
  const made = () => page.waitForFunction(
    () => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
  const seed = () => page.textContent('#this-castle');

  await page.goto(`${site.address}?seed=12`);
  await made();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const kept = await page.evaluate(async () => {
    const [name] = await caches.keys();
    const cache = await caches.open(name);
    const sizes = await Promise.all((await cache.keys()).map(async (key) => (await (await cache.match(key))!.arrayBuffer()).byteLength));
    return { name, files: sizes.length, bytes: sizes.reduce((sum, size) => sum + size, 0) };
  });
  const session = await context.newCDPSession(page);
  // But that a private window, which is what a check has, cannot install anything.
  assert.deepEqual((await session.send('Page.getInstallabilityErrors')).installabilityErrors.filter(({ errorId }: { errorId: string }) => errorId !== 'in-incognito'), []);
  step('Chrome finds nothing against putting it on the home screen');
  step(`one visit online keeps ${kept.files} files, ${(kept.bytes / 1e6).toFixed(2)} MB, as "${kept.name}"`);

  await context.setOffline(true);
  // The server is stopped as well, so that nothing can come from it.
  await site.stop();
  await page.reload();
  await made();
  assert.equal(await seed(), 'Seed 12');
  await picture('offline-castle');
  step('offline, a refresh of the castle works');

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#options button').first().click();
  await page.click('#copy-debug');
  await page.waitForFunction(() => document.querySelector('#copy-debug')!.textContent === 'Copied', null, limit);
  const version = kept.name.slice('castle '.length);
  assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes(`\nOffline: page came from the kept site; kept: ${version} (this page)\n`));
  step('the debug info says that the page is from the kept version');

  // The castle page may keep its buttons in a panel, behind the first button of #options.
  if (!await page.isVisible('#new-castle')) await page.locator('#options button').first().click();
  await page.click('#new-castle');
  await page.waitForFunction(() => document.querySelector('#this-castle')!.textContent !== 'Seed 12', null, limit);
  await made();
  step(`offline, New castle works: ${await seed()}`);

  await page.goto(`${site.address}castle.html?seed=7`);
  await page.waitForURL(`${site.address}?seed=7`);
  await made();
  assert.equal(await seed(), 'Seed 7');
  step('offline, an old link to castle.html reaches the castle');
  assert.deepEqual(errors, []);
  step('offline, no errors on the castle page');
  // A page left open goes on drawing, and starves those after it where there is no graphics card.
  await context.close();
}

async function checkOtherPages() {
  const site = createSite(4393);
  await site.deploy('first');
  await site.start();
  const { context, page, errors, picture } = await openPhone();
  // Only the first of these is ever opened online.
  const names = ['topology', 'architecture', 'floorplan', 'furnishings', 'grid', 'light', 'materials', 'sky', 'terrain', 'walk'];
  await page.goto(`${site.address}${names[0]}.html`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await site.stop();
  for (const name of names) {
    await page.goto(`${site.address}${name}.html`, limit);
    assert.match(await page.title(), /^Castle: /, name);
    assert.ok(await page.evaluate(() => document.querySelector('canvas, svg') !== null), name);
    if (name === 'light') await picture('offline-light');
  }
  step(`offline, the ${names.length} other pages open, after a visit to only one of them`);
  assert.deepEqual(errors, []);
  step('offline, no errors on the other pages');
  await context.close();
}

/** Taverns are kept only once they are seen: one seen on a first visit opens offline, and another does not. */
async function checkTaverns() {
  const site = createSite(4394);
  await site.deploy('first');
  await site.start();
  const { context, page, errors, picture } = await openPhone();
  const shown = () => page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.shown || !document.querySelector<HTMLElement>('#note')!.hidden, null, limit);
  await page.goto(`${site.address}tavern.html?castle=mousehold&seed=12&still=3`, limit);
  await shown();
  const barn = () => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map(({ url }) => url)))).flat().filter((url) => /(fox|mouse)1-.*glb$/.test(url)).length) as Promise<number>;
  await page.waitForFunction(async () => (await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map(({ url }) => url)))).flat().filter((url) => /(fox|mouse)1-.*glb$/.test(url)).length === 2, null, limit);
  assert.equal(await barn(), 2, 'the fox’s outfit and its freed friend’s, and nobody else’s');
  await context.setOffline(true);
  await site.stop();
  await page.reload();
  await shown();
  assert.equal(await page.isVisible('#note'), false);
  await picture('offline-barn');
  step('offline, a tavern seen on the first visit opens, outfits and all');
  assert.deepEqual(errors, []);
  await context.close();
}

async function checkUpdates() {
  const site = createSite(4392);
  await site.deploy('first');
  await site.start();
  const { context, page, errors } = await openPhone();
  const visit = async (expected: string, what: string) => {
    await page.goto(`${site.address}?seed=12&floors=2&paths=1&rooms=1`, limit);
    await page.waitForFunction(() => document.body.dataset.build, null, limit);
    assert.equal(await page.evaluate(() => document.body.dataset.build), expected, what);
    step(what);
  };
  /** Until the browser has nothing more to install, and this many versions are kept. */
  const settled = async (versions: number) => {
    const end = Date.now() + limit.timeout;
    for (;;) {
      // Asked anew each time: waitForFunction takes the promise of an async question for a yes.
      const done = await page.evaluate(async (count: number) => {
        const registration = await navigator.serviceWorker.getRegistration();
        return registration?.active?.state === 'activated' && !registration.installing && !registration.waiting && (await caches.keys()).length === count;
      }, versions);
      if (done) return;
      assert.ok(Date.now() < end, `${versions} versions were never kept`);
    }
  };

  await visit('first', 'the first visit opens the first version');
  await settled(1);
  await site.stop();
  await site.deploy('second');
  await context.setOffline(true);
  await visit('first', 'a second version is deployed; offline, the first still opens');
  await site.start();
  await context.setOffline(false);
  await visit('first', 'the next visit online opens the first at once, and fetches the second behind it');
  await settled(2);
  await visit('second', 'the visit after that opens the second');
  await context.setOffline(true);
  await visit('second', 'and so it does offline');
  await context.setOffline(false);

  await site.stop();
  await site.deploy('without offline mode', false);
  await site.start();
  await visit('second', 'offline mode is taken out of the site; the next visit still opens the second');
  await visit('without offline mode', 'and the visit after it comes from the site');
  assert.equal(await page.evaluate(async () => Boolean(navigator.serviceWorker.controller ?? await navigator.serviceWorker.getRegistration())), false);
  step('with no service worker left');
  await site.stop();
  assert.deepEqual(errors, []);
  step('updates, no page errors');
  await context.close();
}

async function checkUpdateButton() {
  const site = createSite(4394);
  await site.deploy('first');
  await site.start();
  const { context, page, errors, picture } = await openPhone();
  const build = () => page.evaluate(() => document.body.dataset.build);
  const versionShown = async () => /^Version (\w{12}), build /.exec((await page.textContent('#version'))!)?.[1];
  /** Opens the cog's panel on a page that has just loaded, once it knows its version. */
  const openPanel = async () => {
    await page.waitForFunction(() => document.body.dataset.build, null, limit);
    await page.locator('#options button').first().click();
    await page.waitForFunction(() => /^Version \w{12},/.test(document.querySelector('#version')!.textContent!), null, limit);
  };
  const check = async (says: string) => {
    await page.click('#update');
    await page.waitForFunction((words: string) => document.querySelector('#update-says')!.textContent === words, says, limit)
      .catch(async (error: Error) => { throw new Error(`the page says "${await page.textContent('#update-says')}", not "${says}"`, { cause: error }); });
    // And it can be seen, in a panel that scrolls.
    const [words, panel] = [(await page.locator('#update-says').boundingBox())!, (await page.locator('#controls').boundingBox())!];
    assert.ok(words.y >= panel.y && words.y + words.height <= panel.y + panel.height + 1, `"${says}" is in sight`);
  };
  const deploy = async (name: string) => {
    await site.stop();
    await site.deploy(name);
  };

  await page.goto(`${site.address}?seed=12&floors=2&paths=1&rooms=1`, limit);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await openPanel();
  await check('Up to date.');
  const first = await versionShown();
  step(`Check for updates says that a first visit is up to date, and its version is shown: ${first}`);

  await deploy('second');
  await site.start();
  await check('A new version is ready.');
  assert.equal(await build(), 'first');
  assert.equal(await versionShown(), first);
  assert.equal(await page.textContent('#update'), 'Update now');
  await page.locator('#version').scrollIntoViewIfNeeded();
  await picture('update-ready');
  // All of it is on the device already.
  await context.setOffline(true);
  await page.click('#update');
  await page.waitForFunction(() => document.body.dataset.build === 'second', null, limit);
  await context.setOffline(false);
  await openPanel();
  const second = await versionShown();
  assert.notEqual(second, first);
  step('a second version is fetched whole, and Update now opens it, even offline');

  await deploy('third');
  site.breakOneFile();
  await site.start();
  await check('There is a new version, but it could not all be fetched. Try again.');
  assert.equal(await page.textContent('#update'), 'Check for updates');
  await page.reload();
  await openPanel();
  assert.deepEqual([await build(), await versionShown()], ['second', second]);
  step('a third version that is only half there is not opened');

  assert.deepEqual(errors, []);
  await context.setOffline(true);
  await check('Offline: can’t check.');
  step('offline, it says so');
  await site.stop();
  // The browser itself writes down that it could not ask.
  assert.deepEqual(errors, ['Failed to load resource: net::ERR_FAILED']);
  step('checking for updates, no page errors');
  await context.close();
}

try {
  if (process.argv[3] !== 'button') await Promise.all([checkCastle(), checkOtherPages(), checkTaverns(), checkUpdates()]);
  await checkUpdateButton();
} finally {
  await browser.close();
  rmSync(temporary, { recursive: true, force: true });
}
