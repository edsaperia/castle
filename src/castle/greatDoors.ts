// A castle's great doors, shut for the night with the small door in them standing open (Ed, 2026-12-28: "is the small door
// ever open while the big door is closed?"). They are the gate's own leaves (`ownLeaves.ts`), hung shut on their hinges, and
// whoever walks at them is eased along to the small door. A gate whose bridge and grilles a machine winds is left to that.
// Plain data and its state: the page says when it is night, and `features/greatDoors.ts` draws them.
import type { Point } from '../grid/grid';
import { DOOR, fitLeaves, fitWicket } from '../doorFitting';
import { distance } from '../architecture/plan';
import { BODY_RADIUS } from '../player/measures';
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
    return [{ at: [mx, my, z], out: [-(by - ay) / whole, (bx - ax) / whole], half: whole / 2, high: HIGH, thick: THIN, isSeenPast: true, wants: 'works', stuff: 'wood' }];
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

/** Fox stands 1.88 m to his ears, and the small door's top is 1.82 m up: he ducks. The others are 1.58 m at the most. */
const TALLER_THAN_IT: ReadonlySet<string> = new Set(['fox']);
/** The camera this near to them sees nothing else. */
const TOO_NEAR = 0.2;
interface Place { readonly x: number; readonly z: number }
/** They are down for this far each side of the doors, and a little aside of the small one. */
const DUCKS = 0.4;
/** Whether whoever stands there, in the drawing's coordinates, is going through a small door that is too low for them. */
export const ducksAt = ({ all, share }: GreatDoors, who: string, { x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): boolean =>
  share === 0 && TALLER_THAN_IT.has(who) && all.some(({ doorway: { at, out }, along, small: [from, to] }) => {
    const [dx, dy] = [x - at[0], -z - at[1]];
    const u = dx * along[0] + dy * along[1];
    return Math.abs(dx * out[0] + dy * out[1]) < DUCKS && u > from - BODY_RADIUS && u < to + BODY_RADIUS && Math.abs(y - at[2]) < 0.5;
  });

/** Whether the great doors, shut, are between the camera and the player: then they are not drawn, or there is nothing but wood to see as one goes in by the small one. */
export function areBetween({ doorway: { at: [ax, ay], out: [ox, oy], half } }: GreatDoor, camera: Place, player: Place): boolean {
  const place = ({ x, z }: Place) => { const [dx, dy] = [x - ax, -z - ay]; return [dx * ox + dy * oy, dx * oy - dy * ox] as const; };
  const [[c, cAlong], [p, pAlong]] = [place(camera), place(player)];
  // Right up against them, the camera is as good as past them.
  const isAcross = c * p < 0 || (Math.abs(c) < TOO_NEAR && Math.abs(cAlong) < half);
  if (!isAcross) return false;
  const k = Math.min(1, Math.max(0, Math.abs(c) / Math.max(1e-6, Math.abs(c) + Math.abs(p))));
  return Math.abs(cAlong + (pAlong - cAlong) * k) < half + 0.1;
}

let current: { castle: object; doors: GreatDoors } | undefined;
/** Those of the castle that the page has, for their drawing to find. */
export const setGreatDoorsInPlay = (castle: object | undefined, doors?: GreatDoors): void => { current = castle && doors && { castle, doors }; };
export const greatDoorsInPlay = (castle: object): GreatDoors | undefined => (current?.castle === castle ? current.doors : undefined);
