// Writes whole heists out as they are told, apart from `npm test` (docs/heist/telling.md).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/telling/*.gather.ts'], testTimeout: 0, hookTimeout: 0 },
});
