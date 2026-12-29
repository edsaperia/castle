// Dog hauls the great door of the family's vault open (#407), by a chain on the wheel of it: the mill's haul (src/minigames/sluice/)
// with a door on the other end. It stands ajar as far as she has it, and swings to again with every pull of its own; and as it
// goes over she lets go, and it swings wide.
import type { OpenCastle } from '../../castle/createCastle';
import { putLantern } from '../../castle/doorLantern';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { familysDoor, wheelOf } from '../greatDoor';
import type { Minigame, Playing } from '../minigame';
import { hauling } from '../sluice/hauling';
import { haulsAt, type HaulPlace } from '../sluice/place';
import { startTug } from '../tug/tug';
import { INTRO, resultWords, saysNow, taskOf } from './words';

/** So far ajar with her at the near end of it, and at the far one. */
const AJAR = { least: 0, most: 0.16 } as const;

/** Its wheel's middle is to be in sight: over that the arch of its doorway is in the way of whoever looks from the side. */
const IN_SIGHT = { sees: 1.32, off: metres(0.12) } as const;

export interface LaidHaul { readonly place: HaulPlace; readonly round: Round; readonly seed: number }

/** Before the great door, where there is floor for her to haul from and somewhere that it is all seen from. Only for a door that is opened by hand. */
export function* findHaulPlace({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, inRoom?: string): Generator<void, HaulPlace | undefined> {
  const door = familysDoor(dressed, level);
  if (!door || (inRoom !== undefined && inRoom !== door.room)) return undefined;
  const { middle, radius } = wheelOf(door);
  // From the side away from its hinges: from the other, it swings wide across the picture.
  const place = { room: door.room, at: { x: middle.x, y: door.at.y, z: middle.z }, out: { x: -door.out.x, z: -door.out.z } };
  const camera = yield* haulsAt(level, place, { ...IN_SIGHT, keepsTo: { x: -door.right.x * door.hinges, z: -door.right.z * door.hinges } });
  return camera && { ...place, wheel: middle, radius, camera };
}

function begun({ dressed, strongroom }: OpenCastle, { place, round, seed }: LaidHaul): Playing | undefined {
  if (!strongroom) return undefined;
  strongroom.put(false);
  putLantern(dressed, true);
  return hauling(place, startTug(round, seed), {
    held: (at) => strongroom.haul(AJAR.least + ((AJAR.most - AJAR.least) * (at + 1)) / 2),
    letGo() { strongroom.swing(); },
    leftOff() { strongroom.haul(undefined); },
    takesChain: true,
    // By Bat's lantern.
    isLit: 0.5,
    intro: INTRO,
    meterName: 'Door',
    task: taskOf,
    now: saysNow,
    result: resultWords,
  });
}

export const haul: Minigame = {
  name: 'haul',
  label: 'The vault',
  begin(castle, round, seed, room) {
    const search = findHaulPlace(castle, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun(castle, { place: value, round, seed });
    }
  },
  beginLaid: (castle, laid) => begun(castle, laid as LaidHaul),
};
