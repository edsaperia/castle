// What a script has done of the deeds that a minigame offers, for the players that are scripts (docs/minigames/shared.md):
// only what is there can be pressed, as on the page.
import { NOTHING_DONE, type Done } from '../deeds/deed';

const PRESSED: Partial<Done> = { isPressed: true, isHeld: true, isDone: true };

/** This one pressed, for `Asked.deeds`; or held on to, or let go, by `what`. */
export function pressed(deeds: readonly { readonly id: string }[], id: string, what: Partial<Done> = PRESSED): ReadonlyMap<string, Done> {
  if (!deeds.some((one) => one.id === id)) throw new Error(`Nothing to press called ${id}: there is ${deeds.map((one) => one.id).join(', ') || 'nothing'}`);
  return new Map([[id, { ...NOTHING_DONE, isShown: true, ...what }]]);
}
export const HELD: Partial<Done> = { isHeld: true };
export const LET_GO: Partial<Done> = { isLetGo: true };
