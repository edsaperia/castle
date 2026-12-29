// A reporter for `run.ts`: which files failed, and with what, kept in the file that SLOW names.
import { writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import type { Reporter, TestModule } from 'vitest/node';

export interface Failed { readonly file: string; /** What each of its failures is called: `HookTimeoutError`, `AssertionError` and the like. */ readonly errors: readonly string[] }

const named = (errors: readonly { readonly name?: string; readonly message: string }[]) => errors.map(({ name, message }) => (/timed out in \d+ ?ms/.test(message) ? 'time' : name ?? 'Error'));
const errorsIn = (one: TestModule): string[] => [
  ...named(one.errors()), ...[...one.children.allSuites()].flatMap((suite) => named(suite.errors())), ...[...one.children.allTests()].flatMap((test) => named(test.result().errors ?? [])),
];

export default class Slow implements Reporter {
  onTestRunEnd(modules: readonly TestModule[], unhandled: readonly unknown[]) {
    const failed: Failed[] = modules.filter((one) => one.state() === 'failed').map((one) => ({ file: relative(process.cwd(), one.moduleId), errors: errorsIn(one) }));
    writeFileSync(process.env.SLOW!, JSON.stringify([...failed, ...(unhandled.length ? [{ file: '', errors: ['unhandled'] }] : [])]));
  }
}
