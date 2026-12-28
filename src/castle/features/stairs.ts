// The castle's stairs: spirals, straight flights between two walls, and open stairwells with their landings.
import { direction, facesTowards, leftOf } from '../../architecture/plan';
import type { FloorPlan, Room, Stairwell } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import { feature, type Building } from '../feature';
import { guardSide, HALF_CELL, openFlight, slab, sunkenSteps } from '../flights';
import { frameOf } from '../halfWall';
import { FLOOR } from '../measures';
import { LIFT } from '../machines/lift';
import { liftPlaceOf, type LiftPlace } from '../machines/liftPlace';
import type { MeshMaker, Place } from '../meshData';
import { spiralFlight, straightFlight } from '../stairs';
import { pointKey } from '../storeys';
import { guardBay, type Rails } from '../walkways';
import { OUTDOORS } from '../doors';

declare module '../feature' {
  interface Made {
    /** Where the balustrades of the open stairwells stand. The walkways' feature builds them with its own. */
    stairs: Rails;
  }
}

export const stairs = feature({
  name: 'stairs',

  make(castle) {
    const rails: Rails = { bays: [], posts: [] };
    for (const stair of castle.storeys.plan.stairs) buildStair(castle, rails, stair);
    buildLandings(castle, rails);
    buildSunkenSteps(castle, rails);
    return rails;
  },
});

/** The steps inside the doors of sunken halls. Where two flights go down side by side there is nothing between them. */
function buildSunkenSteps({ storeys, inRoom }: Building, rails: Rails) {
  for (const [id, { depth, steps }] of storeys.sunken) {
    if (!steps) continue;
    const { door: { from, to } } = steps;
    const room = storeys.at(1, id) as Room;
    const isOpen = (end: Point) => {
      const side = storeys.cells.get(id)!.sides.find((one) => one !== steps.door && one !== steps.foot && [one.from, one.to].some((p) => pointKey(p) === pointKey(end)))!;
      if (storeys.standing(1, id, side).kind !== 'clear') return false;
      const beside = storeys.sunken.get(side.beyond!)?.steps?.door;
      const [d, e] = [direction(from, to), beside ? direction(beside.from, beside.to) : [0, 0]];
      return !beside || d[0] * e[0] + d[1] * e[1] < 0.99;
    };
    sunkenSteps(inRoom(room.id), (a, b) => guardBay(rails, room.id, a, b), frameOf(from, to, 0), depth, [isOpen(from), isOpen(to)]);
  }
}

/** Which room a stairwell's balustrades are in. */
const wellRoom = ({ storeys }: Building, { isMagic, cells, from }: Stairwell) => (isMagic ? OUTDOORS : (storeys.at(from, cells[4]) as Room).id);

function wellMaker(castle: Building, well: Stairwell): MeshMaker {
  return well.isMagic ? castle.outsideAt(castle.storeys.cells.get(well.cells[4])!.centre) : castle.inRoom(wellRoom(castle, well));
}

/** The deck that a lift comes up to: level with the topmost landing and beside it, with a sill in between the shaft's piers to the lift's own floor. */
function buildDeck(castle: Building, rails: Rails, { well, shaft, deck }: LiftPlace) {
  const { cells } = castle.storeys;
  const [maker, height] = [wellMaker(castle, well), (well.to - 1) * FLOOR];
  const [{ centre, sides }, middle] = [cells.get(deck)!, cells.get(shaft)!.centre];
  const way = direction(centre, middle);
  slab(maker, centre, way, height);
  const landing = well.landings.at(-1)!;
  for (const { beyond } of sides) if (beyond && well.cells.includes(beyond) && beyond !== shaft && beyond !== landing) guardSide((from, to) => guardBay(rails, wellRoom(castle, well), from, to), centre, direction(centre, cells.get(beyond)!.centre), height);
  const n = leftOf(way);
  const at = (along: number, side: number, up: number): Place => [middle[0] - way[0] * along + n[0] * side, middle[1] - way[1] * along + n[1] * side, up];
  const [far, near, half, low] = [HALF_CELL, LIFT.half + 0.01, LIFT.half + 0.02, height - 0.16];
  maker.face('Carved stone', [at(far, -half, height), at(near, -half, height), at(near, half, height), at(far, half, height)]);
  maker.face('Carved stone', [at(far, half, low), at(near, half, low), at(near, -half, low), at(far, -half, low)]);
  for (const [p, q] of [[[near, -half], [near, half]], [[far, -half], [near, -half]], [[near, half], [far, half]]] as const) maker.face('Carved stone', [at(p[0], p[1], low), at(q[0], q[1], low), at(q[0], q[1], height), at(p[0], p[1], height)]);
}

/** The landings of the open stairwells, but for the lowest, which is on the floor. Where no flight goes on there is a balustrade. */
function buildLandings(castle: Building, rails: Rails) {
  const { storeys } = castle;
  const { plan } = storeys;
  const lift = liftPlaceOf(plan);
  for (const well of plan.stairwells) {
    const maker = wellMaker(castle, well);
    well.landings.forEach((id, i) => {
      const floor = well.from + i;
      const { centre, sides } = storeys.cells.get(id)!;
      const height = (floor - 1) * FLOOR;
      const flights = plan.stairs.flatMap(({ kind, bottom, top, over }) => (kind !== 'flight' ? []
        : [...(bottom.floor === floor && bottom.cell === id ? [over![0]] : []), ...(top.floor === floor && top.cell === id ? [over!.at(-1)!] : [])]));
      const inner = sides.filter(({ beyond }) => beyond !== undefined && well.cells.includes(beyond));
      const wayTo = (beyond: string) => direction(centre, storeys.cells.get(beyond)!.centre);
      if (i > 0) slab(maker, centre, wayTo(inner[0].beyond!), height);
      // In the open it has a walk's own battlements instead.
      const isDeck = (beyond: string) => lift?.well === well && floor === well.to && beyond === lift.deck;
      if (i > 0 && !well.isMagic) for (const { beyond } of inner) if (!flights.includes(beyond!) && !isDeck(beyond!)) guardSide((from, to) => guardBay(rails, wellRoom(castle, well), from, to), centre, wayTo(beyond!), height);
    });
    if (lift?.well === well) buildDeck(castle, rails, lift);
  }
}

function buildStair(castle: Building, rails: Rails, { kind, room: roomId, bottom, top, over }: FloorPlan['stairs'][number]) {
  const { storeys } = castle;
  const { plan } = storeys;
  const base = (bottom.floor - 1) * FLOOR;
  if (kind === 'flight') {
    const [first, corner, last] = over!.map((id) => storeys.cells.get(id)!.centre);
    const well = plan.stairwells.find(({ cells }) => cells.includes(bottom.cell))!;
    openFlight(wellMaker(castle, well), (from, to) => guardBay(rails, wellRoom(castle, well), from, to), [first, corner, last], storeys.cells.get(well.cells[4])!.centre, base, well.isMagic);
    return;
  }
  const maker = castle.inRoom(roomId);
  const cell = storeys.cells.get(bottom.cell)!;
  if (kind === 'spiral') {
    const { edge: [p, q] } = plan.openings.find((opening) => opening.floor === bottom.floor && opening.between.includes(bottom.cell))!;
    const out: Point = [(p[0] + q[0]) / 2 - cell.centre[0], (p[1] + q[1]) / 2 - cell.centre[1]];
    const size = Math.hypot(...out);
    const landing = cell.cell.outline.findIndex((_, i) => facesTowards(cell.cell.outline, i, [out[0] / size, out[1] / size]));
    spiralFlight(maker, cell.cell.outline, cell.centre, landing, base);
    return;
  }
  const middleOf = (floor: number, id: string): { middle: Point; width: number } => {
    const { edge: [p, q] } = plan.openings.find((opening) => opening.floor === floor && opening.between.includes(id) && opening.kind !== 'open')!;
    return { middle: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], width: Math.hypot(q[0] - p[0], q[1] - p[1]) };
  };
  const lower = plan.rooms.find(({ id }) => id === roomId)!.cells.find((id) => id !== top.cell)!;
  const [foot, head] = [middleOf(bottom.floor, lower), middleOf(top.floor, top.cell)];
  straightFlight(maker, foot.middle, head.middle, head.width, base);
}
