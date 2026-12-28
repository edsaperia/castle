// What is heard of the kit, with sounds that there were already.
import type { HeardAt } from '../../sounds/ears';
import type { Kit } from './kit';

const HEARD: Partial<Record<Kit['happenings'][number]['kind'], readonly [HeardAt['name'], number, number]>> = {
  leaps: ['leap', 0.8, 1], vaults: ['leap', 0.6, 0.9], 'along a wall': ['paws scrabble', 0.6, 1.3], climbs: ['paws scrabble', 0.6, 0.9], 'over the top': ['clean spring', 0.5, 0.8],
  throws: ['leap', 0.5, 1.5], holds: ['clean spring', 0.7, 1.2], 'lets go': ['leap', 0.6, 0.9], 'opens his wings': ['leaves', 0.8, 0.8], lands: ['paws scrabble', 0.4, 0.7], 'is caught': ['leaves', 1, 0.7],
  'throws across': ['hook thrown', 0.8, 1], 'falls short': ['hook thrown', 0.5, 0.8], 'too short': ['rope creaks', 0.7, 1.2], 'holds across': ['hook bites', 0.8, 1], slips: ['hook bites', 0.6, 0.6], 'is tight, level': ['rope creaks', 1, 0.8], 'is tight, sloping': ['rope creaks', 1, 0.8],
  'goes down': ['rope creaks', 0.7, 1], 'takes a rope': ['rope creaks', 0.7, 1.1], stands: ['paws scrabble', 0.5, 0.7], 'up the rope': ['clean spring', 0.5, 0.8],
};
export function createKitEars(kit: Kit): (animal: string) => HeardAt[] {
  let told = 0;
  return () => {
    const heard = kit.happenings.filter(({ number }) => number > told).flatMap(({ kind }): HeardAt[] => { const one = HEARD[kind]; return one ? [{ name: one[0], loud: one[1], pitch: one[2] }] : []; });
    told = kit.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
