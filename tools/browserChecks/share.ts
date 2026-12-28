// How the browser checks are shared out over some machines, and which of them can run side by side on one. Plain data.
import type { Check } from './list.ts';

/** So many run side by side on one machine. */
export const LANES = 2;
/** One that runs alone takes the whole machine for its time. */
const weight = ({ minutes, isAlone }: Check) => minutes * (isAlone ? LANES : 1);

/** Part `part` of `parts`, from 1: the longest first, each to the machine with the least to do so far, and so never two long ones on one. */
export function partOf(checks: readonly Check[], part: number, parts: number): Check[] {
  const shares = Array.from({ length: parts }, () => ({ load: 0, own: [] as Check[] }));
  for (const check of [...checks].sort((a, b) => weight(b) - weight(a) || (a.run < b.run ? -1 : 1))) {
    const least = shares.reduce((best, one) => (one.load < best.load ? one : best));
    least.own.push(check);
    least.load += weight(check);
  }
  return shares[part - 1].own;
}

/** The ports that a script names: two that share one can't run side by side. */
export const portsIn = (source: string): string[] => [...new Set(source.match(/\b4[34]\d\d\b/g) ?? [])];

/** The next to begin beside those that run, by their place in `waiting`; -1 if none can yet. */
export function nextOf(waiting: readonly Check[], running: readonly Check[], portsOf: (check: Check) => readonly string[]): number {
  if (running.some(({ isAlone }) => isAlone) || running.length >= LANES) return -1;
  const taken = new Set(running.flatMap(portsOf));
  // Those that run alone come last, when nothing is left to wait for.
  return waiting.findIndex((check, _, all) => (check.isAlone ? running.length === 0 && all.every(({ isAlone }) => isAlone) : portsOf(check).every((port) => !taken.has(port))));
}

export interface Result {
  readonly run: string;
  /** How long each try took, in seconds, and whether it passed. */
  readonly tries: readonly { readonly seconds: number; readonly isPassed: boolean }[];
}
export const isPassed = ({ tries }: Result): boolean => tries.at(-1)?.isPassed ?? false;

/** The run's summary, in Markdown: what failed, what passed only the second time, what never ran, and how long each took. */
export function summaryOf(checks: readonly Check[], results: readonly Result[]): { words: string; isPassed: boolean } {
  const missing = checks.filter(({ run }) => !results.some((one) => one.run === run));
  const failed = results.filter((one) => !isPassed(one));
  const second = results.filter((one) => isPassed(one) && one.tries.length > 1);
  const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
  const list = (title: string, runs: readonly string[]) => (runs.length ? [`### ${title}`, ...runs.map((run) => `- \`${run}\``), ''] : []);
  const all = [...results].sort((a, b) => b.tries[0].seconds - a.tries[0].seconds);
  return {
    isPassed: !missing.length && !failed.length,
    words: [
      `## Browser checks: ${results.length - failed.length} of ${checks.length} passed`, '',
      ...list('Failed, twice', failed.map(({ run }) => run)),
      ...list('Passed only the second time: to be mended, and not forgotten', second.map(({ run }) => run)),
      ...list('Never ran', missing.map(({ run }) => run)),
      '| Check | Took | Again | In the list |', '| --- | --- | --- | --- |',
      ...all.map(({ run, tries: [first, again] }) => `| \`${run}\` | ${time(first.seconds)}${first.isPassed ? '' : ' ✗'} | ${again ? `${time(again.seconds)}${again.isPassed ? '' : ' ✗'}` : ''} | ${checks.find((one) => one.run === run)?.minutes ?? ''} |`),
      '',
    ].join('\n'),
  };
}
