// Somebody who plays Bat's scene over the roofs through to its end: by leap and wings to the window (`pilot`), and then the
// rope, aimed, thrown and pulled tight.
import type { overRoofs } from '../../src/minigames/roofs/overPage';
import { OVER } from '../../src/minigames/roofs/over';
import { isReaching } from '../../src/minigames/roofs/words';
import { pilot } from '../../src/minigames/roofs/pilot';

const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export function rove(playing: ReturnType<typeof overRoofs>, most = 60): void {
  const { kit, over } = playing;
  let isBy = over.by === undefined;
  for (let ticks = 0; ticks < most * 60 && !playing.result; ticks++) {
    let asked = { right: 0, up: 0, isHeld: false };
    if (playing.stage === 'over') {
      const goal = isBy ? over.window : over.by!;
      if (!isBy && Math.hypot(goal.x - kit.at.x, goal.z - kit.at.z) < OVER.turnsIn) isBy = true;
      const { yaw, ...own } = pilot(kit, goal, ticks);
      playing.faces(yaw);
      asked = own;
    } else if (kit.next === 'throw') {
      const [{ at: a }, { at: b }] = over.rope.ends;
      const far = ({ x, z }: typeof a) => Math.hypot(x - kit.at.x, z - kit.at.z);
      const end = far(a) > far(b) ? a : b;
      const off = turnBy(kit.yaw, Math.atan2(kit.at.x - end.x, kit.at.z - end.z));
      asked = { right: -Math.max(-1, Math.min(1, off * 4)), up: 0, isHeld: kit.across !== undefined && kit.doing === 'aims across' && !isReaching(kit) };
    } else asked.isHeld = kit.across !== undefined && kit.across.tight < 0.9;
    playing.tick(1 / 60, { ...asked, press: asked.isHeld });
    playing.camera(1 / 60);
  }
}
