// The clock of a castle with a great tower (docs/MACHINES.md, *The clock*): an iron frame on the tower's floor, a weight
// that hangs down the wall beside it, wheels, a long pendulum, a shaft that goes up to the bells and another from there to
// the face outside. The frame is a piece of furniture, so that the room keeps clear of it as of any other.
import type { Point } from '../../grid/grid';
import { HOUR, strikes } from '../../machines/clock';
import type { Machine, Part } from '../../machines/machine';
import { FRAME } from '../../props/clockFrame';
import { MIDDLE, UNIT } from '../../minigames/cogs/measures';
import { layWorks, type Peg } from '../../minigames/cogs/works';
import { meshedTurn, teethOf } from '../../props/machineParts';
import { metres } from '../../scale';
import { HALF_WALL } from '../measures';
import { TRAIN, tendTrain } from './clockTrain';
import type { MachineMaker } from './makers';

/** Seconds from one part to the next as it starts, and seconds the weight takes from top to bottom. */
const NEXT = 0.45;
const FALLS = 40 * 60;
/** How fast the great wheel goes round, in radians a second. */
const TURNS = 0.12;
/** In metres: how high the pulley and the pendulum's pivot are over the floor, how low the weight comes, and how long the pendulum is. */
const HIGH = { pulley: 9, pivot: 6.4, lowest: 2.4 } as const;
const PENDULUM = 3;
/** A shaft keeps so far from a bell's beam, in grid units. */
const CLEAR = 0.16;
/** In metres: how high the shafts under the plate lie, how far out from the wall the one goes up to the bells, and where along it it may, the likeliest first: between the drum and the wheels' axles. */
const UNDER = 0.59;
const RISES = { out: 0.2, at: [-0.3, -0.34, -0.26, -0.5, -0.55] } as const;

export const clock: MachineMaker = {
  name: 'clock',
  tends(run) {
    const all = [tendTrain(run), strikes(run)];
    return (seconds) => { for (const tend of all) tend(seconds); };
  },

  make({ storeys, clockFace, made: { bells, furnishings } }): Machine | undefined {
    const frame = furnishings.pieces.find(({ model, room }) => furnishings.models[model].kind === 'Clock frame' && room === bells?.room);
    if (!frame || !bells || !clockFace) return undefined;
    const { room, at: [px, py, foot], facing } = frame;
    const yaw = facing + Math.PI / 2;
    /** From metres on the frame, to the right along the wall, up, and out from it, to the drawing's coordinates. */
    const place = (x: number, y: number, z: number) => ({ x: px + metres(x) * Math.cos(yaw) + metres(z) * Math.sin(yaw), y: foot + metres(y), z: -py - metres(x) * Math.sin(yaw) + metres(z) * Math.cos(yaw) });

    // The upright wheels, each on the last's edge: size in metres, and the way to it from the last.
    const parts: Part[] = [];
    const part = (id: string, own: Omit<Part, 'id' | 'room' | 'after' | 'yaw'> & Partial<Part>) => { parts.push({ id, room, yaw, ...(own.by ? { after: NEXT } : {}), ...own }); return id; };
    const inTrain = (ids: readonly (readonly [id: string, size: number, towards: number])[], from: { x: number; y: number; size: number; turn: number; rate: number }, by: string, at: (x: number, y: number) => Part['at'], more: Partial<Part>) => {
      let [last, driver] = [from, by];
      for (const [id, size, towards] of ids) {
        const [x, y] = [last.x + Math.cos(towards) * (last.size + size), last.y + Math.sin(towards) * (last.size + size)];
        const turn = meshedTurn(metres(last.size), last.turn, metres(size), towards);
        const rate = (-last.rate * teethOf(metres(last.size))) / teethOf(metres(size));
        driver = part(id, { kind: 'cog', at: at(x, y), size: metres(size), rate, starts: turn, needs: ['turning'], by: [driver], ...more });
        last = { x, y, size, turn, rate };
      }
      return { last, driver };
    };

    // The upright ones in the cage behind the plate: the drum near the wall, and the wheels before it.
    const [axle, middle, drumRadius] = [0.05, FRAME.bearing, 0.16];
    const [drumAt, wheelAt] = [FRAME.cage[0] + 0.12, FRAME.cage[1] - 0.06];
    const rope = { x: axle + drumRadius, pulley: 0.1 };
    const hangs = rope.x + rope.pulley * 2;
    part('weight', { kind: 'weight', at: place(hangs, HIGH.pulley - rope.pulley, drumAt), size: metres(0.14), rate: 1 / FALLS, ends: true, starts: 0.12, reach: metres(HIGH.pulley - HIGH.lowest) });
    part('pulley', { kind: 'pulley', what: 'rope', at: place(rope.x + rope.pulley, HIGH.pulley, drumAt), size: metres(rope.pulley), reach: metres(drumAt), rate: -TURNS * 1.3, needs: ['pulling'], by: ['weight'] });
    part('drum', { kind: 'drum', what: 'rope', gives: 'turning', at: place(axle, middle, drumAt), size: metres(drumRadius), reach: metres(HIGH.pulley - middle), rate: -TURNS, needs: ['pulling'], by: ['pulley'] });
    const great = { x: axle, y: middle, size: 0.5, turn: 0, rate: -TURNS };
    part('great wheel', { kind: 'cog', at: place(great.x, great.y, wheelAt), size: metres(great.size), reach: metres(0.34), rate: great.rate, needs: ['turning'], by: ['drum'] });
    // Mouse's train, which lies on the plate. The second wheel is straight over the one that drives it.
    const works = layWorks(TRAIN.round, storeys.plan.seed);
    const onPlate = ({ x, y }: Peg) => ({ x: ((x - MIDDLE.x) * UNIT) / metres(1), z: (FRAME.bed[0] + FRAME.bed[1]) / 2 - ((y - MIDDLE.y) * UNIT) / metres(1) });
    const drives = onPlate(works.drive);
    const train = inTrain([['second wheel', 0.2, Math.acos((drives.x - great.x) / (great.size + 0.2))], ['crown wheel', 0.26, Math.PI * 0.35]], great, 'great wheel', (x, y) => place(x, y, wheelAt), { reach: metres(0.12) });
    part('pendulum', { kind: 'pendulum', at: place(train.last.x - 0.02, HIGH.pivot, 0.09), size: metres(PENDULUM), rate: (2 * Math.PI) / (2 * Math.PI * Math.sqrt(PENDULUM / 9.81)), needs: ['turning'], by: [train.driver] });

    /** A shaft on its side from one place to another, at a height; both in metres on the frame. */
    const across = (id: string, from: { x: number; z: number }, to: { x: number; z: number }, by: string) => {
      const [p, q] = [place(from.x, UNDER, from.z), place(to.x, UNDER, to.z)];
      return part(id, { kind: 'shaft', at: { x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2 }, yaw: Math.atan2(q.x - p.x, q.z - p.z), size: Math.hypot(q.x - p.x, q.z - p.z), rate: TURNS * 2, needs: ['turning'], by: [by], after: 0.15 });
    };
    // Down behind the plate, and under it to the wheel that drives; and from the one that is to turn, under it again to the wall.
    const [behind, second] = [FRAME.cage[1] - 0.015, middle + Math.sqrt((great.size + 0.2) ** 2 - (drives.x - great.x) ** 2)];
    part('down shaft', { kind: 'shaft', what: 'upright', at: place(drives.x, (second + UNDER) / 2, behind), size: metres(second - UNDER), rate: TURNS * 2, needs: ['turning'], by: ['second wheel'] });
    across('driving shaft', { x: drives.x, z: behind }, drives, 'down shaft');
    part('first wheel', { kind: 'cog', what: TRAIN.drive, at: place(drives.x, FRAME.plate, drives.z), size: works.drive.size * UNIT, rate: TURNS * 2, needs: ['turning'], by: ['driving shaft'], after: 0.15 });
    part(TRAIN.id, { kind: 'cog', what: TRAIN.what, at: place(0, FRAME.plate, (FRAME.bed[0] + FRAME.bed[1]) / 2), size: MIDDLE.x * UNIT, rate: TURNS * 2, needs: ['turning'], by: ['first wheel'], works: { round: works.round, seed: works.seed } });

    // Up past the bells, clear of their beams, to the height of the face, and across to it.
    const [fx, fy, fz] = clockFace.at;
    const isClear = (x: number) => {
      const { x: rx, z: rz } = place(x, 0, RISES.out);
      return bells.bells.every(({ at: [bx, by], along }) => Math.abs((rx - bx) * along[1] - (-rz - by) * along[0]) > CLEAR);
    };
    const up = RISES.at.find(isClear) ?? RISES.at[0];
    across('driven shaft', onPlate(works.goals[0]), { x: up, z: RISES.out }, TRAIN.id);
    const [low, top] = [place(up, UNDER, RISES.out), fz];
    part('shaft', { kind: 'shaft', what: 'upright', at: { ...low, y: (low.y + top) / 2 }, size: top - low.y, rate: 1.2, needs: ['turning'], by: ['driven shaft'] });
    // Straight to the wall behind it, or by way of the tower's middle where that would go out through a corner.
    const cells = storeys.plan.rooms.find(({ id }) => id === room)!.cells.map((id) => storeys.cells.get(id)!.centre);
    const middleOf = (k: 0 | 1) => cells.reduce((sum, at) => sum + at[k], 0) / cells.length;
    const [from, to]: [Point, Point] = [[low.x, -low.z], [fx - clockFace.out[0] * HALF_WALL * 2, fy - clockFace.out[1] * HALF_WALL * 2]];
    const isInside = ([ax, ay]: Point, [bx, by]: Point) => Array.from({ length: 41 }, (_, k) => k / 40).every((t) => { const filling = storeys.at(clockFace.floor, storeys.cellAt(ax + (bx - ax) * t, ay + (by - ay) * t)); return typeof filling === 'object' && filling.id === room; });
    const turns: Point[] = isInside(from, to) ? [from, to] : [from, [middleOf(0), middleOf(1)], to];
    const leading = turns.slice(1).reduce((by, [qx, qy], k) => {
      const [sx, sy] = turns[k];
      return part(k ? 'far shaft' : 'leading shaft', { kind: 'shaft', at: { x: (sx + qx) / 2, y: top, z: -(sy + qy) / 2 }, yaw: Math.atan2(qx - sx, sy - qy), size: Math.hypot(qx - sx, qy - sy), rate: k ? 1.2 : -1.2, needs: ['turning'], by: [by] });
    }, 'shaft');
    part('hands', { kind: 'hands', room: null, at: { x: fx, y: fz, z: -fy }, yaw: Math.atan2(clockFace.out[0], -clockFace.out[1]), size: clockFace.radius, rate: 1 / HOUR, needs: ['turning'], by: [leading] });
    ['great bell', 'middle bell', 'small bell'].forEach((id, i) => {
      const { at: [x, y, z], along, radius } = bells.bells[i];
      part(id, { kind: 'bell', at: { x, y: z, z: -y }, yaw: Math.atan2(along[0], -along[1]), size: radius, rate: 0, needs: ['turning'], by: [leading] });
    });
    return { name: 'clock', parts };
  },
};
