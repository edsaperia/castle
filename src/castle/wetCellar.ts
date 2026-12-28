// The wet cellar of a castle with a mill (docs/MACHINES.md): a small room below the river, down a stair by the millstones. While
// the sluice lets the river in, its water stands there, half way up the stair; and once it is shut, it runs off, slowly enough
// to watch. Behind the water there can be the castle's strongroom (`strongroom.ts`), whose door stands open for as long as it is gone.
import type { Point } from '../grid/grid';
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import { digWetCellar } from '../floorplan/underground';
import { distance } from '../architecture/plan';
import { planCellsOf } from '../architecture/planCells';
import type { Part } from '../machines/machine';
import { BANK } from '../terrain/channel';
import { millStandsOn, millWallOf } from './machines/millPlace';
import type { ShutWay } from './shutWays';
import { Storeys } from './storeys';

/** The river's own height, and just under the cellar's floor. */
export const STANDS = { high: -BANK.river, low: -2.03 } as const;
/** It has run off in so many seconds, and has come in again in so many. */
const TAKES = { off: 14, in: 9 } as const;
/** So little of it is left, and one can go down. */
const DRY = 0.04;
export const STANDING_WATER = 'standing water';

/** Digs it, for a heist's castle that asks for it and has a mill to stop, if there is space by the mill: and with it the strongroom behind it, where the mill is to open that. */
export function withWetCellar(plan: FloorPlan): FloorPlan {
  const { recipe: { wetCellar, strongroom }, critical } = plan;
  const hidesVault = strongroom === 'mill';
  if (!(wetCellar || hidesVault) || !critical) return plan;
  const storeys = new Storeys(plan);
  const mill = millWallOf(storeys)?.room;
  return mill ? digWetCellar(plan, mill, new Set(millStandsOn(storeys).flatMap((route) => route.map(({ cell }) => cell))), hidesVault) : plan;
}

/** Whether the river stands before the castle's vault, till its mill is stopped. */
export const isBeforeVault = ({ wetCellar, strongroom, recipe }: Pick<FloorPlan, 'wetCellar' | 'strongroom' | 'recipe'>): boolean => recipe.strongroom === 'mill' && wetCellar !== undefined && strongroom !== undefined;

/** The outlines of the cells that the water stands in: the lower half of the stair, and the cellar. */
export function wetCells(plan: FloorPlan): (readonly Point[])[] {
  const { wetCellar } = plan;
  if (!wetCellar) return [];
  const own = (id: string): Room => plan.rooms.find((room) => room.id === id)!;
  const cells = planCellsOf(plan.floors[0].cuts);
  // The stair's first cell is its foot.
  return [own(wetCellar.stair).cells[0], ...own(wetCellar.room).cells].map((id) => cells.get(id)!.cell.outline);
}

/** The water, as a part of the mill that the sluice feeds. */
export function standingWater({ plan, cells }: Pick<Storeys, 'plan' | 'cells'>): Part[] {
  const { wetCellar } = plan;
  if (!wetCellar) return [];
  const [room, stair] = [wetCellar.room, wetCellar.stair].map((id) => plan.rooms.find((one) => one.id === id)!);
  const [x, y] = cells.get(room.cells[0])!.centre;
  // From the head of the stair, where one looks down at it.
  const [[ax, ay], [bx, by]] = [cells.get(wetCellar.from)!.centre, cells.get(stair.cells[1])!.centre];
  return [{ id: STANDING_WATER, kind: 'basin', what: STANDING_WATER, room: room.id, at: { x, y: STANDS.low, z: -y }, to: { x: (ax + bx) / 2, y: 0, z: -(ay + by) / 2 }, yaw: 0, size: STANDS.high - STANDS.low, by: ['sluice'], needs: ['water'], after: 0.6, rate: 1 / TAKES.in, ends: true, back: 1 / TAKES.off }];
}

/** Nobody wades: the way down is shut at the water's edge until it has run off. One sees over it: it ends just under the water, and still stops whoever stands there. */
export function wetWay(plan: FloorPlan): ShutWay | undefined {
  const { wetCellar } = plan;
  if (!wetCellar) return undefined;
  const [p, q] = wetCellar.edge;
  const at = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;
  const [ax, ay] = planCellsOf(plan.floors[0].cuts).get(plan.rooms.find(({ id }) => id === wetCellar.stair)!.cells[0])!.centre;
  const far = Math.hypot(ax - at[0], ay - at[1]);
  return { at: [...at, STANDS.high - 0.3], out: [(ax - at[0]) / far, (ay - at[1]) / far], half: distance(p, q) / 2, high: 0.28, thick: 0.12 };
}
export const isDry = (moved: number): boolean => moved < DRY;
