// Plays music in the browser, a bar at a time: before each bar it asks what the next one is, so a performance can go
// round and round, or give way to another on the bar line. The sounds are made on another thread, and each is handed to
// the browser's own mixer a moment before it is due. The seats, levels and room are those of `mix.ts`.
import { BAND, playerOf } from './band';
import { fromDecibels, MASTER } from './levels';
import { secondsAt, soundKey, type Performance, type Played, type Sound } from './perform';
import type { RoomWanted, SoundsMade, SoundsWanted } from './soundWorker';
import { createSpeaker, type Speaker, type SpeakerOptions } from '../sounds/speaker';
import { stepsPerBar, type InstrumentName } from './theme';

/** A bar of one of the performances of a programme. */
export interface Bar {
  readonly which: number;
  readonly bar: number;
}

export interface Programme {
  /** Those most likely to be wanted first come first: their sounds are made in this order. */
  readonly performances: readonly Performance[];
  /** Short ones that may be wanted at any moment (`cue`): their sounds are made before the rest. */
  readonly cues?: readonly Performance[];
  /** What to play after a bar, or at the start; nothing ends it. `ready` says whether a performance's sounds are made. */
  next(last: Bar | undefined, ready: (which: number) => boolean): Bar | undefined;
  /** It goes with something on the screen: it begins in time, even if some of its sounds are not made yet. */
  readonly isPressing?: boolean;
}

/** One performance, round and round or once. */
export const roundAndRound = (performance: Performance, once = false): Programme => ({
  performances: [performance],
  next: (last) => (last && last.bar + 1 === performance.bars ? (once ? undefined : { which: 0, bar: 0 }) : { which: 0, bar: last ? last.bar + 1 : 0 }),
});

export type Place = 'here' | 'corner';
/** What a corner does to the sound: nothing above this pitch, so much quieter in decibels, and from one side. */
export const PLACES: Readonly<Record<Place, { readonly top: number; readonly level: number; readonly side: number }>> = {
  here: { top: 20000, level: 0, side: 0 },
  corner: { top: 1900, level: -5, side: -0.45 },
};

export interface MusicPlayer {
  /** Starts from the top. Call it from a tap, or once awake: an iPhone lets no sound out before one. */
  play(programme: Programme): void;
  /** Makes a programme's sounds ahead of its `play`, with no need of a tap. */
  prepare(programme: Programme): void;
  /** Lets sound out from now on. Call it from a tap. */
  wake(): void;
  /** Told when a tap has let sound out. */
  onAwake?: () => void;
  /** Whether a tap has let sound out. */
  readonly isAwake: boolean;
  readonly isPlaying: boolean;
  /**
   * Goes over to another programme at the next bar, without a break: it is asked what follows the bar being played. What
   * it has that is not made yet is left out until it is. `as` says which of its bars the one being played stands for, if
   * the two programmes do not share their list.
   */
  turnTo(programme: Programme, as?: Bar): void;
  /** Plays one of the programme's cues on the next step (an eighth note), or nothing if it is not made yet. `choose` is told how many steps into its performance the bar being played has got. */
  cue(choose: (step: number) => Performance): void;
  stop(): void;
  /** Brings a player in or takes them out, softly: now, or as the next bar starts. */
  setPart(name: InstrumentName, on: boolean, onTheBar?: boolean): void;
  /** `within` is how gradually, as a time constant in seconds. */
  setVolume(volume: number, within?: number): void;
  /** Where the band is: all round the listener, or small and dull in a `corner` of another room; within some seconds. */
  setPlace(place: Place, seconds?: number): void;
  /** The bar being heard, and how far through it (0 to 1); undefined when nothing is heard yet or any more. */
  position(): (Bar & { readonly through: number }) | undefined;
  /** Told when it starts to get ready, is heard, and stops. */
  onChange?: (state: 'getting ready' | 'playing' | 'stopped') => void;
}

/** How often it is looked at whether a bar is due to be handed over, in seconds. */
const EVERY = 0.1;
/**
 * How long before a bar it is handed over, in seconds, between a least and a most. The longer it is, the later a change is
 * heard; the shorter, the sooner a page too busy to look leaves a hole in the music.
 */
const [AHEAD, FURTHEST_AHEAD] = [0.4, 1.6];

/** The next lead, from the one before and how long it is since the last look: at once longer after a stall, and slowly shorter again. */
export const leadAfter = (lead: number, since: number): number => Math.min(FURTHEST_AHEAD, Math.max(AHEAD, since * 1.6, AHEAD + (lead - AHEAD) * 0.995));
/** It begins once the sounds for its first few seconds are made; the rest are made faster than they are played. */
const READY = 6;

/** How long after `play` the first note is, in seconds, if its sounds are made. */
export const BEGINS_AFTER = 0.15;
/** If they are not all made, it begins without them after so long, in seconds: a cue on the screen does not wait. */
const PATIENCE = 0.6;
/** Sounds are made at this rate, whatever the browser's own is, so that they can be made before it is known. */
const RATE = 48000;

export interface PlayerOptions extends SpeakerOptions {
  /** The way out to share with the page's other sounds; its own, if none is given. */
  readonly speaker?: Speaker;
}

export function createMusicPlayer({ onSilent, speaker = createSpeaker({ onSilent }) }: PlayerOptions = {}): MusicPlayer {
  let context: AudioContext | undefined;
  let master: GainNode;
  let toRoom: GainNode;
  let tone: BiquadFilterNode;
  let side: StereoPannerNode;
  let trim: GainNode;
  let worker: Worker | undefined;
  let bus: GainNode | undefined;
  let volume = 1;
  let place: Place = 'here';
  let request = 0;
  let roomMade = false;
  let lead = AHEAD;
  let lastLook = 0;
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
    /** Since when it has been waiting for them. */
    since: number;
    keys: Map<number, string[]>;
  } | undefined;
  const sounds = new Map<string, AudioBuffer>();
  const parts = new Map<InstrumentName, GainNode>();
  const off = new Set<InstrumentName>();
  /** Changes that wait for the bar. */
  const waiting = new Map<InstrumentName, boolean>();

  const firstSounds = ({ played }: Performance): Set<string> => new Set(played.filter(({ at }) => at < READY).map(({ sound: own }) => soundKey(own)));

  /** The other thread, which makes the sounds. */
  function maker(): Worker {
    if (worker) return worker;
    worker = new Worker(new URL('./soundWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<SoundsMade>) => {
      if ('echo' in data) {
        const buffer = new AudioBuffer({ length: data.echo[0].length, numberOfChannels: 2, sampleRate: context!.sampleRate });
        data.echo.forEach((samples, ear) => buffer.copyToChannel(samples, ear));
        toRoom.connect(new ConvolverNode(context!, { buffer, disableNormalization: true })).connect(master);
        roomMade = true;
      } else if ('key' in data) {
        // One from an older request still fits if it is wanted; if not, the next play lets it go.
        const buffer = new AudioBuffer({ length: data.samples.length, numberOfChannels: 1, sampleRate: data.rate });
        buffer.copyToChannel(data.samples, 0);
        sounds.set(data.key, buffer);
      }
    };
    return worker;
  }

  /** Asks for what is not made yet, the most wanted first, and lets go of what is no longer wanted. */
  function order(programme: Programme, first: number): { opening: Performance; keys: Map<number, string[]> } {
    const wanted = new Map<string, Sound>();
    const [opening, ...others] = [programme.performances[first], ...programme.performances.filter((_, which) => which !== first)];
    for (const { played } of [opening, ...programme.cues ?? [], ...others]) for (const { sound } of played) wanted.set(soundKey(sound), sound);
    for (const key of sounds.keys()) if (!wanted.has(key)) sounds.delete(key);
    const message: SoundsWanted = { request: ++request, rate: RATE, sounds: [...wanted].filter(([key]) => !sounds.has(key)).map(([, sound]) => sound) };
    maker().postMessage(message);
    return { opening, keys: new Map(programme.performances.map(({ played }, which) => [which, [...new Set(played.map(({ sound }) => soundKey(sound)))]])) };
  }

  // The browser's mixer, once a tap has opened it.
  speaker.onOpen((audio) => {
    context = audio;
    master = new GainNode(audio, { gain: volume });
    const { top, level, side: pan } = PLACES[place];
    tone = new BiquadFilterNode(audio, { type: 'lowpass', frequency: top, Q: -3 });
    trim = new GainNode(audio, { gain: fromDecibels(level) });
    side = new StereoPannerNode(audio, { pan });
    master.connect(tone).connect(trim).connect(side).connect(audio.destination);
    toRoom = new GainNode(audio);
    const message: RoomWanted = { room: audio.sampleRate };
    maker().postMessage(message);
    player.onAwake?.();
  });

  const player: MusicPlayer = {
    wake() { speaker.wake(); },
    prepare(programme) { order(programme, programme.next(undefined, () => true)?.which ?? 0); },
    get isAwake() { return context !== undefined; },
    get isPlaying() { return playing !== undefined; },
    turnTo(programme, as) {
      if (!playing || !context) return;
      if (as) playing.last = as;
      const { opening, keys } = order(programme, playing.last?.which ?? programme.next(undefined, () => true)?.which ?? 0);
      [playing.programme, playing.keys] = [programme, keys];
      // Not begun yet: it waits for the new one's first seconds instead.
      if (playing.next === undefined) playing.needed = firstSounds(opening);
    },
    cue(choose) {
      if (!context || !playing) return;
      const now = context.currentTime;
      const bar = playing.bars.find(({ at, until }) => now >= at && now < until);
      if (!bar) return;
      const performance = playing.programme.performances[bar.which];
      const perBar = stepsPerBar(performance.theme);
      const from = bar.at - (bar.bar * performance.seconds) / performance.bars;
      // The next step that is far enough off to be handed over in time; swung, as the band plays it.
      let step = bar.bar * perBar;
      while (from + secondsAt(performance.theme, step) < now + 0.03) step++;
      const start = from + secondsAt(performance.theme, step);
      for (const one of choose(step).played) sound(one, start + one.at);
    },
    play(programme) {
      speaker.wake();
      const audio = context!;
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
      const { opening, keys } = order(programme, programme.next(undefined, () => true)?.which ?? 0);
      playing = {
        programme, keys, bars: [], ringing: [], ending: false,
        needed: firstSounds(opening), since: audio.currentTime,
      };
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
    setVolume(next, within = 0.03) {
      volume = next;
      if (context) master.gain.setTargetAtTime(volume, context.currentTime, within);
    },
    setPlace(next, seconds = 0) {
      place = next;
      if (!context) return;
      const [now, { top, level, side: pan }] = [context.currentTime, PLACES[next]];
      for (const [param, value] of [[tone.frequency, top], [trim.gain, fromDecibels(level)], [side.pan, pan]] as const) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(param.value, now);
        // A pitch is heard by its steps, not its size: evenly up the scale.
        if (param === tone.frequency) param.exponentialRampToValueAtTime(value, now + Math.max(0.02, seconds));
        else param.linearRampToValueAtTime(value, now + Math.max(0.02, seconds));
      }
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

  function silence(): void {
    clearInterval(timer);
    lastLook = 0;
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

  /** Hands one sound over to the mixer, if it is made. */
  function sound({ instrument, loud, sound: own }: Played, at: number, ringing?: { gain: GainNode; until: number }[]): void {
    const buffer = sounds.get(soundKey(own));
    if (!buffer || !context) return;
    const when = Math.max(context.currentTime, at);
    const source = new AudioBufferSourceNode(context, { buffer });
    const gain = new GainNode(context, { gain: loud });
    source.connect(gain).connect(parts.get(instrument)!);
    source.start(when);
    ringing?.push({ gain, until: when + buffer.duration });
  }

  function schedule(): void {
    if (!playing || !context) return;
    const { programme, needed, keys } = playing;
    const now = context.currentTime;
    // By the page's own clock, but not over a time when it was hidden.
    const look = performance.now() / 1000;
    if (lastLook) lead = leadAfter(lead, Math.min(2, look - lastLook));
    lastLook = look;
    if (playing.next === undefined) {
      for (const key of needed) if (sounds.has(key)) needed.delete(key);
      if (context.state !== 'running') playing.since = now;
      if (context.state !== 'running' || ((needed.size || !roomMade) && now < playing.since + (programme.isPressing ? PATIENCE : Infinity))) return;
      playing.next = now + BEGINS_AFTER;
      player.onChange?.('playing');
    }
    if (playing.ending) {
      if (now > playing.next + 1.2) player.stop();
      return;
    }
    playing.bars = playing.bars.filter(({ until }) => until > now - 0.5);
    playing.ringing = playing.ringing.filter(({ until }) => until > now);
    while (playing.next < now + lead) {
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
      const own = programme.performances[bar.which];
      const seconds = own.seconds / own.bars;
      for (const one of own.played) {
        if (one.bar === bar.bar) sound(one, start + one.at - bar.bar * seconds, playing.ringing);
      }
      playing.bars.push({ ...bar, at: start, until: start + seconds });
      playing.last = bar;
      playing.next = start + seconds;
    }
  }
  return player;
}
