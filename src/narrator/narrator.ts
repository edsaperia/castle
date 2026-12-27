// The narrator, on the page: Fox, telling his own plan. Says each line as its turn comes (turns.ts) in his voice (voice.ts), has
// the music and the world's sounds go down under it, and keeps the cog's two switches, for the voice and for the words, on the device.
import type { Store } from '../sounds/soundSwitch';
import { createTurns, type ToSay } from './turns';
import type { Voice } from './voice';
import './narrator.css';

export interface Telling { readonly voice: boolean; readonly words: boolean }

const KEY = 'castle narrator';

/** Whatever is kept gives switches that work: both are on at first. */
export function readTelling(store: Store): Telling {
  let kept: { voice?: unknown; words?: unknown } = {};
  try {
    kept = Object(JSON.parse(store.getItem(KEY) ?? '{}'));
  } catch { /* A private window may keep nothing, and what is kept may be anything. */ }
  return { voice: kept.voice !== false, words: kept.words !== false };
}

export interface Narrator {
  readonly telling: Telling;
  set(change: Partial<Telling>): void;
  /** Each picture: what there is to say in the heist, if anything. */
  follow(seconds: number, now: ToSay | undefined): void;
  /** Says a warning at once. If it cuts off the heist's line, that is said again after it, briefly. */
  warn(line: string): void;
  /** Says a line of a scene of its own (the briefing, the plan between scenes) at once, and `hold` hears how many seconds it takes. With none, or an empty one, stops, and the heist's go on. */
  tell(line: string | undefined, hold?: (seconds: number) => void): void;
  /** Says the heist's line again. */
  again(): void;
  readonly voice: Voice;
  /** Whether a scene's own line is being told, and the heist's wait. */
  readonly isTelling: boolean;
}

/** `under` is told as the voice begins and ends, for what plays to go down under it. */
export function createNarrator(store: Store, voice: Voice, under: (isDown: boolean) => void, page: HTMLElement = document.body): Narrator {
  const turns = createTurns();
  let telling = readTelling(store);
  /** A scene of its own is being told, line by line, and the heist's lines wait. */
  let isTelling = false;
  let latest: ToSay | undefined;
  voice.onSpeaking = under;
  let shown: string | undefined;
  /** Words switched off are shown all the same whenever the line cannot be heard: the way is never lost with them. */
  function show(line?: string) {
    const isHeard = telling.voice && voice.canBeHeard && (line === undefined || voice.has(line));
    const next = !telling.voice ? 'full' : !telling.words && isHeard ? 'none' : 'small';
    if (next !== shown) page.dataset.narrated = shown = next;
  }
  show();
  return {
    voice,
    get isTelling() { return isTelling; },
    get telling() { return telling; },
    set(change) {
      telling = { ...telling, ...change };
      try {
        store.setItem(KEY, JSON.stringify(telling));
      } catch { /* It holds for this visit. */ }
      if (!telling.voice) voice.hush();
      show();
    },
    follow(seconds, now) {
      show(now?.words);
      latest = now;
      if (!telling.voice || isTelling) return;
      // A line's turn waits for the voice: it is not used up in silence.
      if (!voice.canBeHeard) return;
      const said = turns.advance(seconds, now, voice.isSpeaking);
      if (said) voice.say(said.words, said.when);
    },
    warn(line) {
      if (!line || !telling.voice || isTelling || !voice.canBeHeard) return;
      const rest = voice.isSpeaking ? latest?.brief ?? latest?.words : undefined;
      voice.say(rest ? `${line} ${rest}` : line, 'now');
    },
    tell(line, hold) {
      show(line || undefined);
      isTelling = Boolean(line);
      if (!line) {
        turns.reset();
        voice.hush();
      } else if (telling.voice) voice.say(line, 'now', { ...(hold && { begun: hold }), isStory: true });
    },
    again: () => turns.ask(),
  };
}

/** The switches `#narrator-voice` and `#narrator-words`, in the cog. */
export function setUpNarratorControls(area: HTMLElement, narrator: Narrator): void {
  for (const one of ['voice', 'words'] as const) {
    const tick = area.querySelector<HTMLInputElement>(`#narrator-${one}`)!;
    tick.checked = narrator.telling[one];
    tick.addEventListener('change', () => {
      narrator.set({ [one]: tick.checked });
      // The keys walk again.
      tick.blur();
    });
  }
}
