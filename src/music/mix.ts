// The whole band mixed into two channels at once, as the browser's own mixer does it on the page (`player.ts`): the same
// seats, levels and room. It makes the files to listen to and what the tests measure; no page loads it.
import { BAND } from './band';
import { fromDecibels, MASTER } from './levels';
import { soundKey, type Performance } from './perform';
import { PLACES, type Place } from './player';
import { lowPass } from './sound/filters';
import { fourier } from './sound/fourier';
import { makeSound } from './sound/makeSound';
import { roomEcho } from './sound/room';
import type { InstrumentName } from './theme';

export interface MixRequest {
  readonly rate: number;
  /** How many times round, one straight after another. */
  readonly times?: number;
  /** Only these players. */
  readonly only?: readonly InstrumentName[];
  /** Without the room. */
  readonly dry?: boolean;
  /** Heard from a corner of another room, as `setPlace` does it. */
  readonly place?: Place;
  /** Sounds already made at this rate, kept from one mix to the next. */
  readonly made?: Map<string, Float32Array>;
}

/** `[left, right]`, with a second and a half after the end for the last sounds to die away, and 0.05 s before the start. */
export const LEAD_IN = 0.05;
const TAIL = 1.9;

export function mix(performance: Performance, { rate, times = 1, only, dry = false, made = new Map(), place = 'here' }: MixRequest): [Float32Array, Float32Array] {
  const length = Math.ceil((LEAD_IN + performance.seconds * times + TAIL) * rate);
  const out = [new Float64Array(length), new Float64Array(length)];
  const toRoom = new Float64Array(length);
  for (const { name, level, seat, room } of BAND) {
    if (only && !only.includes(name)) continue;
    // Each ear's share, as the browser's stereo panner works it out.
    const angle = ((seat + 1) * Math.PI) / 4;
    const [left, right] = [Math.cos(angle), Math.sin(angle)].map((share) => share * fromDecibels(level) * MASTER);
    const send = fromDecibels(level + room) * MASTER;
    for (const { instrument, at, loud, sound } of performance.played) {
      if (instrument !== name) continue;
      const key = soundKey(sound);
      if (!made.has(key)) made.set(key, makeSound(sound, rate));
      const samples = made.get(key)!;
      for (let time = 0; time < times; time++) {
        const start = Math.round((LEAD_IN + time * performance.seconds + at) * rate);
        for (let k = Math.max(0, -start); k < samples.length && start + k < length; k++) {
          const value = samples[k] * loud;
          out[0][start + k] += value * left;
          out[1][start + k] += value * right;
          toRoom[start + k] += value * send;
        }
      }
    }
  }
  if (!dry) addRoom(out, toRoom, rate);
  if (place !== 'here') putIn(place, out, rate);
  return [Float32Array.from(out[0]), Float32Array.from(out[1])];
}

/** What `player.ts` does with the browser's own filter and panner. */
function putIn(place: Place, [left, right]: readonly Float64Array[], rate: number): void {
  const { top, level, side } = PLACES[place];
  const [ears, loud, angle] = [[lowPass(rate, top), lowPass(rate, top)], fromDecibels(level), (Math.min(0, side) + 1) * (Math.PI / 2)];
  // Panned to the left, the right ear's share goes over to the left one.
  if (side > 0) throw new Error('Only the left is worked out');
  for (let k = 0; k < left.length; k++) {
    const [l, r] = [ears[0](left[k]) * loud, ears[1](right[k]) * loud];
    left[k] = l + r * Math.cos(angle);
    right[k] = r * Math.sin(angle);
  }
}

/** Adds the room's echo of what is sent to it, a block at a time. */
function addRoom(out: readonly Float64Array[], toRoom: Float64Array, rate: number): void {
  const echoes = roomEcho(rate);
  const size = 2 ** Math.ceil(Math.log2(echoes[0].length * 2));
  const block = size - echoes[0].length;
  // Both ears at once: the left as the real part, the right as the imaginary.
  const [er, ei] = [new Float64Array(size), new Float64Array(size)];
  er.set(echoes[0]);
  ei.set(echoes[1]);
  fourier(er, ei);
  for (let from = 0; from < toRoom.length; from += block) {
    const [re, im] = [new Float64Array(size), new Float64Array(size)];
    re.set(toRoom.subarray(from, from + block));
    fourier(re, im);
    for (let k = 0; k < size; k++) {
      const real = re[k] * er[k] - im[k] * ei[k];
      // Turned over, so that the same transform is the way back.
      im[k] = -(re[k] * ei[k] + im[k] * er[k]);
      re[k] = real;
    }
    fourier(re, im);
    for (let k = 0; k < size && from + k < toRoom.length; k++) {
      out[0][from + k] += re[k] / size;
      out[1][from + k] -= im[k] / size;
    }
  }
}
