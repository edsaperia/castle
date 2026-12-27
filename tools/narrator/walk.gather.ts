// WALK_SEED=12 npx vitest run walk --config tools/narrator/vitest.config.ts
// Writes narrator-lines/walk-<seed>.txt: what Fox says over each beat of that castle's heist, and when.
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { recordingsFor } from '../../src/narrator/pack';
import { walksOf } from './walk';

const seed = Number(process.env.WALK_SEED ?? 1);
it.runIf(process.env.WALK_SEED)(`the walks of castle ${seed}`, () => {
  const walks = walksOf(seed);
  const chosen = new Set(JSON.parse(readFileSync('tools/narrator/phrases.json', 'utf8')) as string[]);
  writeFileSync(`narrator-lines/walk-${seed}.recordings`, JSON.stringify(walks.map((walk) => ({ ...walk, said: walk.said.map((one) => ({ ...one, recordings: recordingsFor(one.words, chosen) })) }))));
  writeFileSync(`narrator-lines/walk-${seed}.txt`, walks.map(({ who, seconds, said }, i) => [`Beat ${i + 1}, the ${who}, ${seconds} s`, ...said.map(({ at, words }) => `${at.toFixed(1).padStart(6)}  ${words}`)].join('\n')).join('\n\n'));
});
