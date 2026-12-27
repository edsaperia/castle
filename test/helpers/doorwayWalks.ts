import type { DressedCastle } from '../../src/castle/dressCastle';
import type { Point } from '../../src/grid/grid';
import type { Level } from '../../src/player/level';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../../src/player/measures';
import { placePlayer, tick, type Player } from '../../src/player/movement';

/** A way through a wall, walked at from one side: its middle, the level way through it, and half its width. */
export interface Doorway { name: string; at: Point; through: Point; half: number; base: number; kind: string }

/** Every way through a wall that the plan has, from both sides, but for those at stairs, whose floor is steps. */
export function doorwaysOf({ storeys }: Pick<DressedCastle, 'storeys'>, widthOf: (kind: string, length: number) => number): Doorway[] {
  const { plan } = storeys;
  return plan.openings.flatMap(({ floor, between, kind, edge: [p, q] }) => {
    if (kind === 'open') return [];
    const rooms = between.map((cell) => storeys.at(floor, cell));
    if (rooms.some((room) => typeof room !== 'object' || /stair/i.test(room.kind))) return [];
    return between.flatMap((cell, i) => {
      const other = between[1 - i];
      const side = storeys.cells.get(cell)!.sides.find(({ beyond, from, to }) => beyond === other && Math.hypot((from[0] + to[0] - p[0] - q[0]) / 2, (from[1] + to[1] - p[1] - q[1]) / 2) < 1e-3);
      if (!side) return [];
      const stand = storeys.standing(floor, cell, side);
      if (stand.kind !== 'wall' || !stand.opening) return [];
      const long = side.length;
      const through: Point = [(side.to[1] - side.from[1]) / long, -(side.to[0] - side.from[0]) / long];
      return [{ name: `${stand.opening} from ${cell} to ${other} on floor ${floor}`, at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as Point, through, half: widthOf(stand.opening, long) / 2, base: (floor - 1) * 2, kind: stand.opening }];
    });
  });
}

/** Someone who walks straight on at a doorway: from how far off, how far round from square on, and at which part of it, as a share of half its width. */
export interface Aim { away: number; turn: number; share: number }

/** Where a walker starts, and the way they face, or undefined if nobody can stand there. */
export function startOf(level: Level, { at, through: [tx, ty], half, base }: Doorway, { away, turn, share }: Aim): Player | undefined {
  const along: Point = [-ty, tx];
  const target: Point = [at[0] + along[0] * half * share, at[1] + along[1] * half * share];
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const way: Point = [tx * cos - ty * sin, ty * cos + tx * sin];
  const [x, y] = [target[0] - way[0] * away, target[1] - way[1] * away];
  if (level.nearest(x, -y, base + STEP_HEIGHT + 0.001, base + BODY_HEIGHT, BODY_RADIUS + 0.01) || level.surfaceBelow(x, -y, base + 0.1, base - 0.1) === undefined) return undefined;
  return { ...placePlayer(x, base, -y, Math.atan2(-way[0], way[1])), standing: true };
}

export interface Pace { fast: boolean; crouch: boolean; seconds: number }
export const PACES = { crouched: { fast: false, crouch: true, seconds: 3 }, walking: { fast: false, crouch: false, seconds: 2 }, running: { fast: true, crouch: false, seconds: 2 } } as const satisfies Record<string, Pace>;

/** Holds forwards, and says when the walker was through, in seconds, or where they were at the end. */
export function walkAt(level: Level, { at, through }: Doorway, start: Player, { fast, crouch, seconds }: Pace, step = tick): { through?: number; end: Player } {
  let player = start;
  for (let i = 1; i <= seconds * 60; i++) {
    player = step(level, player, { right: 0, forward: 1, fast, crouch });
    if ((player.x - at[0]) * through[0] + (-player.z - at[1]) * through[1] > 0.14) return { through: i / 60, end: player };
  }
  return { end: player };
}

/** Whether one sees into a doorway, to its middle, from where one stands: behind an open door nobody walks at it. */
export function seesInto(level: Level, { at }: Doorway, { x, y, z }: Player): boolean {
  const [dx, dz] = [at[0] - x, -at[1] - z];
  const far = Math.hypot(dx, dz);
  return level.cast!(x, y + 0.8, z, dx / far, 0, dz / far, far) === undefined;
}
