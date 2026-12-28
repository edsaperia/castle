// A castle's great doors, shut for the night with the small door in them standing open (Ed, 2026-12-28: "is the small door
// ever open while the big door is closed?"). They are the gate's own leaves (`ownLeaves.ts`), hung shut on their hinges, and
// whoever walks at them is eased along to the small door. A gate whose bridge and grilles a machine winds is left to that.
// Plain data and its state: the page says when it is night, and `features/greatDoors.ts` draws them.
import type { Point } from '../grid/grid';
import { DOOR, fitLeaves, fitWicket } from '../doorFitting';
import { distance } from '../architecture/plan';
import type { DressedCastle } from './dressCastle';
import { entrancesOf } from './entrances';
import { OUTDOORS } from './doors';
import { wayThrough } from './measures';
import { FACE, ownLeavesAt, type OwnLeaf, type ShutDoorway } from './ownLeaves';
import type { ShutWay } from './shutWays';

export interface GreatDoor {
  readonly doorway: ShutDoorway & { readonly leaves: readonly OwnLeaf[] };
  /** The way along them in plan, and from where to where the small door is on it, from the middle of the gate. */
  readonly along: Point;
  readonly small: readonly [from: number, to: number];
  /** What nobody walks through while they are shut: all of them but the small door. */
  readonly shuts: readonly ShutWay[];
}

/** What stops people leans towards the small door by this much, in run over length, on both sides: so they slide along to it. */
const LEANS = 0.32;
const THIN = 0.05;
/** The doors' own thickness, which is met no nearer than this from their middle. */
const HALF_THICK = 0.05;
const HIGH = 1;

/** The gates of a castle with great doors that can be shut: a pair, wide enough for a small door in the right one. */
export function greatDoorsOf({ storeys, doors, machines }: Pick<DressedCastle, 'storeys' | 'doors' | 'machines'>): GreatDoor[] {
  const { plan } = storeys;
  const isWound = machines.some(({ parts }) => parts.some(({ what }) => what === 'portcullis'));
  return plan.gates.flatMap(({ floor, edge }, i): GreatDoor[] => {
    if (i === 0 && isWound) return [];
    const { out } = entrancesOf(plan)[i];
    const at = [(edge[0][0] + edge[1][0]) / 2, (edge[0][1] + edge[1][1]) / 2, (floor - 1) * 2] as const;
    const { width, top } = wayThrough('gate', distance(...edge));
    // They open outwards, so it is as if they were barred from there.
    const doorway = { at, out: [out[0], out[1]] as const, half: width / 2, high: top, room: OUTDOORS };
    const leaves = ownLeavesAt(doors, { ...doorway, other: OUTDOORS });
    const right = leaves.find(({ hand }) => hand === 'right');
    const fit = right && leaves.length === 2 ? fitLeaves(right.way, 2) : undefined;
    const wicket = fit && right && fitWicket(right.way, fit);
    if (!wicket) return [];
    // As `hungAt` hangs them: the right one runs back from the end of `along`.
    const along: Point = [out[1], -out[0]];
    const hinge = doorway.half - DOOR.gap;
    const small = [hinge - wicket.from - wicket.width, hinge - wicket.from] as const;
    return [{ doorway: { ...doorway, leaves }, along, small, shuts: shutsOf(doorway, along, small) }];
  });
}

/** Two thin walls on each side of the small door, one before the doors and one behind, leaning in towards it. */
function shutsOf({ at: [x, y, z], out, half }: Pick<ShutDoorway, 'at' | 'out' | 'half'>, along: Point, [from, to]: readonly [number, number]): ShutWay[] {
  return [1, -1].flatMap((side) => [[from, -half] as const, [to, half] as const].flatMap(([near, far]): ShutWay[] => {
    const long = far - near;
    const [v0, v1] = [HALF_THICK, HALF_THICK + Math.abs(long) * LEANS].map((deep) => FACE + side * deep);
    const whole = Math.hypot(long, v1 - v0);
    if (whole < 0.02) return [];
    const place = (u: number, v: number): Point => [x + along[0] * u + out[0] * v, y + along[1] * u + out[1] * v];
    const [mx, my] = place((near + far) / 2, (v0 + v1) / 2);
    const [ax, ay, bx, by] = [...place(near, v0), ...place(far, v1)];
    return [{ at: [mx, my, z], out: [-(by - ay) / whole, (bx - ax) / whole], half: whole / 2, high: HIGH, thick: THIN }];
  }));
}

/** How the doors of one castle are now. */
export interface GreatDoors {
  readonly all: readonly GreatDoor[];
  /** From 0, shut, to 1, open as by day. */
  readonly share: number;
  /** Shuts them at once, as one finds them at night; or opens them at once. */
  put(isShut: boolean): void;
  /** As they were last put. */
  again(): void;
  /** Somebody throws them open, over a moment; or they have been, already. */
  open(isDone?: boolean): void;
  tick(seconds: number): void;
}

const OPENS = 1.6;

export function createGreatDoors(all: readonly GreatDoor[], shut: Set<ShutWay>): GreatDoors {
  let share = 1;
  let isOpening = false;
  let wasShut = false;
  const set = (isShut: boolean) => { for (const { shuts } of all) for (const way of shuts) if (isShut) shut.add(way); else shut.delete(way); };
  return {
    all,
    get share() { return share; },
    put(isShut) { [share, isOpening, wasShut] = [isShut && all.length ? 0 : 1, false, isShut]; set(share < 1); },
    again() { this.put(wasShut); },
    open(isDone = false) {
      if (share === 1) return;
      isOpening = true;
      if (isDone) this.tick(OPENS);
    },
    tick(seconds) {
      if (!isOpening) return;
      share = Math.min(1, share + seconds / OPENS);
      if (share < 1) return;
      isOpening = false;
      set(false);
    },
  };
}

let current: { castle: object; doors: GreatDoors } | undefined;
/** Those of the castle that the page has, for their drawing to find. */
export const setGreatDoorsInPlay = (castle: object | undefined, doors?: GreatDoors): void => { current = castle && doors && { castle, doors }; };
export const greatDoorsInPlay = (castle: object): GreatDoors | undefined => (current?.castle === castle ? current.doors : undefined);
