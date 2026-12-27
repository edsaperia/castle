// The narrator, on the page: says each line as its turn comes (turns.ts) by one voice or the other (voice.ts), has the music
// and the world's sounds go down under it, and keeps the *Narrator* choice of the cog on the device.
import type { Store } from '../sounds/soundSwitch';
import { createTurns, type ToSay } from './turns';
import type { Voice } from './voice';
import './narrator.css';

/** How the narrator tells: aloud with the words shown, aloud alone, or in words alone. */
export const TELLINGS = ['voice and words', 'voice only', 'words only'] as const;
export type Telling = (typeof TELLINGS)[number];

const KEY = 'castle narrator';

export interface Narrator {
  telling: Telling;
  /** Whether lines are to be said aloud. */
  readonly isAloud: boolean;
  /** Each picture: what there is to say in the heist, if anything. */
  follow(seconds: number, now: ToSay | undefined): void;
  /** Says a line of a scene of its own (the tavern's briefing) at once; with none, stops. */
  tell(line: string | undefined): void;
  /** Says the heist's line again. */
  again(): void;
  readonly voice: Voice;
}

/** `under` is told as the voice begins and ends, for what plays to go down under it. */
export function createNarrator(store: Store, voice: Voice, under: (isDown: boolean) => void, page: HTMLElement = document.body): Narrator {
  const turns = createTurns();
  let telling: Telling = TELLINGS.find((one) => { try { return one === store.getItem(KEY); } catch { return false; } }) ?? 'voice and words';
  /** A scene of its own is being told, line by line, and the heist's lines wait. */
  let isTelling = false;
  voice.onSpeaking = under;
  // Words that are to be heard alone are still shown while nothing can be heard: before the first tap, or with no voice.
  let shown: string | undefined;
  function show() {
    const next = telling === 'words only' ? 'full' : telling === 'voice only' && voice.canBeHeard ? 'none' : 'small';
    if (next !== shown) page.dataset.narrated = shown = next;
  }
  show();
  return {
    voice,
    get telling() { return telling; },
    set telling(next) {
      telling = next;
      try {
        store.setItem(KEY, next);
      } catch { /* It holds for this visit. */ }
      if (next === 'words only') voice.hush();
      else voice.prepare();
      show();
    },
    get isAloud() { return telling !== 'words only'; },
    follow(seconds, now) {
      show();
      if (telling === 'words only' || isTelling) return;
      if (now) voice.prepare();
      // A line's turn waits for a voice: it is not used up in silence.
      if (!voice.canBeHeard) return;
      const said = turns.advance(seconds, now, voice.isSpeaking);
      if (said) voice.say(said.words, said.when);
    },
    tell(line) {
      show();
      isTelling = line !== undefined;
      if (line === undefined) {
        turns.reset();
        voice.hush();
      } else if (telling !== 'words only') voice.say(line, 'now');
    },
    again: () => turns.ask(),
  };
}

/** The choice `#narrator-telling`, in the cog; and a press on the heist's words has them said again. */
export function setUpNarratorControls(area: HTMLElement, narrator: Narrator): void {
  const chooser = area.querySelector<HTMLSelectElement>('#narrator-telling')!;
  chooser.replaceChildren(...TELLINGS.map((one) => new Option(one, one)));
  chooser.value = narrator.telling;
  chooser.addEventListener('change', () => {
    narrator.telling = chooser.value as Telling;
    // The keys walk again.
    chooser.blur();
  });
}
