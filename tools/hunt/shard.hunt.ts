// One of the hunter's processes: hunts through its share of the castles and writes what it finds, a line for each castle
// (docs/HUNTER.md). `tools/hunt/run.ts` starts these, with HUNT_COUNT, HUNT_FIRST, HUNT_SHARD ("1/4") and HUNT_OUT set.
import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { huntCases } from './castles';
import { CHECKS, huntCastle, type CheckName } from './hunt';

const [own, of] = (process.env.HUNT_SHARD ?? '1/1').split('/').map(Number);
const out = process.env.HUNT_OUT ?? 'hunt-report/shard-1.jsonl';
const only = process.env.HUNT_CHECKS ? (process.env.HUNT_CHECKS.split(',') as CheckName[]) : CHECKS;
const cases = huntCases(Number(process.env.HUNT_COUNT ?? 4), Number(process.env.HUNT_FIRST ?? 1)).filter((_, i) => i % of === own - 1);

it(`hunts through ${cases.length} castles`, () => {
  writeFileSync(out, '');
  for (const { name, recipe, seed } of cases) {
    try {
      appendFileSync(out, `${JSON.stringify(huntCastle(name, recipe, seed, only))}\n`);
    } catch (error) {
      // A castle that cannot be made at all is a find too.
      appendFileSync(out, `${JSON.stringify({ name, recipe, seed, planSeed: seed, seconds: 0, timings: {}, findings: [], errors: { making: (error as Error).stack ?? String(error) } })}\n`);
    }
  }
});
