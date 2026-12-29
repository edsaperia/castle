// The one line that Fox says as each minigame begins, found in the minigames' own files, so that a new one is asked for.
import { readdirSync, readFileSync } from 'node:fs';
import { CREW_NAMES } from '../../src/heist/ask';
import { our } from '../../src/heist/crewNames';
import { INTRO as FOR_THE_CROSSBOW } from '../../src/minigames/fit/crossbow/onPage';
import { INTROS as FOR_THE_RAM } from '../../src/minigames/ram/words';
import { resultWords as afterThePaw } from '../../src/minigames/paw/words';
import { resultWords as afterBalance } from '../../src/minigames/balance/words';
import { resultWords as afterBank } from '../../src/minigames/bank/words';
import { resultWords as afterBarge } from '../../src/minigames/barge/words';
import { resultWords as afterBox } from '../../src/minigames/box/words';
import { resultWords as afterEcho } from '../../src/minigames/echo/words';
import { resultWords as afterPush, shiftsFor } from '../../src/minigames/push/words';
import { resultWords as afterSwing } from '../../src/minigames/swing/words';
import { resultWords as afterTopple } from '../../src/minigames/topple/words';
import type { TargetKind } from '../../src/minigames/shot/measures';
import { resultWords as afterTheShot, whyOf } from '../../src/minigames/shot/words';
import type { MinigameResult } from '../../src/minigames/frame';

const FOLDER = 'src/minigames';

/** The sentences of a line of code, and not the words that choose between them. */
const sentences = (line: string) => [...line.matchAll(/'([A-Z][^']*[.!?])'/g)].map(([, words]) => words);

/** Every file of a minigame, those in its own folders too. */
const filesOf = (name: string) => readdirSync(`${FOLDER}/${name}`, { recursive: true }).map(String).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(`${FOLDER}/${name}/${file}`, 'utf8').split('\n'));

/** What there can be to hit: any of the three, and of lanterns one or two (`SHOT` in the shot's `measures.ts`). */
const MARKS = [[], ['lantern'], ['lantern', 'lantern']].flatMap((lanterns) => [[], ['rope'], ['bell'], ['rope', 'bell']].map((others) => [...lanterns, ...others])).filter(({ length }) => length > 0);

/** Those that are put together as the minigame begins, or are not in its folder's own two files. */
const MADE = [
  ...MARKS.map((kinds) => whyOf({ marks: kinds.map((kind) => ({ kind })) as unknown as Parameters<typeof whyOf>[0]['marks'] })),
  ...Object.values(FOR_THE_RAM).flat(), FOR_THE_CROSSBOW,
];

/** By their names: `INTRO`, `CROWN_INTRO`, `INTRO_FOR_LIFT`. What is told aloud, as `OVER_TOLD`, takes the place of the first words on the page, `OVER_INTRO`. */
const introsOf = (lines: readonly string[]): string[] => {
  const told = lines.flatMap((line) => line.match(/^export const (\w*)TOLD = /)?.slice(1) ?? []);
  return lines.filter((line) => /\b(?:intro|told): |^export const \w*TOLD = /.test(line) || (/^export const \w*INTRO\w* = /.test(line) && !told.some((own) => line.startsWith(`export const ${own}INTRO `)))).flatMap(sentences);
};

export const everyIntro = (): string[] => [...new Set([
  ...MADE, ...CREW_NAMES.filter((who) => who !== 'dachshund').map((who) => shiftsFor(our(who))),
  ...readdirSync(FOLDER, { withFileTypes: true }).filter((one) => one.isDirectory()).flatMap(({ name }) => filesOf(name).flatMap(introsOf)),
])];

const result = (grade: MinigameResult['grade'], mistakes: number, clean: number): MinigameResult => ({ quality: 1, grade, seconds: 9, par: 9, noises: 0, mistakes, clean });
/** The steady paw's, by what it takes. */
export const everyPawEnding = (all: readonly Parameters<typeof afterThePaw>[3][]): string[] => all.flatMap((takes) => [false, true].flatMap((isFree) => [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1]].flatMap(([mistakes, clean, stirs]) => (['well', 'slowly'] as const).map((grade) => afterThePaw(result(grade, mistakes, clean), isFree, stirs, takes)))));

/**
 * The one line that Fox says as a minigame is over, of what came of it (#161), where it is said aloud: the shot's, for each
 * mark hit or not, the steady paw's, and those of the games whose lines were written so after it.
 */
export function everyEnding(): string[] {
  const shot = MARKS.flatMap((own) => {
    const marks = own.map((kind) => ({ kind: kind as TargetKind }));
    // Every way of hitting some of them and missing the rest.
    return Array.from({ length: 2 ** own.length }, (_, hits) => afterTheShot(result('well', 0, 0), marks, own.map((__, i) => (hits & (1 << i) ? 1 : undefined))));
  });
  const paw = everyPawEnding([undefined, 'crown', 'the jail’s keys']);
  const grades = ['well', 'slowly', 'badly'] as const;
  const others = grades.flatMap((grade) => [
    ...[true, false].flatMap((isAcross) => [[0, 1], [0, 0], [1, 0]].map(([mistakes, clean]) => afterBalance(result(grade, mistakes, clean), isAcross))),
    ...[0, 1].flatMap((left) => [[0, 1], [0, 0], [1, 0]].map(([mistakes, clean]) => afterBank(result(grade, mistakes, clean), left))),
    ...[[5, 5, 0], [9, 5, 1], [9, 5, 0]].map(([slides, best, mistakes]) => afterBox(result(grade, mistakes, 0), slides, best)),
    ...[false, true].flatMap((isHelped) => [
      ...[8, 9, 12].map((moves) => afterPush({ ...result(grade, 0, 0), isHelped }, { moves, puzzle: { best: 8 } } as never)),
      ...[2, 5].map((charges) => afterBarge({ ...result(grade, 0, 0), isHelped }, { charges, laid: { best: [1, 2] } } as never)),
      ...[1, 3].map((rams) => afterTopple({ ...result(grade, 0, 0), isHelped }, { rams, most: 4 } as never)),
    ]),
  ]);
  const flown = [[1, 0, 9], [0, 0, 4], [0, 1, 9], [0, 0, 9]].map(([brushes, closes, cries]) => afterEcho({ course: { things: [{ verse: 0 }, { verse: 3 }] }, brushes, closes, cries, style: 0 } as never));
  const swung = [[0, 2], [0, 0], [2, 0]].map(([misses, joined]) => afterSwing({ course: { things: [{}, {}, {}] }, turns: 0, misses, joined, style: 0 } as never));
  return [...new Set([...shot, ...paw, ...others, ...flown, ...swung])];
}
