// Iron railings and tall gates outside, as plain data (docs/RAILINGS.md): round a forecourt on the land before a gate, in
// the arches between a court and the corridor beside it, and across a court, with gates that stand open.
import { direction, distance, leftOf } from '../architecture/plan';
import { fitLeaves, LEAF, openLeaf, RAILINGS, type ArchedWay } from '../doorFitting';
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { OUTDOORS, type DoorPart } from './doors';
import { entrancesOf } from './entrances';
import { modelKey, type Furnishing, type Furnishings, type Model } from './furnish';
import { wayThrough } from './measures';
import { isIndoors, isRoom, type Grille, type Side, type Storeys } from './storeys';

type Chance = (name: string) => number;

/** A bay's worth of railings, a post, or a bay of stone, as `src/props/railings.ts` makes them; or a bay of stone balusters or their post, as `balustrades.ts` does. */
export interface RailingPart { kind: 'railings' | 'post' | 'stone' | 'balustrade' | 'baluster post'; hasBase: boolean; way: ArchedWay | null; /** How much higher a balustrade's left end is than its right. */ rise?: number }

/** How a run of railings is made: iron from the ground, on a low stone wall, or with every other bay of stone. */
export type RailingStyle = 'iron' | 'on a base' | 'alternate';
const STYLES: readonly RailingStyle[] = ['iron', 'on a base', 'alternate'];

/** One side of the forecourt, seen from inside it. */
export interface Bay { cell: string; side: Side; isGate: boolean; isStone: boolean }
export interface Forecourt { gate: number; style: RailingStyle; cells: string[]; bays: Bay[] }

/** Forecourts are this many cells deep, and go this many to each side of the gate's own. */
const DEEP = 3;
const ASIDE = 2;
/** The share of castles with forecourts, of courts with railings for some of their walls, and of courts with gates across them. */
const HAS_FORECOURT = 0.65;
const HAS_RAILINGS = 0.6;
const HAS_GATES_ACROSS = 0.85;
/** The tall gates of a forecourt fill a bay between its posts; those across a court stand between its walls. */
export const FORECOURT_WAY: ArchedWay = { width: 1.48, springing: 1.4, top: 1.85 };
export const COURT_WAY: ArchedWay = { width: 1.2, springing: 1.4, top: 1.8 };

const middleOf = ([p, q]: readonly [Point, Point]): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

/**
 * The land before each gate that is railed in, if any is. It depends only on the ground floor, so that the land, which is
 * made apart from the stone, can be levelled for it.
 */
export function forecourtsOf(storeys: Storeys, chance: Chance): Forecourt[] {
  const { plan } = storeys;
  if (chance('forecourt') >= HAS_FORECOURT) return [];
  const style = STYLES[Math.floor(chance('forecourt style') * STYLES.length)];
  return plan.gates.flatMap(({ edge, inward }, gate): Forecourt[] => {
    // A porch's steps go down where it would be, or a moat runs there.
    const { porch, bridge } = entrancesOf(plan)[gate];
    if (porch || bridge) return [];
    const [mx, my] = middleOf(edge);
    const across: Point = [-inward[1], inward[0]];
    const step = distance(...edge);
    /** Which row out from the gate a place is in, and how many cells to the side. */
    const placeOf = ([x, y]: Point) => [-((x - mx) * inward[0] + (y - my) * inward[1]) / step + 0.5, ((x - mx) * across[0] + (y - my) * across[1]) / step];
    const isLand = (id: string | undefined) => id !== undefined && !storeys.isInside(id) && storeys.at(1, id) === undefined;
    const within = new Set([...storeys.cells.values()].filter(({ id, cell, centre }) => {
      const [out, aside] = placeOf(centre);
      return cell.shape === 'tiltedSquare' && isLand(id) && out > 0.5 && out < DEEP + 0.5 && Math.abs(aside) < ASIDE + 0.5;
    }).map(({ id }) => id));
    // Only what can be walked to from the gate, and all of the way out of it.
    const first = storeys.cellAt(mx - inward[0] * step * 0.5, my - inward[1] * step * 0.5);
    if (first === undefined || !within.has(first)) return [];
    const cells = [first];
    for (const id of cells) for (const { beyond, length } of storeys.cells.get(id)!.sides) if (beyond && length > 1.5 && within.has(beyond) && !cells.includes(beyond)) cells.push(beyond);
    const bays = cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side): Bay[] => {
      if (side.beyond !== undefined && (cells.includes(side.beyond) || !isLand(side.beyond))) return [];
      const [out, aside] = placeOf(middleOf([side.from, side.to]));
      return [{ cell, side, isGate: out > DEEP + 0.4 && Math.abs(aside) < 0.1, isStone: false }];
    }));
    if (bays.filter(({ isGate }) => isGate).length !== 1 || bays.some(({ side }) => side.length < 1.5)) return [];
    // Every other bay, counted from the gate to either side, so that the two sides match.
    const gateAt = middleOf([bays.find(({ isGate }) => isGate)!.side.from, bays.find(({ isGate }) => isGate)!.side.to]);
    const steps = ({ side }: Bay) => Math.round((Math.abs((middleOf([side.from, side.to])[0] - gateAt[0]) * across[0] + (middleOf([side.from, side.to])[1] - gateAt[1]) * across[1])
      + Math.abs((middleOf([side.from, side.to])[0] - gateAt[0]) * inward[0] + (middleOf([side.from, side.to])[1] - gateAt[1]) * inward[1])) / step);
    return [{ gate, style, cells, bays: bays.map((bay) => ({ ...bay, isStone: style === 'alternate' && !bay.isGate && steps(bay) % 2 === 0 })) }];
  });
}

/** Walls between a court and a corridor that are railings instead, for some courts. */
export function railedWalls(storeys: Storeys, chance: Chance, isTaken: (floor: number, cell: string, side: number) => boolean): Grille[] {
  const { plan } = storeys;
  return plan.rooms.filter(({ kind }) => kind === 'courtyard').flatMap((court): Grille[] => {
    if (chance(`railings ${court.id}`) >= HAS_RAILINGS) return [];
    const style = STYLES[Math.floor(chance(`railings style ${court.id}`) * STYLES.length)];
    return court.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side, i): Grille[] => {
      const { beyond, length, from, to } = side;
      const there = storeys.at(1, beyond);
      if (!beyond || length < 1.5 || !isIndoors(there) || there.kind !== 'corridor') return [];
      const stand = storeys.standing(1, cell, side);
      if (stand.kind !== 'wall' || stand.opening || storeys.opening(1, cell, beyond) || isTaken(1, cell, i)) return [];
      if (storeys.hasSharpEnd(cell, side) || storeys.hasSharpEnd(beyond, side)) return [];
      // Every other bay along the wall stays stone.
      const n = leftOf(direction(from, to));
      const at = middleOf([from, to]);
      if (style === 'alternate' && Math.round((at[0] * n[1] - at[1] * n[0]) / length) % 2 !== 0) return [];
      // Its front is to the corridor: `between` starts with the indoor side, as every grille's does.
      return [{ floor: 1, between: [beyond, cell], edge: [to, from], kind: 'railings', way: style === 'on a base' ? 'railingOnBase' : 'railing' }];
    }));
  });
}

/** Where a court is one cell wide between two walls, and could have gates across it. */
export interface Narrows { cell: string; side: Side; court: Room }

export function narrowsOf(storeys: Storeys, chance: Chance): Narrows[] {
  return storeys.plan.rooms.filter(({ kind, cells }) => kind === 'courtyard' && cells.length >= 5).flatMap((court) => {
    if (chance(`gates across ${court.id}`) >= HAS_GATES_ACROSS) return [];
    const isWall = (id: string, side: Side) => storeys.standing(1, id, side).kind === 'wall' && side.length > 1.5;
    return court.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side, i, sides): Narrows[] => {
      const { beyond, length } = side;
      // Each is found from both its cells: once is enough.
      if (!beyond || beyond < cell || length < 1.5 || storeys.at(1, beyond) !== court) return [];
      const others = storeys.cells.get(beyond)!.sides;
      const j = others.findIndex((one) => one.beyond === cell);
      const beside = [[cell, sides[(i + 1) % sides.length]], [cell, sides[(i + sides.length - 1) % sides.length]],
        [beyond, others[(j + 1) % others.length]], [beyond, others[(j + others.length - 1) % others.length]]] as const;
      return beside.every(([id, one]) => isWall(id, one)) ? [{ cell, side, court }] : [];
    })).sort((a, b) => chance(`narrows ${a.cell}`) - chance(`narrows ${b.cell}`));
  });
}

export interface Railings extends Furnishings { forecourts: readonly Forecourt[] }

/** All that stands on its own: the forecourts, the railings in the arches of courts, and the posts of the gates across courts. */
export function standRailings(storeys: Storeys, forecourts: readonly Forecourt[], crossed: readonly Narrows[]): Railings {
  const models: Model[] = [];
  const numbers = new Map<string, number>();
  const pieces: Furnishing[] = [];
  const add = (model: Model, at: Point, facing: number, block: Furnishing['block']) => {
    const key = modelKey(model);
    if (!numbers.has(key)) {
      numbers.set(key, models.length);
      models.push(model);
    }
    pieces.push({ model: numbers.get(key)!, room: OUTDOORS, at: [...at, 0], facing, block });
  };
  const { height, post, postHeight, baseThick } = RAILINGS;
  const facingOf = ({ from, to }: Side) => {
    const n = leftOf(direction(from, to));
    return Math.atan2(n[1], n[0]);
  };
  const bay = (width: number, part: RailingPart, side: Side) => {
    const thick = part.kind === 'stone' || part.hasBase && !part.way ? baseThick : 0.05;
    add({ kind: part.kind === 'stone' ? 'Stone bay' : 'Railings', width, length: part.way?.top ?? height, version: 0, railing: part },
      middleOf([side.from, side.to]), facingOf(side), { width, from: -thick / 2, to: thick / 2, height: part.way?.top ?? height });
  };
  const posts = new Set<string>();
  const stand = (at: Point, facing: number) => {
    const key = at.map((v) => v.toFixed(3)).join(' ');
    if (posts.has(key)) return;
    posts.add(key);
    add({ kind: 'Railing post', width: post, length: postHeight, version: 0, railing: { kind: 'post', hasBase: false, way: null } }, at, facing, { width: post, from: -post / 2, to: post / 2, height: postHeight });
  };

  for (const { bays, style } of forecourts) {
    for (const { side, isGate, isStone } of bays) {
      const facing = facingOf(side);
      // Not where it meets the castle's own wall, which holds its end.
      for (const at of [side.from, side.to]) if (!touchesStone(storeys, at)) stand(at, facing);
      if (!isGate) {
        bay(side.length - post, { kind: isStone ? 'stone' : 'railings', hasBase: style === 'on a base', way: null }, side);
        continue;
      }
      // The gates stand open, inwards and back, beside the way.
      const fit = fitLeaves(FORECOURT_WAY, 2)!;
      const [along, into] = [direction(side.from, side.to), leftOf(direction(side.from, side.to))];
      const [mx, my] = middleOf([side.from, side.to]);
      for (const hand of ['left', 'right'] as const) {
        const { hinge, run } = openLeaf(post / 2, 0.5);
        const way = hand === 'left' ? -1 : 1;
        const [a, b] = [way * (FORECOURT_WAY.width / 2 + hinge.away + (run.away * fit.width) / 2), hinge.into + (run.into * fit.width) / 2];
        const [rx, ry] = [along[0] * run.away * way + into[0] * run.into, along[1] * run.away * way + into[1] * run.into];
        const front = hand === 'left' ? [ry, -rx] : [-ry, rx];
        const door: DoorPart = { kind: 'iron gate', leaves: 2, isGrand: false, hasWicket: false, way: FORECOURT_WAY, hand, isRaised: false };
        add({ kind: 'Iron gate leaf', width: fit.width, length: FORECOURT_WAY.top, version: 0, door }, [mx + along[0] * a + into[0] * b, my + along[1] * a + into[1] * b],
          Math.atan2(front[1], front[0]), { width: fit.width, from: -LEAF.back, to: LEAF.front, height: FORECOURT_WAY.top });
      }
    }
  }
  for (const { between, edge: [from, to], kind, way } of storeys.grilles) {
    if (kind !== 'railings') continue;
    const side = { from, to, length: distance(from, to), beyond: between[1] };
    const hole = wayThrough(way, side.length);
    bay(hole.width, { kind: 'railings', hasBase: hole.sill > 0, way: { width: hole.width, springing: hole.springing, top: hole.top } }, side);
  }
  for (const { side } of crossed) {
    const [mx, my] = middleOf([side.from, side.to]);
    const [ex, ey] = direction(side.from, side.to);
    // Between the way and the wall, into which they go a little.
    for (const way of [-1, 1]) stand([mx + ex * way * (COURT_WAY.width + post) / 2, my + ey * way * (COURT_WAY.width + post) / 2], facingOf(side));
  }
  return { models, pieces, forecourts };
}

/** Whether any of the castle's stone is at a corner of the grid. */
function touchesStone(storeys: Storeys, [x, y]: Point): boolean {
  return [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
    const id = storeys.cellAt(x + Math.cos((k * Math.PI) / 4 + 0.2) * 0.05, y + Math.sin((k * Math.PI) / 4 + 0.2) * 0.05);
    const filling = storeys.at(1, id);
    return filling === 'solid' || isRoom(filling);
  });
}

/** The cells of the land that a castle's forecourts take, for a plan by itself. */
export const forecourtCells = (storeys: Storeys, chance: Chance): string[] => forecourtsOf(storeys, chance).flatMap(({ cells }) => cells);
