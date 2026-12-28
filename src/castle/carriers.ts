// Floors that carry whoever stands on them (docs/MACHINES.md, *A floor that carries*): a lift, a sack hoist, a waiter. A
// level in which such a floor is wherever it has come to, with its rails and its doors. The player's movement needs to know
// nothing of it: they step up on to what rises under their feet, and follow down what sinks, as on a stair.
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../player/measures';
import type { Contact, Level } from '../player/level';
import type { Vec } from '../clatter/clatter';
import type { About, Ride } from '../machines/ride';

/** A square floor that goes straight up and down. */
export interface Carrier {
  /** The middle of its top at its foot, in the drawing's coordinates; how far up it goes from there; and half its side. */
  readonly at: Vec;
  readonly rises: number;
  readonly half: number;
  /** One of the ways that its sides face, level and of length 1. */
  readonly along: readonly [x: number, z: number];
  /** Its open sides, each as so many quarter turns from `along`, and at which end one goes in and out there. The others have a rail. */
  readonly doors: readonly { readonly side: 0 | 1 | 2 | 3; readonly end: 0 | 1 }[];
  readonly ride: Ride;
}

/** Its boards are so thick, and its rails so high: 1 m. */
export const CARRIER = { thick: 0.07, rail: 0.5 } as const;
/** So near an end, its door there is open. */
const AT_END = 0.004;
/** Somebody waits for it who stands no further than this before a door. */
const WAITS = 0.75;

const isAtEnd = ({ ride }: Carrier, end: 0 | 1) => Math.abs(ride.moved - end) < AT_END;
export const heightOf = ({ at, rises, ride }: Carrier): number => at.y + rises * ride.moved;
/** A place as it has it: along it, and to its side. */
const within = ({ at, along: [ax, az] }: Carrier, x: number, z: number): [number, number] => { const [dx, dz] = [x - at.x, z - at.z]; return [dx * ax + dz * az, -dx * az + dz * ax]; };
const turned = ([u, v]: readonly [number, number], quarters: number): [number, number] => (quarters === 0 ? [u, v] : quarters === 1 ? [v, -u] : quarters === 2 ? [-u, -v] : [-v, u]);
const clamp = (value: number, most: number) => Math.min(most, Math.max(-most, value));

/** Who is about it, of one who is there. */
export function aboutOf(carrier: Carrier, { x, y, z }: Vec): About {
  const [u, v] = within(carrier, x, z);
  const [height, isOver] = [heightOf(carrier), Math.max(Math.abs(u), Math.abs(v))];
  const waits = carrier.doors.find(({ side, end }) => {
    const [out, aside] = turned([u, v], side);
    return out > carrier.half - BODY_RADIUS && out < carrier.half + WAITS && Math.abs(aside) < carrier.half && Math.abs(y - (carrier.at.y + end * carrier.rises)) < STEP_HEIGHT;
  });
  return {
    isOn: isOver < carrier.half && Math.abs(y - height) < STEP_HEIGHT,
    ...(waits ? { waitsAt: waits.end } : {}),
    isUnder: isOver < carrier.half + BODY_RADIUS && y < height - STEP_HEIGHT && y + BODY_HEIGHT + STEP_HEIGHT > height - CARRIER.thick,
  };
}

/** A level with those floors in it, each where it has come to. */
export function withCarriers(level: Level, carriers: readonly Carrier[]): Level {
  if (!carriers.length) return level;
  return {
    ...(level.pieces && { pieces: level.pieces }),
    ...(level.pastLeaves && { pastLeaves: withCarriers(level.pastLeaves, carriers) }),
    surfaceBelow(x, z, top, bottom) {
      let best = level.surfaceBelow(x, z, top, bottom);
      for (const one of carriers) {
        const [u, v] = within(one, x, z);
        const height = heightOf(one);
        if (Math.max(Math.abs(u), Math.abs(v)) <= one.half && height <= top && height >= bottom && (best === undefined || height > best)) best = height;
      }
      return best;
    },
    nearest(x, z, bottom, top, radius) {
      let best = level.nearest(x, z, bottom, top, radius);
      for (const one of carriers) {
        const [u, v] = within(one, x, z);
        const { half, along: [ax, az] } = one;
        const add = (du: number, dv: number) => {
          const distance = Math.hypot(du, dv);
          if (distance <= radius && (!best || distance < best.distance)) best = { distance, dx: du * ax - dv * az, dz: du * az + dv * ax } satisfies Contact;
        };
        const height = heightOf(one);
        const meets = (low: number, high: number) => bottom < high && top > low;
        // Its boards, to whoever is under them or beside.
        if (meets(height - CARRIER.thick, height)) add(clamp(u, half) - u, clamp(v, half) - v);
        for (const side of [0, 1, 2, 3] as const) {
          const [out, aside] = turned([u, v], side);
          const own = () => { const [du, dv] = turned([half - out, clamp(aside, half) - aside], (4 - side) % 4); add(du, dv); };
          const doors = one.doors.filter((door) => door.side === side);
          if (meets(height, height + CARRIER.rail) && !doors.some(({ end }) => isAtEnd(one, end))) own();
          // And at its head a gate, while it is not there, for beyond that is a long way down.
          if (doors.some(({ end }) => end === 1) && !isAtEnd(one, 1) && meets(one.at.y + one.rises, one.at.y + one.rises + CARRIER.rail)) own();
        }
      }
      return best;
    },
    ...(level.cast && { cast: (...asked: Parameters<NonNullable<Level['cast']>>) => level.cast!(...asked) }),
  };
}
