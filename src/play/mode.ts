// Whether the prototypes are on: off unless the cog's switch or `?play` in the address turned them on, and kept on the
// device either way.
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'castle prototypes';

/** `?play` turns them on, and `?play=off` off; otherwise they are as the device last had them. */
export function readPlayMode(search: string, store: Store): boolean {
  const asked = new URLSearchParams(search).get('play');
  if (asked !== null) {
    const isOn = asked !== 'off' && asked !== '0';
    savePlayMode(store, isOn);
    return isOn;
  }
  try {
    return store.getItem(KEY) === 'on';
  } catch {
    // A private window may keep nothing.
    return false;
  }
}

export function savePlayMode(store: Store, isOn: boolean): void {
  try {
    store.setItem(KEY, isOn ? 'on' : 'off');
  } catch {
    // It holds for this visit.
  }
}
