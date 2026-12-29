// What of a part's tests is run once more on GitHub (tools/tests/): only what ran out of its time, and only where that is all.
import { describe, expect, it } from 'vitest';
import { toRunAgain } from '../tools/tests/again';

describe('the tests that are run once more', () => {
  const slow = (file: string) => ({ file, errors: ['time'] });
  it('are those that ran out of time, where nothing else is wrong', () => {
    expect(toRunAgain([slow('a.test.ts'), { file: 'b.test.ts', errors: ['time', 'time'] }])).toEqual(['a.test.ts', 'b.test.ts']);
  });
  it('are none where anything failed for another reason, in that file or another, or outside any', () => {
    expect(toRunAgain([slow('a.test.ts'), { file: 'b.test.ts', errors: ['AssertionError'] }])).toEqual([]);
    expect(toRunAgain([{ file: 'a.test.ts', errors: ['time', 'AssertionError'] }])).toEqual([]);
    expect(toRunAgain([slow('a.test.ts'), { file: '', errors: ['unhandled'] }])).toEqual([]);
    // A file that could not even be read has said nothing of time.
    expect(toRunAgain([{ file: 'a.test.ts', errors: [] }])).toEqual([]);
  });
  it('are none where many ran out of time, for then it is the code that is slow', () => {
    expect(toRunAgain(Array.from({ length: 5 }, (_, i) => slow(`${i}.test.ts`)))).toEqual([]);
    expect(toRunAgain([])).toEqual([]);
  });
});
