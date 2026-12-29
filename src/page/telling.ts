// What is told of a heist on the page, besides its way: the words of each of the crew's own, Fox at home of how it went, the
// plan's lines between scenes, somebody caught, and what a minigame is for and came to.
import type { CrewName } from '../heist/ask';
import { isFoxAlone } from '../heist/alone';
import { aloud } from '../heist/spoken';
import { speakerAt } from '../narrator/crew';
import type { HeistPlay } from '../heist/play/heistPlay';
import type { Narrator } from '../narrator/narrator';
import type { Opening } from '../tavern/opening';
import type { MinigamePlay } from '../minigames/play';
import type { Table } from '../tavern/tables';

/** What telling needs of the page. */
export interface TellingTools {
  heistPlay: HeistPlay;
  opening: Pick<Opening, 'stage' | 'hasPlayer'>;
  narrator: Narrator;
  minigames: Pick<MinigamePlay, 'isPlaying' | 'playing'>;
  table: Table;
  /** Whoever is played, as drawn. */
  animal(): CrewName;
  isDayNow(): boolean;
}

export function createTelling({ heistPlay, opening, narrator, minigames, table, animal, isDayNow }: TellingTools) {
  /** When Fox began to say at home how it went, on the page's clock. */
  let toldAtHome: number | undefined;
  /** The minigame that had the player in the picture before: a guard's captive is led off in the same picture that the scene past him ends in. */
  let lastGame: typeof minigames.playing;
  /** Who has had a word of their own as they were first played in this heist, and as they sat down; and how often the table has been sat down at. */
  const greeted = new Set<string>();
  let tables = 0;
  /** What the crew say for themselves (src/narrator/crew.ts) at the table, and as each is first played. */
  function sayTheirOwn() {
    if (!heistPlay.isOn) return;
    const { stage } = opening;
    if (stage === 'table' || stage === 'home') {
      const { clock, plan, taken } = heistPlay;
      // Nobody has a word to say of what never happened.
      if (stage === 'home' && heistPlay.end?.kind === 'blown') return;
      const moment = stage === 'table' ? 'table' : clock.state === 'done' && taken.length ? 'home' : 'nothing';
      // Once Fox has said how it went.
      if (greeted.has(stage) || (stage === 'home' && (toldAtHome === undefined || performance.now() - toldAtHome < 1000 || narrator.voice.isSpeaking))) return;
      // "Mugs off the plan" is to the others: by himself, he begins with the plan.
      if (stage === 'table' && isFoxAlone(table.crew)) return;
      const who = speakerAt(stage === 'home' && plan ? plan.crew : table.crew, moment, tables);
      if (!who || !narrator.own(who, moment)) return;
      greeted.add(stage);
      tables++;
    } else if (heistPlay.clock.state === 'waiting') greeted.clear();
    else if (stage === 'over' && heistPlay.clock.state === 'running' && !heistPlay.isChanging && !minigames.isPlaying) {
      const who = animal();
      // Not as they come out of a cell: "In I go" is of a way in.
      if (heistPlay.capture?.who === who) greeted.add(who);
      if (!greeted.has(who) && narrator.own(who, 'first', isDayNow())) greeted.add(who);
    }
  }

  /** The opening has a line of Fox's said, at home or not. */
  function tellsAtHome(isAtHome: boolean) {
    toldAtHome = isAtHome ? performance.now() : undefined;
  }

  /** What is said of a minigame as it begins and ends. Whether it is one that another of them was needed for, and is over, with whoever's scene it is still to come back to. */
  function ofGame(isInMinigame: boolean): boolean {
    // One line as each minigame begins, but for the opening's climb; and one as it ends, of what came of it (#161: a game
    // that began and ended with no word of how it went), which its page shows the while.
    if (isInMinigame && minigames.playing !== lastGame && heistPlay.isOn && !opening.hasPlayer) {
      // A scene with no first words of its own, such as a key handed over or a lever thrown, is begun with none: "And past them, without a sound" was said there, just after a crash and with nobody to pass (#429).
      const line = minigames.playing?.told ?? minigames.playing?.intro;
      if (line) narrator.begin(heistPlay.tells(line));
    }
    if (!isInMinigame && lastGame?.verdict && heistPlay.isOn && !opening.hasPlayer) narrator.begin(heistPlay.tells(lastGame.verdict));
    const isBack = !isInMinigame && lastGame?.who !== undefined && heistPlay.isOn && !opening.hasPlayer && heistPlay.playing !== undefined && heistPlay.playing !== animal();
    lastGame = isInMinigame ? minigames.playing : undefined;
    return isBack;
  }

  // The lines of the plan between scenes (src/heist/scenes/), which the plan waits for; then the way again.
  addEventListener('heist-says', (event) => {
    const { words, hold } = (event as CustomEvent<{ words: string; hold(seconds: number): void }>).detail;
    // The last of the plan's lines is taken away after Fox has begun to say, at home, how it went.
    if (words || toldAtHome === undefined) narrator.tell(aloud(words), hold);
  });
  // A guard has one of the crew (src/heist/capture.ts).
  addEventListener('heist-capture', (event) => {
    const { who, phase } = (event as CustomEvent<{ who: CrewName; phase: string } | undefined>).detail ?? {};
    if (who && phase === 'led off') narrator.own(who, 'caught', isDayNow());
    if (who && phase === 'freed on the way') narrator.own(who, 'rescued');
  });
  addEventListener('castle opening', ({ detail }: CustomEventInit<string>) => { if (detail === 'table' || detail === 'home') greeted.clear(); });

  return { sayTheirOwn, tellsAtHome, ofGame };
}
