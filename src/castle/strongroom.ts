// A castle's strongroom as one plays with it (#407; a player reads *vault*): where its door and its stand are, how far open
// the door is, and what opens it. The door is the castle's own: it is there to be seen before a heist and after it, and in
// *Only walk*, and nobody goes through it while it is shut. What opens it is the one thing that differs from castle to
// castle, and is a line in `OPENS`. Plain data and its state; `features/strongroom.ts` draws it.
import { CLOCK_BELLS } from '../machines/clock';
import { machinesInPlay } from '../machines/live';
import type { StrongroomOpener } from '../recipe/recipe';
import { distance } from '../architecture/plan';
import type { Point } from '../grid/grid';
import type { DressedCastle } from './dressCastle';
import { FLOOR, HALF_WALL, wayThrough } from './measures';
import { isDry, STANDING_WATER } from './wetCellar';
import { ownLeavesAt, type ShutDoorway } from './ownLeaves';
import type { ShutWay } from './shutWays';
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
  // Nothing yet: it is to be Mouse's lock with Bat's key, and then Dog's haul on the wheel (#407). The crown tried by itself has it open already (src/minigames/paw/).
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
    put(isOpen) { isEntered = isOpen; set(isOpen ? 1 : 0); },
    tick(seconds, { x, y, z }) {
      const [dx, dy] = [x - door.at[0], -z - door.at[1]];
      const isHere = Math.abs(y - door.at[2]) < 1;
      const isNear = isHere && Math.hypot(dx, dy) < IN_THE_WAY;
      const inside = -(dx * door.out[0] + dy * door.out[1]);
      if (share === 1 && isNear && inside > 0.2) isEntered = true;
      const isWanted = isEntered || OPENS[opener](castle);
      if (isWanted && share < 1) set(Math.min(1, share + seconds / SWINGS.opens));
      // Once it has begun to shut it is shut to everybody, but it does not begin on somebody in it.
      else if (!isWanted && share > 0 && !(share === 1 && isNear)) set(Math.max(0, share - seconds / SWINGS.shuts));
    },
  };
}
let current: { readonly dressed: object; readonly own: Strongroom | undefined } | undefined;
/** That of the castle that the page has, for its drawing to find. */
export const setStrongroomInPlay = (dressed: object, own: Strongroom | undefined): void => { current = { dressed, own }; };
export const strongroomInPlay = (dressed: object): Strongroom | undefined => (current?.dressed === dressed ? current.own : undefined);
