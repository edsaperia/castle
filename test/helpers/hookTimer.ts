// For measuring only, and taken out again before this is merged: vitest never says how long a hook takes, so this does.
import { beforeAll as realAll } from '../../node_modules/vitest/dist/index.js';

export * from '../../node_modules/vitest/dist/index.js';
export const beforeAll: typeof realAll = (work, timeout) => {
  const place = /test\/[^:)?]+\.ts(?:\?[^:)]*)?:\d+/.exec(new Error().stack!.split('\n').slice(2).join('\n'))?.[0];
  realAll(async () => {
    const before = performance.now();
    try {
      return await (work as () => unknown)();
    } finally {
      const took = Math.round(performance.now() - before);
      if (took > 1000) process.stdout.write(`HOOK ${took} ms of ${timeout ?? 10_000} ${place}\n`);
    }
  }, timeout);
};
