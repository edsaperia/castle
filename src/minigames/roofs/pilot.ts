// Somebody who goes over the roofs by leap and wings alone, straight for where he is to go. The scene is only laid out where
// this one comes to the window: what he can do, anybody can.
import { metres } from '../../scale';
import type { Asked } from '../frame';
import type { Spot } from '../minigame';
import type { Kit, KitAsked } from './kit';
import { KIT } from './measures';
import { OVER, type Over } from './over';
import { isReaching } from './words';

const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Steeper than this he does not glide down to it. */
const STEEP = 1;
type Place = Omit<Spot, 'yaw'>;

/** What he asks of the kit now, to come to `goal`; `ticks` since he began. */
export function pilot(kit: Kit, goal: Place, ticks: number): KitAsked {
  const [dx, dz] = [goal.x - kit.at.x, goal.z - kit.at.z];
  const far = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dx, -dz);
  // Over it, or nearly: wings shut, he drops, and steers for it as he falls. Nothing hurts him (`KIT.caught`).
  const high = kit.at.y - goal.y;
  const flat = Math.hypot(kit.velocity.x, kit.velocity.z);
  const falls = Math.sqrt((2 * Math.max(0, high)) / KIT.leap.falls);
  if (kit.doing !== 'runs' && kit.doing !== 'climbs' && high > metres(3) && high > far * STEEP && far < flat * falls + metres(1)) {
    // Too fast for it, he pulls back.
    const slows = far < flat * falls ? -1 : 1;
    return { right: 0, up: slows, isHeld: false, yaw };
  }
  if (kit.doing === 'runs') return { right: 0, up: 1, isHeld: ticks % 40 === 39, yaw };
  // At the top of the leap, or just past it, and a press of its own.
  if (kit.doing === 'leaps') return { right: 0, up: 1, isHeld: kit.velocity.y < metres(1) && ticks % 12 > 5, yaw };
  if (kit.doing !== 'glides') return { right: 0, up: 1, isHeld: true, yaw };
  const down = (kit.at.y - goal.y) / Math.max(0.5, far);
  return { right: -Math.max(-1, Math.min(1, turnBy(kit.yaw, yaw) * 3)), up: down > 0.3 ? Math.min(1, (down - 0.25) * 2) : down < 0.12 ? -0.5 : 0, isHeld: true, yaw };
}

/** And through the whole scene, for the checks: by `pilot` to the window, and then the rope, aimed, thrown and pulled tight. Gives what is asked for in each sixtieth of a second. */
export function rover({ kit, over, stageOf, faces }: { kit: Kit; over: Over; stageOf(): string; faces(yaw: number): void }): () => Asked {
  let isBy = over.by === undefined;
  let ticks = -1;
  return () => {
    ticks++;
    let asked = { right: 0, up: 0, isHeld: false };
    if (stageOf() === 'over') {
      const goal = isBy ? over.window : over.by!;
      if (!isBy && Math.hypot(goal.x - kit.at.x, goal.z - kit.at.z) < OVER.turnsIn) isBy = true;
      const { yaw, ...own } = pilot(kit, goal, ticks);
      faces(yaw);
      asked = own;
    } else if (kit.next === 'throw') {
      const [{ at: a }, { at: b }] = over.rope.ends;
      const far = ({ x, z }: typeof a) => Math.hypot(x - kit.at.x, z - kit.at.z);
      const end = far(a) > far(b) ? a : b;
      const off = turnBy(kit.yaw, Math.atan2(kit.at.x - end.x, kit.at.z - end.z));
      asked = { right: -Math.max(-1, Math.min(1, off * 4)), up: 0, isHeld: kit.across !== undefined && kit.doing === 'aims across' && !isReaching(kit) };
    } else asked.isHeld = kit.across !== undefined && kit.across.tight < 0.9;
    return { ...asked, press: asked.isHeld };
  };
}
