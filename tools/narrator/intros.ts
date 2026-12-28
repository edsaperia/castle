// The one line that Fox says as each minigame begins, found in the minigames' own files, so that a new one is asked for.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const FOLDER = 'src/minigames';

const linesOf = (path: string, those: RegExp) => readFileSync(path, 'utf8').split('\n').filter((line) => those.test(line))
  // The sentences, and not the words that choose between them.
  .flatMap((line) => [...line.matchAll(/'([A-Z][^']*[.!?])'/g)].map(([, words]) => words));

export const everyIntro = (): string[] => readdirSync(FOLDER).flatMap((name) => {
  const files = ['onPage.ts', 'words.ts'].map((file) => `${FOLDER}/${name}/${file}`).filter((path) => existsSync(path));
  // What is told aloud takes the place of the first words on the page.
  const told = files.flatMap((path) => linesOf(path, /\btold: |\bTOLD = /));
  return told.length ? told : files.flatMap((path) => linesOf(path, /\bintro: |\bINTRO\w* = /));
});
