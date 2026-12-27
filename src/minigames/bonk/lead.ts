// A guard who leads somebody off by the scruff: along a way, slowly, stopping now and then to look back. The same each
// time for the same way, round and seed, as plain data and one function of the time.
import { yawTowards } from '../../guards/senses';
import { createRng } from '../../rng';
import type { Round } from '../frame';
import { BONK, LEADING } from './measures';

export interface Spot { readonly x: number; readonly y: number; readonly z: number }

export interface Lead {
  readonly round: Round;
  readonly seed: number;
  /** The way he goes, from where the rescuer begins, some metres behind him, to where the chance is over. */
  readonly way: readonly Spot[];
  /** When each spell of walking ends, in seconds of walking. */
  readonly stops: readonly number[];
}

const far = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.z - a.z);
export const lengthOf = (way: readonly Spot[]): number => way.reduce((sum, at, i) => sum + (i ? far(way[i - 1], at) : 0), 0);

/** The place so far along a way, and which way it goes there. */
export function along(way: readonly Spot[], distance: number): Spot & { yaw: number } {
  let left = Math.max(0, distance);
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const step = far(a, b);
    if (left > step && i < way.length - 1) {
      left -= step;
      continue;
    }
    const k = step ? Math.min(1, left / step) : 0;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: yawTowards(a, b) };
  }
  return { ...way[0], yaw: 0 };
}

export function leadOff(way: readonly Spot[], round: Round, seed: number): Lead {
  const rng = createRng((seed * 3571 + round * 7919) ^ 0x2c91);
  const [least, most] = LEADING[round].walks;
  const whole = lengthOf(way) / LEADING[round].pace;
  const stops: number[] = [];
  for (let at = BONK.looksFor + least * 0.6; at < whole; at += least + rng() * (most - least)) stops.push(at);
  return { round, seed, way, stops };
}

/** How far along the way he is at first: by the end of the opening look he is as far ahead of whoever follows as he is meant to be. */
const startsAt = (round: Round): number => BONK.startsBehind - BONK.looksFor * LEADING[round].pace;

/** What he is about at a moment: how far he has gone, whether he has stopped, and how far he has turned to look back, 0 to 1. */
export function guardAt({ round, way, stops }: Lead, time: number): { gone: number; isStopped: boolean; turned: number; isDone: boolean } {
  const { pace, looks } = LEADING[round];
  const each = BONK.stops + BONK.turns * 2 + looks;
  const whole = lengthOf(way) - startsAt(round);
  let [walked, left] = [0, time];
  for (const stop of [...stops, Infinity]) {
    const spell = stop - walked;
    if (left <= spell) {
      const gone = (walked + left) * pace;
      return { gone: startsAt(round) + Math.min(whole, gone), isStopped: false, turned: 0, isDone: gone >= whole };
    }
    left -= spell;
    walked = stop;
    const gone = walked * pace;
    if (gone >= whole) break;
    if (left <= each) {
      const into = left - BONK.stops;
      const turned = into <= 0 ? 0 : Math.min(1, into / BONK.turns, (each - left) / BONK.turns);
      return { gone: startsAt(round) + gone, isStopped: true, turned, isDone: false };
    }
    left -= each;
  }
  return { gone: startsAt(round) + whole, isStopped: false, turned: 0, isDone: true };
}

/** For how long he can be come up behind. */
export function lasts(lead: Lead): number {
  const { pace, looks } = LEADING[lead.round];
  const walks = (lengthOf(lead.way) - startsAt(lead.round)) / pace;
  return walks + lead.stops.filter((at) => at < walks).length * (BONK.stops + BONK.turns * 2 + looks);
}
