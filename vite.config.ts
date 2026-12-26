/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the site at /castle/.
  base: '/castle/',
  build: {
    rolldownOptions: { input: ['index.html', 'architecture.html', 'topology.html', 'sky.html'] },
    // Three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 1000,
  },
});
