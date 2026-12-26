// Whether the prototype mode is on: the trial gameplay (abilities, guards) that is off by default. The cog's "Prototypes"
// switch and `?play` in the address turn it on. Shared by every prototype, so each one only asks `isOn()` and listens.
//
// Agreed between the player-abilities builder and the guards builder (PR "Guards"): whichever lands first brings this
// file, and the other keeps to it.

type Listener = (isOn: boolean) => void;

export interface PrototypeMode {
  isOn(): boolean;
  set(isOn: boolean): void;
  /** Called at each change, never at once. Gives back a way to stop listening. */
  listen(listener: Listener): () => void;
}

const KEY = 'castle prototypes';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** `?play` in the address turns it on for the visit; otherwise it is as the player last left it on this device. */
export function createPrototypeMode(search: string, store: Store | undefined): PrototypeMode {
  let on = new URLSearchParams(search).has('play');
  if (!on) {
    try { on = store?.getItem(KEY) === 'on'; } catch { /* A private window may keep nothing. */ }
  }
  const listeners = new Set<Listener>();
  return {
    isOn: () => on,
    set(isOn) {
      if (isOn === on) return;
      on = isOn;
      try { store?.setItem(KEY, on ? 'on' : 'off'); } catch { /* It holds for this visit. */ }
      for (const listener of listeners) listener(on);
    },
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
