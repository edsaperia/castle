import { expect } from 'vitest';
import { createRng } from '../../src/rng';

/*
 * How fast the machine is just now (#386): GitHub's machines have taken 2.8 s and 5.3 s for the same code, so a limit in
 * milliseconds told of them as much as of us. A fixed piece of work is timed right before and after what is measured, and
 * the time that took is told as it would be on the machine that the limits were set on.
 */

/** What the fixed piece takes that machine, in milliseconds: four cores in the cloud, with nothing else to do. */
const USUAL = 60;

/** Of all that making a castle is: sums on arrays of numbers, maps by name, sorting, and many small objects. Never change it: the limits are set by it. */
function fixedWork(): number {
  const rng = createRng(1);
  const field = new Float32Array(120_000);
  for (let round = 0; round < 6; round++) for (let i = 1; i < field.length; i++) field[i] = Math.sin(field[i - 1] + i * 0.01) * 0.5 + Math.sqrt(i) * 0.001;
  const byName = new Map<string, { x: number; y: number; next: string[] }>();
  for (let i = 0; i < 25_000; i++) byName.set(`cell:${i % 160},${Math.floor(i / 160)}`, { x: rng(), y: field[i], next: [] });
  for (const [name, one] of byName) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const [u, v] = name.slice(5).split(',').map(Number);
    const other = byName.get(`cell:${u + dx},${v + dy}`);
    if (other) one.next.push(`cell:${u + dx},${v + dy}`);
  }
  const sorted = [...byName.values()].map(({ x, y, next }) => ({ far: Math.hypot(x, y) + next.length })).sort((a, b) => a.far - b.far);
  return sorted.reduce((sum, { far }, i) => sum + far * (i % 7), 0);
}

function timeOf(work: () => unknown): number {
  const start = performance.now();
  work();
  return performance.now() - start;
}

let isWarm = false;
/** How many times slower than that machine this one is just now. */
export function slownessNow(): number {
  // The first few times it is compiled as it runs.
  if (!isWarm) for (let i = 0; i < 4; i++) fixedWork();
  isWarm = true;
  return Math.min(timeOf(fixedWork), timeOf(fixedWork)) / USUAL;
}

/** Checks a time that was taken while the machine was so slow. */
export function expectTime(what: string, limit: number, taken: number, slowness: number): void {
  const say = (ms: number) => `${Number(ms.toPrecision(3))} ms`;
  console.info(`${what}: ${say(taken / slowness)} of ${limit} (${say(taken)}, on a machine ${slowness.toFixed(2)} times as slow as the usual one)`);
  expect(taken / slowness, `${what}, in milliseconds as on the usual machine`).toBeLessThan(limit);
}

/** Checks that something is done within so many milliseconds, as that machine has it. For what is done `times` times over, each of them. */
export function expectWithin(what: string, limit: number, work: () => unknown, times = 1): void {
  const before = slownessNow();
  const taken = timeOf(work) / times;
  expectTime(what, limit, taken, (before + slownessNow()) / 2);
}
