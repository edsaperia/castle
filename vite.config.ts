/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the site at /castle/.
  base: '/castle/',
  build: {
    // Every page the site serves.
    rolldownOptions: { input: ['index.html', 'architecture.html', 'topology.html', 'terrain.html', 'materials.html', 'sky.html', 'floorplan.html'] },
    // Three.js alone is over Vite's default 500 kB warning.
    chunkSizeWarningLimit: 1000,
  },
});
