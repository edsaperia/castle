// Makes a performance's sounds on another thread, in the order they are needed, so that the picture never waits.
import { playerOf } from './band';
import type { Sound } from './perform';
import { soundKey } from './perform';
import { makeSound } from './sound/makeSound';
import { roomEcho } from './sound/room';

export interface SoundsWanted {
  /** Counts up with each request; a newer one ends the one before it. */
  readonly request: number;
  readonly rate: number;
  readonly sounds: readonly Sound[];
}
/** Asks for the room's echo, at the mixer's own rate. */
export interface RoomWanted { readonly room: number }
export type SoundsMade =
  | { readonly request: number; readonly key: string; readonly samples: Float32Array<ArrayBuffer>; readonly rate: number }
  | { readonly echo: readonly [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] }
  | { readonly request: number; readonly done: true };

const post = (message: SoundsMade, buffers: ArrayBuffer[] = []) => self.postMessage(message, { transfer: buffers });
let latest = 0;

self.onmessage = async ({ data }: MessageEvent<SoundsWanted | RoomWanted>) => {
  if ('room' in data) {
    const echo = roomEcho(data.room) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
    post({ echo }, echo.map(({ buffer }) => buffer));
    return;
  }
  const { request, rate, sounds } = data;
  latest = request;
  let since = performance.now();
  for (const sound of sounds) {
    const own = playerOf(sound.instrument).isDark ? rate / 2 : rate;
    const samples = makeSound(sound, own) as Float32Array<ArrayBuffer>;
    post({ request, key: soundKey(sound), samples, rate: own }, [samples.buffer]);
    if (performance.now() - since > 30) {
      // Lets a newer request in.
      await new Promise((next) => setTimeout(next));
      if (latest !== request) return;
      since = performance.now();
    }
  }
  post({ request, done: true });
};
