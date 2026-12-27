// The tavern's three lights and how they flicker, as plain numbers. Each was rendered by itself, so the page can turn any of
// them up, down or out.
import type { Place } from './places';
import { TAVERNS, type TavernLight } from './taverns';

export type LightName = 'candle' | 'fire' | 'moon';
export const LIGHTS: readonly LightName[] = ['candle', 'fire', 'moon'];
/** How strong each is now, where 1 is as it was rendered. */
export type Strengths = Readonly<Record<LightName, number>>;

/** Their colours, as they fall on the crew and in the smoke. The fire's is each tavern's own (taverns.ts). */
export const COLOURS: Readonly<Record<Exclude<LightName, 'fire'>, Place>> = { candle: [1, 0.6, 0.27], moon: [0.5, 0.7, 1] };

/** Waves of lengths that never agree: from -1 to 1, and never the same twice. */
const wander = (time: number, ...paces: number[]) => paces.reduce((sum, pace, i) => sum + Math.sin(time * pace + i * 1.7), 0) / paces.length;

/** What the lights do at a time, in seconds. A candle burns still, with a shiver now and then; a fire is never still. */
export function flicker(time: number, { burns, flickers }: Pick<TavernLight, 'burns' | 'flickers'> = TAVERNS.corner): Strengths {
  const shiver = Math.max(0, wander(time, 0.31, 0.47)) ** 3;
  return {
    candle: burns.candle * (1 + 0.03 * wander(time, 2.1, 3.7) + 0.16 * shiver * wander(time, 17, 23, 31)),
    fire: burns.fire * (1 + flickers * (0.13 * wander(time, 1.3, 2.9, 4.7) + 0.08 * wander(time, 9.1, 13.7))),
    moon: burns.moon * (1 + 0.06 * wander(time, 0.13, 0.21)),
  };
}
