// The guard who walks in a castle's treadwheel (docs/MACHINES.md): the castle's own house's, as fast as the wheel goes round.
import * as THREE from 'three';
import type { GuardBody } from '../../guards/guards';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import { houseOf } from '../../houses';
import { machinesInPlay } from '../../machines/live';
import { TREADWHEEL } from '../../props/treadwheel';
import { metres } from '../../scale';
import { feature } from '../feature';

/** How lit he is by the hall. */
const HALL = 0.7;

export const wheelGuard = feature({
  name: 'wheel guard',

  view: () => ({ castle: { dressed } }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    const found = dressed.machines.flatMap(({ name, parts }) => parts.filter(({ kind, room }) => kind === 'treadwheel' && room !== null).map((part) => ({ name, part })))[0];
    if (!source || !found) return {};
    const { name, part: { id, at, yaw, rate, room } } = found;
    const object = new THREE.Group();
    object.name = 'Guard in the wheel';
    // Along the wheel's own z, the way its floor goes, and so to walk on the spot he faces the other way than it carries him.
    const faces = yaw + (rate > 0 ? Math.PI : 0);
    let guard: HouseGuard | undefined;
    let [isSeen, last] = [false, 0];
    void source.load();
    return {
      object,
      showFor: ({ rooms }) => { isSeen = rooms.has(room!); },
      move(time) {
        if (!guard && source.model) object.add((guard = createHouseGuard(source.model)).object);
        const seconds = Math.min(0.1, Math.max(0, time - last));
        last = time;
        const run = machinesInPlay(dressed).find(({ machine }) => machine.name === name);
        const speed = Math.abs(rate) * metres(TREADWHEEL.floor) * (run?.speedOf(id) ?? 0);
        const body: GuardBody = { x: at.x, y: at.y - metres(TREADWHEEL.floor), z: at.z, yaw: faces, state: 'patrolling', awareness: 0, stride: 0, speed, down: 0, hasLantern: true, act: { clip: 'treads' } };
        guard?.show(body, seconds, HALL, isSeen);
      },
      dispose: () => guard?.dispose(),
    };
  },
});
