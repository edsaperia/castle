// Plays a performance in the browser, round and round: its sounds are made on another thread, and each is handed to the
// browser's own mixer a moment before it is due. The seats, levels and room are those of `mix.ts`.
import { BAND } from './band';
import { fromDecibels, MASTER } from './levels';
import { soundKey, type Performance, type Sound } from './perform';
import type { SoundsMade, SoundsWanted } from './soundWorker';
import type { InstrumentName } from './theme';

export interface MusicPlayer {
  /** Starts from the top. Call it from a tap: an iPhone lets no sound out before one. */
  play(performance: Performance, once?: boolean): void;
  stop(): void;
  /** Brings a player in or takes them out, softly. */
  setPart(name: InstrumentName, on: boolean): void;
  setVolume(volume: number): void;
  /** Seconds into the performance, or undefined when nothing is heard yet or any more. */
  position(): number | undefined;
  /** Told when it starts to get ready, is heard, and stops. */
  onChange?: (state: 'getting ready' | 'playing' | 'stopped') => void;
}

/** How far ahead sounds are handed over, and how often that is looked at, in seconds. */
const AHEAD = 0.6;
const EVERY = 0.12;
/** It begins once the sounds for its first few seconds are made; the rest are made faster than they are played. */
const READY = 6;

export function createMusicPlayer(): MusicPlayer {
  let context: AudioContext | undefined;
  let master: GainNode;
  let toRoom: GainNode;
  let worker: Worker;
  let bus: GainNode | undefined;
  let volume = 1;
  let request = 0;
  let roomMade = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let playing: { performance: Performance; once: boolean; began?: number; next: number; round: number; needed: Set<string> } | undefined;
  const sounds = new Map<string, AudioBuffer>();
  const parts = new Map<InstrumentName, { gain: GainNode; on: boolean }>();
  const off = new Set<InstrumentName>();

  const player: MusicPlayer = {
    play(performance, once = false) {
      const audio = open();
      silence();
      bus = new GainNode(audio);
      bus.connect(master);
      const room = new GainNode(audio);
      room.connect(toRoom);
      parts.clear();
      for (const { name, level, seat, room: send } of BAND) {
        const gain = new GainNode(audio, { gain: off.has(name) ? 0 : fromDecibels(level) * MASTER });
        gain.connect(new StereoPannerNode(audio, { pan: seat })).connect(bus);
        gain.connect(new GainNode(audio, { gain: fromDecibels(send) })).connect(room);
        parts.set(name, { gain, on: !off.has(name) });
      }
      const wanted = new Map<string, Sound>();
      for (const { sound } of performance.played) wanted.set(soundKey(sound), sound);
      for (const key of sounds.keys()) if (!wanted.has(key)) sounds.delete(key);
      const needed = new Set(performance.played.filter(({ at }) => at < READY).map(({ sound }) => soundKey(sound)));
      playing = { performance, once, next: 0, round: 0, needed };
      const message: SoundsWanted = { request: ++request, rate: audio.sampleRate, sounds: [...wanted].filter(([key]) => !sounds.has(key)).map(([, sound]) => sound), room: !roomMade };
      worker.postMessage(message);
      timer = setInterval(schedule, EVERY * 1000);
      player.onChange?.('getting ready');
      schedule();
    },
    stop() {
      if (!playing) return;
      silence();
      player.onChange?.('stopped');
    },
    setPart(name, on) {
      if (on) off.delete(name); else off.add(name);
      const part = parts.get(name);
      if (!part || !context) return;
      part.gain.gain.setTargetAtTime(on ? fromDecibels(BAND.find((own) => own.name === name)!.level) * MASTER : 0, context.currentTime, 0.04);
    },
    setVolume(next) {
      volume = next;
      if (context) master.gain.setTargetAtTime(volume, context.currentTime, 0.03);
    },
    position() {
      if (!context || playing?.began === undefined) return undefined;
      const seconds = context.currentTime - playing.began;
      return seconds < 0 ? undefined : seconds % playing.performance.seconds;
    },
  };

  /** The browser's mixer, made at the first tap. */
  function open(): AudioContext {
    if (context) {
      void context.resume();
      return context;
    }
    // Without this an iPhone on silent plays nothing at all.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    const audio = new AudioContext({ latencyHint: 'playback' });
    context = audio;
    void audio.resume();
    master = new GainNode(audio, { gain: volume });
    master.connect(audio.destination);
    toRoom = new GainNode(audio);
    worker = new Worker(new URL('./soundWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<SoundsMade>) => {
      if ('echo' in data) {
        const buffer = new AudioBuffer({ length: data.echo[0].length, numberOfChannels: 2, sampleRate: audio.sampleRate });
        data.echo.forEach((samples, ear) => buffer.copyToChannel(samples, ear));
        toRoom.connect(new ConvolverNode(audio, { buffer, disableNormalization: true })).connect(master);
        roomMade = true;
      } else if ('key' in data) {
        // One from an older request still fits if it is wanted; if not, the next play lets it go.
        const buffer = new AudioBuffer({ length: data.samples.length, numberOfChannels: 1, sampleRate: audio.sampleRate });
        buffer.copyToChannel(data.samples, 0);
        sounds.set(data.key, buffer);
      }
    };
    // The music stops with the page, and goes on from where it was.
    document.addEventListener('visibilitychange', () => void (document.hidden ? audio.suspend() : playing && audio.resume()));
    return audio;
  }

  function silence(): void {
    clearInterval(timer);
    playing = undefined;
    if (!bus || !context) return;
    // A tenth of a second to nothing, and then it is let go with everything still sounding in it.
    const old = bus;
    old.gain.setTargetAtTime(0, context.currentTime, 0.03);
    for (const { gain } of parts.values()) gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 400);
    bus = undefined;
  }

  function schedule(): void {
    if (!playing || !context) return;
    const { performance, once, needed } = playing;
    if (playing.began === undefined) {
      for (const key of needed) if (sounds.has(key)) needed.delete(key);
      if (needed.size || !roomMade || context.state !== 'running') return;
      playing.began = context.currentTime + 0.15;
      player.onChange?.('playing');
    }
    const until = context.currentTime + AHEAD;
    for (;;) {
      if (playing.next === performance.played.length) {
        if (once) {
          if (context.currentTime > playing.began + performance.seconds + 1.2) player.stop();
          return;
        }
        playing.next = 0;
        playing.round++;
      }
      const { instrument, at, loud, sound } = performance.played[playing.next];
      const when = playing.began + playing.round * performance.seconds + at;
      if (when > until) return;
      playing.next++;
      const buffer = sounds.get(soundKey(sound));
      // Too late to be heard in its place, after a pause of the page's: better left out than late.
      if (!buffer || when < context.currentTime - 0.05) continue;
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(new GainNode(context, { gain: loud })).connect(parts.get(instrument)!.gain);
      source.start(Math.max(when, context.currentTime));
    }
  }
  return player;
}
