// What a castle has to be heard, for the sounds of the world (src/sounds/world.ts).
import type { SkySettings } from '../sky/settings';
import { createSky } from '../sky/sky';
import type { World } from '../sounds/world';
import type { OpenCastle } from './createCastle';

export function toHear({ plan, dressed: { lamps } }: Pick<OpenCastle, 'plan' | 'dressed'>, sky: SkySettings): World {
  const of = (wanted: string) => lamps.filter(({ kind }) => kind === wanted).map(({ room, light: [x, y, z] }) => ({ x, y: z, z: -y, room }));
  return { seed: plan.seed, sky, wind: createSky(sky).wind, fires: of('Fireplace'), torches: of('Wall torch') };
}
