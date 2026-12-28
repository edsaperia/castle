// The one line that Fox says as each minigame begins, found in the minigames' own files, so that a new one is asked for.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const FOLDER = 'src/minigames';

export const everyIntro = (): string[] => readdirSync(FOLDER).flatMap((name) => ['onPage.ts', 'words.ts'].map((file) => `${FOLDER}/${name}/${file}`)).filter((path) => existsSync(path))
  .flatMap((path) => readFileSync(path, 'utf8').split('\n').filter((line) => /\bintro: |\bINTRO\w* = /.test(line)))
  // The sentences, and not the words that choose between them.
  .flatMap((line) => [...line.matchAll(/'([A-Z][^']*[.!?])'/g)].map(([, words]) => words));
