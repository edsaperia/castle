// The browser checks that a landing needs, as they are shared out over GitHub's machines (tools/browserChecks/).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHECKS, type Check } from '../tools/browserChecks/list';
import { partOf, summaryOf } from '../tools/browserChecks/share';

describe('the browser checks', () => {
  it('are each a script that is there, and once in the list', () => {
    for (const { run } of CHECKS) expect(existsSync(`test/browser/${run.split(' ')[0]}.ts`), run).toBe(true);
    expect(new Set(CHECKS.map(({ run }) => run)).size).toBe(CHECKS.length);
  });
  it('are all in some part, and none in two', () => {
    const parts = Array.from({ length: 16 }, (_, i) => partOf(CHECKS, i + 1, 16));
    expect(parts.flat().map(({ run }) => run).sort()).toEqual(CHECKS.map(({ run }) => run).sort());
  });
  it('are shared out so that no machine has more than 20 minutes of them', () => {
    for (let i = 1; i <= 16; i++) expect(partOf(CHECKS, i, 16).reduce((sum, { minutes }) => sum + minutes, 0)).toBeLessThan(20);
  });
  it('are as many parts as the workflow runs', () => {
    const workflow = readFileSync('.github/workflows/browser.yml', 'utf8');
    const parts = JSON.parse(workflow.match(/part: (\[[\d, ]+\])/)![1]) as number[];
    expect(parts).toEqual(Array.from({ length: Number(workflow.match(/--part=\$\{\{ matrix\.part \}\}\/(\d+)/)![1]) }, (_, i) => i + 1));
  });
});

it('names in its summary what failed, what passed only the second time, and what never ran', () => {
  const checks: Check[] = ['good', 'late', 'bad', 'lost'].map((run) => ({ run, minutes: 1 }));
  const [yes, no] = [{ seconds: 61, isPassed: true }, { seconds: 5, isPassed: false }];
  const { words, isPassed } = summaryOf(checks, [{ run: 'good', tries: [yes] }, { run: 'late', tries: [no, yes] }, { run: 'bad', tries: [no, no] }]);
  expect(isPassed).toBe(false);
  expect(words).toMatch(/2 of 4 passed[^]*Failed, twice\n- `bad`[^]*second time[^\n]*\n- `late`[^]*Never ran\n- `lost`[^]*`good` \| 1:01 \|/);
  expect(summaryOf(checks.slice(0, 2), [{ run: 'good', tries: [yes] }, { run: 'late', tries: [no, yes] }]).isPassed).toBe(true);
});
