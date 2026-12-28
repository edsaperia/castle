// Where a key that somebody has is drawn: in their paws, or hanging at their belt. The page says where those are, picture by
// picture, for `src/castle/features/linkDoors.ts` to draw it there.
import type { CrewName } from './ask';
import type { KeyInPlay } from './live';

/** At a belt it is drawn a little smaller than in the paws: Mouse's and Dog's are 35 cm up, and it is not to drag. */
const AT_BELT = 0.8;
/** One of the crew as they are drawn just now. */
export interface Holder { paws(): { x: number; y: number; z: number }; belt(): { x: number; y: number; z: number }; readonly yaw: number }

/** `holderOf` gives whoever is asked for, if they are seen. */
export function carryKeys(keys: readonly KeyInPlay[], held: readonly { one: KeyInPlay; who: CrewName }[], holderOf: (who: CrewName) => Holder | undefined): void {
  for (const one of keys) {
    const who = held.find((own) => own.one === one)?.who;
    const holder = who && holderOf(who);
    one.carried = holder ? { ...(one.inPaws ? holder.paws() : holder.belt()), turn: holder.yaw, size: one.inPaws ? 1 : AT_BELT } : undefined;
  }
}
