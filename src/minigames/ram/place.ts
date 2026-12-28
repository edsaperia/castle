// Where Dog's ram can be: before a doorway that her way goes on by, with nothing in it, floor enough to run at it, and
// somewhere behind her to see it from. It is walled up with loose stones, or there is a door in it that has jammed.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import type { Room } from '../../floorplan/floorPlan';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { OnTheWay } from '../barge/place';
import { inFrom, throughDoorways, type Doorway } from '../doorway';
import { measuredFact } from '../roomFacts';
import { sightFrom, viewFrom } from '../tug/place';
import { LANE, STANDS, STRIKES, WIDE } from './measures';

/** What shuts it. */
export type Shut = 'stones' | 'door';
export interface RamPlace extends Doorway {
  readonly camera: View;
  /** A door has room to swing open, into the room beyond: hinged on its left as she sees it, 1, or on its right, -1. */
  readonly hinge?: 1 | -1;
}

/** It is seen from behind her, so far in from the doorway, so far to one side and so high. */
const SEEN = { fars: [4.6, 4.2, 3.8, 3.4].map(metres), asides: [1.5, 1.1, 1.9, 0.7].map(metres), highs: [metres(1.5), metres(1.9)] } as const;
/** To either side the picture is to be open for so far, as nearly as can be. */
const ACROSS = [-0.75, -0.6, -0.45, -0.3, 0.3, 0.45, 0.6, 0.75];
const OPEN = metres(2.2);
/** No leaf of the castle's own doors has its middle nearer to the doorway's than this. */
const NO_LEAF = metres(2.4);

export const findRamPlace = (dressed: Pick<DressedCastle, 'storeys' | 'doors'>, level: Level, room: Room, way: OnTheWay = {}): Generator<void, RamPlace | undefined> =>
  measuredFact(dressed.storeys, level, room.id, `ram from ${way.from ?? ''} to ${way.to ?? ''}`, () => throughDoorways(dressed.storeys, level, room, way, { lane: LANE, fits: ({ width }, kind) => kind === 'doorway' && width >= WIDE.least && width <= WIDE.most }, (doorway, isClear) => {
    const { x, y, z } = doorway.at;
    if (dressed.doors.pieces.some(({ at }) => Math.abs(at[2] - y) < 1 && Math.hypot(at[0] - x, -at[1] - z) < NO_LEAF)) return undefined;
    const camera = seenFrom(level, doorway);
    if (!camera) return undefined;
    // Open, its leaf stands straight out from the side of the way that it is hinged at.
    const half = doorway.wide / 2;
    const hinge = ([1, -1] as const).find((side) => [0.35, 0.7, 1].every((k) => isClear(-metres(0.3) - half * 2 * k, -side * half)));
    return { ...doorway, camera, ...(hinge && { hinge }) };
  }));

function seenFrom(level: Level, place: Doorway): View | undefined {
  const point = (far: number, up: number, aside = 0) => { const { x, y, z } = inFrom(place, far, aside); return { x, y: y + metres(up), z }; };
  const half = place.wide / 2;
  const top = { ...point(0, 0), y: place.at.y + place.arch.top };
  const framed = [top, point(STANDS, 0), point(0, 0, half), point(0, 0, -half), point(STANDS + metres(0.4), 0.9)];
  const marks = [point(metres(0.35), 0.5), point(metres(0.35), 1.5), point(STRIKES, 0.6), point(STANDS, 0.6)];
  let best: { view: View; worth: number } | undefined;
  for (const high of SEEN.highs) for (const far of SEEN.fars) for (const aside of SEEN.asides) for (const side of [1, -1]) {
    const from = { ...inFrom(place, far, aside * side), y: place.at.y + high };
    const view = viewFrom(level, from, point(metres(0.7), 0.95), framed);
    if (!view) continue;
    // No pillar close by on either side is to fill the picture.
    const worth = ACROSS.filter((turn) => !level.cast!(from.x, from.y, from.z, -Math.sin(view.yaw + turn), 0, -Math.cos(view.yaw + turn), OPEN)).length;
    if ((!best || worth > best.worth) && marks.every(sightFrom(level, from))) best = { view, worth };
    if (best?.worth === ACROSS.length) return best.view;
  }
  return best?.view;
}

/** One anywhere in a castle, for a seed: in `inRoom` if one is named. */
export function* anyRamPlace(dressed: Pick<DressedCastle, 'storeys' | 'doors'>, level: Level, seed: number, inRoom?: string): Generator<void, RamPlace | undefined> {
  const rng = createRng((seed * 4721) ^ 0x3c9);
  const rooms = dressed.storeys.plan.rooms.filter(({ id, cells }) => (inRoom === undefined ? cells.length >= 2 : id === inRoom)).map((room) => ({ room, order: rng() })).sort((a, b) => a.order - b.order);
  for (const { room } of rooms) {
    const place = yield* findRamPlace(dressed, level, room);
    if (place) return place;
  }
  return undefined;
}

/** What shuts it, for a seed: by turns, where a door could swing. */
export const shutBy = ({ hinge }: RamPlace, seed: number): Shut => (hinge && createRng(seed * 7 + 5)() < 0.5 ? 'door' : 'stones');
