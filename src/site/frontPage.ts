// Sends a site's bare address on to the page that it opens on, before anything of `index.html` is fetched. An address that
// says anything, a seed or a castle, is for `index.html` itself. The page's place in the browser's history is taken by the
// other, so that going back from there does not lead here again.
import type { Plugin } from 'vite';
import type { Site } from './sites';

export const frontPage = ({ front }: Pick<Site, 'front'>): Plugin => ({
  name: 'front-page',
  transformIndexHtml: (_, { filename }) => (front && filename.endsWith('/index.html')
    ? [{ tag: 'script', children: `if (!location.search) location.replace(${JSON.stringify(front)});`, injectTo: 'head-prepend' }] : []),
});
