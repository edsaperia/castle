// Where Dog's work lays in campaign castles, found apart from `npm test` (src/heist/dogArches.ts).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/dogArches/*.check.ts'], testTimeout: 0, hookTimeout: 0 },
});
