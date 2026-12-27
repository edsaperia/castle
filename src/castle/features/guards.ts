// The guards of the prototype mode (src/guards/), and their drawing: a house's own where the castle is somebody's, and
// otherwise plain ones, their tabards in the castle's arms, painted with its flags. They walk only while the prototypes are on, and the page sets them going (src/guards/play.ts).
import { isIndoors } from '../storeys';
import { feature } from '../feature';
import { tabardPicture } from '../../materials/tabard';
import { guardsInPlay } from '../../guards/live';
import { GUARDS } from '../../guards/tuning';
import { createHouseGuardsView } from '../../guards/storybook/view';
import { houseOf } from '../../houses';
import type { GuardBody } from '../../guards/guards';
import type { InSight } from '../feature';

/** Beyond this a guard is too small to see: 90 m. */
const FURTHEST = 45;

export const guards = feature({
  name: 'guards',

  paint: tabardPicture,

  view: ({ camera }) => ({ castle: { dressed }, picture }) => {
    const view = createHouseGuardsView(GUARDS.most, picture!, houseOf(dressed.plan.seed));
    const { storeys } = dressed;
    let seen: InSight | undefined;
    /** Drawn with the room it is in, or with the outside. */
    const isSeen = ({ x, y, z }: GuardBody) => {
      if (!seen || Math.hypot(x - seen.eye.x, z - seen.eye.z) > FURTHEST) return false;
      const here = storeys.under(x, y, z);
      return isIndoors(here) ? seen.rooms.has(here.id) : seen.outside;
    };
    return {
      object: view.object,
      showFor: (inSight) => { seen = inSight; },
      move(time) {
        const play = guardsInPlay(dressed);
        if (!play) return view.hide();
        view.show(play.bodies(), isSeen, play.lightOf, camera, time);
      },
      dispose: view.dispose,
    };
  },
});
