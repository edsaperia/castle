// npx vitest run lines --config tools/narrator/vitest.config.ts
// Writes narrator-lines/<seed>.json for LINES_COUNT castles from seed LINES_FIRST where nothing is asked for, and
// narrator-lines/<castle>-<seed>.json for each of the campaign's on three seeds, as its map begins them: each once.
// CASTLE=<castle> gathers that one alone, so that several can go side by side.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CASTLES } from '../../src/campaign/castles';
import { linesOfCastle } from './lines';

const { CASTLE, LINES_FIRST = 1, LINES_COUNT = 12 } = process.env;
mkdirSync('narrator-lines', { recursive: true });
const gather = (name: string, lines: () => string[]) => it.skipIf(existsSync(`narrator-lines/${name}.json`))(`castle ${name}`, () => writeFileSync(`narrator-lines/${name}.json`, JSON.stringify(lines())));

for (const castle of CASTLES) if (!CASTLE || CASTLE === castle.id) for (const seed of [3, 5, 9]) gather(`${castle.id}-${seed}`, () => linesOfCastle(seed, castle));
if (!CASTLE) for (let seed = Number(LINES_FIRST); seed < Number(LINES_FIRST) + Number(LINES_COUNT); seed++) gather(`${seed}`, () => linesOfCastle(seed));
