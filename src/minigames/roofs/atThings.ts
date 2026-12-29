// Bat's small buttons, each at its own thing (docs/DEEDS.md): the edge that a rope goes down from, the place across, the window.
// He looks about him as he likes, and so the thing may be behind him or out of sight: then the button is small, in its corner.
import type { Deed, Done, Place } from '../../deeds/deed';
import type { Playing } from '../minigame';

type Action = NonNullable<Playing['actions']>[number];
/** What can be done, by its name; where; and its word there, if that is shorter than the small button's. */
export interface AtThing extends Action { readonly at: Place; readonly word?: string; readonly isBeside?: true }

/** So long out of the picture, in seconds, it is a small one. */
const HIDDEN = 0.3;

export interface AtThings {
  /** What was done of those there were; gives the names of what was pressed. */
  tick(seconds: number, deeds: ReadonlyMap<string, Done> | undefined): string[];
  deeds(things: readonly AtThing[]): Deed[];
  /** Those whose things are not to be seen. */
  small(things: readonly AtThing[]): Action[];
}

export function createAtThings(): AtThings {
  let hidden = new Map<string, number>();
  return {
    tick(seconds, deeds = new Map()) {
      hidden = new Map([...deeds].map(([id, { isShown }]) => [id, isShown ? 0 : (hidden.get(id) ?? 0) + seconds]));
      return [...deeds].filter(([, { isPressed }]) => isPressed).map(([id]) => id);
    },
    deeds: (things) => things.map(({ name, label, key, at, word = label, isBeside }) => ({ id: name, at, word, gesture: { kind: 'press' }, key, ...(isBeside && { isBeside }) })),
    small: (things) => things.filter(({ name }) => (hidden.get(name) ?? 0) > HIDDEN).map(({ name, label, key }) => ({ name, label, key })),
  };
}
