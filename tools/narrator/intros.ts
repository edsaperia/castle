// The one line that Fox says as each minigame begins, found in the minigames' own files, so that a new one is asked for.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { INTRO as FOR_THE_CROSSBOW } from '../../src/minigames/fit/crossbow/onPage';
import { INTROS as FOR_THE_RAM } from '../../src/minigames/ram/words';
import { resultWords as afterThePaw } from '../../src/minigames/paw/words';
import { resultWords as afterTheShot, whyOf } from '../../src/minigames/shot/words';
import type { MinigameResult } from '../../src/minigames/frame';

const FOLDER = 'src/minigames';

const linesOf = (path: string, those: RegExp) => readFileSync(path, 'utf8').split('\n').filter((line) => those.test(line))
  // The sentences, and not the words that choose between them.
  .flatMap((line) => [...line.matchAll(/'([A-Z][^']*[.!?])'/g)].map(([, words]) => words));

/** Those that are put together as the minigame begins, or are not in its folder's own two files. */
const MADE = [
  ...[[], ['lantern'], ['rope'], ['bell'], ['lantern', 'rope'], ['lantern', 'bell'], ['rope', 'bell'], ['lantern', 'rope', 'bell']].map((kinds) => whyOf({ marks: kinds.map((kind) => ({ kind })) as unknown as Parameters<typeof whyOf>[0]['marks'] })),
  ...Object.values(FOR_THE_RAM).flat(), FOR_THE_CROSSBOW,
];

export const everyIntro = (): string[] => [...MADE, ...readdirSync(FOLDER).flatMap((name) => {
  const files = ['onPage.ts', 'words.ts'].map((file) => `${FOLDER}/${name}/${file}`).filter((path) => existsSync(path));
  // What is told aloud takes the place of the first words on the page.
  const told = files.flatMap((path) => linesOf(path, /\btold: |\bTOLD = /));
  return told.length ? told : files.flatMap((path) => linesOf(path, /\bintro: |\bINTRO\w* = /));
})];

/**
 * The one line that Fox says as a minigame is over, of what came of it (#161), where it is said aloud: the shot's, for each
 * mark hit or not, and the steady paw's.
 */
export function everyEnding(): string[] {
  const kinds = [['lantern'], ['rope'], ['bell'], ['lantern', 'rope'], ['lantern', 'bell'], ['rope', 'bell'], ['lantern', 'rope', 'bell']] as const;
  const result = (grade: MinigameResult['grade'], mistakes: number, clean: number): MinigameResult => ({ quality: 1, grade, seconds: 9, par: 9, noises: 0, mistakes, clean });
  const shot = kinds.flatMap((own) => {
    const marks = own.map((kind) => ({ kind }));
    // Every way of hitting some of them and missing the rest.
    return Array.from({ length: 2 ** own.length }, (_, hits) => afterTheShot(result('well', 0, 0), marks, own.map((__, i) => (hits & (1 << i) ? 1 : undefined))));
  });
  const paw = ([undefined, 'crown', 'the jail’s keys'] as const).flatMap((takes) => [false, true].flatMap((isFree) => [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1]].flatMap(([mistakes, clean, stirs]) => (['well', 'slowly'] as const).map((grade) => afterThePaw(result(grade, mistakes, clean), isFree, stirs, takes)))));
  return [...new Set([...shot, ...paw])];
}
