// The tavern's own sound under the band: the fire on the right, where its light comes from, a few people talking in
// the next room, the breath that puts the candle out,
// and a cough.
import { AIR_RATES, type AirMade } from './airSizes';
import type { Speaker } from './speaker';

/** How loud each is beside the band, in decibels, and where it is, from -1 (left) to 1 (right). */
export const AIR_LEVELS = { fire: { level: -10, side: 0.55 }, voices: { level: -11, side: -0.25 }, puff: { level: -9, side: 0 }, cough: { level: -13, side: 0.4 } } as const;
type AirName = keyof typeof AIR_LEVELS;

export interface TavernAir {
  /** Makes the sounds, with no need of a tap. */
  prepare(): void;
  /** Brings the fire and the voices in, as soon as they are made and a tap has let sound out. */
  begin(): void;
  puff(): void;
  /** Somebody coughs, with nothing to say. */
  cough(): void;
  /** Lets it die away, within some seconds. */
  end(seconds?: number): void;
  /** At 0, as with *Sounds* off, nothing is made either. */
  setVolume(volume: number): void;
}

export function createTavernAir(speaker: Speaker, seed = 1): TavernAir {
  let worker: Worker | undefined;
  let made: Record<AirName, AudioBuffer> | undefined;
  let volume = 1;
  let isWanted = false;
  let playing: { all: GainNode; sources: AudioBufferSourceNode[] } | undefined;

  function start() {
    const { context } = speaker;
    if (!isWanted || !volume || playing || !context || !made) return;
    const all = new GainNode(context, { gain: 0 });
    all.connect(context.destination);
    all.gain.setTargetAtTime(volume, context.currentTime, 0.8);
    const sources = (['fire', 'voices'] as const).map((name) => {
      const source = new AudioBufferSourceNode(context, { buffer: made![name], loop: true });
      out(context, name, source, all);
      source.start();
      return source;
    });
    playing = { all, sources };
  }
  function out(context: AudioContext, name: AirName, source: AudioNode, to: AudioNode) {
    const { level, side } = AIR_LEVELS[name];
    source.connect(new GainNode(context, { gain: 10 ** (level / 20) })).connect(new StereoPannerNode(context, { pan: side })).connect(to);
  }
  function once(name: 'puff' | 'cough') {
    const { context } = speaker;
    if (!context || !made || !volume) return;
    const all = new GainNode(context, { gain: volume });
    all.connect(context.destination);
    const source = new AudioBufferSourceNode(context, { buffer: made[name] });
    out(context, name, source, all);
    source.start();
  }
  speaker.onOpen(start);

  return {
    prepare() {
      if (worker || made) return;
      worker = new Worker(new URL('./airWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<AirMade>) => {
        made = Object.fromEntries((Object.keys(AIR_LEVELS) as AirName[]).map((name) => {
          const buffer = new AudioBuffer({ length: data[name].length, numberOfChannels: 1, sampleRate: AIR_RATES[name] });
          buffer.copyToChannel(data[name], 0);
          return [name, buffer];
        })) as Record<AirName, AudioBuffer>;
        worker?.terminate();
        worker = undefined;
        start();
      };
      worker.postMessage(seed);
    },
    begin() {
      isWanted = true;
      if (volume) this.prepare();
      start();
    },
    puff: () => once('puff'),
    cough: () => once('cough'),
    end(seconds = 1) {
      isWanted = false;
      if (!playing || !speaker.context) return;
      const [{ all, sources }, now] = [playing, speaker.context.currentTime];
      playing = undefined;
      all.gain.cancelScheduledValues(now);
      all.gain.setTargetAtTime(0, now, seconds / 4);
      for (const source of sources) source.stop(now + seconds * 1.5);
    },
    setVolume(next) {
      volume = next;
      if (playing && speaker.context) playing.all.gain.setTargetAtTime(volume, speaker.context.currentTime, 0.05);
      else if (isWanted) this.begin();
    },
  };
}
