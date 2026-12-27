// The rough minigames as they are tried on this device: how often each has been seen, for a heist to have the least seen;
// and one asked for by the address, `?heist&try=swoop`, which a heist then has, and begins at its beat without the table.

export interface Tried {
  /** By name, how often each has been begun here. */
  seen(): Readonly<Record<string, number>>;
  count(name: string): void;
  /** The one that the address asks for. */
  readonly wants?: string;
  /** The castle has no place for that one: another castle is made, or none if enough have been. */
  another(): boolean;
}

const KEY = 'castle games tried';
/** So many castles are looked in for a place for it. */
const CASTLES = 6;

/** `go` leaves for another address: the same with another seed. */
export function triedOn(search: string, store: Pick<Storage, 'getItem' | 'setItem'> | undefined = storeOf(), go: (search: string) => void = (next) => location.replace(next)): Tried {
  const seen = (): Record<string, number> => {
    try {
      const kept: unknown = JSON.parse(store?.getItem(KEY) ?? '{}');
      return kept && typeof kept === 'object' ? Object.fromEntries(Object.entries(kept).filter(([, times]) => typeof times === 'number')) as Record<string, number> : {};
    } catch { return {}; }
  };
  const address = new URLSearchParams(search);
  return {
    seen,
    count(name) {
      const now = seen();
      try { store?.setItem(KEY, JSON.stringify({ ...now, [name]: (now[name] ?? 0) + 1 })); } catch { /* A full or a private store keeps nothing. */ }
    },
    wants: address.get('try') || undefined,
    another() {
      const looked = Number(address.get('looked')) || 0;
      if (looked >= CASTLES) return false;
      const next = new URLSearchParams(search);
      next.set('looked', String(looked + 1));
      next.set('seed', String((Number(address.get('seed')) || 0) + 1));
      go(`?${next}`);
      return true;
    },
  };
}
function storeOf(): Storage | undefined { try { return localStorage; } catch { return undefined; } }
