// What a castle has to be heard, for the sounds of the world (src/sounds/world.ts).
import type { SkySettings } from '../sky/settings';
import { createSky } from '../sky/sky';
import type { World } from '../sounds/world';
import type { OpenCastle } from './createCastle';

export function toHear({ plan, dressed: { lamps, garden }, onLand: { planting }, waters }: Pick<OpenCastle, 'plan' | 'dressed' | 'onLand' | 'waters'>, sky: SkySettings): World {
  const of = (wanted: string) => lamps.filter(({ kind }) => kind === wanted).map(({ room, light: [x, y, z] }) => ({ x, y: z, z: -y, room }));
  const fountains = [...garden.pieces, ...(planting?.pieces ?? [])].filter(({ model: { kind } }) => kind === 'Basin fountain' || kind === 'Tiered fountain')
    .map(({ at: [x, y], model: { width }, fall = 0 }) => ({ x, y: 0.2 * width - fall, z: -y }));
  return { seed: plan.seed, sky, wind: createSky(sky).wind, fires: of('Fireplace'), torches: of('Wall torch'), waters: { ...waters, fountain: fountains } };
}
