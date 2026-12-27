// The things that can fall, checked in many castles, apart from `npm test` (docs/CLATTER.md).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/clatter/*.check.ts'], testTimeout: 0, hookTimeout: 0, maxWorkers: 3 },
});
