// What a castle has to be heard, for the sounds of the world (src/sounds/world.ts).
import type { SkySettings } from '../sky/settings';
import { createSky } from '../sky/sky';
import type { MachineRun } from '../machines/run';
import type { Running, World } from '../sounds/world';
import type { Part } from '../machines/machine';
import type { OpenCastle } from './createCastle';
import { EMBERS } from './snuffed';
import { isDry, STANDING_WATER } from './wetCellar';

export function toHear({ plan, dressed: { lamps, garden }, onLand: { planting }, waters, snuffed }: Pick<OpenCastle, 'plan' | 'dressed' | 'onLand' | 'waters'> & Partial<Pick<OpenCastle, 'snuffed'>>, sky: SkySettings, machines: readonly MachineRun[] = []): World {
  /** The parts of its machines that suit, each as loud as it goes. */
  const going = (suits: (part: Part) => boolean, loud: (run: MachineRun, id: string) => number) => machines.flatMap((run) => run.machine.parts.filter(suits)
    .map((part) => ({ ...part.at, room: part.room, loud: () => loud(run, part.id), size: part.size })));
  // What is out from the start, or down to embers, does not crackle.
  const of = (wanted: string) => lamps.filter(({ kind, room, light: [x, y] }) => kind === wanted && (snuffed?.shareOf(room, x, y) ?? 1) > EMBERS).map(({ room, light: [x, y, z] }) => ({ x, y: z, z: -y, room }));
  const fountains: Running[] = [...garden.pieces.filter(({ isFed }) => !isFed), ...(planting?.pieces ?? [])].filter(({ model: { kind } }) => kind === 'Basin fountain' || kind === 'Tiered fountain')
    .map(({ at: [x, y], model: { width }, fall = 0 }) => ({ x, y: 0.2 * width - fall, z: -y }));
  // One that a machine feeds sinks when it does; and a mill's wheel splashes at its foot while it turns.
  fountains.push(...going(({ what }) => what === 'fountain' || what === 'goose', (run, id) => run.movedOf(id)),
    // The water of a wet cellar is heard as it runs off.
    ...going(({ what }) => what === STANDING_WATER, (run, id) => (run.stateOf(id) !== 'going' && !isDry(run.movedOf(id)) ? 0.8 : 0)),
    ...going(({ kind }) => kind === 'water wheel', (run, id) => run.speedOf(id)).map((wheel) => ({ ...wheel, y: wheel.y - wheel.size })));
  const stones = going(({ what }) => what === 'millstones', (run, id) => run.speedOf(id));
  return { seed: plan.seed, sky, wind: createSky(sky).wind, fires: of('Fireplace'), torches: of('Wall torch'), waters: { ...waters, fountain: fountains }, ...(stones.length && { stones }) };
}
