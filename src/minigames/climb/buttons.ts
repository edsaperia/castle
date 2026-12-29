// The holds' buttons (docs/DEEDS.md): one on each hold that can be pressed now, open in the middle, for the hold itself says
// what it is. Its ring closes on it as the paws come to land, and it is bright for as long as a press is a clean spring.
import type { Deed, Done, Place } from '../../deeds/deed';
import type { ClimbRun } from './climb';
import type { HoldKind } from './holds';

const NAMES: Readonly<Record<HoldKind, string>> = { stone: 'Stone', ledge: 'Ledge', loose: 'Loose stone', ivy: 'Ivy', beam: 'Beam', top: 'Over the top' };
export const idOf = (hold: number): string => `hold ${hold}`;

/** On a keyboard the keys lie round S as the holds do round the paws: by turns to the left from straight right. */
const KEYS = ['KeyD', 'KeyE', 'KeyW', 'KeyQ', 'KeyA', 'KeyZ', 'KeyS', 'KeyC'] as const;
const EIGHTH = Math.PI / 4;
/** A key for each way, the nearest that no other has: of two the same way, the first has it. */
export function keysFor(ways: readonly { readonly u: number; readonly v: number }[]): string[] {
  const free = new Set(KEYS.keys());
  return ways.map(({ u, v }) => {
    const turn = Math.atan2(v, u) / EIGHTH;
    const far = (key: number) => { const by = Math.abs(turn - key) % 8; return Math.min(by, 8 - by); };
    const key = [...free].reduce((best, one) => (far(one) < far(best) ? one : best));
    free.delete(key);
    return KEYS[key];
  });
}

/** `placeOf` says where on the castle a place on the flat wall is, for what is seen there. */
export function buttonsOf(run: ClimbRun, placeOf: (hold: number) => Place): Deed[] {
  const { climb: { holds }, doing, offers, moment } = run;
  // As they lie from the hold that the paws are on, or are coming to; on the rope, from the beam.
  const from = doing.kind === 'holds' || doing.kind === 'lies' ? doing.hold : doing.kind === 'leaps' || doing.kind === 'reaches' ? doing.to : doing.kind === 'swings' ? doing.beam : undefined;
  const keys = keysFor(offers.map(({ hold }) => ({ u: holds[hold].u - holds[from ?? hold].u, v: holds[hold].v - holds[from ?? hold].v })));
  return offers.map(({ hold }, i): Deed => ({
    id: idOf(hold), at: placeOf(hold), word: NAMES[holds[hold].kind], key: keys[i],
    gesture: moment ? { kind: 'timed', in: moment.in } : { kind: 'press' },
    ...(moment?.isNow && { ring: { share: 1, is: 'fills' as const } }),
    // On the rope there is a time for it, and it is not to be seen coming yet.
    ...(doing.kind === 'swings' && !moment && { isIdle: true }),
  }));
}

/** The hold that was pressed since, if any was. */
export function pressedOf(run: ClimbRun, deeds: ReadonlyMap<string, Done> | undefined): number | undefined {
  const hold = deeds ? run.climb.holds.findIndex((_, i) => deeds.get(idOf(i))?.isPressed) : -1;
  return hold < 0 ? undefined : hold;
}
