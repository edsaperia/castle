// npx vitest run --config tools/narrator/vitest.config.ts
// Writes narrator-lines/<seed>.json for LINES_COUNT castles from seed LINES_FIRST, each once.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { linesOfCastle } from './lines';

const [first, count] = [Number(process.env.LINES_FIRST ?? 1), Number(process.env.LINES_COUNT ?? 40)];
mkdirSync('narrator-lines', { recursive: true });
for (let seed = first; seed < first + count; seed++) {
  it.skipIf(existsSync(`narrator-lines/${seed}.json`))(`castle ${seed}`, () => writeFileSync(`narrator-lines/${seed}.json`, JSON.stringify(linesOfCastle(seed))));
}
