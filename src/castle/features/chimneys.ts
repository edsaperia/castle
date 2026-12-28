// The chimney of a kitchen, which smokes for as long as somebody keeps the fire in: it is seen from the road. Where the hearth
// has a machine on it, it smokes as that flue draws (docs/MACHINES.md), so that from outside one sees whether it is shut.
import { fireOf } from '../machines/hearthFire';
import { machinesInPlay } from '../../machines/live';
import { buildChimney, chimneysOver, type Chimney } from '../chimneys';
import { createChimneySmoke } from '../chimneySmoke';
import { feature } from '../feature';

declare module '../feature' {
  interface Made { chimneys: readonly Chimney[] }
}

/** What still finds its way up a flue that is shut. */
const LEAKS = 0.4;

export const chimneys = feature({
  name: 'chimneys',

  make(castle) {
    const made = chimneysOver(castle.made.furnishings, castle);
    for (const one of made) buildChimney(castle.outsideAt(one.at), one);
    return made;
  },

  view: () => ({ castle: { dressed }, sky }) => {
    if (!dressed.chimneys.length) return {};
    const smoke = createChimneySmoke(dressed.chimneys, sky, dressed.cloths.windWay);
    let isInSight = true;
    return {
      outside: smoke.object,
      showFor({ outside }) { isInSight = outside; },
      move(seconds) {
        if (!isInSight) return;
        dressed.chimneys.forEach(({ room }, i) => {
          const isShut = machinesInPlay(dressed).some((run) => run.machine.parts.some(({ id, kind }) => kind === 'flue' && fireOf(run, id)?.room === room && run.stateOf(id) !== 'going'));
          smoke.draws(i, isShut ? LEAKS : 1);
        });
        smoke.move(seconds);
      },
      dispose: smoke.dispose,
    };
  },
});
