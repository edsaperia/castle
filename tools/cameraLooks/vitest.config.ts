// What the camera shows of one who walks and looks about indoors, counted apart from `npm test` (docs/FOX.md).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/cameraLooks/*.check.ts'], testTimeout: 0, hookTimeout: 0, silent: false },
});
