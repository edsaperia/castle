// The gaoler at the dungeon's table (src/guards/gaoler.ts, docs/GUARDS.md): the castle's own house's guard without his
// helmet, asleep, in every castle that has a dungeon and is somebody's. A scene can take him over (src/guards/live.ts).
import * as THREE from 'three';
import { createGaoler, loudnessOf, type Noise } from '../../guards/gaoler';
import { gaolerInPlay, setSleepingGaoler } from '../../guards/live';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import { createHouseGuard, type HouseGuard } from '../../guards/storybook/view';
import { houseOf } from '../../houses';
import { castleNamed } from '../../campaign/castles';
import { SLEEPER } from '../../heist/lightSleeper';
import { underMachines } from '../../machines/cover';
import { feature } from '../feature';
import { gaolersHook } from '../gaolersHook';

/** How lit he is by the lamp on his wall, besides his candle. */
const LAMP = 0.75;
/** In the campaign's later castles he can be woken. Elsewhere he only stirs. */
const soundness = castleNamed(new URLSearchParams(globalThis.location?.search ?? '').get('castle'))?.isGaolerLight ? SLEEPER.soundness : 1;

export const gaoler = feature({
  name: 'gaoler',

  view: () => ({ castle: { dressed, dungeon } }) => {
    const house = houseOf(dressed.plan.seed);
    const source = house && GUARD_MODELS[house];
    if (!dungeon || !source) return {};
    const object = new THREE.Group();
    object.name = 'Gaoler';
    // With a hook on his belt he has no halberd: it stood across the end of the wire.
    const own = createGaoler({ at: dungeon.gaoler, soundness, isUnarmed: dressed.dungeon !== null && gaolersHook(dressed.plan, dressed.dungeon.places) !== undefined });
    setSleepingGaoler(dressed, own);
    let guard: HouseGuard | undefined;
    let [isSeen, last] = [false, 0];
    void source.load();
    // A crash near by makes him stir; one that a scene has is told by the scene.
    const hears = ({ detail }: Event & { detail?: Noise }) => { if (detail) own.hears(loudnessOf(underMachines(dressed, detail), dungeon.gaoler)); };
    globalThis.window?.addEventListener('heist-noise', hears);
    return {
      object,
      showFor: ({ rooms }) => { isSeen = rooms.has(dungeon.room); },
      move(time) {
        // Not before the castle is shown, for whatever is in it by then is kept where it is.
        if (!guard && source.model) object.add((guard = createHouseGuard(source.model)).object);
        const seconds = Math.min(0.1, Math.max(0, time - last));
        own.tick(seconds);
        guard?.show((gaolerInPlay(dressed) ?? own).body, seconds, LAMP, isSeen);
        last = time;
      },
      dispose() {
        globalThis.window?.removeEventListener('heist-noise', hears);
        guard?.dispose();
        setSleepingGaoler(dressed, undefined);
      },
    };
  },
});
