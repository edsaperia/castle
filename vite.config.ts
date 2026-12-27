/// <reference types="vitest/config" />
import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { offlineSite } from './src/offline/offlineSite.ts';

// Every page the site serves: each .html file at the top of the repository is built.
// Found automatically, so a new page needs no edit here and parallel PRs no longer collide on this list.
const pages = readdirSync(import.meta.dirname).filter((file) => file.endsWith('.html')).sort();

export default defineConfig({
  // The commit that a build was made from, where GitHub makes it, for reports of what went wrong.
  define: { 'import.meta.env.VITE_COMMIT': JSON.stringify((process.env.GITHUB_SHA ?? 'not deployed').slice(0, 12)) },
  // GitHub Pages serves the site at /castle/.
  base: '/castle/',
  plugins: [offlineSite()],
  // Without this, tests read every stylesheet as empty.
  test: { css: true, alias: [{ find: /^vitest$/, replacement: `${import.meta.dirname}/test/helpers/hookTimer.ts` }] },
  build: {
    rolldownOptions: { input: pages },
    // Three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 1000,
  },
});
