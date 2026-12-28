import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { build, type Plugin } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBrowser } from './helpers/workerInBrowser';

const temporary = mkdtempSync(join(tmpdir(), 'castle-offline-'));
const first = join(temporary, 'first');
const second = join(temporary, 'second');
const again = join(temporary, 'again');

/** Builds the real site, or one whose castle page differs. */
async function buildSite(outDir: string, changed = false) {
  const change: Plugin = {
    name: 'a-changed-castle-page',
    transform: (code, id) => (id.endsWith('/src/castlePage.ts') ? `${code}\ndocument.body.dataset.version = 'second';` : undefined),
  };
  await build({ logLevel: 'silent', build: { outDir }, plugins: changed ? [change] : [] });
}

const filesIn = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1).replaceAll('\\', '/'))
  .sort();
const siteOf = (folder: string) => JSON.parse(/^const SITE = (.*);$/m.exec(readFileSync(join(folder, 'service-worker.js'), 'utf8'))![1]) as {
  version: string;
  files: Record<string, string>;
  later: Record<string, string>;
};
const text = (folder: string, file: string) => readFileSync(join(folder, file), 'utf8');

// A build in each hook, which each have their own time.
beforeAll(() => buildSite(first));
beforeAll(() => buildSite(second, true));
afterAll(() => rmSync(temporary, { recursive: true, force: true }));

describe('the files kept for offline', () => {
  it('are every file of the build but the service worker, each with its own hash', () => {
    const files = filesIn(first).filter((file) => file !== 'service-worker.js');
    const expected = Object.fromEntries(files.map((file) => [file, createHash('sha256').update(readFileSync(join(first, file))).digest('hex')]));
    expect(files.length).toBeGreaterThan(20);
    const { files: atOnce, later } = siteOf(first);
    expect({ ...atOnce, ...later }).toEqual(expected);
    expect(Object.keys(atOnce).filter((file) => file in later)).toEqual([]);
    // The storybook fox, whom only a script asks for.
    expect(files.filter((file) => /^assets\/fox-.*\.glb$/.test(file))).toHaveLength(1);
  });

  it('are fetched only once wanted if they are a campaign\'s tavern or outfit, and nothing else is', () => {
    const { files, later } = siteOf(first);
    // In the sources: every tavern's six pictures and its shapes, but the corner's, and the outfits. A file too small for one of its own is in the script.
    const sources = [...readdirSync('src/tavern/pictures').filter((name) => name !== 'corner').map((name) => join('src/tavern/pictures', name)), 'src/crew/storybook/outfits'].flatMap((folder) => readdirSync(folder).map((file) => join(folder, file)))
      .filter((file) => !file.endsWith('.json') && readFileSync(file).length >= 4096);
    const hashes = sources.map((file) => createHash('sha256').update(readFileSync(file)).digest('hex'));
    expect(hashes.length).toBeGreaterThan(8);
    expect(Object.values(later).sort()).toEqual(hashes.sort());
    // The corner is there from the first visit, for any castle's heist.
    const corner = createHash('sha256').update(readFileSync('src/tavern/pictures/corner/room-candle.webp')).digest('hex');
    expect(Object.values(files)).toContain(corner);
  });

  it('hold every page of the repository, and everything the pages name', () => {
    const kept = Object.keys(siteOf(first).files);
    const pages = readdirSync('.').filter((file) => file.endsWith('.html'));
    expect(pages).toContain('index.html');
    expect(kept).toEqual(expect.arrayContaining(pages));
    for (const page of pages) {
      const named = [...text(first, page).matchAll(/(?:src|href)="\/castle\/([^"]+)"/g)].map((match) => match[1]);
      expect(named.length, page).toBeGreaterThan(0);
      expect(kept, page).toEqual(expect.arrayContaining(named));
    }
  });
});

describe('the version', () => {
  it('changes when a file changes, and not otherwise', async () => {
    await buildSite(again);
    expect(siteOf(first).version).toMatch(/^[0-9a-f]{12}$/);
    expect(siteOf(second).version).not.toBe(siteOf(first).version);
    expect(siteOf(again)).toEqual(siteOf(first));
  });
});

describe('a phone’s home screen', () => {
  it('gets the castle, full-screen and sideways', () => {
    expect(JSON.parse(text(first, 'manifest.webmanifest'))).toMatchObject({
      name: 'Castle', id: '/castle/', start_url: '/castle/', scope: '/castle/', display: 'fullscreen', orientation: 'landscape',
    });
  });

  it('is told of by every page', () => {
    for (const page of filesIn(first).filter((file) => file.endsWith('.html'))) {
      expect(text(first, page), page).toContain('<link rel="manifest" href="/castle/manifest.webmanifest">');
      expect(text(first, page), page).toContain('<link rel="apple-touch-icon" href="/castle/home-screen-180.png">');
      expect(text(first, page), page).toContain('<meta name="apple-mobile-web-app-capable" content="yes">');
    }
  });

  it.each([180, 192, 512])('has an icon of %i pixels, with a picture on it', (size) => {
    const png = readFileSync(join(first, `home-screen-${size}.png`));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
    // The pixels start after the signature, the 25 bytes of the header chunk, and this chunk's length and name.
    const pixels = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
    expect(pixels.length).toBe(size * (size * 3 + 1));
    const colours = new Set<number>();
    for (let row = 0; row < size; row += 4) {
      for (let column = 0; column < size; column += 4) colours.add(pixels.readUIntBE(row * (size * 3 + 1) + 1 + column * 3, 3));
    }
    expect(colours.size).toBeGreaterThan(20);
  });
});

describe('the service worker', () => {
  const visited = async () => {
    const browser = createBrowser(first);
    const worker = browser.start();
    await worker.install();
    return { browser, worker };
  };

  it('gives every file with no connection, and the castle whatever its seed', async () => {
    const { browser, worker } = await visited();
    browser.network.online = false;
    for (const file of Object.keys(siteOf(first).files)) {
      const answer = await worker.visit(file, 'no-cors');
      expect(Buffer.from(await answer!.arrayBuffer()).equals(readFileSync(join(first, file))), file).toBe(true);
    }
    const castle = await worker.visit('?seed=12&time=dusk');
    expect(castle!.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await castle!.text()).toBe(text(first, 'index.html'));
    // GitHub Pages also serves a page without its ending.
    expect(await (await worker.visit('grid'))!.text()).toBe(text(first, 'grid.html'));
  });

  it('keeps a tavern once it has been seen, and not before, and takes it over into the next version', async () => {
    const { browser, worker } = await visited();
    const [seen, unseen] = Object.keys(siteOf(first).later);
    expect(browser.network.asked).not.toContain(seen);
    expect((await worker.visit(seen, 'no-cors'))!.ok).toBe(true);
    browser.network.online = false;
    const kept = await worker.visit(seen, 'no-cors');
    expect(Buffer.from(await kept!.arrayBuffer()).equals(readFileSync(join(first, seen)))).toBe(true);
    await expect(worker.visit(unseen, 'no-cors')).rejects.toThrow();

    browser.network.online = true;
    browser.network.folder = second;
    browser.network.asked = [];
    const newer = browser.start();
    await newer.install();
    expect(browser.network.asked).not.toContain(unseen);
    browser.stores.delete(`castle ${siteOf(first).version}`);
    browser.network.online = false;
    expect((await newer.visit(seen, 'no-cors'))!.ok).toBe(true);
  });

  it('keeps a tavern that a page had before it was there, when the page asks, and nothing else that is asked for', async () => {
    const { browser, worker } = await visited();
    const [seen, unseen] = Object.keys(siteOf(first).later);
    const keep = (ask: unknown[]) => worker.ask({ keep: ask });
    await keep([`https://example.test/castle/${seen}`, 'https://example.test/castle/elsewhere.png', 'https://elsewhere.test/castle/' + unseen, 7]);
    expect(browser.network.asked).not.toContain('elsewhere.png');
    browser.network.online = false;
    expect((await worker.visit(seen, 'no-cors'))!.ok).toBe(true);
    await expect(worker.visit(unseen, 'no-cors')).rejects.toThrow();
  });

  it('does not keep a tavern\'s file that is not the one of its version, nor one that is missing', async () => {
    const { browser, worker } = await visited();
    const [file, other] = Object.keys(siteOf(first).later);
    browser.network.wrong.set(file, 'something else');
    browser.network.wrong.set(other, undefined);
    expect(await (await worker.visit(file, 'no-cors'))!.text()).toBe('something else');
    expect((await worker.visit(other, 'no-cors'))!.status).toBe(404);
    browser.network.online = false;
    for (const one of [file, other]) await expect(worker.visit(one, 'no-cors')).rejects.toThrow();
  });

  it('says its version to a page that asks', async () => {
    const { worker } = await visited();
    expect(await worker.ask('version')).toBe(siteOf(first).version);
    expect(await worker.ask('something else')).toBeUndefined();
  });

  it('takes a new version, fetching only the files that changed, and gives it at the next visit', async () => {
    const { browser } = await visited();
    browser.network.folder = second;
    browser.network.asked = [];
    const newer = browser.start();
    await newer.install();
    const [before, after] = [siteOf(first).files, siteOf(second).files];
    expect(browser.network.asked.sort()).toEqual(Object.keys(after).filter((file) => after[file] !== before[file]).sort());
    browser.network.online = false;
    expect(await (await newer.visit(''))!.text()).toBe(text(second, 'index.html'));
  });

  it('still gives a page opened before the new version its own files', async () => {
    const { browser } = await visited();
    browser.network.folder = second;
    const newer = browser.start();
    await newer.install();
    const old = Object.keys(siteOf(first).files).find((file) => !(file in siteOf(second).files))!;
    expect(await (await newer.visit(old, 'no-cors'))!.text()).toBe(text(first, old));
  });

  it('keeps no more than two versions, and leaves other sites’ caches alone', async () => {
    const { browser } = await visited();
    browser.stores.set('castle 000000000000', new Map());
    browser.stores.set('another game', new Map());
    browser.network.folder = second;
    await browser.start().install();
    expect([...browser.stores.keys()].sort()).toEqual(['another game', 'castle 000000000000', `castle ${siteOf(second).version}`].sort());
  });

  it.each([['missing', undefined], ['from another version', '<!doctype html>']])('refuses a version with a file %s, and keeps the old one', async (_, body) => {
    const { browser, worker } = await visited();
    browser.network.folder = second;
    browser.network.wrong.set('index.html', body);
    await expect(browser.start().install()).rejects.toThrow('index.html');
    expect([...browser.stores.keys()]).toEqual([`castle ${siteOf(first).version}`]);
    expect(await (await worker.visit(''))!.text()).toBe(text(first, 'index.html'));
  });

  it('goes to the network when its own copies are gone', async () => {
    const { browser, worker } = await visited();
    browser.stores.clear();
    expect(await (await worker.visit(''))!.text()).toBe(text(first, 'index.html'));
  });

  it('removes itself once the site no longer has a service worker', async () => {
    const { browser, worker } = await visited();
    await worker.visit('');
    browser.network.online = false;
    await worker.visit('');
    expect(browser.isRegistered()).toBe(true);
    browser.network.online = true;
    browser.network.wrong.set('service-worker.js', undefined);
    await worker.visit('');
    expect(browser.isRegistered()).toBe(false);
  });

  it('removes itself after three days of failing to take a newer version', async () => {
    const { browser, worker } = await visited();
    browser.network.folder = second;
    await worker.visit('');
    const store = browser.stores.get(`castle ${siteOf(first).version}`)!;
    const note = 'https://example.test/castle/newer-version-seen';
    const day = 24 * 60 * 60 * 1000;
    store.set(note, new Response(String(Date.now() - 2.9 * day)));
    await worker.visit('');
    expect(browser.isRegistered()).toBe(true);
    store.set(note, new Response(String(Date.now() - 3.1 * day)));
    await worker.visit('');
    expect(browser.isRegistered()).toBe(false);
  });

  it('is not misled by a page from a hotel’s network in place of the site', async () => {
    const { browser, worker } = await visited();
    browser.network.wrong.set('service-worker.js', '<!doctype html><title>Sign in to the network</title>');
    await worker.visit('');
    expect([...browser.stores.get(`castle ${siteOf(first).version}`)!.keys()]).not.toContain('https://example.test/castle/newer-version-seen');
    expect(browser.isRegistered()).toBe(true);
  });
});
