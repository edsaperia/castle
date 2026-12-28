// The sounds of the world, played where they are: the player's own from `ears.ts`, bolts where they strike, fires and
// torches near by, the wind and the birds. The castle calls `open` for each castle and `advance` each picture. It has its
// own switch and volume, *Sounds*, and nothing is made while that is off.
import { createRng } from '../rng';
import type { SkySettings } from '../sky/settings';
import type { HouseName } from '../houses';
import { effectsIn, groupWith, LOOPS, rateOf, type EffectGroup, type EffectName, type LoopName } from './effects';
import { createEars, type Heard, type HeardAt, type Moment } from './ears';
import { createBirds, createThunder, RAIN, windLoudness } from './nature';
import { assign, closest, isThroughWall, nearest, placed, type Listener, type Source, type Spot } from './places';
import { readSound, saveSound, type SoundSettings, type Store } from './soundSwitch';
import type { Speaker } from './speaker';
import type { WorldAsked, WorldMade } from './worldSizes';

const KEY = 'castle sounds';

/** Somewhere that something runs, and may stop: how much of its loudness it has now, from 0 to 1. All of it, unless it says. */
export interface Running extends Spot { loud?(): number }

/** What a castle has to be heard. */
export interface World {
  readonly seed: number;
  readonly sky: SkySettings;
  /** How hard the wind blows, 0 to 1. */
  readonly wind: number;
  readonly fires: readonly Source[];
  readonly torches: readonly Source[];
  /** Places on the water near by, of each kind, and its fountains. */
  readonly waters: Readonly<Record<WaterName, readonly Running[]>>;
  /** Sounds that this castle is sure to need, whatever is met in it. */
  readonly needs?: readonly EffectName[];
  /** Millstones, which rumble while they turn. */
  readonly stones?: readonly (Running & Source)[];
}

/** One picture's worth: what the player does, where they listen from, and the room they are in, with its size in cells. */
export interface Now extends Moment {
  readonly listener: Listener;
  readonly room?: string;
  readonly size?: number;
  /** In a minigame, which tells its own sounds with `hear`: walking, climbing and the rest are not listened to. */
  readonly isInMinigame?: boolean;
  /** There are things that can be knocked over (src/clatter/). */
  readonly hasClatter?: boolean;
  /** Its machines tick, or ring. */
  readonly hasMachines?: boolean;
  /** Whether there are guards about, whose sounds are then made; `hear` is told of them. */
  readonly hasGuards?: boolean;
  /** Whose they are, for what only that house's are heard doing. */
  readonly guardsOf?: HouseName;
  /** How many things the player has picked up so far in the heist. */
  readonly taken: number;
}

export interface WorldSounds {
  readonly settings: SoundSettings;
  set(change: Partial<SoundSettings>): void;
  /** Called with every change of the switch or the volume, and at once: the volume, or 0 while it is off. */
  onVolume(act: (volume: number) => void): void;
  /** Goes down a little while the narrator speaks, and up again. */
  duck(isDown: boolean): void;
  /** A castle that can be walked in now. */
  open(world: World): void;
  /** Nothing is heard until the next castle. */
  close(): void;
  /** Nothing is heard until the next `advance`: the player is not in the castle for now. */
  quiet(): void;
  advance(now: Now): void;
  /** A sound somewhere in the castle. */
  at(name: EffectName, spot: Spot): void;
  /** Sounds of a minigame or a guard: the player's own, or somewhere. */
  hear(sounds: readonly HeardAt[]): void;
  /** For the browser checks: the latest sounds, oldest first, and the lamps heard now. */
  readonly heard: string[];
  readonly lamps: number;
  readonly waters: readonly string[];
  /** Whether all that is needed now is made, and can be heard. */
  readonly isReady: boolean;
}

/** How near a lamp is at its loudest and how far off it is heard, in grid units, and how many are heard at once. */
const LAMPS = { fire: { near: 1, far: 7, most: 2 }, torch: { near: 0.6, far: 3.5, most: 3 } } as const;
type LampName = keyof typeof LAMPS;
type WaterName = 'river' | 'still' | 'sea' | 'fountain';
/** The same for each kind of water, from the place on it that is nearest, and the loop it has. */
const WATER = { river: { near: 2.5, far: 26 }, still: { near: 1, far: 8 }, sea: { near: 9, far: 110 }, fountain: { near: 0.9, far: 11 } } as const;
/** Millstones are felt through the walls. */
const STONES = { near: 1.4, far: 24, through: 0.55 } as const;
const WATERS = Object.keys(WATER) as WaterName[];
const LOOP_OF = { river: 'river', still: 'lapping', sea: 'sea', fountain: 'fountain' } as const;
/** What there is to be heard all the time somewhere in a castle. */
export function loopsFor({ sky, waters, stones }: Pick<World, 'sky' | 'waters' | 'stones'>): LoopName[] {
  const own: LoopName[] = ['fire', 'torch', 'wind'];
  if (RAIN[sky.weather]) own.push('rain');
  for (const name of WATERS) if (waters[name].length) own.push(LOOP_OF[name]);
  if (stones?.length) own.push('millstones');
  return own;
}
/** The same for sounds somewhere in the castle, and for birds, which are far off and loud. */
const STRIKES = { near: 1.5, far: 45 };
const BIRDS = { near: 7, far: 60 };
/** What is left of a sound that comes through a wall, and how high it still goes, in Hz. */
const THROUGH = { gain: 0.3, hertz: 520 };
const OPEN = 18000;
/** What is left of the rain under a roof. */
const ROOF = 0.4;
/** What is left of it all under the narrator's voice: a little less. */
const UNDER_A_VOICE = 0.7;
/** How often what goes on by itself is seen to, in seconds. */
const EVERY = 0.12;
/** At most this many sounds of the player's at once: a page that stood still does not catch up on its steps. */
const MOST_AT_ONCE = 6;

interface Loop { readonly gain: GainNode; readonly tone: BiquadFilterNode; readonly pan: StereoPannerNode }
interface Mixer {
  readonly context: AudioContext;
  readonly all: GainNode;
  readonly echo: GainNode;
  /** What has been made so far. */
  readonly effects: Partial<Record<EffectName, AudioBuffer[]>>;
  readonly loops: Partial<Record<LoopName, Loop[]>>;
}

const bufferOf = (rate: number, ...sides: Float32Array<ArrayBuffer>[]) => {
  const buffer = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: rate });
  sides.forEach((side, k) => buffer.copyToChannel(side, k));
  return buffer;
};

export function createWorldSounds(store: Store, speaker: Speaker): WorldSounds {
  let settings = readSound(store, KEY);
  const listeners: ((volume: number) => void)[] = [];
  let isDucked = false;
  const volume = () => (settings.isOn ? settings.volume * (isDucked ? UNDER_A_VOICE : 1) : 0);
  let world: World | undefined;
  let hears: ReturnType<typeof createEars> | undefined;
  let birds: ReturnType<typeof createBirds> | undefined;
  let last: Now | undefined;
  let since = 0;
  let heardWaters: WaterName[] = [];
  let heardLamps: Record<LampName, (Source | undefined)[]> = { fire: [], torch: [] };
  let thunder: ReturnType<typeof createThunder> | undefined;
  /** What has been asked of the other thread, for good; how many answers are still to come; and the groups wanted. */
  const asked = new Set<EffectName | LoopName>();
  let outstanding = 0;
  const groups = new Set<EffectGroup>(['always']);
  let mixer: Mixer | undefined;
  const versions = createRng(5);
  const log: string[] = [];

  /** Has what this castle and this moment need made on another thread, but for what was made before; once a tap has let sound out. */
  function make() {
    const { context } = speaker;
    if (!context || !settings.isOn || !world) return;
    mixer ??= mixerFor(context);
    const loops = loopsFor(world).filter((name) => !asked.has(name));
    const effects = [...groups].flatMap(effectsIn).filter((name) => !asked.has(name));
    if (!loops.length && !effects.length) return;
    const isFirst = asked.size === 0;
    for (const name of [...loops, ...effects]) asked.add(name);
    outstanding++;
    const worker = new Worker(new URL('./worldWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<WorldMade>) => {
      worker.terminate();
      outstanding--;
      take(mixer!, data);
    };
    worker.postMessage({ effects, loops, ...(isFirst && { echoAt: context.sampleRate }) } satisfies WorldAsked);
  }
  /** From now on these can be heard too. */
  function want(...wanted: EffectGroup[]) {
    if (wanted.every((one) => groups.has(one))) return;
    for (const one of wanted) groups.add(one);
    make();
  }
  speaker.onOpen(make);

  function mixerFor(context: AudioContext): Mixer {
    const [all, echo] = [new GainNode(context, { gain: volume() }), new GainNode(context, { gain: 0 })];
    all.connect(context.destination);
    return { context, all, echo, effects: {}, loops: {} };
  }
  function take({ context, all, echo, effects, loops }: Mixer, made: WorldMade) {
    if (made.echo) echo.connect(new ConvolverNode(context, { buffer: bufferOf(context.sampleRate, ...made.echo), disableNormalization: true })).connect(all);
    for (const [name, own] of Object.entries(made.effects) as [EffectName, Float32Array<ArrayBuffer>[]][]) effects[name] = own.map((samples) => bufferOf(rateOf(name), samples));
    for (const [name, samples] of Object.entries(made.loops) as [LoopName, Float32Array<ArrayBuffer>][]) {
      const buffer = bufferOf(LOOPS[name].rate, samples);
      const most = name === 'fire' || name === 'torch' ? LAMPS[name].most : 1;
      loops[name] = Array.from({ length: most }, (_, k) => {
        const source = new AudioBufferSourceNode(context, { buffer, loop: true });
        const [tone, gain, pan] = [new BiquadFilterNode(context, { type: 'lowpass', frequency: OPEN }), new GainNode(context, { gain: 0 }), new StereoPannerNode(context)];
        source.connect(tone).connect(gain).connect(pan).connect(all);
        // Two fires never crackle together.
        source.start(0, (k / most) * LOOPS[name].seconds);
        return { gain, tone, pan };
      });
    }
  }

  function play({ name, loud, pitch, after = 0 }: Heard, side = 0, isMuffled = false) {
    const own = mixer?.effects[name];
    if (!mixer || !own || !settings.isOn) return;
    log.push(name);
    if (log.length > 60) log.shift();
    const { context, all, echo } = mixer;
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
      mixer.loops[name]?.forEach((loop, k) => {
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
    const steady = (name: LoopName, loud: number, side = 0) => { for (const loop of mixer!.loops[name] ?? []) setLoop(loop, loud, side, isIndoors, 0.5); };
    steady('wind', windLoudness(world.wind, at.y, isIndoors));
    // On the roof over one's head, which keeps out all but the dull part of it.
    steady('rain', (RAIN[world.sky.weather] ?? 0) * (isIndoors ? ROOF : 1));
    heardWaters = [];
    for (const name of WATERS) {
      // One that has stopped is not heard, however near.
      const spot = closest(world.waters[name].filter((one) => (one.loud?.() ?? 1) > 0), listener);
      const { gain, side } = spot ? placed(listener, spot, WATER[name].near, WATER[name].far) : { gain: 0, side: 0 };
      // It is all along the bank, and so never all to one side.
      steady(LOOP_OF[name], gain * (spot?.loud?.() ?? 1) * (isIndoors ? THROUGH.gain : 1), side * (name === 'fountain' ? 1 : 0.6));
      if (gain > 0) heardWaters.push(name);
    }
    const stones = world.stones?.[0];
    if (stones) {
      const { gain, side } = placed(listener, stones, STONES.near, STONES.far);
      const isMuffled = isThroughWall(stones, room);
      for (const loop of mixer.loops.millstones ?? []) setLoop(loop, gain * (stones.loud?.() ?? 1) * (isMuffled ? STONES.through : 1), side, isMuffled, 0.3);
    }
    mixer.echo.gain.setTargetAtTime(isIndoors ? 0.12 + 0.3 * Math.min(1, (size ?? 1) / 14) : 0.03, mixer.context.currentTime, 0.3);
  }

  function hush() {
    heardLamps = { fire: [], torch: [] };
    if (!mixer) return;
    for (const loop of Object.values(mixer.loops).flat()) setLoop(loop, 0, 0, false);
  }

  return {
    get settings() { return settings; },
    get heard() { return log; },
    get waters() { return heardWaters; },
    get isReady() { return asked.size > 0 && outstanding === 0; },
    get lamps() { return [...heardLamps.fire, ...heardLamps.torch].filter(Boolean).length; },
    set(change) {
      settings = { ...settings, ...change };
      saveSound(store, KEY, settings);
      mixer?.all.gain.setTargetAtTime(volume(), mixer.context.currentTime, 0.05);
      for (const act of listeners) act(volume());
      if (settings.isOn) make();
      else hush();
    },
    duck(isDown) {
      if (isDown === isDucked) return;
      isDucked = isDown;
      mixer?.all.gain.setTargetAtTime(volume(), mixer.context.currentTime, isDown ? 0.08 : 0.3);
      for (const act of listeners) act(volume());
    },
    onVolume(act) {
      listeners.push(act);
      act(volume());
    },
    open(next) {
      [world, last, since] = [next, undefined, EVERY];
      hears = createEars(next.seed);
      birds = createBirds(next.sky, next.seed);
      thunder = createThunder(next.sky.weather, next.seed);
      if (next.sky.weather === 'storm') groups.add('storm');
      for (const name of next.needs ?? []) groups.add(groupWith(name));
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
      const [calls, crack] = [birds(now.seconds, now.at), thunder?.(now.seconds)];
      // Whoever plays a minigame may meet its guard.
      if (now.isInMinigame) want('minigames', 'guards', 'machines');
      if (now.hasGuards) want('guards');
      if (now.hasClatter) want('clatter');
      if (now.hasMachines) want('machines');
      if (now.guardsOf && (now.hasGuards || now.isInMinigame)) want(`guards of ${now.guardsOf}`);
      if (!settings.isOn || !mixer) return;
      for (const one of heard.slice(0, MOST_AT_ONCE)) play(one);
      for (const { name, at } of calls) {
        const { gain, side } = placed(now.listener, at, BIRDS.near, BIRDS.far);
        play({ name, loud: gain * (isOutside ? 1 : THROUGH.gain), pitch: 1 }, side, !isOutside);
      }
      if (crack) play({ name: 'thunder', loud: crack.loud * (isOutside ? 1 : 0.5), pitch: crack.pitch }, crack.side, !isOutside);
      since += now.seconds;
      if (since < EVERY) return;
      since = 0;
      surround(now);
    },
    at(name, spot) { this.hear([{ name, loud: 1, pitch: 1, at: spot }]); },
    hear(sounds) {
      if (!last) return;
      for (const { at, near = STRIKES.near, far = STRIKES.far, room, ...one } of sounds.slice(0, MOST_AT_ONCE)) {
        const { gain, side } = at ? placed(last.listener, at, near, far) : { gain: 1, side: 0 };
        const isBehind = room !== undefined && isThroughWall({ room }, last.room);
        if (gain > 0.01) play({ ...one, loud: one.loud * gain * (isBehind ? THROUGH.gain : 1) }, side, isBehind);
      }
    },
  };
}
