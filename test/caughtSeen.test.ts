// As a guard has one of the crew by the scruff, both of them are to be seen (#429: strangers were told "Got you!" before a
// bare wall, on a threshold, with nobody in the picture).
import { beforeAll, describe, expect, it } from 'vitest';
import { createSnuffed } from '../src/castle/snuffed';
import { turnBetween, yawTowards } from '../src/guards/senses';
import { evading } from '../src/minigames/evade/onPage';
import { watchIn, type Watch } from '../src/minigames/evade/place';
import { isClearIn } from '../src/minigames/evade/sight';
import type { Round } from '../src/minigames/frame';
import type { View } from '../src/player/walk';
import { metres } from '../src/scale';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';
import { stickFor } from './helpers/playEvade';

const [TICK, ROUNDS] = [1 / 60, [1, 2, 3] as const];
type Scene = ReturnType<typeof evading>;
interface Watched { castle: HeistCastle; watches: readonly Watch[] }

/** Somebody who goes by the way that was found so late that he may be looking, up to a second after they are held up. */
function caughtIn({ castle }: Watched, watch: Watch, late: number): { scene: Scene; view: View } | undefined {
  const scene = evading({ ...castle, snuffed: createSnuffed(), plan: castle.dressed.plan, onLand: {} } as unknown as Parameters<typeof evading>[0], watch);
  const { run } = scene;
  while (!run.result && run.time < watch.period * 2 + late && !((run.heldFor ?? 0) > 1)) scene.tick(TICK, { ...stickFor(run, late), press: false, isHeld: false });
  if (run.heldFor === undefined) { scene.dispose(); return undefined; }
  let view = {} as View;
  for (let i = 0; i < 30; i++) view = scene.camera(TICK);
  scene.dispose();
  return { scene, view };
}
/** So late in turn: each has a hook of its own, for one of them takes seconds. Of a longer round than the last of these, the rest is not tried. */
const LATE = Array.from({ length: 12 }, (_, i) => 1 + 1.5 * i);

let all: readonly Watched[];
firstHeistInHooks({ what: 'a scene past the guards in two rounds', least: 3, has: (castle, seed): Watched | undefined => {
  const watches = ROUNDS.flatMap((round: Round) => watchIn(castle.dressed.storeys, castle.level, round, seed) ?? []);
  return watches.length > 1 ? { castle, watches } : undefined;
} }, (_, __, found) => { all = found; });

describe.each([0, 1, 2])('caught, in the castle %i after the first with scenes past the guards', (nth) => {
  const caught: { scene: Scene; view: View }[] = [];
  for (const which of [0, 1, 2]) {
    let isCaught = false;
    for (const late of LATE) beforeAll(() => {
      const watch = all[nth].watches[which];
      // Not every scene has him looking just as they come by.
      if (isCaught || !watch || late >= watch.period) return;
      const one = caughtIn(all[nth], watch, late);
      if (one) caught.push(one);
      isCaught = one !== undefined;
    });
  }
  it('both of them are in the picture', () => {
    expect(caught.length).toBeGreaterThan(0);
    const isClear = isClearIn(all[nth].castle.level);
    for (const { scene: { run }, view } of caught) for (const who of [run.player, run.guards[run.heldBy!]]) {
      expect(isClear(view, { x: who.x, y: who.y + metres(1), z: who.z })).toBe(true);
      // And within it, on the narrowest of screens, and not over the whole of it.
      expect(Math.abs(turnBetween(view.yaw, yawTowards(view, who)))).toBeLessThan(0.6);
      expect(Math.hypot(who.x - view.x, who.z - view.z)).toBeGreaterThan(metres(0.6));
    }
  });
});
