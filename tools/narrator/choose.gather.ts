// npx vitest run --config tools/narrator/vitest.config.ts choose
// Writes tools/narrator/phrases.json, what Fox is to record, and later.json, seldom.json and rare.json, which of them go in the second, the third and the fourth file, from narrator-lines/ (lines.gather.ts).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { recordingsFor } from '../../src/narrator/pack';
import { everyOwnLine, ownKey } from '../../src/narrator/crew';
import { forTheEar } from '../../src/heist/spoken';
import { choosePhrases, filesOf } from './choose';
import { ALWAYS, ENDINGS, SELDOM, SOON } from './always';

/** Gathered before Ed took the crew's names out of what is said (2026-12-28): who does what is in `always.ts`, in every way it can be said. */
const NAMED = /\b(?:Fox|Mouse|Bat|Dog)\b/;

it('chooses the phrases', () => {
  const castles = readdirSync('narrator-lines').filter((file) => file.endsWith('.json')).sort((a, b) => parseInt(a) - parseInt(b)).map((file) => JSON.parse(readFileSync(`narrator-lines/${file}`, 'utf8')) as string[]).map((lines) => [...new Set(lines.flatMap((line) => [line, forTheEar(line)]).filter((line) => !NAMED.test(line)))]);
  const phrases = choosePhrases(castles, [...ALWAYS, ...ENDINGS], SELDOM);
  writeFileSync('tools/narrator/own.json', `${JSON.stringify(everyOwnLine().map(ownKey), undefined, 1)}\n`);
  writeFileSync('tools/narrator/phrases.json', `${JSON.stringify(phrases, undefined, 1)}\n`);
  const files = filesOf(phrases, castles, SOON, ALWAYS);
  for (const [name, own] of Object.entries(files)) writeFileSync(`tools/narrator/${name}.json`, `${JSON.stringify(own, undefined, 1)}\n`);
  console.log(`${files.later.length} of them in the second file, ${files.seldom.length} in the third and ${files.rare.length} in the fourth`);
  console.log(`${phrases.length} phrases, about ${Math.round(phrases.join('').length / 15 / 60)} minutes, from ${castles.length} castles`);
  // How well phrases chosen from all but the last few castles say those: how many of their lines would go unsaid.
  const last = Math.max(1, Math.floor(castles.length / 5));
  const from = new Set(choosePhrases(castles.slice(0, -last), [...ALWAYS, ...ENDINGS], SELDOM));
  const lines = castles.slice(-last).flat();
  const unsaid = lines.filter((line) => !recordingsFor(line, from));
  console.log(`Of ${lines.length} lines in ${last} castles that were not looked at, ${unsaid.length} would go unsaid:`, unsaid.slice(0, 20));
});
