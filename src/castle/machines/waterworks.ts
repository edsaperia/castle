// The waterworks of a castle with a cloister (docs/MACHINES.md): rain off the roofs stands in a lead tank upstairs, falls
// by a pipe to a panel of pipes in the cloister's walk, and from there goes under the grass to the fountain in the garden, or
// out at a copper goose under the panel once the pipes are turned (pipeWall.ts). It has no drain yet: a sluice in the cellars wants a room of its own, which no castle has (docs/MACHINES.md).
import { walksOf } from '../askedRooms';
import { FLOOR } from '../measures';
import type { Room } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import type { Part } from '../../machines/machine';
import type { MachineMaker } from './makers';
import { PIPES, tendPipes } from './pipeWall';
import { PANEL } from '../../props/waterWorks';
import { layCourse } from '../../minigames/pipes/course';
import { before, facing, plainWalls, type PlainWall } from './walls';

/** How high the middle of the panel is over the walk's floor, and of the tank over its room's. */
const HIGH = { panel: 0.92, tank: 1.35 } as const;
/** So wide a tank. */
const TANK_WIDE = 1.15;
/** So wide a wall each needs, and so far from anything else. */
const NEEDS = { panel: [1.6, 0.95], tank: [1.4, 0.85] } as const;
/** So far from a desk's middle nothing of it stands before the goose: a wall like that comes first. */
const ALL_CLEAR = 1.5;

export const waterworks: MachineMaker = {
  name: 'waterworks',
  tends: tendPipes,
  make(castle) {
    const { plan, made: { garden } } = castle;
    const fountain = garden.pieces.find(({ isFed }) => isFed);
    const [cloister] = plan.cloisters;
    if (!fountain || !cloister) return undefined;
    const roomOf = (id: string) => plan.rooms.find((room) => room.id === id)!;
    const far = ([x, y]: Point, [a, b]: Point) => Math.hypot(x - a, y - b);
    const nearest = (walls: readonly PlainWall[], to: Point) => [...walls].sort((a, b) => far(a.middle, to) - far(b.middle, to))[0] as PlainWall | undefined;
    const walked = new Set(walksOf(plan).flatMap((walk) => walk.map(({ floor, cell }) => `${floor} ${cell}`)));
    const isQuiet = ({ floor, cells }: Room) => !cells.some((cell) => walked.has(`${floor} ${cell}`));

    const upstairs = plan.rooms.filter((room) => (room.floor === 2 || room.floor === 3) && (room.kind === 'chamber' || room.kind === 'towerRoom') && !room.purpose && isQuiet(room));
    const tank = nearest(upstairs.flatMap((room) => plainWalls(castle, room, ...NEEDS.tank)), fountain.at);
    const [wide, clear] = NEEDS.panel;
    const panel = [ALL_CLEAR, clear].map((far) => nearest(plainWalls(castle, roomOf(cloister.walk), wide, far), tank?.middle ?? fountain.at)).find((wall) => wall);
    const spring: Part = { id: 'fountain', kind: 'works', what: 'fountain', room: null, at: { x: fountain.at[0], y: -(fountain.fall ?? 0), z: -fountain.at[1] }, yaw: fountain.facing + Math.PI / 2, size: fountain.model.width, rate: 0.35, ends: true, back: 0.5 };
    // With no walls for the rest, it is never dry.
    if (!tank || !panel) return { name: 'waterworks', parts: [spring] };
    const base = (tank.room.floor - 1) * FLOOR;
    const [top, foot] = [FLOOR - 0.35, HIGH.panel + 0.53];
    const pipeWallAt = layCourse(PIPES.round, plan.seed).outlets.goose;
    const parts: Part[] = [
      { id: 'tank', kind: 'basin', what: 'tank', room: tank.room.id, at: before(tank, 0, 0, base + HIGH.tank), yaw: facing(tank.inwards), size: TANK_WIDE, rate: 0.1, ends: true },
      { id: 'pipe down', kind: 'pipe', what: 'upright', room: tank.room.id, at: before(tank, TANK_WIDE * 0.3, 0, base + (HIGH.tank - 0.25) / 2), yaw: facing(tank.inwards), size: HIGH.tank - 0.25, by: ['tank'], needs: ['water'], after: 0.6, rate: 1 },
      { id: 'pipe in the walk', kind: 'pipe', what: 'upright', room: panel.room.id, at: before(panel, 0.27, 0.015, (top + foot) / 2), yaw: facing(panel.inwards), size: top - foot, by: ['pipe down'], needs: ['water'], after: 0.8, rate: 1 },
      { id: 'panel', kind: 'pipe', what: 'panel', room: panel.room.id, at: before(panel, 0, 0, HIGH.panel), yaw: facing(panel.inwards), size: PANEL.across * PANEL.square, by: ['pipe in the walk'], needs: ['water'], after: 0.6, rate: 1, works: { round: PIPES.round, seed: plan.seed } },
      { ...spring, by: ['panel'], needs: ['water'], after: 1.6 },
      { id: PIPES.goose, kind: 'works', what: 'goose', room: panel.room.id, at: before(panel, -((pipeWallAt + 0.5) / PANEL.across - 0.5) * PANEL.across * PANEL.square, 0, 0), yaw: facing(panel.inwards), size: HIGH.panel - (PANEL.up * PANEL.square) / 2, by: ['panel'], needs: ['water'], fault: 'shut', rate: 0.9, ends: true, back: 1.4 },
    ];
    return { name: 'waterworks', parts };
  },
};

