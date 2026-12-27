// One of the hunter's processes: hunts through its share of the castles and writes what it finds, a line for each castle
// (docs/HUNTER.md). `tools/hunt/run.ts` starts these, with HUNT_COUNT, HUNT_FIRST, HUNT_FROM, HUNT_SHARD ("1/4") and HUNT_OUT set.
import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { huntAddress, huntCases } from './castles';
import { CHECKS, huntCastle, type CheckName } from './hunt';

const [own, of] = (process.env.HUNT_SHARD ?? '1/1').split('/').map(Number);
const out = process.env.HUNT_OUT ?? 'hunt-report/shard-1.jsonl';
const only = process.env.HUNT_CHECKS ? (process.env.HUNT_CHECKS.split(',') as CheckName[]) : CHECKS;
/** How many castles of the list have been hunted already: this goes on after them, and adds to what was written. */
const from = Number(process.env.HUNT_FROM ?? 0);
const cases = huntCases(Number(process.env.HUNT_COUNT ?? 4), Number(process.env.HUNT_FIRST ?? 1), from).filter((_, i) => i % of === own - 1);

it(`hunts through ${cases.length} castles`, () => {
  if (from === 0) writeFileSync(out, '');
  for (const one of cases) {
    try {
      appendFileSync(out, `${JSON.stringify(huntCastle(one, only))}\n`);
    } catch (error) {
      // A castle that cannot be made at all is a find too.
      appendFileSync(out, `${JSON.stringify({ name: one.name, recipe: one.recipe, address: huntAddress(one, one.seed), seed: one.seed, planSeed: one.seed, seconds: 0, timings: {}, findings: [], errors: { making: (error as Error).stack ?? String(error) } })}\n`);
    }
  }
});
