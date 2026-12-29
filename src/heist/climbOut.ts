// The mouse climbs out of the chest that she has ridden in in (chestBy.ts), as the picture opens on her for the first time
// (#429: told at the table that she rides in shut up in one, a player found her just standing there). Plain data.
import { metres } from '../scale';
import type { ChestAt } from './chestBy';

type Spot = Pick<ChestAt, 'x' | 'y' | 'z'>;

/** Shares of the picture that opens on her: she looks out over its edge, is up on her feet in it, and jumps down to where she begins. */
const OUT = { peeps: [0.04, 0.16], rises: [0.2, 0.32], jumps: [0.32, 0.54] } as const;
/** Her feet over the floor as she stands in it, how far she is down out of sight and as she looks out, how high she jumps over its front, highest where that is, before the middle of the jump; and no jump of hers is further than so. */
const HER = { floor: metres(0.05), ducks: metres(0.4), looks: metres(0.12), over: metres(0.54), soon: 0.6, furthest: metres(1.7) } as const;
const within = ([from, to]: readonly [number, number], share: number) => Math.min(1, Math.max(0, (share - from) / (to - from)));
const ease = (k: number) => k * k * (3 - 2 * k);

/** Where she is seen to come from, over its edge, and the share of the picture at which she is out. */
export const comesOutOf = ({ x, y, z }: ChestAt): { from: Spot; until: number } => ({ from: { x, y: y + metres(0.8), z }, until: OUT.jumps[1] });

/** Whether she can be seen to come out of it to where she begins: a chest that had to stand further off is only there. */
export const isInJump = (chest: ChestAt, to: Pick<Spot, 'x' | 'z'>): boolean => Math.hypot(chest.x - to.x, chest.z - to.z) <= HER.furthest;

/** Her body at a share of that, and which way it faces: undefined once she is where she begins. */
export function climbOut(chest: ChestAt, to: Spot, share: number): (Spot & { readonly facing: number; readonly standing: boolean; readonly vy: number; readonly crouching: boolean }) | undefined {
  const jump = within(OUT.jumps, share);
  if (jump >= 1) return undefined;
  const down = HER.ducks + (HER.looks - HER.ducks) * ease(within(OUT.peeps, share)) - HER.looks * ease(within(OUT.rises, share));
  const inside = chest.y + HER.floor;
  return {
    x: chest.x + (to.x - chest.x) * jump, z: chest.z + (to.z - chest.z) * jump,
    y: jump > 0 ? inside + (to.y - inside) * jump + HER.over * Math.sin(Math.PI * jump ** HER.soon) : inside - down,
    // Out over its open front.
    facing: chest.turn + Math.PI, standing: jump === 0, vy: jump > 0 ? 2 * Math.cos(Math.PI * jump ** HER.soon) : 0, crouching: jump === 0 && share < OUT.rises[0],
  };
}
