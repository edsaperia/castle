// The heist's own site and the castle's in a real Chromium, side by side at one address, as on GitHub Pages:
//   node test/browser/heistSite.ts [folder for pictures, or -]
// The bare address opens on the campaign's map, and the game is a press away; New castle, a refresh, Try a cut, Copy debug info, the pages'
// links and Update now all stay in the heist; and each site keeps, opens and updates its own with no connection, whatever
// the other does. It takes some three minutes without a graphics card, so GitHub runs it (docs/CHECKS.md). It needs a global Playwright, as `offline.ts`.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { build, type Plugin } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const pictures = !process.argv[2] || process.argv[2] === '-' ? undefined : process.argv[2];
const temporary = mkdtempSync(join(tmpdir(), 'two-sites-'));
const limit = { timeout: 90_000 };
const COMMIT = '0123456789abcdef0123456789abcdef01234567';
const step = (text: string) => console.log(`ok  ${text}`);

/** Builds a site into its own folder, marked, so that its page says which build it is. */
async function deploy(site: 'castle' | 'heist', name: string) {
  const mark: Plugin = {
    name: 'mark-the-build',
    transform: (code, id) => (id.endsWith('/src/castlePage.ts') ? `${code}\ndocument.body.dataset.build = '${name}';` : undefined),
  };
  process.env.SITE = site;
  process.env.SOURCE_COMMIT = COMMIT;
  await build({ logLevel: 'silent', build: { outDir: join(temporary, site), emptyOutDir: true }, plugins: [mark] });
}
await deploy('castle', 'castle 1');
await deploy('heist', 'heist 1');

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
/** Both at one address, as GitHub Pages has them: a file that is not there is a 404. */
const server = createServer(({ url }, response) => {
  const { pathname } = new URL(url!, 'http://localhost');
  try {
    const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    const body = readFileSync(join(temporary, file));
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
await new Promise<void>((resolve) => server.listen(4397, resolve));
const origin = 'http://localhost:4397';

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: pictures ? 2 : 1, isMobile: true, hasTouch: true });
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error: Error) => errors.push(error.message));
page.on('console', (message: { type(): string; text(): string }) => { if (message.type() === 'error') errors.push(message.text()); });
const asked: string[] = [];
page.on('request', (request: { url(): string }) => asked.push(new URL(request.url()).pathname));

const picture = async (name: string) => { if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 85 }); };
const made = () => page.waitForFunction(() => document.querySelector<HTMLElement>('#view')?.dataset.player && !document.body.classList.contains('making'), null, limit);
const atTable = () => page.waitForFunction(() => (window as any).castleChecks?.opening.stage === 'table', null, limit);
const isHeist = () => page.evaluate(() => (window as any).castleChecks.heist.isOn) as Promise<boolean>;
const buildOf = () => page.evaluate(() => document.body.dataset.build) as Promise<string>;
const kept = () => page.evaluate(async () => (await caches.keys()).sort()) as Promise<string[]>;
const keptFor = async (prefix: string) => (await kept()).filter((name) => name.startsWith(prefix));
const isKept = () => page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
/** A button of the cog's panel, which is opened for it. */
async function pressInCog(selector: string) {
  if (!await page.isVisible(selector)) await page.click('#cog');
  await page.locator(selector).scrollIntoViewIfNeeded();
  await page.click(selector);
}

try {
  await page.goto(`${origin}/heist/`);
  await page.waitForSelector('#map svg', limit);
  assert.equal(new URL(page.url()).pathname, '/heist/map.html');
  await page.click('#free');
  await atTable();
  assert.equal(await page.title(), 'Heist');
  assert.deepEqual([await isHeist(), await page.locator('#heist-switch').count()], [true, 0]);
  await isKept();
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.tavern-menu') !== null, null, limit);
  await picture('heist-front-page');
  step('the bare address opens on the map, and free play from there is the game, at the tavern’s table, with no switch to leave it by');
  assert.deepEqual(asked.filter((path) => !path.startsWith('/heist/')), []);
  step(`all ${asked.length} files it asked for are its own`);
  const session = await context.newCDPSession(page);
  // But that a private window, which is what a check has, cannot install anything.
  assert.deepEqual((await session.send('Page.getInstallabilityErrors')).installabilityErrors.filter(({ errorId }: { errorId: string }) => errorId !== 'in-incognito'), []);
  step('Chrome finds nothing against putting it on the home screen');

  await page.goto(`${origin}/castle/?seed=12&floors=2&paths=1&rooms=1`);
  await made();
  await isKept();
  assert.deepEqual([await isHeist(), await page.title(), await page.evaluate(() => localStorage.getItem('castle heist'))], [false, 'Castle', null]);
  assert.deepEqual([(await keptFor('castle ')).length, (await keptFor('heist ')).length, (await kept()).length], [1, 1, 2]);
  step(`the castle beside it is still the castle to walk in, and each is kept: ${(await kept()).join(', ')}`);

  await page.goto(`${origin}/castle/`);
  await page.waitForSelector('#map svg', limit);
  assert.equal(new URL(page.url()).pathname, '/castle/map.html');
  await picture('castle-front-page');
  await page.click('#walk');
  await made();
  assert.deepEqual([new URL(page.url()).search, await isHeist()], ['?free', false]);
  await pressInCog('#to-map');
  await page.waitForURL(`${origin}/castle/map.html`);
  await page.click('#map a.castle');
  await atTable();
  assert.deepEqual([new URL(page.url()).searchParams.get('castle'), await isHeist()], ['mousehold', true]);
  step('the castle’s bare address opens on the map too: from there a castle to walk in, back by its cog, and the campaign’s first tavern');

  await context.setOffline(true);
  await page.goto(`${origin}/heist/?free`);
  await atTable();
  assert.equal(await buildOf(), 'heist 1');
  await page.goto(`${origin}/heist/`);
  await page.waitForSelector('#map svg', limit);
  await page.goto(`${origin}/castle/?seed=12&floors=2&paths=1&rooms=1`);
  await made();
  assert.deepEqual([await buildOf(), await isHeist()], ['castle 1', false]);
  await page.goto(`${origin}/castle/`);
  await page.waitForSelector('#map svg', limit);
  assert.equal(new URL(page.url()).pathname, '/castle/map.html');
  step('with no connection each opens as itself, and on its map');

  await page.goto(`${origin}/heist/?tavern=no&seed=12`);
  await made();
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
  assert.equal(await isHeist(), true);
  await page.click('#cog');
  await page.locator('.heist-cuts button').scrollIntoViewIfNeeded();
  // Heard, not looked for: on a slow machine a cut can come and go between two looks.
  await page.evaluate(() => addEventListener('heist-cut', (event) => { document.body.dataset.cuts = `${document.body.dataset.cuts ?? ''} ${(event as CustomEvent).detail.phase}`; }));
  await page.click('.heist-cuts button');
  await page.waitForFunction(() => document.body.dataset.cuts?.includes(' end'), null, limit);
  step('?tavern=no and a seed do as after ?heist, and Try a cut plays one');
  await pressInCog('#copy-debug');
  await page.waitForFunction(() => document.querySelector('#copy-debug')!.textContent === 'Copied', null, limit);
  const report: string = await page.evaluate(() => navigator.clipboard.readText());
  const [heistCache] = await keptFor('heist ');
  assert.ok(report.includes(`\nVersion: ${COMMIT.slice(0, 12)}\n`), report);
  assert.ok(report.includes(`\nOffline: page came from the kept site; kept: ${heistCache.slice('heist '.length)} (this page)\n`), report);
  assert.ok(report.includes(`\nAddress: ${origin}/heist/?tavern=no&seed=12\n`), report);
  step('Copy debug info tells the castle’s commit, the heist’s own kept version, and its address');

  await pressInCog('#new-castle');
  await page.waitForFunction(() => !document.querySelector('#this-castle')!.textContent!.endsWith(' 12'), null, limit);
  await made();
  const link = new URL(await page.evaluate(() => document.querySelector<HTMLAnchorElement>('#this-castle')!.href));
  assert.deepEqual([await isHeist(), link.pathname, link.searchParams.has('heist')], [true, '/heist/', false]);
  await page.waitForFunction(() => (window as any).castleChecks.heist.plan, null, limit);
  await page.reload();
  await made();
  assert.equal(await isHeist(), true);
  await page.goto(link.href);
  await page.waitForFunction(() => (window as any).castleChecks?.heist.isOn, null, limit);
  assert.equal(new URL(page.url()).pathname, '/heist/');
  step('New castle, a refresh and the link to a castle all stay in the heist');

  await page.goto(`${origin}/heist/heist.html?seed=3`);
  await page.waitForFunction(() => document.querySelector<HTMLAnchorElement>('#play')?.href.includes('seed=3'), null, limit);
  const play = new URL(await page.evaluate(() => document.querySelector<HTMLAnchorElement>('#play')!.href));
  assert.equal(play.pathname, '/heist/');
  await page.goto(`${origin}/heist/minigames.html`);
  assert.equal(await page.title(), 'Heist: minigames');
  await page.fill('#seed', '3');
  await page.locator('#choose button[type=submit], #choose button:not([type])').first().click();
  await page.waitForFunction(() => (window as any).castleChecks?.minigames.playing, null, limit);
  assert.deepEqual([new URL(page.url()).pathname, await isHeist()], ['/heist/', false]);
  step('its timeline and its minigames lead to its own front page, and a minigame there is played by itself');
  await context.setOffline(false);

  const castleCaches = await keptFor('castle ');
  await page.goto(`${origin}/heist/?tavern=no&seed=12`);
  await made();
  await deploy('heist', 'heist 2');
  await pressInCog('#update');
  await page.waitForFunction(() => document.querySelector('#update')!.textContent === 'Update now', null, limit);
  assert.equal(await buildOf(), 'heist 1');
  await pressInCog('#update');
  await page.waitForFunction(() => document.body?.dataset.build === 'heist 2', null, limit);
  await made();
  assert.equal(await isHeist(), true);
  assert.deepEqual(await keptFor('castle '), castleCaches);
  step('Update now opens the heist’s new version, still the heist, and the castle’s copy is as it was');

  const heistCaches = await keptFor('heist ');
  await deploy('castle', 'castle 2');
  await page.goto(`${origin}/castle/?seed=12&floors=2&paths=1&rooms=1`);
  // Asked anew each time: waitForFunction takes the promise of an async question for a yes.
  const end = Date.now() + limit.timeout;
  while ((await keptFor('castle ')).length < 2 || !await page.evaluate(() => navigator.serviceWorker.getRegistration().then((one) => one?.active?.state === 'activated' && !one.installing))) {
    assert.ok(Date.now() < end, 'the castle’s second version was never kept');
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.deepEqual(await keptFor('heist '), heistCaches);
  await context.setOffline(true);
  await page.goto(`${origin}/castle/?seed=12&floors=2&paths=1&rooms=1`);
  await page.waitForFunction(() => document.body?.dataset.build === 'castle 2', null, limit);
  await page.goto(`${origin}/heist/?free`);
  await atTable();
  assert.equal(await buildOf(), 'heist 2');
  step('and when the castle is updated, the heist’s copy is as it was, and opens with no connection');

  assert.deepEqual(errors, []);
  step('no errors on any page');
} finally {
  await browser.close();
  server.close();
  rmSync(temporary, { recursive: true, force: true });
}
