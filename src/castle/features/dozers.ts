// The guards who have nodded off on the floor in a heist (src/heist/dozing.ts, docs/heist/rounds.md): drawn, and
// disturbed by a crash, as whoever else sleeps in the house is (sleepers.ts). It draws nothing until there are some.
import * as THREE from 'three';
import { castleNamed } from '../../campaign/castles';
import { createGaoler, HOW_ASLEEP, loudnessOf, type Noise } from '../../guards/gaoler';
import { dozingIn, setDozers, type AsleepIn, type Dozer } from '../../guards/live';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import { DOZING, isHouseOut, soundnessOf } from '../../heist/dozing';
import { LEFT_BEHIND_SAYS } from '../../heist/lightSleeper';
import { houseOf } from '../../houses';
import { underMachines } from '../../machines/cover';
import { feature } from '../feature';

/** How lit he is, in a room with its candles burning. */
const LIT = 0.7;
const isLight = castleNamed(new URLSearchParams(globalThis.location?.search ?? '').get('castle'))?.isGaolerLight;

export const dozers = feature({
  name: 'dozers',

  view: () => ({ castle: { dressed } }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    if (!source) return {};
    const object = new THREE.Group();
    object.name = 'Dozing';
    let where: readonly Dozer[] = [];
    let all: (AsleepIn & { at: Dozer['at']; guard?: HouseGuard })[] = [];
    let seen: ReadonlySet<string> = new Set();
    let last = 0;
    const clear = () => {
      for (const { guard } of all) { if (guard) object.remove(guard.object); guard?.dispose(); }
      all = [];
    };
    const hears = ({ detail }: Event & { detail?: Noise }) => { if (detail) for (const { own, at } of all) own.hears(loudnessOf(underMachines(dressed, detail), at)); };
    globalThis.window?.addEventListener('heist-noise', hears);
    return {
      object,
      showFor: ({ rooms }) => { seen = rooms; },
      move(time) {
        const seconds = Math.min(0.1, Math.max(0, time - last));
        last = time;
        const now = dozingIn(dressed);
        if (now !== where) {
          where = now;
          // Whoever was there already sleeps on.
          const were = all;
          for (const { at, guard } of were) if (guard && !where.some((one) => one.at === at)) { object.remove(guard.object); guard.dispose(); }
          all = where.map(({ room, at }) => were.find((one) => one.at === at) ?? ({ room, at, ears: DOZING.ears, ...(isHouseOut(dressed) && { says: LEFT_BEHIND_SAYS }), own: createGaoler({ at, soundness: soundnessOf(isLight), how: HOW_ASLEEP.lying }) }));
          setDozers(dressed, all.length ? all : undefined);
        }
        all.forEach((one, i) => {
          if (!one.guard && source.model) object.add((one.guard = createHouseGuard(source.model, i + 3)).object);
          one.own.tick(seconds);
          one.guard?.show(one.own.body, seconds, LIT, seen.has(one.room));
        });
      },
      dispose() {
        globalThis.window?.removeEventListener('heist-noise', hears);
        clear();
        setDozers(dressed, undefined);
      },
    };
  },
});
