// What lets a change to the VR page alone go without the game's own checks (tools/tests/onlyVr.ts).
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isOnlyVr, isVr } from '../tools/tests/onlyVr';

describe('a change to the VR page alone', () => {
  it('is known from its files', () => {
    expect(isOnlyVr(['vr.html', 'src/vrPage.ts', 'src/vr/storm.ts', 'test/vrPlan.test.ts', 'docs/MAP.md'])).toBe(true);
    for (const other of ['src/lighting/hall.ts', 'src/vr.ts', 'index.html', 'package.json', '.github/workflows/checks.yml', 'tools/tests/onlyVr.ts']) {
      expect(isOnlyVr(['src/vr/storm.ts', other]), other).toBe(false);
    }
    expect(isOnlyVr([])).toBe(false);
  });
  it('can change nothing else, for nothing else is made with it', () => {
    const others = [...globSync('src/**/*.ts'), ...globSync('*.{html,ts}')].map((file) => file.replaceAll('\\', '/')).filter((file) => !isVr(file));
    expect(others.length).toBeGreaterThan(100);
    expect(others.filter((file) => /['"][^'"\n]*\/(vr\/|vrPage)[^'"\n]*['"]/.test(readFileSync(file, 'utf8')))).toEqual([]);
  });
});
