// The chest that Mouse rides in by (#94, #429: at the table she is told to ride in shut up in a chest, and then she just stood
// there). It stands open beside where she starts, for the whole of the heist, and as her first scene opens she looks out of
// it and climbs out (`climbOut`), to where she begins. Plain data; the `packing chest` feature draws it.
import type { ShutWay } from '../castle/shutWays';
import type { Level } from '../player/level';
import { metres } from '../scale';

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }
type At = Pick<Spot, 'x' | 'z'>;

/** Its middle on the floor, in the drawing's coordinates, and the way its front faces, as the yaw of somebody who looks that way. */
export type PackingChest = Spot;

/** Its box, as `packingChest` (src/props/cart.ts) makes it, and its lid, thrown back behind it. */
export const CHEST = { wide: metres(0.94), deep: metres(0.75), high: metres(0.52), lid: metres(0.5) } as const;
/** Its middle is so far from where she stands, the nearest that will do; and it keeps this far from any way that is walked, and from a mousehole. */
const FAR = [metres(1.15), metres(1.35), metres(1.6)];
const CLEAR = { way: metres(0.95), hole: metres(1.1), side: metres(0.12), body: metres(0.25) } as const;
/** Round her from the way she sets off: to a side of her first, for behind her it would be before the camera. */
const ROUND = [90, -90, 110, -110, 70, -70, 135, -135, 160, -160, 180].map((degrees) => (degrees * Math.PI) / 180);

const ahead = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

/** How far a place is from a line of others. */
function fromLine({ x, z }: At, line: readonly At[]): number {
  let least = Infinity;
  line.forEach((a, i) => {
    const b = line[i + 1] ?? a;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const long = dx * dx + dz * dz;
    const k = long ? Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / long)) : 0;
    least = Math.min(least, Math.hypot(x - a.x - k * dx, z - a.z - k * dz));
  });
  return least;
}

/** Where it stands by one who starts at a spot: on level floor, clear of the furniture and of every way through there. Undefined where there is no space for it. */
export function chestBy(level: Level, start: Spot, ways: readonly (readonly At[])[], holes: readonly At[] = []): PackingChest | undefined {
  const floor = level.surfaceBelow(start.x, start.z, start.y + 0.3, start.y - 0.3);
  if (floor === undefined) return undefined;
  const isFree = ({ x, z }: At, radius: number) => level.nearest(x, z, floor + metres(0.1), floor + metres(1), radius) === undefined;
  for (const far of FAR) for (const round of ROUND) {
    const out = ahead(start.yaw + round);
    const at = { x: start.x + out.x * far, z: start.z + out.z * far };
    // Its front is to her: along the wall of it, and through it to the lid at its back.
    const on = (along: number, back: number): At => ({ x: at.x + out.z * along + out.x * back, z: at.z - out.x * along + out.z * back });
    if (ways.some((way) => fromLine(at, way) < CLEAR.way) || holes.some((hole) => Math.hypot(hole.x - at.x, hole.z - at.z) < CLEAR.hole)) continue;
    const back = CHEST.deep / 2 + CHEST.lid;
    const feet = [-1, 0, 1].flatMap((k) => [-CHEST.deep / 2, 0, CHEST.deep / 2, back - CLEAR.side].map((deep) => on(k * (CHEST.wide / 2 - CLEAR.side), deep)));
    if (!feet.every((foot) => { const under = level.surfaceBelow(foot.x, foot.z, floor + 0.3, floor - 0.3); return under !== undefined && Math.abs(under - floor) < 0.03 && isFree(foot, CLEAR.side * 2); })) continue;
    // And nothing between it and her that she would have to come through.
    if (![0.25, 0.5, 0.75].every((k) => isFree({ x: start.x + out.x * far * k, z: start.z + out.z * far * k }, CLEAR.body))) continue;
    return { ...at, y: floor, yaw: start.yaw + round + Math.PI };
  }
  return undefined;
}

/** It is as solid as a door that is shut, but nobody who walks into it is told that it is. */
export const solidOf = ({ x, y, z, yaw }: PackingChest): ShutWay => {
  const out = ahead(yaw);
  return { at: [x, -z, y], out: [out.x, -out.z], half: CHEST.wide / 2, high: CHEST.high, thick: CHEST.deep, isOnlyThere: true };
};

/** Shares of the picture that opens on her: she looks out over its edge, is up on it, and has jumped down to where she begins. */
const OUT = { peeps: [0.04, 0.16], rises: [0.2, 0.32], jumps: [0.32, 0.54] } as const;
/** Her feet over its floor as she stands in it, how far she is down out of sight, and how high she jumps over its front, highest where that is, before the middle of the jump. */
const HER = { floor: metres(0.05), ducks: metres(0.4), looks: metres(0.12), over: metres(0.54), soon: 0.6 } as const;
const within = ([from, to]: readonly [number, number], share: number) => Math.min(1, Math.max(0, (share - from) / (to - from)));
const ease = (k: number) => k * k * (3 - 2 * k);

/** Her body at a share of that, and which way it faces: undefined once she is where she begins. */
export function climbOut(chest: PackingChest, to: Spot, share: number): { readonly x: number; readonly y: number; readonly z: number; readonly facing: number; readonly standing: boolean; readonly vy: number; readonly crouching: boolean } | undefined {
  const jump = within(OUT.jumps, share);
  if (jump >= 1) return undefined;
  const down = HER.ducks + (HER.looks - HER.ducks) * ease(within(OUT.peeps, share)) - HER.looks * ease(within(OUT.rises, share));
  const inside = chest.y + HER.floor;
  return {
    x: chest.x + (to.x - chest.x) * jump, z: chest.z + (to.z - chest.z) * jump,
    y: jump > 0 ? inside + (to.y - inside) * jump + HER.over * Math.sin(Math.PI * jump ** HER.soon) : inside - down,
    facing: chest.yaw, standing: jump === 0, vy: jump > 0 ? 2 * Math.cos(Math.PI * jump ** HER.soon) : 0, crouching: jump === 0 && share < OUT.rises[0],
  };
}
