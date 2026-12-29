// Which files of a part's tests are run once more (docs/CHECKS.md). Plain data.
import type { Failed } from './slow.ts';

/**
 * The files to run again by themselves, where all that went wrong in the whole part is that something ran out of its time:
 * some of GitHub's machines are half as quick as others. None at all if anything failed for another reason, or in more files
 * than a slow machine would have, for then it is the code that is slow.
 */
export function toRunAgain(failed: readonly Failed[], most = 4): readonly string[] {
  const isSlow = failed.length > 0 && failed.length <= most && failed.every(({ file, errors }) => file !== '' && errors.length > 0 && errors.every((error) => error === 'time'));
  return isSlow ? failed.map(({ file }) => file) : [];
}
