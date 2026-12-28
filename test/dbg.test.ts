import { it } from 'vitest';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { startShot } from '../src/minigames/shot/shot';
import { turnTo } from '../src/sums';
import { metres } from '../src/scale';
import { bareHall, TICK } from './helpers/shooters';
const M = metres(1);
it('dbg', () => {
  const run = startShot({ round: 1, seed: 1, feet: { x: -11 * M, y: 0, z: 0 }, yaw: -Math.PI / 2, pitch: 0, room: 'hall', marks: [{ kind: 'lantern', hook: { x: (7 - 11) * M, y: 2.12 * M, z: 0 }, chain: 0.4 * M, out: { x: -1, y: 0, z: 0 }, swing: 0, phase: 0 }] }, bareHall());
  for (let i = 0; i < 240; i++) {
    const [at, from] = [run.middle(0), run.camera];
    const to = { x: at.x - from.x, y: at.y + 0.08 * M - from.y, z: at.z - from.z };
    const side = turnTo(run.yaw, Math.atan2(-to.x, -to.z));
    const up = Math.atan2(to.y, Math.hypot(to.x, to.z)) - run.pitch;
    const gap = Math.hypot(side, up) || 1;
    const push = Math.min(1, gap / 0.03);
    run.tick(TICK, { right: (-side / gap) * push, up: (up / gap) * push, press: false, isHeld: i > 190 });
    if (i % 10 === 0 || i > 230) console.log(i, gap.toFixed(4), run.sight.toFixed(2), run.isOn, run.steady.toFixed(2));
  }
  run.tick(TICK, NOTHING_ASKED);
  for (let i = 0; i < 30; i++) run.tick(TICK, NOTHING_ASKED);
  console.log(run.happenings.map((h) => h.kind), run.hitAt, run.lastMiss);
});
