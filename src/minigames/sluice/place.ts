// Where Dog stops a mill: at the hand wheel beside its stones, which holds the sluice up by a chain, on the floor that the
// mill keeps clear for it, and somewhere in the room that she and the wheel can be seen from.
import type { OpenCastle } from '../../castle/createCastle';
import { machinesInPlay } from '../../machines/live';
import type { Machine, Part } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { STANDING_WATER } from '../../castle/wetCellar';
import { inFrom } from '../doorway';
import { sightFrom, viewFrom } from '../tug/place';

/** Of the mill's parts, the one that is let go of to stop it. */
export const HAND_WHEEL = 'hand wheel';

/** Where she hauls at something: what a chain comes to her from. */
export interface HaulPlace {
  readonly room: string;
  /** Under the middle of the hand wheel, on the floor, and the way to it from where she hauls, level and of length 1. */
  readonly at: Vec;
  readonly out: { readonly x: number; readonly z: number };
  /** The wheel's middle and its radius. */
  readonly wheel: Vec;
  readonly radius: number;
  readonly camera: View;
}

export interface SluicePlace extends HaulPlace {
  /** Where the stones are seen to stop from, once she has let go, if there is anywhere. */
  readonly after?: View;
  /** In a castle whose mill has its water standing in a cellar, where that is seen to run off from: the head of its stair. */
  readonly down?: View;
}

/** How far from the wheel's middle she is in the middle of it, and how far that shifts either way. */
export const HAULS = { from: metres(1.35), shifts: metres(0.4) } as const;
const SEEN = { least: metres(1.6), most: metres(5.4), step: metres(0.4), highs: [metres(1.35), metres(1.9)], turns: 24 } as const;
const LEVEL = metres(0.08);

const millOf = (machines: readonly Machine[]) => machines.find(({ name }) => name === 'mill');
/** The mill as it goes, if the castle has one that can be stopped. */
export const millIn = (dressed: object): MachineRun | undefined => machinesInPlay(dressed).find(({ machine }) => machine.name === 'mill' && machine.parts.some(({ id }) => id === HAND_WHEEL));

/** At the stair's head the eye is so high and so far down it, and looks at a place so far down it and so low. */
const DOWN = { high: metres(1.7), on: metres(0.5), at: metres(4.4), low: metres(2.1) } as const;
function downTheStair(level: Level, water: Part | undefined): View | undefined {
  if (!water?.to) return undefined;
  const { at, to } = water;
  const far = Math.hypot(at.x - to.x, at.z - to.z);
  const on = (by: number, y: number) => ({ x: to.x + ((at.x - to.x) / far) * by, y: to.y + y, z: to.z + ((at.z - to.z) / far) * by });
  const [eye, mark] = [on(DOWN.on, DOWN.high), on(DOWN.at, -DOWN.low)];
  if (!sightFrom(level, eye)(on(DOWN.at, -DOWN.low + metres(0.2)))) return undefined;
  return { ...eye, yaw: Math.atan2(-(mark.x - eye.x), -(mark.z - eye.z)), pitch: Math.atan2(mark.y - eye.y, DOWN.at - DOWN.on) };
}

/** Where she is seen best from as she hauls at a chain from a place, if there is floor for her there. `sees` is how high the wheel has to be in sight, in metres, and `off` how far before it; from the side that `keepsTo` points to, if it is seen from there. It stops now and then as it looks. */
export function* haulsAt(level: Level, place: Pick<HaulPlace, 'at' | 'out'>, { sees, off, keepsTo }: { readonly sees: number; readonly off: number; readonly keepsTo?: { readonly x: number; readonly z: number } } = { sees: 1.7, off: 0 }): Generator<void, View | undefined> {
  const { at: { y }, out } = place;
  for (let far = HAULS.from - HAULS.shifts; far <= HAULS.from + HAULS.shifts + 1e-9; far += HAULS.shifts / 2) {
    const { x, z } = inFrom(place, far);
    const under = level.surfaceBelow(x, z, y + metres(0.5), y - metres(0.5));
    if (under === undefined || Math.abs(under - y) > LEVEL || level.nearest(x, z, y + metres(0.1), y + metres(0.8), metres(0.3))) return undefined;
  }
  yield;
  const point = (far: number, up: number) => { const { x, z } = inFrom(place, far); return { x, y: y + metres(up), z }; };
  const [near, end] = [HAULS.from - HAULS.shifts, HAULS.from + HAULS.shifts];
  const marks = [point(off, sees), point(near, 0.75), point(HAULS.from, 0.75), point(end, 0.75), point(end, 0.3)];
  const framed = [point(-metres(0.6), 1.7), point(-metres(0.6), 0), point(end + metres(0.45), 1.35), point(end + metres(0.45), 0)];
  const middle = point(HAULS.from / 2, 0.85);
  let best: { worth: number; view: View } | undefined;
  for (let i = 0; i < SEEN.turns; i++) {
    const turn = (i / SEEN.turns) * 2 * Math.PI;
    const isAside = keepsTo !== undefined && Math.cos(turn) * keepsTo.x + Math.sin(turn) * keepsTo.z > 0.2;
    for (const high of SEEN.highs) for (let far = SEEN.least; far <= SEEN.most; far += SEEN.step) {
      const from = { x: middle.x + Math.cos(turn) * far, y: y + high, z: middle.z + Math.sin(turn) * far };
      const view = viewFrom(level, from, middle, framed);
      if (!view) continue;
      const isInSight = sightFrom(level, from);
      // Square on to the chain is best.
      const square = Math.abs(Math.cos(turn) * out.z - Math.sin(turn) * out.x);
      const worth = (view.zoom / far) * (0.35 + 0.65 * square) + (isAside ? 100 : 0);
      if ((!best || worth > best.worth) && marks.every(isInSight)) best = { worth, view };
    }
    yield;
  }
  return best?.view;
}

/** Always the same for the same castle. It stops now and then as it looks. */
export function* findSluicePlace({ dressed, level }: { readonly dressed: Pick<OpenCastle['dressed'], 'machines'>; readonly level: Level }, inRoom?: string): Generator<void, SluicePlace | undefined> {
  const parts = millOf(dressed.machines)?.parts;
  const [wheel, stones] = [HAND_WHEEL, 'millstones'].map((id) => parts?.find((one) => one.id === id)) as (Part | undefined)[];
  if (!wheel || wheel.room === null || !stones || !level.cast || (inRoom !== undefined && inRoom !== wheel.room)) return undefined;
  // Its axle points in from the wall, and she hauls along the wall, away from the stones.
  const along = { x: -Math.sin(wheel.yaw), z: -Math.cos(wheel.yaw) };
  const side = Math.sign((stones.at.x - wheel.at.x) * along.x + (stones.at.z - wheel.at.z) * along.z);
  const out = { x: along.x * side, z: along.z * side };
  const before = { x: wheel.at.x - out.x * HAULS.from, z: wheel.at.z - out.z * HAULS.from };
  const y = level.surfaceBelow(before.x, before.z, stones.at.y + metres(0.6), stones.at.y - metres(0.6));
  if (y === undefined) return undefined;
  const place = { at: { x: wheel.at.x, y, z: wheel.at.z }, out };
  const camera = yield* haulsAt(level, place);
  if (!camera) return undefined;
  const point = (far: number, up: number) => { const { x, z } = inFrom(place, far); return { x, y: y + metres(up), z }; };
  // And then the stones on their frame, the pit wheel under them, and the hand wheel beside.
  const { x: sx, z: sz } = stones.at;
  const wide = stones.size + metres(0.3);
  const stone = (up: number, aside = 0) => ({ x: sx + out.x * aside, y: y + metres(up), z: sz + out.z * aside });
  const whole = [stone(3), stone(0.5), stone(2.4, wide), stone(2.4, -wide), { ...wheel.at }];
  let then: { worth: number; view: View } | undefined;
  for (let i = 0; i < SEEN.turns; i++) {
    const turn = (i / SEEN.turns) * 2 * Math.PI;
    for (const high of [metres(1.9), metres(2.9)]) for (let far = SEEN.least; far <= SEEN.most; far += SEEN.step) {
      const from = { x: sx + Math.cos(turn) * far, y: y + high, z: sz + Math.sin(turn) * far };
      const view = viewFrom(level, from, stone(1.7), whole);
      if (!view) continue;
      const worth = view.zoom / far;
      const isInSight = sightFrom(level, from);
      const face = { x: sx + Math.cos(turn) * (stones.size + metres(0.1)), y: y + metres(2.5), z: sz + Math.sin(turn) * (stones.size + metres(0.1)) };
      if ((!then || worth > then.worth) && [face, point(0, 1.7)].every(isInSight)) then = { worth, view };
    }
    yield;
  }
  const down = downTheStair(level, parts!.find(({ id }) => id === STANDING_WATER));
  return { room: wheel.room, ...place, wheel: wheel.at, radius: wheel.size, camera, ...(then && { after: then.view }), ...(down && { down }) };
}
