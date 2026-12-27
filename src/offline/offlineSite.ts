import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { transformWithOxc, type Plugin } from 'vite';
import { SITES, type Site } from '../site/sites.ts';
import { drawHomeScreenIcon } from './homeScreenIcon.ts';

/** The pages' own background, which is also the colour of the sky while the castle is built. */
const colour = '#cfd6da';
const iconSizes = [180, 192, 512];
const iconName = (size: number) => `home-screen-${size}.png`;
const hashOf = (...parts: (string | Buffer)[]) => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex');
};

/**
 * What is fetched and kept only once it is wanted, by where it is in the sources: the taverns but the one that every castle has,
 * and the crew's outfits but the one in their own files.
 */
const LATER = [/^src\/tavern\/pictures\/(?!corner\/)/, /^src\/crew\/storybook\/outfits\//];

const manifest = (base: string, name: string) => ({
  name,
  short_name: name,
  lang: 'en',
  id: base,
  start_url: base,
  scope: base,
  display: 'fullscreen',
  orientation: 'landscape',
  theme_color: colour,
  background_color: colour,
  icons: [192, 512].flatMap((size) => ['any', 'maskable'].map(
    (purpose) => ({ src: iconName(size), sizes: `${size}x${size}`, type: 'image/png', purpose }))),
});

/**
 * Makes the built site work with no connection and sit on a phone's home screen: every page is given the
 * head it needs, and once everything is written, a service worker is made that knows every file of it.
 * `npm run dev` has none of this. How it works: docs/OFFLINE.md.
 *
 * A site of another name than the castle's is called by it on its pages too, and tells its deploy in `commit.txt` which
 * commit it is from.
 */
export function offlineSite(site: Site = SITES.castle, commit = 'not deployed'): Plugin[] {
  let base = '/';
  let folder = '';
  /** The built names of those. */
  const later = new Set<string>();
  return [
    {
      name: 'offline-site-script',
      apply: 'build',
      transformIndexHtml: {
        // Before Vite reads the pages, so that it builds the script like their own.
        order: 'pre',
        handler: (html, { filename }) => ({
          html: html.replace(/<title>Castle\b/, `<title>${site.name}`),
          tags: [
            { tag: 'script', attrs: { type: 'module', src: '/src/offline/keepOffline.ts' }, injectTo: 'body' },
            ...(site.description && filename.endsWith('/index.html') ? [{ tag: 'meta', attrs: { name: 'description', content: site.description }, injectTo: 'head' as const }] : []),
          ],
        }),
      },
    },
    {
      name: 'offline-site',
      apply: 'build',
      configResolved(config) {
        base = config.base;
        folder = resolve(config.root, config.build.outDir);
      },
      transformIndexHtml: {
        // After Vite has read them, since these files are not in the sources.
        order: 'post',
        handler: () => [
          { tag: 'link', attrs: { rel: 'manifest', href: `${base}manifest.webmanifest` } },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', href: base + iconName(180) } },
          ...Object.entries({
            'theme-color': colour,
            'mobile-web-app-capable': 'yes',
            'apple-mobile-web-app-capable': 'yes',
            'apple-mobile-web-app-title': site.name,
            'apple-mobile-web-app-status-bar-style': 'black-translucent',
          }).map(([name, content]) => ({ tag: 'meta', attrs: { name, content } })),
        ].map((tag) => ({ ...tag, injectTo: 'head' as const })),
      },
      generateBundle(_, bundle) {
        later.clear();
        for (const one of Object.values(bundle)) {
          if (one.type === 'asset' && one.originalFileNames.length && one.originalFileNames.every((name) => LATER.some((where) => where.test(name)))) later.add(one.fileName);
        }
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest(base, site.name)) });
        if (site.isHeist) this.emitFile({ type: 'asset', fileName: 'commit.txt', source: `${commit}\n` });
        for (const size of iconSizes) this.emitFile({ type: 'asset', fileName: iconName(size), source: drawHomeScreenIcon(size, site.isHeist ? 'crown' : 'castle') });
      },
      writeBundle: {
        order: 'post',
        // The folder itself is read, not the list of what was built, so that nothing served can be left out.
        async handler() {
          const all = readdirSync(folder, { recursive: true, withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => join(entry.parentPath, entry.name))
            .map((path) => [relative(folder, path).replaceAll(sep, '/'), hashOf(readFileSync(path))])
            .filter(([file]) => file !== 'service-worker.js')
            .sort(([a], [b]) => (a < b ? -1 : 1));
          const [files, kept] = [false, true].map((isLater) => Object.fromEntries(all.filter(([file]) => later.has(file) === isLater)));
          const source = join(import.meta.dirname, 'serviceWorker.ts');
          const { code } = await transformWithOxc(readFileSync(source, 'utf8'), source, { sourcemap: false });
          const version = hashOf(JSON.stringify([files, kept]), code).slice(0, 12);
          writeFileSync(join(folder, 'service-worker.js'), `const SITE = ${JSON.stringify({ version, cachePrefix: site.cachePrefix, files, later: kept })};\n${code}`);
        },
      },
    },
  ];
}
