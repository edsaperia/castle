// What Fox says as a scene is over, of the heist's own scenes and of the games whose ends `intros.ts` does not ask for: each is
// asked of the scene's own words, with every way that it can go. Those with a count in figures are not here: they are only shown.
import type { MinigameResult } from '../../src/minigames/frame';
import { CREW_NAMES } from '../../src/heist/ask';
import { our } from '../../src/heist/crewNames';
import { LEVER_WORDS } from '../../src/heist/leverScene';
import { barWords, mouseDoorWords } from '../../src/heist/mouseDoor';
import { WAITER_WORDS } from '../../src/heist/waiterScene';
import { resultWords as bonk } from '../../src/minigames/bonk/words';
import { resultWords as brew } from '../../src/minigames/brew/words';
import { resultWords as climb } from '../../src/minigames/climb/words';
import { resultWords as cogs } from '../../src/minigames/cogs/words';
import { resultWords as drop } from '../../src/minigames/drop/words';
import { resultWords as evade } from '../../src/minigames/evade/words';
import { crossbowResultWords } from '../../src/minigames/fit/crossbow/onPage';
import { resultWords as fit } from '../../src/minigames/fit/words';
import { resultWords as glide } from '../../src/minigames/glide/words';
import { resultWords as haul } from '../../src/minigames/haul/words';
import { resultWords as longShot } from '../../src/minigames/longshot/words';
import { resultWords as pipes } from '../../src/minigames/pipes/words';
import { clearedWords } from '../../src/minigames/push/words';
import { resultWords as ram } from '../../src/minigames/ram/words';
import { overVerdict } from '../../src/minigames/roofs/words';
import { resultWords as sluice } from '../../src/minigames/sluice/words';
import { resultWords as snatch } from '../../src/minigames/snatch/words';
import { HIMSELF } from '../../src/minigames/stopped/words';
import { resultWords as sweep } from '../../src/minigames/sweep/words';
import { resultWords as trap } from '../../src/minigames/trap/words';
import { resultWords as tray } from '../../src/minigames/tray/words';
import { resultWords as tug } from '../../src/minigames/tug/words';
import { resultWords as walls } from '../../src/minigames/walls/words';
import { VERDICTS } from '../../src/minigames/wheel/words';

const GRADES = ['well', 'slowly', 'badly'] as const;
/** A game over in every way that its words tell apart: how well, in time or not, and with how many noises, mistakes and clean moves. */
const RESULTS: readonly MinigameResult[] = GRADES.flatMap((grade) => [9, 20].flatMap((seconds) => [0, 1, 4].flatMap((noises) => [0, 1, 2, 5].flatMap((mistakes) => [0, 1, 2, 3, 4].map((clean) => ({ quality: 1, grade, seconds, par: 10, noises, mistakes, clean }))))));
const YES_OR_NO = [false, true] as const;

export function everyLastWord(): string[] {
  const crew = CREW_NAMES.filter((who) => who !== 'fox').map(our);
  const ours = [...crew, 'old fox'];
  const said = [
    // The heist's own scenes.
    ...ours.flatMap((friend) => [mouseDoorWords(friend).off, barWords(friend).off]), barWords(undefined).off, LEVER_WORDS.over, WAITER_WORDS.past,
    ...GRADES.flatMap((grade) => [...ours.map((friend) => clearedWords(grade, friend)), ...YES_OR_NO.map((isOver) => overVerdict({ grade }, isOver))]),
    ...Object.values(VERDICTS), HIMSELF,
    ...[2, 3, 4, 5].flatMap((pieces) => Array.from({ length: pieces + 1 }, (_, loot) => tray(RESULTS[0], { loot, pieces } as never))), tray({ ...RESULTS[0], grade: 'slowly' }, { loot: 3, pieces: 3 } as never),
    ...RESULTS.flatMap((result) => {
      const run = { ...result, taps: 9 } as never;
      return [
        ...YES_OR_NO.flatMap((is) => [fit(result, 4, is), sweep(result, is), evade(result, is), ...YES_OR_NO.flatMap((too) => [climb(result, is, too), longShot(result, is, too)]), ...[undefined, ...CREW_NAMES].map((friend) => bonk(result, is, friend))]),
        crossbowResultWords(result, 4), ...(result.clean ? [brew(result)] : []), ...[cogs, drop, glide, snatch, trap, walls].map((words) => words(result)), ...[haul, pipes, ram, sluice, tug].map((words) => words(result, run)),
      ];
    }),
  ];
  return [...new Set(said)].filter((line) => line && (!/\d/.test(line) || line.startsWith('Brewed')));
}
