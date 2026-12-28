// What Dog's games on a hall's tiles have standing there through a heist: the barricade in the way out, and whatever the
// game stands on its tiles, which are solid until the way is open and stay where they were left. Shared by the barge and
// the topple.
import type { ShutWay } from '../../castle/shutWays';
import { TILE } from '../../grid/chequer';
import { metres } from '../../scale';
import { squareAt } from '../push/place';
import { AHEAD, next, WAYS } from '../push/puzzle';
import type { Standing, StandingView } from '../standing';
import type { MinigameStage } from '../stage';
import type { BargeFloor } from './place';

const THICK = metres(0.25);
const HIGH = metres(1.5);

/** Something on a tile: how wide it is, in tiles, and whether it can be got out of the way of somebody who has no other. */
export interface OnTile { readonly square: number; readonly wide: number; readonly high: number }

/** Whether everybody can still go from each way into the hall to each other, with these tiles taken. */
export function isWalkable(floor: Pick<BargeFloor, 'width' | 'height' | 'open' | 'ways'>, taken: ReadonlySet<number>): boolean {
  const [first, ...others] = floor.ways;
  if (first === undefined) return true;
  if (floor.ways.some((square) => taken.has(square))) return false;
  const seen = new Set([first]);
  for (const square of seen) for (const way of WAYS) {
    const to = next(floor, square, way);
    if (to >= 0 && floor.open[to] && !taken.has(to)) seen.add(to);
  }
  return others.every((square) => seen.has(square));
}

export interface HallThings<View extends StandingView> {
  readonly floor: BargeFloor;
  readonly next?: string;
  /** What stands on the tiles now. */
  things(): readonly OnTile[];
  isOpen(): boolean;
  open(): void;
  show(stage: MinigameStage): View;
}
export interface Hall<View extends StandingView> extends Standing { /** The tiles whose things have been taken away. */ readonly gone: ReadonlySet<number>; readonly view: View | undefined; show(stage: MinigameStage): View; changed(): void }

export function hallStanding<View extends StandingView>({ floor, next: beyond, things, isOpen, open, show }: HallThings<View>): Hall<View> {
  const { door, width, height } = floor;
  let view: View | undefined;
  let version = 0;
  let isPlayed = false;
  const gone = new Set<number>();
  let shut: { of: number; ways: readonly ShutWay[] } | undefined;
  const middle = squareAt(floor, Math.floor(height / 2) * width + Math.floor(width / 2));
  const [c, r] = AHEAD[door.way];
  const out = [floor.right.x * c + floor.away.x * r, -(floor.right.z * c + floor.away.z * r)] as const;
  const on = ({ square, wide, high }: OnTile): ShutWay => {
    const { x, y, z } = squareAt(floor, square);
    return { at: [x, -z, y], out: [...out], half: (wide * TILE) / 2, high, thick: wide * TILE, wants: 'dog', stuff: 'wood' };
  };
  return {
    rooms: [floor.room, ...(beyond === undefined ? [] : [beyond])],
    around: { ...middle, radius: Math.hypot(width, height) * TILE / 2 + 1 },
    shut() {
      if (shut?.of === version) return shut.ways;
      const all = things().filter(({ square }) => !gone.has(square));
      const isClear = isWalkable(floor, new Set(all.map(({ square }) => square)));
      // Left where nobody could get by, they are nobody's hindrance.
      const ways = [...(isOpen() ? [] : [{ at: [door.at.x, -door.at.z, door.at.y] as const, out: [...out] as [number, number], half: door.wide / 2, high: HIGH, thick: THICK }]), ...(isClear || !isOpen() ? all.map(on) : [])];
      shut = { of: version, ways };
      return ways;
    },
    open() {
      if (isOpen()) return;
      open();
      version++;
    },
    clear(isWanted) {
      const was = gone.size;
      for (const { square } of things()) if (isWanted(squareAt(floor, square))) gone.add(square);
      if (gone.size > was) version++;
    },
    gone,
    show(stage) { return view = show(stage); },
    get view() { return view; },
    get isPlayed() { return isPlayed; },
    set isPlayed(now) { if (isPlayed && !now) version++; isPlayed = now; },
    get version() { return version; },
    changed() { version++; },
  };
}
