// The heist's own site: the same code built with SITE=heist, for /heist/ (docs/OFFLINE.md, "Two sites from one repository").
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { build, type Plugin } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHeistMode, markHeist } from '../src/heist/mode';
import { SITES } from '../src/site/sites';
import { createBrowser } from './helpers/workerInBrowser';

const temporary = mkdtempSync(join(tmpdir(), 'heist-site-'));
const [castle, castleNext, heist, heistNext] = ['castle', 'castle-next', 'heist', 'heist-next'].map((name) => join(temporary, name));

async function buildSite(site: string | undefined, outDir: string, changed = false) {
  const change: Plugin = {
    name: 'a-changed-castle-page',
    transform: (code, id) => (id.endsWith('/src/castlePage.ts') ? `${code}\ndocument.body.dataset.version = 'second';` : undefined),
  };
  if (site) process.env.SITE = site;
  process.env.SOURCE_COMMIT = '0123456789abcdef0123456789abcdef01234567';
  try {
    await build({ logLevel: 'silent', build: { outDir }, plugins: changed ? [change] : [] });
  } finally {
    delete process.env.SITE;
    delete process.env.SOURCE_COMMIT;
  }
}
const filesIn = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1).replaceAll('\\', '/'))
  .sort();
/** Where a page's own first script sends an address, before anything else of the page is fetched. */
function goneTo(folder: string, page: string, search: string): string | undefined {
  const html = text(folder, page);
  const script = /<script>([^<]*)<\/script>/.exec(html)!;
  const module = html.indexOf('type="module"');
  if (module >= 0) expect(script.index).toBeLessThan(module);
  let to: string | undefined;
  new Function('location', script[1])({ search, replace: (address: string) => { to = address; } });
  return to;
}
const text = (folder: string, file: string) => readFileSync(join(folder, file), 'utf8');
const versionOf = (folder: string) => /^const SITE = {"version":"(\w+)"/m.exec(text(folder, 'service-worker.js'))![1];

beforeAll(() => buildSite(undefined, castle));
beforeAll(() => buildSite(undefined, castleNext, true));
beforeAll(() => buildSite('heist', heist));
beforeAll(() => buildSite('heist', heistNext, true));
afterAll(() => rmSync(temporary, { recursive: true, force: true }));

describe('the heist’s site', () => {
  it('points to nothing at /castle/, in any of its files', () => {
    const told = filesIn(heist).filter((file) => /\.(html|js|css|json|webmanifest|txt)$/.test(file));
    expect(told.length).toBeGreaterThan(15);
    expect(told.filter((file) => /\/castle\//.test(text(heist, file)))).toEqual([]);
    // What the same look finds in the castle's own.
    expect(filesIn(castle).filter((file) => file.endsWith('.html') && /"\/castle\//.test(text(castle, file)))).toContain('index.html');
  });

  it('has the pages of the heist, and every file they name', () => {
    const files = filesIn(heist);
    expect(files.filter((file) => file.endsWith('.html'))).toEqual(['heist.html', 'index.html', 'map.html', 'minigames.html']);
    for (const page of ['heist.html', 'index.html', 'map.html', 'minigames.html']) {
      const named = [...text(heist, page).matchAll(/(?:src|href)="\/heist\/([^"]+)"/g)].map((match) => match[1]);
      expect(named.length, page).toBeGreaterThan(3);
      expect(files, page).toEqual(expect.arrayContaining(named));
    }
    // A script asks for the crew's models and for its workers.
    for (const what of [/^assets\/fox-.*\.glb$/, /^assets\/worker-.*\.js$/, /^assets\/soundWorker-.*\.js$/]) expect(files.some((file) => what.test(file)), String(what)).toBe(true);
  });

  it('opens on the map from its bare address, before anything else of the page, and from no other', () => {
    expect(['', '?free', '?castle=mousehold', '?seed=12'].map((search) => goneTo(heist, 'index.html', search))).toEqual(['map.html', undefined, undefined, undefined]);
    expect(text(heist, 'map.html')).toContain('<title>Heist: the map</title>');
    // It is there at once: nothing of the castle's comes with it.
    const scripts = [...text(heist, 'map.html').matchAll(/(?:src|href)="\/heist\/(assets\/[^"]+\.js)"/g)].map((match) => text(heist, match[1]).length);
    expect(scripts.reduce((sum, size) => sum + size, 0)).toBeLessThan(60_000);
  });

  it('is called Heist on its pages and on a phone’s home screen, with a picture of its own', () => {
    expect(JSON.parse(text(heist, 'manifest.webmanifest'))).toMatchObject({ name: 'Heist', short_name: 'Heist', id: '/heist/', start_url: '/heist/', scope: '/heist/' });
    expect(text(heist, 'index.html')).toContain('<title>Heist</title>');
    expect(text(heist, 'index.html')).toMatch(/<meta name="description" content="[^"]{20,}">/);
    expect(text(heist, 'index.html')).toContain('<meta name="apple-mobile-web-app-title" content="Heist">');
    expect(text(heist, 'minigames.html')).toContain('<title>Heist: minigames</title>');
    expect(readFileSync(join(heist, 'home-screen-192.png')).equals(readFileSync(join(castle, 'home-screen-192.png')))).toBe(false);
  });

  it('says which of the castle’s commits it is from, on the page and in a file that its deploy reads', () => {
    expect(text(heist, 'commit.txt')).toBe('0123456789abcdef0123456789abcdef01234567\n');
    expect(filesIn(heist).some((file) => file.endsWith('.js') && text(heist, file).includes('0123456789ab'))).toBe(true);
  });

  it('is no other than the two there are', async () => {
    await expect(buildSite('hiest', join(temporary, 'none'))).rejects.toThrow('hiest');
  });
});

describe('the castle’s site', () => {
  it('opens on the map too, and older links are answered as they were', () => {
    expect(['', '?free', '?seed=12', '?heist', '?castle=mousehold&heist='].map((search) => goneTo(castle, 'index.html', search))).toEqual(['map.html', undefined, undefined, undefined, undefined]);
    expect(['', '?seed=12'].map((search) => goneTo(castle, 'castle.html', search))).toEqual(['./?free', './?seed=12']);
    expect(text(castle, 'index.html')).toMatch(/<meta name="description" content="[^"]{20,}">/);
  });

  it('is as it was: its own address, name and pages', () => {
    expect(JSON.parse(text(castle, 'manifest.webmanifest'))).toMatchObject({ name: 'Castle', id: '/castle/', start_url: '/castle/', scope: '/castle/' });
    expect(filesIn(castle).filter((file) => file.endsWith('.html'))).toEqual(readdirSync('.').filter((file) => file.endsWith('.html')).sort());
    expect(text(castle, 'index.html')).toContain('<title>Castle</title>');
    expect(filesIn(castle)).not.toContain('commit.txt');
  });
});

describe('the two sites on one device', () => {
  /** Both kept, in the caches that they share. */
  async function both() {
    const onCastle = createBrowser(castle);
    const onHeist = createBrowser(heist, '/heist/', onCastle.stores);
    const [castleWorker, heistWorker] = [onCastle.start(), onHeist.start()];
    await castleWorker.install();
    await heistWorker.install();
    return { stores: onCastle.stores, onCastle, onHeist, castleWorker, heistWorker };
  }
  it('keep each its own, whichever comes first or is updated, and however often', async () => {
    const { stores, onCastle, onHeist } = await both();
    const kept = () => [...stores.keys()].sort();
    expect(kept()).toEqual([`castle ${versionOf(castle)}`, `heist ${versionOf(heist)}`]);
    for (let i = 0; i < 2; i++) {
      stores.set(`castle 00000000000${i}`, new Map());
      stores.set(`heist 00000000000${i}`, new Map());
    }
    onHeist.network.folder = heistNext;
    await onHeist.start().install();
    // The heist's older ones go but for the last. None of the castle's does.
    expect(kept().filter((name) => name.startsWith('castle '))).toHaveLength(3);
    expect(kept().filter((name) => name.startsWith('heist '))).toHaveLength(2);
    onCastle.network.folder = castleNext;
    await onCastle.start().install();
    expect(kept().filter((name) => name.startsWith('castle '))).toHaveLength(2);
    expect(kept().filter((name) => name.startsWith('heist '))).toHaveLength(2);
  });

  it('answer each with its own pages, with no connection', async () => {
    const { onCastle, onHeist, castleWorker, heistWorker } = await both();
    onCastle.network.online = onHeist.network.online = false;
    expect(await (await castleWorker.visit(''))!.text()).toBe(text(castle, 'index.html'));
    expect(await (await heistWorker.visit(''))!.text()).toBe(text(heist, 'index.html'));
    expect(await (await heistWorker.visit('?seed=12&tavern=no'))!.text()).toBe(text(heist, 'index.html'));
  });

  it('look for what they keep in no cache but their own', async () => {
    const { stores, onHeist, heistWorker, onCastle, castleWorker } = await both();
    // The very address, but in a cache of the other's.
    stores.get(`heist ${versionOf(heist)}`)!.delete('https://example.test/heist/index.html');
    stores.get(`castle ${versionOf(castle)}`)!.set('https://example.test/heist/index.html', new Response('the castle’s'));
    expect(await (await heistWorker.visit(''))!.text()).toBe(text(heist, 'index.html'));
    expect(onHeist.network.asked.at(-1)).toMatch(/^(index\.html|service-worker\.js)$/);
    stores.get(`castle ${versionOf(castle)}`)!.delete('https://example.test/castle/index.html');
    stores.get(`heist ${versionOf(heist)}`)!.set('https://example.test/castle/index.html', new Response('the heist’s'));
    expect(await (await castleWorker.visit(''))!.text()).toBe(text(castle, 'index.html'));
    expect(onCastle.network.online).toBe(true);
  });
});

describe('whether the page is a heist', () => {
  it('is none at the castle’s ?free, however the switch was left, which stays as it was', () => {
    const kept = store('on');
    expect(createHeistMode('', kept, SITES.castle).isOn()).toBe(true);
    const mode = createHeistMode('?free', kept, SITES.castle);
    expect(mode.isOn()).toBe(false);
    expect(kept.all.get('castle heist')).toBe('on');
    mode.set(true);
    expect(mode.isOn()).toBe(true);
    expect(createHeistMode('?free', store(), SITES.heist).isOn()).toBe(true);
  });

  const store = (kept?: string) => {
    const all = new Map(kept ? [['castle heist', kept]] : []);
    return { getItem: (key: string) => all.get(key) ?? null, setItem: (key: string, value: string) => { all.set(key, value); }, all };
  };

  it('is always so at the heist’s own address, whatever was last chosen in the castle, and leaves that alone', () => {
    for (const kept of [undefined, 'off', 'on']) {
      for (const search of ['', '?seed=12', '?tavern=no&seed=3', '?heist']) {
        const own = store(kept);
        const mode = createHeistMode(search, own, SITES.heist);
        expect(mode.isOn(), `${search}, kept ${kept}`).toBe(true);
        mode.set(false);
        expect(mode.isOn()).toBe(true);
        expect(own.all.get('castle heist')).toBe(kept);
      }
    }
  });

  it('is not so for a minigame by itself, as at the castle’s', () => {
    expect(createHeistMode('?minigame=climb&round=2', store(), SITES.heist).isOn()).toBe(false);
    expect(createHeistMode('?minigame=climb&round=2', store(), SITES.castle).isOn()).toBe(false);
  });

  it('is by the address or the switch in the castle’s, as it was', () => {
    expect(createHeistMode('', store(), SITES.castle).isOn()).toBe(false);
    expect(createHeistMode('?heist', store(), SITES.castle).isOn()).toBe(true);
    expect(createHeistMode('', store('on'), SITES.castle).isOn()).toBe(true);
    const own = store();
    createHeistMode('', own, SITES.castle).set(true);
    expect(own.all.get('castle heist')).toBe('on');
  });

  it('is said in a link in the castle’s, and need not be in the heist’s', () => {
    const link = (search: string, isHeist: boolean, site: (typeof SITES)[keyof typeof SITES]) => String(markHeist(new URLSearchParams(search), isHeist, site));
    expect([link('seed=3', true, SITES.castle), link('seed=3&heist=', false, SITES.castle)]).toEqual(['seed=3&heist=', 'seed=3']);
    expect(link('seed=3', true, SITES.heist)).toBe('seed=3');
  });
});

describe('the heist repository’s deploy', () => {
  const workflow = readFileSync('sites/heist/.github/workflows/deploy.yml', 'utf8');
  /** Its first step, run as GitHub would, with a stand-in for the site and for the castle's repository. */
  function look({ main, site, isForced = false }: { main: string; site: string | undefined; isForced?: boolean }) {
    const folder = mkdtempSync(join(temporary, 'look-'));
    const bin = join(folder, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'git'), `#!/bin/sh\necho "${main}\trefs/heads/main"\n`, { mode: 0o755 });
    writeFileSync(join(bin, 'curl'), site === undefined ? '#!/bin/sh\nexit 22\n' : `#!/bin/sh\necho "${site}"\n`, { mode: 0o755 });
    const lines = workflow.split('\n');
    const from = lines.findIndex((line) => line.trim() === 'run: |');
    const depth = lines[from].search(/\S/);
    const to = lines.findIndex((line, i) => i > from && line.trim() !== '' && line.search(/\S/) <= depth);
    const output = join(folder, 'output');
    writeFileSync(output, '');
    execFileSync('bash', ['-e', '-c', lines.slice(from + 1, to).join('\n')], { env: { PATH: `${bin}${delimiter}${process.env.PATH}`, GITHUB_OUTPUT: output, FORCED: String(isForced) }, stdio: 'pipe' });
    return Object.fromEntries(readFileSync(output, 'utf8').trim().split('\n').map((line) => line.split('=')));
  }
  const [older, newer] = ['a'.repeat(40), 'b'.repeat(40)];

  it('goes on only when the castle’s main has moved since, when nothing is there yet, or when it is told to', () => {
    expect(look({ main: newer, site: older })).toEqual({ commit: newer, moved: 'true' });
    expect(look({ main: newer, site: newer })).toEqual({ commit: newer, moved: 'false' });
    expect(look({ main: newer, site: undefined })).toEqual({ commit: newer, moved: 'true' });
    expect(look({ main: newer, site: newer, isForced: true })).toEqual({ commit: newer, moved: 'true' });
    expect(() => look({ main: '', site: older })).toThrow();
  });

  it('is run by hand and by the clock, builds the heist, and never cancels a deploy', () => {
    for (const said of ['workflow_dispatch:', 'schedule:', 'SITE: heist', 'npm run typecheck', 'npm run build', 'cancel-in-progress: false', 'repository: edsaperia/castle']) expect(workflow).toContain(said);
    expect(workflow).not.toMatch(/secrets\.|push:/);
  });
});
