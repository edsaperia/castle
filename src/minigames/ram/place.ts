// Where Dog's ram can be: before a doorway or an arch that her way goes on by, with floor enough to run at it, and somewhere
// behind her to see it from. It is walled up with loose stones, or the door in it has jammed: the castle's own, if it has one.
import type { DressedCastle } from '../../castle/dressCastle';
import { hungAt, ownLeavesAt, type ShutDoorway } from '../../castle/ownLeaves';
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
  /** The door that can be jammed in it, which opens into the room beyond: the castle's own, or a plain one where there is none and room for it. */
  readonly door?: ShutDoorway;
}

/** It is seen from behind her, so far in from the doorway, so far to one side and so high. */
const SEEN = { fars: [4.6, 4.2, 3.8, 3.4].map(metres), asides: [1.5, 1.1, 1.9, 0.7].map(metres), highs: [metres(1.5), metres(1.9)] } as const;
/** To either side the picture is to be open for so far, as nearly as can be. */
const ACROSS = [-0.75, -0.6, -0.45, -0.3, 0.3, 0.45, 0.6, 0.75];
const OPEN = metres(2.2);
export const findRamPlace = (dressed: Pick<DressedCastle, 'storeys' | 'doors'>, level: Level, room: Room, way: OnTheWay = {}): Generator<void, RamPlace | undefined> =>
  measuredFact(dressed.storeys, level, room.id, `ram from ${way.from ?? ''} to ${way.to ?? ''}`, () => throughDoorways(dressed.storeys, level, room, way, { lane: LANE, fits: ({ width }) => width >= WIDE.least && width <= WIDE.most }, (doorway) => {
    const camera = seenFrom(level, doorway);
    if (!camera) return undefined;
    const door = doorIn(doorway, dressed, level);
    return { ...doorway, camera, ...(door && { door }) };
  }));

/** An arch wider than this has no door. */
const DOOR_WIDEST = metres(2);

function doorIn({ at: { x, y, z }, out, wide, arch, room, beyond }: Doorway, { doors }: Pick<DressedCastle, 'doors'>, level: Level): ShutDoorway | undefined {
  if (beyond === undefined || wide > DOOR_WIDEST) return undefined;
  // Doors stand on the storey's own height.
  const at = [x, -z, Math.round(y)] as const;
  const doorway = { at, out: [out.x, -out.z] as const, half: wide / 2, high: arch.top, room: beyond };
  const own = ownLeavesAt(doors, { ...doorway, other: room });
  // One that opens towards her is no door to shoulder.
  if (own.length) return own.every((leaf) => leaf.room === beyond) ? { ...doorway, leaves: own } : undefined;
  // A plain one needs room to stand open.
  const isFree = hungAt(doorway).every(({ hand, open }) => [0.4, 0.75, 1].every((k) => {
    const along = (hand === 'left' ? 1 : -1) * wide * k;
    return !level.nearest(open.x + Math.cos(open.turn) * along, -(open.y + Math.sin(open.turn) * along), y + metres(0.1), y + metres(1.8), metres(0.08));
  }));
  return isFree ? doorway : undefined;
}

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

/** What shuts it, for a seed: the castle's own door, if it has one that opens the right way; or else by turns, where there can be one. */
export const shutBy = ({ door }: RamPlace, seed: number): Shut => (door && (door.leaves || createRng(seed * 7 + 5)() < 0.5) ? 'door' : 'stones');
