// Where a treadwheel stands in the gate hall, and what is kept clear for it and its chains (docs/MACHINES.md). It is known
// before the hall is furnished and lit, from the plan alone.
import type { FloorPlan, Route } from '../../floorplan/floorPlan';
import { walkRound, walksOf } from '../askedRooms';
import { entrancesOf, inFrame } from '../entrances';
import type { Storeys } from '../storeys';
import { millStandsOn } from './millPlace';

/** Where a wheel stands: its cell in the gate hall, its middle in the front gate's frame, and to which side of the gate. */
export interface WheelSpot { readonly room: string; readonly floor: number; readonly cell: string; readonly along: number; readonly out: number; readonly side: 1 | -1 }

/** The cell beside the line in from the gate, and one behind those along the wall: so far from both, in grid units. */
const CELL = { aside: 1.707, in: [2, 3.2] } as const;
const known = new WeakMap<FloorPlan, WheelSpot | undefined>();

export function wheelSpotOf(storeys: Storeys): WheelSpot | undefined {
  const { plan } = storeys;
  if (known.has(plan)) return known.get(plan);
  const entrance = entrancesOf(plan)[0];
  const hall = plan.rooms.find(({ kind }) => kind === 'gateHall');
  let found: WheelSpot | undefined;
  if (hall && hall.floorsHigh > 1 && entrance.kind === 'gatehouse') {
    const walked = new Set(walksOf(plan).flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)));
    const beside = hall.cells.flatMap((cell): WheelSpot[] => {
      const [along, out] = inFrame(entrance, ...storeys.cells.get(cell)!.centre);
      if (Math.abs(Math.abs(along) - CELL.aside) > 0.1 || -out < CELL.in[0] || -out > CELL.in[1]) return [];
      return [{ room: hall.id, floor: hall.floor, cell, along, out, side: along > 0 ? 1 : -1 }];
    });
    // Seen from outside, on the left as one comes in, if both are free.
    beside.sort((a, b) => b.side - a.side);
    // Where somebody walks through both, they are to go round one, if they can.
    found = beside.find(({ cell }) => !walked.has(`${hall.floor} ${cell}`)) ?? beside.find((spot) => walkRound(plan, spot));
  }
  known.set(plan, found);
  return found;
}

const hasWheel = ({ plan: { recipe: { machine } } }: Storeys) => machine === 'treadwheel' || machine === 'all';

/** Whether the castle has the wheel, and so a front gate whose bridge and grilles move, and are not built with the stone and the doors. */
export const isGateWound = (storeys: Storeys): boolean => hasWheel(storeys) && wheelSpotOf(storeys) !== undefined;

/** Whether the wheel or its chains are in a cell, up to the vault: nothing is to hang there. */
export function isUnderChains(storeys: Storeys, room: string, cell: string): boolean {
  const spot = hasWheel(storeys) ? wheelSpotOf(storeys) : undefined;
  if (!spot || spot.room !== room) return false;
  const [along, out] = inFrame(entrancesOf(storeys.plan)[0], ...storeys.cells.get(cell)!.centre);
  return out > spot.out - 0.3 && along * spot.side > -0.3 && along * spot.side < CELL.aside + 0.3;
}

/** What the castle's machines stand on, which nothing else is to: told to the dressing before anything is furnished. */
export const machinesStandOn = (storeys: Storeys): readonly Route[] => {
  const spot = hasWheel(storeys) ? wheelSpotOf(storeys) : undefined;
  return [...(spot ? [[{ floor: spot.floor, cell: spot.cell }]] : []), ...millStandsOn(storeys)];
};
