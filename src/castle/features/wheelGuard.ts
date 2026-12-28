// The guard who walks in a castle's treadwheel (src/guards/wheelGuard.ts, docs/GUARDS.md): the castle's own house's, as fast as
// the wheel goes round, and out of it to look when it stops. A scene can have him gone (`setWheelLeft`, src/guards/live.ts).
import * as THREE from 'three';
import { isWheelLeft } from '../../guards/live';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import { createWheelGuard, type WheelGuard } from '../../guards/wheelGuard';
import { houseOf } from '../../houses';
import { machinesInPlay } from '../../machines/live';
import type { GuardBody } from '../../guards/guards';
import { feature, type InSight } from '../feature';
import { isIndoors } from '../storeys';

/** How lit he is by the hall. */
const HALL = 0.7;

export const wheelGuard = feature({
  name: 'wheel guard',

  view: () => ({ castle: { dressed } }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    const found = dressed.machines.flatMap(({ name, parts }) => parts.filter(({ kind, room }) => kind === 'treadwheel' && room !== null).map((part) => ({ name, part })))[0];
    if (!source || !found) return {};
    const { name, part } = found;
    const object = new THREE.Group();
    object.name = 'Guard in the wheel';
    let own: WheelGuard | undefined;
    let guard: HouseGuard | undefined;
    let seen: InSight | undefined;
    let last = 0;
    const { storeys } = dressed;
    /** With the room he is in, or the outside, wherever he has been sent. */
    const isSeen = ({ x, y, z }: GuardBody) => { const here = storeys.under(x, y + 0.1, z); return seen !== undefined && (isIndoors(here) ? seen.rooms.has(here.id) : seen.outside); };
    void source.load();
    return {
      object,
      showFor: (inSight) => { seen = inSight; },
      move(time) {
        if (!guard && source.model) object.add((guard = createHouseGuard(source.model)).object);
        const seconds = Math.min(0.1, Math.max(0, time - last));
        last = time;
        const run = machinesInPlay(dressed).find(({ machine }) => machine.name === name);
        if (!run) return;
        if (isWheelLeft(dressed)) {
          // Back again, he begins in the wheel.
          if (own) guard?.show(own.body, seconds, HALL, false);
          else guard?.object.traverse((part) => { part.visible = false; });
          own = undefined;
          return;
        }
        own ??= createWheelGuard(run, part);
        own.tick(seconds);
        const { body } = own;
        guard?.show(body, seconds, HALL, isSeen(body));
      },
      dispose() {
        guard?.dispose();
      },
    };
  },
});
