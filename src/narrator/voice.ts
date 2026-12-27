// The narrator's voice: the recordings, through the page's one way out for sound; or, until they have come and for a line
// they do not have, the device's own voice.
import type { Speaker } from '../sounds/speaker';
import { readPack, recordingsFor, type Pack } from './pack';

export interface Voice {
  /** Says a line: `now`, over whatever is being said, or `after` the phrase that is. */
  say(line: string, when: 'now' | 'after'): void;
  /** Stops within a moment. */
  hush(): void;
  readonly isSpeaking: boolean;
  /** Whether a line can be heard at all: sound is let out, and there is one voice or the other. */
  readonly canBeHeard: boolean;
  /** Fetches the recordings, once. */
  prepare(): void;
  /** Called as it begins to speak and as it ends. */
  onSpeaking: ((isSpeaking: boolean) => void) | undefined;
  /** For the checks: how the last line was said. */
  readonly last: { readonly line: string; readonly by: 'recordings' | 'device' } | undefined;
}

export interface VoiceOptions {
  readonly speaker: Speaker;
  /** Fetches the file of recordings. */
  readonly fetchPack: () => Promise<ArrayBuffer>;
  readonly device?: Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>;
}

/** So many recordings are kept open: the directions' commonest few score. */
const KEPT_OPEN = 60;
/** A phrase cut off fades this fast, in seconds, so that it does not click. */
const FADE = 0.03;
/** A line waits so long for the recordings to come, in seconds, before the device's voice says it: two narrators in one scene are worse than a pause. */
const WAITS = 3;

/** The device's British voice, if it has one, or any English one. */
export function deviceVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const speaks = (tongue: string) => voices.find(({ lang }) => lang.replace('_', '-').toLowerCase().startsWith(tongue));
  return speaks('en-gb') ?? speaks('en');
}

export function createVoice({ speaker, fetchPack, device }: VoiceOptions): Voice {
  let pack: Pack | undefined;
  let asked: Promise<void> | undefined;
  const open = new Map<string, Promise<AudioBuffer>>();
  /** What is being said: each phrase's own gain, and when it begins and ends on the mixer's clock. */
  let phrases: { gain: GainNode; source: AudioBufferSourceNode; from: number; until: number }[] = [];
  let ending: ReturnType<typeof setTimeout> | undefined;
  let isSpeaking = false;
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

  /** Lets the phrase being said end, unless it is to stop `now`, and drops the rest; gives when it will be quiet. */
  function clear(audio: AudioContext, isNow: boolean): number {
    const now = audio.currentTime;
    let quiet = now;
    for (const { gain, source, from, until } of phrases) {
      if (until <= now) continue;
      if (from > now) source.stop(0);
      else if (isNow) {
        gain.gain.setTargetAtTime(0, now, FADE / 3);
        source.stop(now + FADE);
        quiet = Math.max(quiet, now + FADE);
      } else quiet = Math.max(quiet, until);
    }
    phrases = phrases.filter(({ from, until }) => from <= now && until > now);
    return quiet;
  }

  function endAt(audio: AudioContext, when: number) {
    clearTimeout(ending);
    ending = setTimeout(() => set(false), Math.max(0, when - audio.currentTime) * 1000);
  }

  async function sayRecorded(audio: AudioContext, line: readonly { key: string; breath: number }[], when: 'now' | 'after') {
    const own = ++turn;
    device?.cancel();
    const buffers = await Promise.all(line.map(({ key }) => bufferOf(audio, key)));
    if (own !== turn) return;
    let at = clear(audio, when === 'now') + 0.02;
    set(true);
    buffers.forEach((buffer, i) => {
      const gain = new GainNode(audio);
      const source = new AudioBufferSourceNode(audio, { buffer });
      source.connect(gain).connect(audio.destination);
      source.start(at);
      phrases.push({ gain, source, from: at, until: at + buffer.duration });
      at += buffer.duration + line[i].breath;
    });
    endAt(audio, at);
  }

  function sayByDevice(line: string) {
    if (!device) return;
    const own = ++turn;
    if (speaker.context) clear(speaker.context, true);
    clearTimeout(ending);
    device.cancel();
    const said = new SpeechSynthesisUtterance(line);
    const chosen = deviceVoice(device.getVoices());
    if (chosen) said.voice = chosen;
    said.lang = chosen?.lang ?? 'en-GB';
    said.onend = said.onerror = () => { if (own === turn) set(false); };
    set(true);
    device.speak(said);
  }

  let last: Voice['last'];
  const voice: Voice = {
    onSpeaking: undefined,
    get isSpeaking() { return isSpeaking; },
    get canBeHeard() { return speaker.context?.state === 'running' && (pack !== undefined || device !== undefined); },
    get last() { return last; },
    prepare() {
      asked ??= fetchPack().then((file) => { pack = readPack(file); }).catch(() => {
        // Tried again at the next line; until then the device's voice speaks.
        asked = undefined;
      });
    },
    say(line, when) {
      this.prepare();
      const audio = speaker.context;
      if (!audio) return;
      const begin = () => {
        const recorded = pack && recordingsFor(line, pack);
        last = { line, by: recorded ? 'recordings' : 'device' };
        if (recorded) void sayRecorded(audio, recorded, when).catch(() => sayByDevice(line));
        else sayByDevice(line);
      };
      if (pack || !asked) return begin();
      const own = ++turn;
      void Promise.race([asked, new Promise((done) => setTimeout(done, WAITS * 1000))]).then(() => { if (own === turn) begin(); });
    },
    hush() {
      turn++;
      device?.cancel();
      if (speaker.context) clear(speaker.context, true);
      phrases = [];
      clearTimeout(ending);
      set(false);
    },
  };
  return voice;
}
