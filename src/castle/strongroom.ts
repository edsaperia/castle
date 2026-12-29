// A castle's strongroom as one plays with it (#407; a player reads *vault*): where its door and its stand are, how far open
// the door is, and what opens it. The door is the castle's own: it is there to be seen before a heist and after it, and in
// *Only walk*, and nobody goes through it while it is shut. What opens it is the one thing that differs from castle to
// castle, and is a line in `OPENS`. Plain data and its state; `features/strongroom.ts` draws it.
import { CLOCK_BELLS } from '../machines/clock';
import { machinesInPlay } from '../machines/live';
import type { MachineRun } from '../machines/run';
import type { StrongroomOpener } from '../recipe/recipe';
import { distance } from '../architecture/plan';
import type { Point } from '../grid/grid';
import type { DressedCastle } from './dressCastle';
import { FLOOR, HALF_WALL, wayThrough } from './measures';
import { isDry, STANDING_WATER } from './wetCellar';
import { ownLeavesAt, type ShutDoorway } from './ownLeaves';
import type { ShutWay } from './shutWays';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import type { Storeys } from './storeys';

/** Where the thing worth most stands: in the cell that is furthest from the door. In plan, and the height of the floor. */
export type StandPlace = readonly [x: number, y: number, z: number];

export interface StrongroomPlace {
  room: string;
  /** The room that its door is seen from. */
  before: string;
  floor: number;
  /** The door. `out` faces the room before it. */
  door: ShutWay & Pick<ShutDoorway, 'room' | 'leaves'> & { readonly other: string };
  stand: StandPlace;
}

/** Its stand is so wide round its middle, with space to walk round it. */
export const STAND_ROOM = 0.24;

export function standIn({ plan, cells }: Pick<Storeys, 'plan' | 'cells'>): StandPlace | undefined {
  const own = plan.strongroom;
  const room = own && plan.rooms.find(({ id }) => id === own.room);
  if (!own || !room) return undefined;
  const door = middleOf(own.edge);
  // Not in the small cells between, which its walls lean in on.
  const roomy = Math.max(...room.cells.map((id) => cells.get(id)!.sides.reduce((sum, { length }) => sum + length, 0)));
  const [x, y] = room.cells.filter((id) => cells.get(id)!.sides.reduce((sum, { length }) => sum + length, 0) > roomy * 0.8).map((id) => cells.get(id)!.centre as Point)
    .sort((a, b) => distance(b, door) - distance(a, door))[0];
  return [x, y, (own.floor - 1) * FLOOR];
}

export function strongroomIn({ storeys, doors }: Pick<DressedCastle, 'storeys' | 'doors'>): StrongroomPlace | undefined {
  const { plan, cells } = storeys;
  const own = plan.strongroom;
  const stand = standIn(storeys);
  if (!own || !stand) return undefined;
  const { room, before, floor, edge, between: [, outside] } = own;
  const at = middleOf(edge);
  const [cx, cy] = cells.get(outside)!.centre;
  const long = distance(...edge);
  const across: Point = [(edge[1][1] - edge[0][1]) / long, -(edge[1][0] - edge[0][0]) / long];
  const out: Point = (cx - at[0]) * across[0] + (cy - at[1]) * across[1] > 0 ? across : [-across[0], -across[1]];
  const { width, top } = wayThrough('doorway', long);
  const doorway = { at: [...at, (floor - 1) * FLOOR] as const, out, half: width / 2, high: top, room: before, other: room };
  return { room, before, floor, stand, door: { ...doorway, thick: HALF_WALL * 2, leaves: ownLeavesAt(doors, doorway) } };
}

const middleOf = ([[ax, ay], [bx, by]]: readonly [Point, Point]): Point => [(ax + bx) / 2, (ay + by) / 2];

/** What each opener asks of the castle: whether the door is to stand open now. A castle with another way in adds its own here. */
export const OPENS: Readonly<Record<StrongroomOpener, (castle: { readonly dressed: DressedCastle }) => boolean>> = {
  // For as long as the star clock strikes: until a little after its last stroke, for they are 1.9 s apart.
  clock: ({ dressed }) => machinesInPlay(dressed).some((run) => run.machine.name === 'star clock' && [CLOCK_BELLS.hour, ...CLOCK_BELLS.quarters].some((bell) => run.rungAgo(bell) < STRIKES)),
  // Once the mill is stopped and the last of its water has run off from before the door.
  mill: ({ dressed }) => machinesInPlay(dressed).some((run) => run.machine.parts.some(({ id }) => id === STANDING_WATER) && isDry(run.movedOf(STANDING_WATER))),
  // Only the crew, by hand: Bat's key, Mouse at the lock, and Dog hauling at its wheel, who has it swing open (src/minigames/haul/).
  family: () => false,
};
const STRIKES = 2.6;

/** The strongroom of the castle being walked in. */
export interface Strongroom {
  readonly place: StrongroomPlace;
  /** How far open its door is: 0 shut, 1 wide. */
  readonly share: number;
  /** Whether somebody has been in it: from then on it stands open. */
  readonly isEntered: boolean;
  /** Opens it for good, or shuts it again as it was at first. */
  put(isOpen: boolean): void;
  /** Has it stand so far ajar, and nobody get through, for as long as somebody hauls at it; and with nothing, no more. */
  haul(share: number | undefined): void;
  /** Opens it for good, as it swings by itself. */
  swing(): void;
  /** `player` is whoever is walked, in the drawing's coordinates. */
  tick(seconds: number, player: { readonly x: number; readonly y: number; readonly z: number }): void;
}

const SWINGS = { opens: 1.8, shuts: 2.6 } as const;
/** It shuts on nobody: not while they are this near to its doorway's middle, on either side. */
const IN_THE_WAY = 0.75;

export function openStrongroom(castle: { readonly dressed: DressedCastle }, shut: Set<ShutWay>): Strongroom | undefined {
  const place = strongroomIn(castle.dressed);
  const opener = castle.dressed.storeys.plan.recipe.strongroom;
  if (!place || opener === 'none') return undefined;
  const { door } = place;
  let [share, isEntered] = [0, false];
  let hauled: number | undefined;
  const { storeys } = castle.dressed;
  const cells = new Set(storeys.plan.rooms.find(({ id }) => id === place.room)!.cells);
  /** Well inside, and not on its threshold. */
  const isIn = ({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }) =>
    Math.abs(y - door.at[2]) < 1 && cells.has(storeys.cellAt(x, -z) ?? '') && -((x - door.at[0]) * door.out[0] + (-z - door.at[1]) * door.out[1]) > 0.2;
  shut.add(door);
  const set = (to: number) => {
    share = to;
    if (share < 1) shut.add(door);
    else shut.delete(door);
  };
  return {
    place,
    get share() { return share; },
    get isEntered() { return isEntered; },
    put(isOpen) { [isEntered, hauled] = [isOpen, undefined]; set(isOpen ? 1 : 0); },
    haul(to) { hauled = to === undefined ? undefined : Math.min(0.9, Math.max(0, to)); },
    swing() { [isEntered, hauled] = [true, undefined]; },
    tick(seconds, { x, y, z }) {
      const [dx, dy] = [x - door.at[0], -z - door.at[1]];
      const isHere = Math.abs(y - door.at[2]) < 1;
      const isNear = isHere && Math.hypot(dx, dy) < IN_THE_WAY;
      if (hauled !== undefined) return set(hauled);
      if (isIn({ x, y, z })) isEntered = true;
      const isWanted = isEntered || OPENS[opener](castle);
      if (isWanted && share < 1) set(Math.min(1, share + seconds / SWINGS.opens));
      // Once it has begun to shut it is shut to everybody, but it does not begin on somebody in it.
      else if (!isWanted && share > 0 && !(share === 1 && isNear)) set(Math.max(0, share - seconds / SWINGS.shuts));
    },
  };
}
/**
 * What is heard of its door as it goes (docs/MACHINES.md has a gate's): the bolts drawn, and its hinges on the way; and as
 * it shuts, iron on stone. They are sounds that a gate's chain, bridge and grille have already, played low. And where a clock
 * opens it, each stroke of the hour all over the castle, for whoever is on the way there. Called each picture.
 */
export function strongroomEars(own: Strongroom, clock?: Pick<MachineRun, 'rungAgo'>): () => HeardAt[] {
  const { at: [x, y, z] } = own.place.door;
  const from = { at: { x, y: z + 0.6, z: -y }, room: own.place.before, near: metres(4), far: metres(45) };
  let [was, rung] = [own.share, clock?.rungAgo(CLOCK_BELLS.hour) ?? Infinity];
  const goes = (): HeardAt[] => {
    const [before, now] = [was, own.share];
    was = now;
    // Put open or shut in one go, for a heist begun again, it is not heard.
    if (now === before || Math.abs(now - before) > 0.5) return [];
    if (before === 0) return [{ name: 'armour lands', loud: 0.7, pitch: 0.45, ...from }, { name: 'rope creaks', loud: 1.2, pitch: 0.4, after: 0.2, ...from }];
    if (now === 0) return [{ name: 'sack lands', loud: 1.5, pitch: 0.5, ...from }, { name: 'armour lands', loud: 0.8, pitch: 0.4, after: 0.02, ...from }];
    if (before === 1) return [{ name: 'rope creaks', loud: 1.2, pitch: 0.45, ...from }];
    return [];
  };
  return () => {
    const ago = clock?.rungAgo(CLOCK_BELLS.hour) ?? Infinity;
    const isStroke = ago < rung;
    rung = ago;
    return isStroke ? [{ name: 'bell rings', loud: 0.35, pitch: 1.2 }, ...goes()] : goes();
  };
}

let current: { readonly dressed: object; readonly own: Strongroom | undefined } | undefined;
/** That of the castle that the page has, for its drawing to find. */
export const setStrongroomInPlay = (dressed: object, own: Strongroom | undefined): void => { current = { dressed, own }; };
export const strongroomInPlay = (dressed: object): Strongroom | undefined => (current?.dressed === dressed ? current.own : undefined);
