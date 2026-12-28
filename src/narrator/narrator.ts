// The narrator, on the page: Fox, telling his own plan. Says each line as its turn comes (turns.ts) in his voice (voice.ts), has
// the music and the world's sounds go down under it, and keeps the cog's two switches, for the voice and for the words, on the device.
import type { Store } from '../sounds/soundSwitch';
import type { CrewName } from '../heist/ask';
import { ownLine, quoted, type Moment } from './crew';
import { createTurns, type ToSay } from './turns';
import type { Voice } from './voice';
import './narrator.css';

export interface Telling { readonly voice: boolean; readonly words: boolean }

const KEY = 'castle narrator';
/** The crew's own words are at least so many seconds apart, but for the cry of whoever is caught. */
const OWN_APART = 6;
/** And begin within this, once asked for, in seconds: it takes a moment to open a recording. */
const OWN_BEGINS = 0.5;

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
  /** Says the one line of a minigame as it begins: at once, or after a word of the crew's own that is being said, as when a guard has just taken one of them. */
  begin(line: string): void;
  /** One of the crew says something of their own, in their own voice. Whether they can be heard, though they may hold their tongue: over a scene's own line, or on the heels of the last. */
  own(who: CrewName, moment: Moment, isDay?: boolean): boolean;
  /** Says a line of a scene of its own (the briefing, the plan between scenes) at once, and `hold` hears how many seconds it takes. With none, or an empty one, stops, and the heist's go on. */
  tell(line: string | undefined, hold?: (seconds: number) => void): void;
  /** Says the heist's line again. */
  again(): void;
  readonly voice: Voice;
  /** Whether a scene's own line is being told, and the heist's wait. */
  readonly isTelling: boolean;
}

/** So many letters of a line are read in a second. */
const READ = 15;
/** As much of a line of the story as he has recorded, in whole sentences from its beginning; the rest is only shown. With not even its first, all of it, which he then does not say. */
function saidOf(line: string, voice: Pick<Voice, 'has'>): string {
  if (quoted(line) || voice.has(line)) return line;
  const sentences = line.match(/[^.!?…]+[.!?…]*\s*/g) ?? [];
  for (let k = sentences.length - 1; k > 0; k--) {
    const begins = sentences.slice(0, k).join('').trim();
    if (voice.has(begins)) return begins;
  }
  return line;
}

/** `under` is told as the voice begins and ends, for what plays to go down under it. */
export function createNarrator(store: Store, voice: Voice, under: (isDown: boolean) => void, page: HTMLElement = document.body, now = () => performance.now() / 1000): Narrator {
  const turns = createTurns();
  let telling = readTelling(store);
  /** A scene of its own is being told, line by line, and the heist's lines wait. */
  let isTelling = false;
  let latest: ToSay | undefined;
  /** How often each moment has had a word of the crew's, and when the last was. */
  const said = new Map<Moment, number>();
  let lastOwn = -Infinity;
  /** The word being said is one of theirs, and the way waits for its end, unless it is wrong. */
  let isOwn = false;
  /** A minigame's line, for after that. */
  let first: string | undefined;
  voice.onSpeaking = under;
  let shown: string | undefined;
  /** Words switched off are shown all the same whenever the line cannot be heard: the way is never lost with them. */
  function show(line?: string) {
    const isHeard = telling.voice && voice.canBeHeard && (line === undefined || voice.has(line));
    const next = !telling.voice ? 'full' : !telling.words && isHeard ? 'none' : 'small';
    if (next !== shown) page.dataset.narrated = shown = next;
  }
  show();
  /** Says a line over whatever is being said, and then the way again if it was the way that was cut off. */
  function atOnce(line?: string, more?: { readonly isStory: true }) {
    if (!line || !telling.voice || isTelling || !voice.canBeHeard) return;
    isOwn = false;
    first = undefined;
    const rest = voice.isSpeaking ? latest?.brief ?? latest?.words : undefined;
    voice.say(rest ? `${line} ${rest}` : line, 'now', more);
  }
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
    follow(seconds, toSay) {
      show(toSay?.words);
      latest = toSay;
      if (!telling.voice || isTelling) return void (first = undefined);
      // A line's turn waits for the voice: it is not used up in silence.
      if (!voice.canBeHeard) return;
      if (!voice.isSpeaking && now() - lastOwn > OWN_BEGINS) isOwn = false;
      if (isOwn && !toSay?.isWrong) return;
      if (first) {
        const line = first;
        first = undefined;
        return voice.say(line, 'now', { isStory: true });
      }
      const next = turns.advance(seconds, toSay, voice.isSpeaking);
      if (next) {
        isOwn = false;
        voice.say(next.words, next.when);
      }
    },
    warn: (line) => atOnce(line),
    begin(line) {
      if (isOwn) first = line;
      // It is what the whole minigame is about, so it is as true if the page stalls as the minigame begins.
      else atOnce(line, { isStory: true });
    },
    own(who, moment, isDay) {
      const line = ownLine(who, moment, said.get(moment), isDay);
      if (!telling.voice || !voice.canBeHeard || !voice.has(line)) return false;
      // Only a word in passing, but for a cry.
      if ((isTelling && voice.isSpeaking) || (moment !== 'caught' && now() - lastOwn < OWN_APART)) return true;
      isOwn = true;
      said.set(moment, (said.get(moment) ?? 0) + 1);
      lastOwn = now();
      voice.say(line, 'now', { isStory: true, isUnhurried: moment === 'table' });
      return true;
    },
    tell(line, hold) {
      show(line || undefined);
      isTelling = Boolean(line);
      if (!line) {
        turns.reset();
        voice.hush();
      } else if (telling.voice) {
        const said = saidOf(line, voice);
        if (said !== line && voice.canBeHeard && !voice.unsaid.includes(line)) voice.unsaid.push(line);
        // What is only shown is read once he is quiet.
        const read = (line.length - said.length) / READ;
        voice.say(said, 'now', { ...(hold && { begun: (seconds: number) => hold(seconds + read) }), isStory: true });
      }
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
