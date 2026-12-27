// The sounds of the world, played where they are: the player's own from `ears.ts`, bolts where they strike, fires and
// torches near by, the wind and the birds. The castle calls `open` for each castle and `advance` each picture. It has its
// own switch and volume, *Sounds*, and nothing is made while that is off.
import { createRng } from '../rng';
import type { SkySettings } from '../sky/settings';
import { EFFECT_RATE, LOOPS, type EffectName, type LoopName } from './effects';
import { createEars, type Heard, type HeardAt, type Moment } from './ears';
import { createBirds, windLoudness } from './nature';
import { assign, isThroughWall, nearest, placed, type Listener, type Source, type Spot } from './places';
import { readSound, saveSound, type SoundSettings, type Store } from './soundSwitch';
import type { Speaker } from './speaker';
import type { WorldMade } from './worldSizes';

const KEY = 'castle sounds';

/** What a castle has to be heard. */
export interface World {
  readonly seed: number;
  readonly sky: SkySettings;
  /** How hard the wind blows, 0 to 1. */
  readonly wind: number;
  readonly fires: readonly Source[];
  readonly torches: readonly Source[];
}

/** One picture's worth: what the player does, where they listen from, and the room they are in, with its size in cells. */
export interface Now extends Moment {
  readonly listener: Listener;
  readonly room?: string;
  readonly size?: number;
  /** In a minigame, which tells its own sounds with `hear`: walking, climbing and the rest are not listened to. */
  readonly isInMinigame?: boolean;
  /** How many things the player has picked up so far in the heist. */
  readonly taken: number;
}

export interface WorldSounds {
  readonly settings: SoundSettings;
  set(change: Partial<SoundSettings>): void;
  /** Called with every change of the switch or the volume, and at once: the volume, or 0 while it is off. */
  onVolume(act: (volume: number) => void): void;
  /** A castle that can be walked in now. */
  open(world: World): void;
  /** Nothing is heard until the next castle. */
  close(): void;
  /** Nothing is heard until the next `advance`: the player is not in the castle for now. */
  quiet(): void;
  advance(now: Now): void;
  /** A sound somewhere in the castle. */
  at(name: EffectName, spot: Spot): void;
  /** Sounds of a minigame: the player's own, or somewhere. */
  hear(sounds: readonly HeardAt[]): void;
  /** For the browser checks: the latest sounds, oldest first, and the lamps heard now. */
  readonly heard: string[];
  readonly lamps: number;
  /** Whether they are made, and can be heard. */
  readonly isReady: boolean;
}

/** How near a lamp is at its loudest and how far off it is heard, in grid units, and how many are heard at once. */
const LAMPS = { fire: { near: 1, far: 7, most: 2 }, torch: { near: 0.6, far: 3.5, most: 3 } } as const;
type LampName = keyof typeof LAMPS;
/** The same for sounds somewhere in the castle, and for birds, which are far off and loud. */
const STRIKES = { near: 1.5, far: 45 };
const BIRDS = { near: 7, far: 60 };
/** What is left of a sound that comes through a wall, and how high it still goes, in Hz. */
const THROUGH = { gain: 0.3, hertz: 520 };
const OPEN = 18000;
/** How often what goes on by itself is seen to, in seconds. */
const EVERY = 0.12;
/** At most this many sounds of the player's at once: a page that stood still does not catch up on its steps. */
const MOST_AT_ONCE = 6;

interface Loop { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly tone: BiquadFilterNode; readonly pan: StereoPannerNode }
interface Mixer {
  readonly context: AudioContext;
  readonly all: GainNode;
  readonly echo: GainNode;
  readonly effects: Record<EffectName, AudioBuffer[]>;
  readonly lamps: Record<LampName, Loop[]>;
  readonly wind: Loop;
}

const bufferOf = (rate: number, ...sides: Float32Array<ArrayBuffer>[]) => {
  const buffer = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: rate });
  sides.forEach((side, k) => buffer.copyToChannel(side, k));
  return buffer;
};

export function createWorldSounds(store: Store, speaker: Speaker): WorldSounds {
  let settings = readSound(store, KEY);
  const listeners: ((volume: number) => void)[] = [];
  const volume = () => (settings.isOn ? settings.volume : 0);
  let world: World | undefined;
  let hears: ReturnType<typeof createEars> | undefined;
  let birds: ReturnType<typeof createBirds> | undefined;
  let last: Now | undefined;
  let since = 0;
  let heardLamps: Record<LampName, (Source | undefined)[]> = { fire: [], torch: [] };
  let isMaking = false;
  let mixer: Mixer | undefined;
  const versions = createRng(5);
  const log: string[] = [];

  /** Makes them once, when they are first wanted and a tap has let sound out. */
  function make() {
    const { context } = speaker;
    if (!context || isMaking || !settings.isOn || !world) return;
    isMaking = true;
    const worker = new Worker(new URL('./worldWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<WorldMade>) => {
      worker.terminate();
      mixer = mixerFor(context, data);
    };
    worker.postMessage(context.sampleRate);
  }
  speaker.onOpen(make);

  function mixerFor(context: AudioContext, made: WorldMade): Mixer {
    const all = new GainNode(context, { gain: volume() });
    all.connect(context.destination);
    const echo = new GainNode(context, { gain: 0 });
    echo.connect(new ConvolverNode(context, { buffer: bufferOf(context.sampleRate, ...made.echo), disableNormalization: true })).connect(all);
    const goOn = (name: LoopName, after: number): Loop => {
      const source = new AudioBufferSourceNode(context, { buffer: bufferOf(LOOPS[name].rate, made.loops[name]), loop: true });
      const [tone, gain, pan] = [new BiquadFilterNode(context, { type: 'lowpass', frequency: OPEN }), new GainNode(context, { gain: 0 }), new StereoPannerNode(context)];
      source.connect(tone).connect(gain).connect(pan).connect(all);
      // Two fires never crackle together.
      source.start(0, after * LOOPS[name].seconds);
      return { source, gain, tone, pan };
    };
    const lampsOf = (name: LampName) => Array.from({ length: LAMPS[name].most }, (_, k) => goOn(name, k / LAMPS[name].most));
    return {
      context, all, echo,
      effects: Object.fromEntries(Object.entries(made.effects).map(([name, own]) => [name, own.map((samples) => bufferOf(EFFECT_RATE, samples))])) as Mixer['effects'],
      lamps: { fire: lampsOf('fire'), torch: lampsOf('torch') },
      wind: goOn('wind', 0),
    };
  }

  function play({ name, loud, pitch, after = 0 }: Heard, side = 0, isMuffled = false) {
    if (!mixer || !settings.isOn) return;
    log.push(name);
    if (log.length > 60) log.shift();
    const { context, all, echo, effects } = mixer;
    const own = effects[name];
    const source = new AudioBufferSourceNode(context, { buffer: own[Math.floor(versions() * own.length)], playbackRate: pitch });
    const gain = new GainNode(context, { gain: loud });
    if (isMuffled) source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: THROUGH.hertz * 2 })).connect(gain);
    else source.connect(gain);
    gain.connect(new StereoPannerNode(context, { pan: side })).connect(all);
    gain.connect(echo);
    source.start(context.currentTime + after);
  }

  function setLoop({ gain, tone, pan }: Loop, loud: number, side: number, isMuffled: boolean, within = 0.15) {
    const { currentTime } = mixer!.context;
    gain.gain.setTargetAtTime(loud, currentTime, within);
    pan.pan.setTargetAtTime(side, currentTime, within);
    tone.frequency.setTargetAtTime(isMuffled ? THROUGH.hertz : OPEN, currentTime, within);
  }

  /** The fires, the wind and the room's echo, for where the player is now. */
  function surround({ listener, room, size, at }: Now) {
    if (!mixer || !world) return;
    for (const name of ['fire', 'torch'] as const) {
      const { near, far, most } = LAMPS[name];
      const wanted = nearest(name === 'fire' ? world.fires : world.torches, listener, room, far, most);
      const before = heardLamps[name].length ? heardLamps[name] : Array<Source | undefined>(most).fill(undefined);
      const next = assign(before, wanted);
      mixer.lamps[name].forEach((loop, k) => {
        const own = next[k];
        // One that changes its place goes quiet first.
        if (!own || (before[k] && before[k] !== own)) {
          next[k] = undefined;
          setLoop(loop, 0, 0, false);
          return;
        }
        const { gain, side } = placed(listener, own, near, far);
        const isMuffled = isThroughWall(own, room);
        setLoop(loop, gain * (isMuffled ? THROUGH.gain : 1), side, isMuffled);
      });
      heardLamps[name] = next;
    }
    const isIndoors = room !== undefined;
    setLoop(mixer.wind, windLoudness(world.wind, at.y, isIndoors), 0, isIndoors, 0.5);
    mixer.echo.gain.setTargetAtTime(isIndoors ? 0.12 + 0.3 * Math.min(1, (size ?? 1) / 14) : 0.03, mixer.context.currentTime, 0.3);
  }

  function hush() {
    heardLamps = { fire: [], torch: [] };
    if (!mixer) return;
    for (const loop of [...mixer.lamps.fire, ...mixer.lamps.torch, mixer.wind]) setLoop(loop, 0, 0, false);
  }

  return {
    get settings() { return settings; },
    get heard() { return log; },
    get isReady() { return mixer !== undefined; },
    get lamps() { return [...heardLamps.fire, ...heardLamps.torch].filter(Boolean).length; },
    set(change) {
      settings = { ...settings, ...change };
      saveSound(store, KEY, settings);
      mixer?.all.gain.setTargetAtTime(volume(), mixer.context.currentTime, 0.05);
      for (const act of listeners) act(volume());
      if (settings.isOn) make();
      else hush();
    },
    onVolume(act) {
      listeners.push(act);
      act(volume());
    },
    open(next) {
      [world, last, since] = [next, undefined, EVERY];
      hears = createEars(next.seed);
      birds = createBirds(next.sky, next.seed);
      make();
    },
    close() {
      [world, hears, birds, last] = [undefined, undefined, undefined, undefined];
      hush();
    },
    quiet() {
      [last, since] = [undefined, EVERY];
      hush();
    },
    advance(now) {
      if (!world || !hears || !birds) return;
      // Afterwards it listens afresh, or the climb's end would be a fall.
      if (now.isInMinigame) hears = createEars(world.seed);
      const heard = now.isInMinigame ? [] : hears(now);
      if (last && now.taken > last.taken && !heard.some(({ name }) => name === 'taken')) heard.push({ name: 'taken', loud: 1, pitch: 1 });
      last = now;
      const isOutside = now.room === undefined;
      const calls = birds(now.seconds, now.at);
      if (!settings.isOn || !mixer) return;
      for (const one of heard.slice(0, MOST_AT_ONCE)) play(one);
      for (const { name, at } of calls) {
        const { gain, side } = placed(now.listener, at, BIRDS.near, BIRDS.far);
        play({ name, loud: gain * (isOutside ? 1 : THROUGH.gain), pitch: 1 }, side, !isOutside);
      }
      since += now.seconds;
      if (since < EVERY) return;
      since = 0;
      surround(now);
    },
    at(name, spot) { this.hear([{ name, loud: 1, pitch: 1, at: spot }]); },
    hear(sounds) {
      if (!last) return;
      for (const { at, near = STRIKES.near, ...one } of sounds.slice(0, MOST_AT_ONCE)) {
        const { gain, side } = at ? placed(last.listener, at, near, STRIKES.far) : { gain: 1, side: 0 };
        if (gain > 0.01) play({ ...one, loud: one.loud * gain }, side);
      }
    },
  };
}
