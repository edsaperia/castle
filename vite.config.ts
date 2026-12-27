/// <reference types="vitest/config" />
import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { offlineSite } from './src/offline/offlineSite.ts';
import { frontPage } from './src/site/frontPage.ts';
import { siteNamed } from './src/site/sites.ts';

// Which site is built: the castle, or with SITE=heist the heist (docs/OFFLINE.md, "Two sites from one repository").
const site = siteNamed(process.env.SITE || undefined);

// Every page the site serves: each .html file at the top of the repository is built.
// Found automatically, so a new page needs no edit here and parallel PRs no longer collide on this list.
const pages = readdirSync(import.meta.dirname).filter((file) => file.endsWith('.html') && (site.pages?.includes(file) ?? true)).sort();
// The commit of this repository that it is built from. Built by another repository's workflow, GitHub's own word is that one's.
const commit = process.env.SOURCE_COMMIT || process.env.GITHUB_SHA || 'not deployed';

export default defineConfig({
  // The commit that a build was made from, where GitHub makes it, for reports of what went wrong.
  define: { 'import.meta.env.VITE_COMMIT': JSON.stringify(commit.slice(0, 12)), 'import.meta.env.VITE_SITE': JSON.stringify(JSON.stringify(site)) },
  // GitHub Pages serves the site at /castle/, or at /heist/.
  base: site.base,
  plugins: [frontPage(site), offlineSite(site, commit)],
  // Without this, tests read every stylesheet as empty.
  test: { css: true },
  build: {
    rolldownOptions: { input: pages },
    // Three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 1000,
  },
});
