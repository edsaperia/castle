// Belfry Crag's jewelled bell (#161, #553): it hangs in the middle of the top room from a crooked hook, on an arm from the bar
// that one of the house sleeps on, upside down, with his face to whoever comes for it. Lifted without a ring, by the steady
// paw (`src/minigames/paw/`), as Foxhall's crown is (crownHook.ts). Plain data, from the plan alone.
import { prizeOf } from '../heist/loot';
import { OUT } from '../minigames/paw/measures';
import { prizeVaultOf } from '../floorplan/strongroom';
import type { HouseName } from '../houses';
import { crownHookIn, type CrownHook } from './crownHook';
import { FLOOR } from './measures';
import { SLEEPS } from './sleepers';
import type { Storeys } from './storeys';

/** The pillars of a top room stand on its axes, and between them is clear floor: he hangs before one of these ways out of its middle. */
const WAYS = [1, 3, 5, 7].map((k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)] as const);

/** The hook, as if from a wall behind him; nothing where the great prize is no bell, or those whose castle it is do not hang to sleep by day. */
export function bellHookIn({ plan }: Pick<Storeys, 'plan'>): CrownHook | undefined {
  const { recipe, rooms, openings, crown: { at: [x, y], floor } } = plan;
  if (recipe.household !== 'asleep by day' || SLEEPS[recipe.house as HouseName] !== 'hanging' || prizeVaultOf(plan) || prizeOf(plan) !== 'Jewelled bell') return undefined;
  const room = rooms.find(({ kind }) => kind === 'topRoom');
  if (!room) return undefined;
  // His face is to the nearest way in.
  const own = new Set(room.cells);
  const ways = openings.filter((way) => way.floor === floor && way.between.some((cell) => own.has(cell)) && !way.between.every((cell) => own.has(cell)))
    .map(({ edge: [[ax, ay], [bx, by]] }) => [(ax + bx) / 2 - x, (ay + by) / 2 - y] as const).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const [toX, toY] = ways[0] ?? [1, 1];
  const [ox, oy] = [...WAYS].sort((a, b) => (b[0] * toX + b[1] * toY) - (a[0] * toX + a[1] * toY))[0];
  return { room: room.id, at: [x - ox * OUT.hook, y - oy * OUT.hook], out: [ox, oy], base: (floor - 1) * FLOOR };
}

/** The hook that a castle's great prize hangs from, if it does. */
export const prizeHookIn = (storeys: Storeys): CrownHook | undefined => (prizeVaultOf(storeys.plan) ? crownHookIn(storeys) : bellHookIn(storeys));
