// Gathers what the narrator can say, apart from `npm test` (docs/NARRATOR.md).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/narrator/*.gather.ts'], testTimeout: 0, hookTimeout: 0 },
});
