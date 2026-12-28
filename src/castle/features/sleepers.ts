// The house, asleep by day (docs/ASLEEP.md): the drawn curtains of a few bedchambers, and who is asleep behind them.
import * as THREE from 'three';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import type { GuardBody } from '../../guards/guards';
import { houseOf } from '../../houses';
import { hangingBar } from '../../props/hangingBar';
import { leavesOf } from '../doors';
import { feature } from '../feature';
import { FLOOR } from '../measures';
import { METRES_PER_UNIT } from '../../scale';
import { curtainsOver, sleepersIn, type Sleepers } from '../sleepers';

declare module '../feature' {
  interface Made { sleepers: Sleepers }
}

/** How lit they are, by what comes in between the curtains. */
const DIM = 0.3;

export const sleepers = feature({
  name: 'sleepers',

  make({ storeys, plan, windows, chance, made: { furnishings, lamps, doors } }) {
    if (plan.recipe.asleep !== 'by day') return { models: [], pieces: [], asleep: [] };
    const visited = new Set(plan.critical?.stops.flatMap((one) => (one.given ? [one.room] : [])) ?? []);
    const asleep = sleepersIn({ storeys, windows, furnishings, lamps, leavesIn: leavesOf(doors), chance, visited });
    const rooms = new Set(asleep.map(({ room }) => room));
    const drawn = windows.filter(({ room }) => rooms.has(room));
    for (const window of drawn) window.isCurtained = true;
    return { ...curtainsOver(drawn, storeys), asleep };
  },
  props: (own) => own,

  view: () => ({ castle: { dressed } }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    const { asleep } = dressed.sleepers;
    if (!source || !asleep.length) return {};
    const object = new THREE.Group();
    object.name = 'Asleep';
    const all = asleep.map(({ room, at: [x, y, z], facing }) => {
      const place = { x, y: z, z: -y, yaw: facing + Math.PI / 2 };
      const bar = hangingBar(FLOOR * METRES_PER_UNIT);
      bar.position.set(place.x, place.y, place.z);
      bar.rotation.y = place.yaw;
      (bar.material as THREE.MeshLambertMaterial).color.setScalar(DIM);
      object.add(bar);
      const body: GuardBody = { ...place, state: 'patrolling', awareness: 0, stride: 0, speed: 0, down: 0, hasLantern: false, isBareheaded: true, bar: place, act: { clip: 'asleep hanging' } };
      return { room, bar, body, guard: undefined as HouseGuard | undefined };
    });
    let seen: ReadonlySet<string> = new Set();
    let last = 0;
    void source.load();
    return {
      object,
      showFor: ({ rooms }) => {
        seen = rooms;
        for (const { room, bar } of all) bar.visible = rooms.has(room);
      },
      move(time) {
        const seconds = Math.min(0.1, Math.max(0, time - last));
        last = time;
        all.forEach((one, i) => {
          // Not before the castle is shown, for whatever is in it by then is kept where it is.
          if (!one.guard && source.model) object.add((one.guard = createHouseGuard(source.model, i)).object);
          one.guard?.show(one.body, seconds, DIM, seen.has(one.room));
        });
      },
      dispose() { for (const { guard } of all) guard?.dispose(); },
    };
  },
});
