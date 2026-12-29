// A part of the tests as GitHub runs it, `node tools/tests/run.ts --shard=2/6`: and where nothing is wrong but that something
// ran out of its time, those files once more, by themselves (docs/CHECKS.md). If they pass then, so does the part, and its
// summary names them, as does a warning on the run: a thing to split and not to forget.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toRunAgain } from './again.ts';
import type { Failed } from './slow.ts';

const SLOW = join(mkdtempSync(join(tmpdir(), 'castle-tests-')), 'failed.json');
const run = (args: readonly string[]) => spawnSync('npm', ['run', 'test:part', '--', ...args, '--reporter=default', '--reporter=./tools/tests/slow.ts'], { stdio: 'inherit', env: { ...process.env, SLOW } }).status === 0;
const isPassed = run(process.argv.slice(2));
if (!isPassed) {
  const again = existsSync(SLOW) ? toRunAgain(JSON.parse(readFileSync(SLOW, 'utf8')) as Failed[]) : [];
  if (!again.length || !run(again)) process.exit(1);
  const words = `Ran out of time on this machine, and passed by themselves: ${again.join(', ')}. Split what they do in one test or hook.`;
  console.log(`::warning::${words}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${words}\n`);
}
