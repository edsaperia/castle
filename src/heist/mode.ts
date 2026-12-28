// Whether the page is a heist: by `?heist` or the switch in the cog on the castle's site, and always on the heist's own.
import { createPrototypeMode, type PrototypeMode } from '../prototypes/mode';
import type { Site } from '../site/sites';

export function createHeistMode(search: string, store: Pick<Storage, 'getItem' | 'setItem'> | undefined, { isHeist }: Pick<Site, 'isHeist'>): PrototypeMode {
  if (!isHeist) {
    // The map's *Only walk* is no heist, however the switch was left; the switch is still there to turn one on.
    const isWalk = new URLSearchParams(search).has('free');
    const own = isWalk && store ? { getItem: () => null, setItem: (key: string, value: string) => store.setItem(key, value) } : store;
    return createPrototypeMode(search, own, { word: 'heist', key: 'castle heist' });
  }
  // A minigame that the address asks for is played by itself, as on the castle's site. The switch is not kept or read here,
  // for the two sites share what a browser keeps: it is the castle's.
  const address = new URLSearchParams(search);
  const isOn = address.has('heist') || !address.has('minigame') && !address.has('bat');
  return { isOn: () => isOn, set() {}, listen: () => () => {} };
}

/** Says in a link to the front page whether it is a heist. On the heist's own site it is one without a word. */
export function markHeist(address: URLSearchParams, isOn: boolean, { isHeist }: Pick<Site, 'isHeist'>): URLSearchParams {
  if (isHeist) return address;
  if (isOn) address.set('heist', '');
  else address.delete('heist');
  return address;
}
