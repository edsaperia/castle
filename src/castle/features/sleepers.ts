// The house, asleep by day (docs/ASLEEP.md): the drawn curtains of a few bedchambers, and who is asleep behind them.
import * as THREE from 'three';
import { createGaoler, HOW_ASLEEP, loudnessOf, type Noise } from '../../guards/gaoler';
import { setAsleep } from '../../guards/live';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import { houseOf } from '../../houses';
import { GOOSE_SAYS, SLEEPER } from '../../heist/lightSleeper';
import { underMachines } from '../../machines/cover';
import { hangingBar } from '../../props/hangingBar';
import { leavesOf } from '../doors';
import { feature } from '../feature';
import { FLOOR } from '../measures';
import { METRES_PER_UNIT } from '../../scale';
import { createSittingGoose } from '../sittingGoose';
import { stayedBehind } from '../stayedBehind';
import { curtainsOver, sleepersIn, type Sleepers } from '../sleepers';

declare module '../feature' {
  interface Made { sleepers: Sleepers }
}

/** How lit they are, by what comes in between the curtains. */
const DIM = 0.3;

export const sleepers = feature({
  name: 'sleepers',

  make({ storeys, plan, windows, chance, made: { furnishings, lamps, doors } }) {
    // The one who didn't go out on the lake with the rest.
    if (plan.recipe.household === 'on the lake') return stayedBehind({ storeys, furnishings, lamps, leavesIn: leavesOf(doors) });
    // The bats, so far: the others have no pose for a bed's curtains yet.
    if (plan.recipe.asleep !== 'by day' || plan.recipe.house !== 'dangle') return { models: [], pieces: [], asleep: [] };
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
    const all = asleep.map(({ room, at: [x, y, z], facing, how }) => {
      const at = { x, y: z, z: -y, yaw: facing + Math.PI / 2 };
      const own = createGaoler({ at, soundness: SLEEPER.soundness, how: HOW_ASLEEP[how] });
      let bar: THREE.Mesh | undefined;
      if (how === 'hanging') {
        bar = hangingBar(FLOOR * METRES_PER_UNIT);
        bar.position.set(at.x, at.y, at.z);
        bar.rotation.y = at.yaw;
        (bar.material as THREE.MeshLambertMaterial).color.setScalar(DIM);
        object.add(bar);
      }
      return { room, at, bar, own, how, guard: undefined as HouseGuard | undefined, ...(how === 'curled' && { says: GOOSE_SAYS }) };
    });
    setAsleep(dressed, all);
    // A crash near by disturbs them, as it does the gaoler.
    const hears = ({ detail }: Event & { detail?: Noise }) => { if (detail) for (const { own, at } of all) own.hears(loudnessOf(underMachines(dressed, detail), at)); };
    globalThis.window?.addEventListener('heist-noise', hears);
    let seen: ReadonlySet<string> = new Set();
    let last = 0;
    void source.load();
    const goose = all.find(({ how }) => how === 'curled') && createSittingGoose();
    if (goose) object.add(goose.object);
    return {
      object,
      showFor: ({ rooms }) => {
        seen = rooms;
        for (const { room, bar } of all) if (bar) bar.visible = rooms.has(room);
      },
      move(time) {
        const seconds = Math.min(0.1, Math.max(0, time - last));
        last = time;
        all.forEach((one, i) => {
          if (one.how === 'curled') {
            one.own.tick(seconds);
            goose!.show(one.own, seconds, seen.has(one.room));
            return;
          }
          // Not before the castle is shown, for whatever is in it by then is kept where it is.
          if (!one.guard && source.model) object.add((one.guard = createHouseGuard(source.model, i)).object);
          one.own.tick(seconds);
          one.guard?.show(one.own.body, seconds, DIM, seen.has(one.room));
        });
      },
      dispose() {
        globalThis.window?.removeEventListener('heist-noise', hears);
        setAsleep(dressed, undefined);
        for (const { guard } of all) guard?.dispose();
        goose?.dispose();
      },
    };
  },
});
