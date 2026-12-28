// Somebody who plays Bat's scene over the roofs through to its end (`rover`, in src/minigames/roofs/pilot.ts).
import type { overRoofs } from '../../src/minigames/roofs/overPage';

export function rove(playing: ReturnType<typeof overRoofs>, most = 60): void {
  for (let ticks = 0; ticks < most * 60 && !playing.result; ticks++) {
    playing.tick(1 / 60, playing.practised());
    playing.camera(1 / 60);
  }
}
