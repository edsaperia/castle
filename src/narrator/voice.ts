// Fox's voice: his recordings, through the page's one way out for sound. No other voice stands in for his: a line he has no
// recording for is not said, and one that comes late is dropped, for a late direction is worse than none.
import type { Speaker } from '../sounds/speaker';
import { joinPacks, readPack, recordingsFor, type Pack } from './pack';

export interface Voice {
  /**
   * Says a line: `now`, over whatever is being said; or `after` the word or two that end the phrase, if that is soon.
   * `begun` is told how many seconds it takes, as it begins; nothing is, if it is not said. A direction that comes late is
   * dropped; a line of a scene, `isStory`, is given longer, for it is as true a little later; and one `isUnhurried`, as
   * they sit at the table, longer still, for the page may stand still for seconds as the first tap lets sound out.
   */
  say(line: string, when: 'now' | 'after', more?: { readonly begun?: (seconds: number) => void; readonly isStory?: boolean; readonly isUnhurried?: boolean }): void;
  /** Stops within a moment. */
  hush(): void;
  readonly isSpeaking: boolean;
  /** Whether a line can be heard: sound is let out, and the recordings have come. */
  readonly canBeHeard: boolean;
  /** Whether a line has all its recordings. */
  has(line: string): boolean;
  /** Fetches the recordings, once: what has come can be said while the rest is on its way. */
  prepare(): void;
  /** Called as it begins to speak and as it ends. */
  onSpeaking: ((isSpeaking: boolean) => void) | undefined;
  /** For the checks: the last line said, and those there was no recording for. */
  readonly last: string | undefined;
  readonly unsaid: string[];
}

export interface VoiceOptions {
  readonly speaker: Speaker;
  /** Each fetches a file of recordings: what every heist needs first, and then the others in turn. */
  readonly fetchPacks: readonly (() => Promise<ArrayBuffer>)[];
}

/** So many recordings are kept open: the directions' commonest few score. */
const KEPT_OPEN = 60;
/** A phrase cut off fades this fast, in seconds, so that it does not click. */
const FADE = 0.04;
/** The phrase being said is let end, if that is within so many seconds; else the new line cuts it off. */
const SOON = 0.5;
/** A line that is not begun within so many seconds, while its recordings are opened, is dropped: a direction, a line of a scene, and a word at the table. */
const LATE = { direction: 1, story: 4, table: 20 } as const;

export function createVoice({ speaker, fetchPacks }: VoiceOptions): Voice {
  let pack: Pack | undefined;
  /** How many of the files have come. */
  let come = 0;
  let asked: Promise<void> | undefined;
  const open = new Map<string, Promise<AudioBuffer>>();
  /** What is being said: each phrase's own gain, and when it begins and ends on the mixer's clock. */
  let phrases: { gain: GainNode; source: AudioBufferSourceNode; from: number; until: number }[] = [];
  let ending: ReturnType<typeof setTimeout> | undefined;
  let isSpeaking = false;
  let last: string | undefined;
  const unsaid: string[] = [];
  /** Counts the lines, so that one overtaken while it was being opened is not said. */
  let turn = 0;

  function set(next: boolean) {
    if (next === isSpeaking) return;
    isSpeaking = next;
    voice.onSpeaking?.(next);
  }

  function bufferOf(audio: AudioContext, key: string): Promise<AudioBuffer> {
    const found = open.get(key) ?? audio.decodeAudioData(pack!.recording(key)!);
    // The last used is the last to go.
    open.delete(key);
    open.set(key, found);
    if (open.size > KEPT_OPEN) open.delete(open.keys().next().value!);
    return found;
  }

  /** Ends what is being said, at once or with its phrase, and drops the rest; gives when it will be quiet. */
  function clear(audio: AudioContext, isNow: boolean): number {
    const now = audio.currentTime;
    let quiet = now;
    for (const { gain, source, from, until } of phrases) {
      if (until <= now) continue;
      if (from > now) source.stop(0);
      else if (isNow || until > now + SOON) {
        gain.gain.setTargetAtTime(0, now, FADE / 3);
        source.stop(now + FADE);
        quiet = Math.max(quiet, now + FADE);
      } else quiet = Math.max(quiet, until);
    }
    phrases = phrases.filter(({ from, until }) => from <= now && until > now);
    return quiet;
  }

  const voice: Voice = {
    onSpeaking: undefined,
    get isSpeaking() { return isSpeaking; },
    get canBeHeard() { return pack !== undefined && speaker.context?.state === 'running'; },
    get last() { return last; },
    unsaid,
    has: (line) => pack !== undefined && recordingsFor(line, pack) !== undefined,
    prepare() {
      // Asked for again at the next line, if it did not come.
      asked ??= (async () => {
        // One after the other, so that the second does not slow down the first.
        for (; come < fetchPacks.length; come++) {
          const next = readPack(await fetchPacks[come]());
          pack = pack ? joinPacks(pack, next) : next;
        }
      })().catch(() => { asked = undefined; });
    },
    say(line, when, { begun, isStory = false, isUnhurried = false } = {}) {
      const audio = speaker.context;
      const recorded = pack && recordingsFor(line, pack);
      if (!audio || !recorded) {
        // Before the first tap nothing can be heard: that is not for want of a recording.
        if (pack && !recorded && !unsaid.includes(line)) unsaid.push(line);
        // Whatever was being said is of a moment that is over.
        return this.hush();
      }
      const own = ++turn;
      const since = audio.currentTime;
      void Promise.all(recorded.map(({ key }) => bufferOf(audio, key))).then((buffers) => {
        if (own !== turn || audio.currentTime - since > (isUnhurried ? LATE.table : isStory ? LATE.story : LATE.direction)) return;
        const start = clear(audio, when === 'now') + 0.02;
        last = line;
        let at = start;
        buffers.forEach((buffer, i) => {
          const gain = new GainNode(audio);
          const source = new AudioBufferSourceNode(audio, { buffer });
          source.connect(gain).connect(audio.destination);
          source.start(at);
          phrases.push({ gain, source, from: at, until: at + buffer.duration });
          at += buffer.duration + recorded[i].breath;
        });
        set(true);
        clearTimeout(ending);
        ending = setTimeout(() => set(false), (at - audio.currentTime) * 1000);
        begun?.(at - audio.currentTime);
      }, () => { /* A recording that will not open is not said. */ });
    },
    hush() {
      turn++;
      if (speaker.context) clear(speaker.context, true);
      phrases = [];
      clearTimeout(ending);
      set(false);
    },
  };
  return voice;
}
