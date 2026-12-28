// The picture from beside the player. While a machine's floor carries them (docs/MACHINES.md, *A floor that carries*): from one place out in
// the open beside its way, that sees them for as much of it as can be, turning after them as they go past. Close behind them,
// between piers and stairs, there is no room for the camera, and little to see. Plain numbers over the level.
import type { Vec } from '../clatter/clatter';
import type { FollowView } from '../player/followCamera';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { heightOf, type Carrier } from './carriers';

export const RIDE_SHOT = {
  /** So far out from the middle of the floor, that many ways round, and at these shares of the way up, the best first. */
  outs: [metres(3), metres(3.8), metres(4.6)], round: 16, ups: [0.5, 0.4, 0.6, 0.3, 0.7],
  /** The camera is so high over the floor at that share, and keeps so far from anything. */
  high: metres(1.6), clearance: metres(0.25),
  /** What it looks at: so high over their feet. It is to see that at so many heights of the way. */
  looksAt: metres(1.1), heights: 7,
  /** Seen for less of the way than this, it is not worth it, and the camera stays behind them. */
  least: 0.7,
  /** Seconds to go out there, and back. */
  eases: 1.3,
} as const;

/** The best place to see a floor go by from, or nothing where none sees enough of it. */
export function standBeside(level: Level, { at, rises }: Pick<Carrier, 'at' | 'rises'>): Vec | undefined {
  if (!level.cast) return undefined;
  const { outs, round, ups, high, clearance, looksAt, heights, least } = RIDE_SHOT;
  let best: { place: Vec; seen: number } | undefined;
  for (const up of ups) for (const out of outs) for (let k = 0; k < round; k++) {
    const angle = (k / round) * Math.PI * 2;
    const place = { x: at.x + Math.sin(angle) * out, y: at.y + rises * up + high, z: at.z + Math.cos(angle) * out };
    if (level.nearest(place.x, place.z, place.y - clearance, place.y + clearance, clearance)) continue;
    let seen = 0;
    for (let i = 0; i < heights; i++) {
      const [dx, dy, dz] = [at.x - place.x, at.y + (rises * i) / (heights - 1) + looksAt - place.y, at.z - place.z];
      const far = Math.hypot(dx, dy, dz);
      if (!level.cast(place.x, place.y, place.z, dx / far, dy / far, dz / far, far)) seen += 1 / heights;
    }
    // Further out sees more of the stairs round it.
    seen += out * 0.02;
    if (!best || seen > best.seen + 1e-9) best = { place, seen };
  }
  return best && best.seen >= least ? best.place : undefined;
}

const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Another place to see them from, and what is looked at from there. What is drawn is what is seen from `sightFrom`, at the height of an eye: from low down that would be the storey below. */
export interface Aside { readonly stand: Vec; readonly at: Vec; readonly sightFrom: Vec }

export interface RideShot {
  /** What is drawn, for a camera that is otherwise at `own`: out beside the way while a floor takes the player along it, or for as long as there is somewhere else to see them from. */
  view(own: FollowView, player: Vec, seconds: number, aside?: Aside): FollowView & { readonly sightFrom?: Vec };
}

export function createRideShot(level: Level, carriers: readonly Carrier[]): RideShot {
  const stands = new Map<Carrier, Vec | undefined>();
  let from: Vec | undefined;
  let other: Aside | undefined;
  let share = 0;
  return {
    view(own, player, seconds, aside) {
      const taken = carriers.find((one) => one.ride.speed !== 0 && Math.hypot(player.x - one.at.x, player.z - one.at.z) < one.half * Math.SQRT2 && Math.abs(player.y - heightOf(one)) < 0.2);
      if (taken && !stands.has(taken)) stands.set(taken, standBeside(level, taken));
      const stand = taken ? stands.get(taken) : aside?.stand;
      if (stand && share === 0) [from, other] = [stand, taken ? undefined : aside];
      share = Math.min(1, Math.max(0, share + (stand ? seconds : -seconds) / RIDE_SHOT.eases));
      if (!from || share === 0) return own;
      const eased = share * share * (3 - 2 * share);
      const between = (a: number, b: number) => a + (b - a) * eased;
      const [x, y, z] = [between(own.x, from.x), between(own.y, from.y), between(own.z, from.z)];
      const at = other?.at ?? { x: player.x, y: player.y + RIDE_SHOT.looksAt, z: player.z };
      const [dx, dy, dz] = [x - at.x, y - at.y, z - at.z];
      const away = Math.hypot(dx, dz);
      return {
        ...own, x, y, z, isFirstPerson: own.isFirstPerson && eased < 0.3, distance: Math.hypot(away, dy),
        yaw: own.yaw + turnBetween(own.yaw, Math.atan2(dx, dz)) * eased, pitch: between(own.pitch, -Math.atan2(dy, away)),
        body: between(own.body ?? 1, 1), ...(other && { sightFrom: other.sightFrom }),
      };
    },
  };
}
