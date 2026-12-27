// The gaoler at the dungeon's table (src/guards/gaoler.ts, docs/GUARDS.md): the castle's own house's guard without his
// helmet, asleep, in every castle that has a dungeon and is somebody's. A scene can take him over (src/guards/live.ts).
import * as THREE from 'three';
import { createGaoler } from '../../guards/gaoler';
import { gaolerInPlay } from '../../guards/live';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import { houseOf } from '../../houses';
import { feature } from '../feature';

/** How lit he is by the lamp on his wall, besides his candle. */
const LAMP = 0.75;

export const gaoler = feature({
  name: 'gaoler',

  view: () => ({ castle: { dressed, dungeon } }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    if (!dungeon || !source) return {};
    const object = new THREE.Group();
    object.name = 'Gaoler';
    const own = createGaoler({ at: dungeon.gaoler, soundness: 1 });
    let guard: HouseGuard | undefined;
    let [isSeen, last] = [false, 0];
    void source.load();
    return {
      object,
      showFor: ({ rooms }) => { isSeen = rooms.has(dungeon.room); },
      move(time) {
        // Not before the castle is shown, for whatever is in it by then is kept where it is.
        if (!guard && source.model) object.add((guard = createHouseGuard(source.model)).object);
        guard?.show((gaolerInPlay(dressed) ?? own).body, Math.min(0.1, Math.max(0, time - last)), LAMP, isSeen);
        last = time;
      },
      dispose: () => guard?.dispose(),
    };
  },
});
