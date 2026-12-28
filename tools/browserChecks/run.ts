// Runs the browser checks of `list.ts`, two side by side, and one that fails once more by itself:
//   npm run browser                       all of them, one after another as they come
//   npm run browser -- --part=2/10        the second of ten parts, as GitHub does
//   npm run browser -- --only=tried       those whose line has that in it
//   npm run browser -- --summary          what the parts found, from their results in browser-checks/
// Each one's words go to browser-checks/, with a picture of every page that was open when it failed (`lastPicture.ts`).
import { spawn } from 'node:child_process';
import { appendFileSync, createWriteStream, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECKS, type Check } from './list.ts';
import { isPassed, nextOf, partOf, portsIn, summaryOf, type Result } from './share.ts';

const KEPT = 'browser-checks';
const asked = Object.fromEntries(process.argv.slice(2).map((one) => one.replace(/^--/, '').split('=')) as [string, string | undefined][]);
const named = (run: string) => run.replace(/[^\w.-]+/g, '-').replace(/-+$/, '');
const scriptOf = ({ run }: Check) => join('test/browser', `${run.split(' ')[0]}.ts`);
const ports = new Map<string, string[]>();
const portsOf = (check: Check) => ports.get(check.run) ?? ports.set(check.run, portsIn(readFileSync(scriptOf(check), 'utf8'))).get(check.run)!;

/** One check, once. It is stopped if it goes on for four times as long as it should, and for six minutes at least. */
function once(check: Check, which: 'first' | 'again'): Promise<Result['tries'][number]> {
  const folder = join(KEPT, `${named(check.run)}-${which}`);
  mkdirSync(folder, { recursive: true });
  const args = check.run.split(' ').slice(1).map((one) => (one === '<pictures>' ? folder : one));
  const began = Date.now();
  return new Promise((done) => {
    const log = createWriteStream(join(folder, 'log.txt'));
    const own = spawn(process.execPath, ['--import', './tools/browserChecks/lastPicture.ts', scriptOf(check), ...args], { env: { ...process.env, KEEP_IN: folder }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    own.stdout.pipe(log, { end: false });
    own.stderr.pipe(log, { end: false });
    const stop = () => { try { process.kill(-own.pid!, 'SIGKILL'); } catch { /* It is over already. */ } };
    const limit = setTimeout(() => { log.write('\nStopped: it went on for too long.\n'); stop(); }, Math.max(6, check.minutes * 4) * 60_000);
    own.on('close', (code) => {
      clearTimeout(limit);
      // Its browser and its server, if it left any.
      stop();
      const seconds = (Date.now() - began) / 1000;
      log.end(() => {
        console.log(`${code === 0 ? 'ok    ' : 'FAILED'} ${check.run}  ${Math.round(seconds)} s${which === 'again' ? ', by itself' : ''}`);
        if (code !== 0) console.log(readFileSync(join(folder, 'log.txt'), 'utf8').split('\n').slice(-40).map((line) => `       ${line.slice(0, 400)}`).join('\n'));
        // And what each page was at, for whoever reads only this.
        if (code !== 0) for (const file of readdirSync(folder).filter((name) => /^page-\d+\.txt$/.test(name))) console.log(readFileSync(join(folder, file), 'utf8').split('\n').slice(0, 60).map((line) => `       ${file}: ${line.slice(0, 300)}`).join('\n'));
        if (code === 0) rmSync(folder, { recursive: true, force: true });
        done({ seconds, isPassed: code === 0 });
      });
    });
  });
}

async function runAll(checks: readonly Check[]): Promise<Result[]> {
  const waiting = [...checks];
  const running = new Map<Check, Promise<void>>();
  const results = new Map<Check, Result['tries'][number][]>();
  while (waiting.length || running.size) {
    for (let i; (i = nextOf(waiting, [...running.keys()], portsOf)) >= 0;) {
      const [check] = waiting.splice(i, 1);
      running.set(check, once(check, 'first').then((result) => { results.set(check, [result]); running.delete(check); }));
    }
    await Promise.race(running.values());
  }
  for (const [check, tries] of results) if (!tries[0].isPassed) tries.push(await once(check, 'again'));
  return checks.map((check) => ({ run: check.run, tries: results.get(check)! }));
}

function tell(words: string) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, words);
  console.log(words);
}

if ('summary' in asked) {
  const results = readdirSync(KEPT, { recursive: true }).map(String).filter((path) => /results-\d+\.json$/.test(path)).flatMap((path) => JSON.parse(readFileSync(join(KEPT, path), 'utf8')) as Result[]);
  const { words, isPassed: areAll } = summaryOf(CHECKS, results);
  tell(words);
  for (const { run, tries } of results) if (tries.length > 1 && isPassed({ run, tries })) console.log(`::warning title=Passed only the second time::${run}`);
  process.exitCode = areAll ? 0 : 1;
} else {
  const [part, parts] = (asked.part ?? '1/1').split('/').map(Number);
  const checks = partOf(CHECKS.filter(({ run }) => run.includes(asked.only ?? '')), part, parts);
  mkdirSync(KEPT, { recursive: true });
  console.log(`${checks.length} checks: ${checks.map(({ run }) => run).join(', ')}`);
  const results = await runAll(checks);
  writeFileSync(join(KEPT, `results-${part}.json`), JSON.stringify(results));
  process.exitCode = results.every(isPassed) ? 0 : 1;
}
