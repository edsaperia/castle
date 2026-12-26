// The fault hunter runs as tests of its own, apart from `npm test` (docs/HUNTER.md).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/hunt/*.hunt.ts'], testTimeout: 0, hookTimeout: 0 },
});
