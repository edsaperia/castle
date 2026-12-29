// How light it is at any place of a castle, for the guards' sight: from the lamps, candles and fires of the room it is in,
// less those that have been put out, and from the sky through its windows. The crew's own light does not count: it is for
// the player's eyes. Plain data.
import { lightsOf } from '../castle/features';
import type { DressedCastle } from '../castle/dressCastle';
import type { RoomLamp } from '../castle/daylight';
import { burnsLowIn } from '../castle/shutUp';
import type { Snuffed } from '../castle/snuffed';
import { isIndoors } from '../castle/storeys';
import { daylightOf, type HowLit } from './senses';

/** Lamplight as the stone has it: at the first it is still dark, and from the second on it is light. A wall torch gives the second 4 m off. */
const LAMPLIGHT = { dark: 0.02, light: 0.15 } as const;
/** What the sky gives, by night and by day: in the open, in a room with a window, and in one without. */
const SKY = { open: [0.28, 1], window: [0.08, 1], none: [0, 0.35] } as const;

/** How light the day is over each castle, 0 at night to 1: the page says it as a castle opens, before anything is
 * planned in it, for a way past a guard is found by it. Until then it is night. */
const daylights = new WeakMap<object, number>();
export const setDaylight = (dressed: object, daylight: number): void => { daylights.set(dressed, daylight); };
export const setSky = (dressed: object, sky: Parameters<typeof daylightOf>[0]): void => setDaylight(dressed, daylightOf(sky));

/** What a lamp gives a place so far off, as the stone's own light falls off (`castleLight.ts`), whichever way a thing there faces. */
function from({ light, strength, reach }: RoomLamp, x: number, y: number, z: number): number {
  const square = (light[0] - x) ** 2 + (light[1] - y) ** 2 + (light[2] - z) ** 2;
  return (strength * Math.max(0, 1 - (square / reach ** 2) ** 2) ** 2) / (square + 0.3);
}

type Lit = Pick<DressedCastle, 'storeys' | 'windows'> & Parameters<typeof lightsOf>[0];

/** Of the castle as it is now: what is put out later counts at once. Without `snuffed`, all that burns from the start does. */
export function howLitIn({ dressed, snuffed }: { readonly dressed: Lit; readonly snuffed?: Pick<Snuffed, 'shareOf'> }): HowLit {
  const lamps = new Map<string | null, RoomLamp[]>();
  for (const lamp of lightsOf(dressed)) lamps.set(lamp.room, [...(lamps.get(lamp.room) ?? []), lamp]);
  const low = burnsLowIn(dressed);
  const hasWindow = new Set(dressed.windows.map(({ room }) => room));
  return ({ x, y, z }) => {
    const here = dressed.storeys.under(x, y, z);
    const room = isIndoors(here) ? here.id : null;
    const [night, day] = room === null ? SKY.open : hasWindow.has(room) ? SKY.window : SKY.none;
    const sky = night + (day - night) * (daylights.get(dressed) ?? 0);
    let sum = 0;
    // At the height of a body's middle.
    for (const lamp of lamps.get(room) ?? []) sum += (snuffed?.shareOf(room, lamp.light[0], lamp.light[1]) ?? low(room, lamp.light[0], lamp.light[1])) * from(lamp, x, -z, y + 0.5);
    const share = Math.min(1, Math.max(0, (sum - LAMPLIGHT.dark) / (LAMPLIGHT.light - LAMPLIGHT.dark)));
    return 1 - (1 - sky) * (1 - share * share * (3 - 2 * share));
  };
}
