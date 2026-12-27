// A drop drawn by hand, for its rules: an oval over a bare floor, with whoever is asked for under it.
import type { Drop } from '../../src/minigames/drop/lay';
import { STEPS } from '../../src/minigames/drop/lay';
import { FLYING } from '../../src/minigames/drop/measures';
import type { Oval } from '../../src/minigames/drop/space';
import { landingOf } from '../../src/minigames/drop/space';
import { MEASURES } from '../../src/minigames/drop/measures';
import { THINGS, type ThingName } from '../../src/minigames/drop/things';
import type { Round } from '../../src/minigames/frame';

/** 16 m by 12, 4.6 m up. */
export const OVAL: Oval = { room: 'hall', x: 0, z: 0, y: 2.3, floor: 0, half: [4, 3], along: 0, length: 22.1 };
export const thing = (name: ThingName) => THINGS.find((one) => one.name === name)!;
/** Where something let go so far along its middle comes down. */
export const under = (s: number, name: ThingName, round: Round = 1) => {
  const { x, z } = landingOf(OVAL, s, 0, 0, MEASURES[round].speed, thing(name).drag, 0);
  return { x, y: 0, z };
};
export function dropOf(more: Partial<Drop> = {}): Drop {
  return {
    round: 1, seed: 1, oval: OVAL, room: Array.from({ length: STEPS }, () => ({ left: FLYING.furthest, right: FLYING.furthest })), from: 0,
    things: [thing('key')], friend: { ...under(4, 'key'), yaw: 0 }, guards: [], ends: { ...under(4, 'key'), yaw: 0 }, seat: { x: 0, y: 5, z: 7, yaw: 0, pitch: -0.6 }, ...more,
  };
}
