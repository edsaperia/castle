// Plays music in the browser, a bar at a time: before each bar it asks what the next one is, so a performance can go
// round and round, or give way to another on the bar line. The sounds are made on another thread, and each is handed to
// the browser's own mixer a moment before it is due. The seats, levels and room are those of `mix.ts`.
import { BAND, playerOf } from './band';
import { fromDecibels, MASTER } from './levels';
import { soundKey, type Performance, type Sound } from './perform';
import type { SoundsMade, SoundsWanted } from './soundWorker';
import type { InstrumentName } from './theme';

/** A bar of one of the performances of a programme. */
export interface Bar {
  readonly which: number;
  readonly bar: number;
}

export interface Programme {
  /** Those most likely to be wanted first come first: their sounds are made in this order. */
  readonly performances: readonly Performance[];
  /** What to play after a bar, or at the start; nothing ends it. `ready` says whether a performance's sounds are made. */
  next(last: Bar | undefined, ready: (which: number) => boolean): Bar | undefined;
}

/** One performance, round and round or once. */
export const roundAndRound = (performance: Performance, once = false): Programme => ({
  performances: [performance],
  next: (last) => (last && last.bar + 1 === performance.bars ? (once ? undefined : { which: 0, bar: 0 }) : { which: 0, bar: last ? last.bar + 1 : 0 }),
});

export interface MusicPlayer {
  /** Starts from the top. Call it from a tap: an iPhone lets no sound out before one. */
  play(programme: Programme): void;
  stop(): void;
  /** Brings a player in or takes them out, softly: now, or as the next bar starts. */
  setPart(name: InstrumentName, on: boolean, onTheBar?: boolean): void;
  setVolume(volume: number): void;
  /** The bar being heard, and how far through it (0 to 1); undefined when nothing is heard yet or any more. */
  position(): (Bar & { readonly through: number }) | undefined;
  /** Told when it starts to get ready, is heard, and stops. */
  onChange?: (state: 'getting ready' | 'playing' | 'stopped') => void;
}

/** How long before a bar it is handed over, and how often that is looked at, in seconds. */
const AHEAD = 0.35;
const EVERY = 0.1;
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
  let playing: {
    programme: Programme;
    /** The bars handed over that are not yet over, and the one before. */
    bars: (Bar & { at: number; until: number })[];
    last?: Bar;
    /** When the next bar starts. */
    next?: number;
    /** What still rings, to be hushed if another performance takes over. */
    ringing: { gain: GainNode; until: number }[];
    ending: boolean;
    needed: Set<string>;
    keys: Map<number, string[]>;
  } | undefined;
  const sounds = new Map<string, AudioBuffer>();
  const parts = new Map<InstrumentName, GainNode>();
  const off = new Set<InstrumentName>();
  /** Changes that wait for the bar. */
  const waiting = new Map<InstrumentName, boolean>();

  const player: MusicPlayer = {
    play(programme) {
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
        parts.set(name, gain);
      }
      const wanted = new Map<string, Sound>();
      const first = programme.next(undefined, () => true)?.which ?? 0;
      const [opening, ...others] = [programme.performances[first], ...programme.performances.filter((_, which) => which !== first)];
      for (const { played } of [opening, ...others]) for (const { sound } of played) wanted.set(soundKey(sound), sound);
      for (const key of sounds.keys()) if (!wanted.has(key)) sounds.delete(key);
      playing = {
        programme, bars: [], ringing: [], ending: false,
        needed: new Set(opening.played.filter(({ at }) => at < READY).map(({ sound }) => soundKey(sound))),
        keys: new Map(programme.performances.map(({ played }, which) => [which, [...new Set(played.map(({ sound }) => soundKey(sound)))]])),
      };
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
    setPart(name, on, onTheBar = false) {
      if (onTheBar && playing?.next !== undefined) {
        waiting.set(name, on);
        return;
      }
      waiting.delete(name);
      turn(name, on, context?.currentTime ?? 0);
    },
    setVolume(next) {
      volume = next;
      if (context) master.gain.setTargetAtTime(volume, context.currentTime, 0.03);
    },
    position() {
      if (!context || !playing) return undefined;
      const now = context.currentTime;
      const bar = playing.bars.find(({ at, until }) => now >= at && now < until);
      return bar && { which: bar.which, bar: bar.bar, through: (now - bar.at) / (bar.until - bar.at) };
    },
  };

  function turn(name: InstrumentName, on: boolean, when: number): void {
    if (on) off.delete(name); else off.add(name);
    parts.get(name)?.gain.setTargetAtTime(on ? fromDecibels(playerOf(name).level) * MASTER : 0, when, 0.03);
  }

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
    for (const [name, on] of waiting) if (on) off.delete(name); else off.add(name);
    waiting.clear();
    if (!bus || !context) return;
    // A tenth of a second to nothing, and then it is let go with everything still sounding in it.
    const old = bus;
    old.gain.setTargetAtTime(0, context.currentTime, 0.03);
    for (const gain of parts.values()) gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 400);
    bus = undefined;
  }

  function schedule(): void {
    if (!playing || !context) return;
    const { programme, needed, keys } = playing;
    const now = context.currentTime;
    if (playing.next === undefined) {
      for (const key of needed) if (sounds.has(key)) needed.delete(key);
      if (needed.size || !roomMade || context.state !== 'running') return;
      playing.next = now + 0.15;
      player.onChange?.('playing');
    }
    if (playing.ending) {
      if (now > playing.next + 1.2) player.stop();
      return;
    }
    playing.bars = playing.bars.filter(({ until }) => until > now - 0.5);
    playing.ringing = playing.ringing.filter(({ until }) => until > now);
    while (playing.next < now + AHEAD) {
      // After a pause of the page's: it goes on from here rather than hurrying to catch up.
      const start = Math.max(playing.next, now + 0.03);
      const bar = programme.next(playing.last, (which) => keys.get(which)!.every((key) => sounds.has(key)));
      if (!bar) {
        playing.ending = true;
        return;
      }
      for (const [name, on] of waiting) turn(name, on, start);
      waiting.clear();
      if (playing.last && bar.which !== playing.last.which) {
        for (const { gain } of playing.ringing) gain.gain.setTargetAtTime(0, start, 0.05);
        playing.ringing = [];
      }
      const performance = programme.performances[bar.which];
      const seconds = performance.seconds / performance.bars;
      for (const { instrument, bar: own, at, loud, sound } of performance.played) {
        const buffer = own === bar.bar && sounds.get(soundKey(sound));
        if (!buffer) continue;
        const when = Math.max(now, start + at - bar.bar * seconds);
        const source = new AudioBufferSourceNode(context, { buffer });
        const gain = new GainNode(context, { gain: loud });
        source.connect(gain).connect(parts.get(instrument)!);
        source.start(when);
        playing.ringing.push({ gain, until: when + buffer.duration });
      }
      playing.bars.push({ ...bar, at: start, until: start + seconds });
      playing.last = bar;
      playing.next = start + seconds;
    }
  }
  return player;
}
