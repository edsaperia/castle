// Where a guard can go up with a mill's hoist: where Dog has floor at its hand wheel (the sluice's own place), he has floor by
// the rope, and there is somewhere that both are seen from, she the nearer, he from the floor to as high as it takes him.
import type { OpenCastle } from '../../castle/createCastle';
import type { Part } from '../../machines/machine';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import type { Vec } from '../../play/vec';
import { metres } from '../../scale';
import { inFrom } from '../doorway';
import { findSluicePlace, HAULS, type SluicePlace } from '../sluice/place';
import { sightFrom, viewFrom } from '../tug/place';
import { HOIST } from './hoist';

export interface HoistPlace {
  readonly sluice: SluicePlace;
  /** The floor under the rope; and the way in from the wall, level and of length 1. Beside is `sluice.out`, away from the stones. */
  readonly rope: Vec;
  readonly inwards: { readonly x: number; readonly z: number };
  /** So high the rope's end goes. */
  readonly rises: number;
  readonly camera: View;
  /** Him as he hangs up there, from nearer by, if there is anywhere. */
  readonly after?: View;
}

/** Of the hoist's height, this is over what its rope's end rises by: the sack that is on it else, and the pulley (`sackHoist`). */
const OVER = 0.7;
/** Where he is by the rope, in metres from it, inwards and to her side: on it, where he looks from, where he lays his things, and where he was at work. */
export const HIS = { on: [0.2, 0], out: [1, 0.15], near: [0.5, 0.05], lays: [0.75, 0.45], works: [1.2, 0.75] } as const;
const SEEN = { least: metres(1.2), most: metres(6.8), step: metres(0.3), highs: [1, 1.4, 1.9].map(metres), turns: 48 } as const;

export const byRope = ({ rope, inwards, sluice: { out } }: Pick<HoistPlace, 'rope' | 'inwards' | 'sluice'>) => (inside: number, beside: number, up = 0): Vec =>
  ({ x: rope.x + metres(inwards.x * inside + out.x * beside), y: rope.y + metres(up), z: rope.z + metres(inwards.z * inside + out.z * beside) });

/** Always the same for the same castle. It stops now and then as it looks. */
export function* findHoistPlace(castle: { readonly dressed: Pick<OpenCastle['dressed'], 'machines'>; readonly level: Level }, inRoom?: string): Generator<void, HoistPlace | undefined> {
  const parts = castle.dressed.machines.find(({ name }) => name === 'mill')?.parts;
  const [hoist, stones] = [HOIST, 'millstones'].map((id) => parts?.find((one) => one.id === id)) as (Part | undefined)[];
  if (!hoist || !stones) return undefined;
  const sluice = yield* findSluicePlace(castle, inRoom);
  if (!sluice) return undefined;
  const { level } = castle;
  const long = Math.hypot(hoist.at.x - stones.at.x, hoist.at.z - stones.at.z);
  const inwards = { x: (hoist.at.x - stones.at.x) / long, z: (hoist.at.z - stones.at.z) / long };
  // The rope hangs from the pulley's far side.
  const rope = { x: hoist.at.x + inwards.x * 0.1, y: sluice.at.y, z: hoist.at.z + inwards.z * 0.1 };
  const place = { sluice, rope, inwards, rises: hoist.size - OVER };
  const by = byRope(place);
  if (Object.values(HIS).some(([inside, beside]) => { const { x, y, z } = by(inside, beside); return level.nearest(x, z, y + 0.1, y + 0.8, metres(0.2)) !== undefined; })) return undefined;
  const dog = (far: number, up: number): Vec => { const { x, z } = inFrom(sluice, far); return { x, y: sluice.at.y + metres(up), z }; };
  const [near, end] = [HAULS.from - HAULS.shifts, HAULS.from + HAULS.shifts];
  const up = place.rises * 2;
  const marks = [dog(near, 0.75), dog(end, 0.75), by(0.3, 0, 0.6), by(0.3, 0, 1.5), by(0.3, 0, up + 1.2), by(0.75, 0.45, 0.3)];
  const framed = [dog(end + metres(0.1), 1.1), dog(end + metres(0.1), 0.3), by(0.2, 0, up + 1.9), by(0.2, 0, 0.1), by(HIS.works[0] + 0.3, HIS.works[1], 0.5)];
  const middle = { x: (dog(HAULS.from, 0).x + rope.x) / 2, z: (dog(HAULS.from, 0).z + rope.z) / 2 };
  let best: { worth: number; view: View } | undefined;
  for (let i = 0; i < SEEN.turns; i++) {
    const turn = (i / SEEN.turns) * 2 * Math.PI;
    for (const high of SEEN.highs) for (let far = SEEN.least; far <= SEEN.most; far += SEEN.step) {
      const from = { x: middle.x + Math.cos(turn) * far, y: rope.y + high, z: middle.z + Math.sin(turn) * far };
      const view = viewFrom(level, from, { ...middle, y: rope.y + metres(1.5) }, framed);
      if (!view) continue;
      const to = (mark: Vec) => Math.hypot(mark.x - from.x, mark.z - from.z);
      const [hers, his] = [to(dog(HAULS.from, 0)), to(rope)];
      // Both large, she the larger, and apart in the picture.
      const wayTo = (mark: Vec) => Math.atan2(mark.x - from.x, mark.z - from.z);
      const between = Math.abs(Math.atan2(Math.sin(wayTo(dog(HAULS.from, 0)) - wayTo(rope)), Math.cos(wayTo(dog(HAULS.from, 0)) - wayTo(rope))));
      const worth = (view.zoom / his) * Math.min(1.3, his / hers) * Math.min(1, between / 0.45);
      if ((!best || worth > best.worth) && marks.every(sightFrom(level, from))) best = { worth, view };
    }
    yield;
  }
  if (!best) return undefined;
  // From beside him, for his face and his paws are towards the stones, on her side of the rope if it can be, looking up a little; and never from under the stones, whose timbers are open to a look but fill the picture.
  const him = [by(0.25, 0, up + 1.75), by(0.25, 0, up + 0.1), by(0.25, 0.5, up + 1), by(0.25, -0.5, up + 1)];
  let then: { worth: number; view: View } | undefined;
  for (let i = 0; i < SEEN.turns; i++) {
    const turn = (i / SEEN.turns) * 2 * Math.PI;
    const [inside, beside] = [Math.cos(turn) * inwards.x + Math.sin(turn) * inwards.z, Math.cos(turn) * sluice.out.x + Math.sin(turn) * sluice.out.z];
    if (inside < 0) continue;
    for (const far of [2.2, 2.7, 3.2].map(metres)) {
      const from = { x: rope.x + Math.cos(turn) * far, y: rope.y + metres(1.5), z: rope.z + Math.sin(turn) * far };
      const view = viewFrom(level, from, by(0.2, 0, up + 0.85), him);
      const worth = view ? view.zoom / far + 0.1 * beside - 1.2 * Math.max(0, inside - 0.15) : 0;
      if (view && (!then || worth > then.worth) && him.slice(0, 2).every(sightFrom(level, from))) then = { worth, view };
    }
  }
  return { ...place, camera: best.view, ...(then && { after: then.view }) };
}
