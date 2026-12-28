// `npm run dog-arches -- [castle] [first seed] [last seed]`: finds the seeds of a campaign castle where Dog's work lays,
// and writes them, with those of other castles already found, to src/heist/dogArchesTable.ts.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { DOG_ARCHES } from '../../src/heist/dogArchesTable';
import type { DogArches } from '../../src/heist/dogArches';
import { dogArchesOf } from './find';
import { castleNamed } from '../../src/campaign/castles';

it('finds where Dog works', () => {
  const [castle, first, last] = [process.env.DOG_CASTLE ?? 'goosemere', Number(process.env.DOG_FIRST ?? 1), Number(process.env.DOG_LAST ?? 20)];
  const found: DogArches[] = [];
  for (let seed = first; seed <= last; seed++) {
    const one = dogArchesOf(castle, seed);
    console.log(`${castle} ${seed}: ${one ? `for ${one.work.forWho}, ${one.work.moves} moves, ${one.doorways.length} arches, ${one.work.longer.toFixed(0)} longer round` : 'none'}`);
    // Two seeds may come to the same castle.
    if (one && found.every((other) => other.seed !== one.seed)) found.push({ castle: one.castle, seed: one.seed, doorways: one.doorways });
  }
  // A castle that has been renamed or taken away is dropped; it is found again under its own name.
  const kept = [...DOG_ARCHES.filter((one) => castleNamed(one.castle)?.id === one.castle && (one.castle !== castle || one.seed < first || one.seed > last)), ...found].sort((a, b) => a.castle.localeCompare(b.castle) || a.seed - b.seed);
  writeFileSync('src/heist/dogArchesTable.ts', `// Made by \`npm run dog-arches\` (tools/dogArches/): for each castle and seed in it, the doorways that become arcades so that
// Dog's work lays there (src/heist/dogArches.ts). Don't edit it by hand; make it again after a change to the generator,
// when test/dogArches.test.ts says it is stale.
import type { DogArches } from './dogArches';

export const DOG_ARCHES: readonly DogArches[] = [
${kept.map((one) => `  ${JSON.stringify(one)},`).join('\n')}
];
`);
});
