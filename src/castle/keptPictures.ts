// A house's walls, kept on the device once they are painted (#267): the pictures of its materials, which depend only on
// the house and the version of the game, so that the next page with a castle of the same house has them at once and no
// thread paints them beside its stone. Kept by version, within a limit, the house least lately used going first; if the
// browser has none, or the phone has cleared them, or anything fails, they are painted as before and nothing is lost.
import type { MaterialName, SurfacePicture } from '../materials/library';

export type Pictures = ReadonlyMap<MaterialName, SurfacePicture>;

/** The most that is kept, in bytes: about three houses' walls. */
export const KEPT_BYTES = 64 * 1048576;
/** So long, in milliseconds, is waited for them: reading them takes some 200 on a slow phone, and Safari's store has been known never to answer. */
export const WAITS = 1000;
/** The pictures, and apart from them, small to read, what is known of each. */
const [BASE, WALLS, ABOUT] = ['castle pictures', 'walls', 'about'];

/** What is known of one house's walls that are kept: for which version of the game, when they were last used, and how large they are. */
export interface Kept { key: string; version: string; used: number; bytes: number }

/** The bytes of all that a value holds, as the browser keeps it. */
export const bytesOf = (value: unknown, seen = new Set<object>()): number => {
  if (!value || typeof value !== 'object' || seen.has(value)) return 0;
  seen.add(value);
  if (ArrayBuffer.isView(value)) return value.byteLength;
  const parts = value instanceof Map ? [...value.values()] : Object.values(value);
  return parts.reduce((sum: number, part) => sum + bytesOf(part, seen), 0);
};

/**
 * What to keep, once `own` is to be: the keys of those that go, and whether `own` stays. Another version's are of no use;
 * of the rest, the most lately used stay, as long as they and `own` are within `limit`.
 */
export function toKeep(all: readonly Kept[], own: Kept, limit = KEPT_BYTES): { gone: string[]; isKept: boolean } {
  const isKept = own.bytes <= limit;
  let room = limit - (isKept ? own.bytes : 0);
  const staying = new Set<string>();
  for (const one of [...all].filter(({ key, version }) => version === own.version && key !== own.key).sort((a, b) => b.used - a.used)) {
    if (one.bytes > room) continue;
    room -= one.bytes;
    staying.add(one.key);
  }
  return { gone: all.filter(({ key }) => key !== own.key && !staying.has(key)).map(({ key }) => key), isKept };
}

export interface KeptPictures {
  /** A house's walls, if they are kept for this version. */
  get(house: string): Promise<Pictures | undefined>;
  /** Keeps a house's walls, making room for them. */
  keep(house: string, pictures: Pictures): Promise<void>;
}

/** The walls kept for `version` of the game; with none, as for a game that is not deployed, nothing is kept. */
export function keptPictures(version: string | undefined, database: IDBFactory | undefined = globalThis.indexedDB): KeptPictures {
  if (!version || !database) return { get: async () => undefined, keep: async () => {} };
  const opened = new Promise<IDBDatabase>((done, fail) => {
    const asked = database.open(BASE, 1);
    asked.onupgradeneeded = () => {
      asked.result.createObjectStore(WALLS);
      asked.result.createObjectStore(ABOUT, { keyPath: 'key' });
    };
    asked.onsuccess = () => done(asked.result);
    asked.onerror = () => fail(asked.error);
  });
  opened.catch(() => {});
  const keyOf = (house: string) => `${version} ${house}`;
  return {
    get(house) {
      const read = async () => {
        const both = (await opened).transaction([WALLS, ABOUT], 'readwrite');
        const key = keyOf(house);
        return new Promise<Pictures | undefined>((done, fail) => {
          const [walls, about] = [both.objectStore(WALLS).get(key), both.objectStore(ABOUT).get(key)];
          walls.onsuccess = () => done(walls.result as Pictures | undefined);
          about.onsuccess = () => { if (about.result) both.objectStore(ABOUT).put({ ...about.result, used: Date.now() }); };
          both.onerror = () => fail(both.error);
        });
      };
      // Whoever waits for them is making the castle, and has it made without them if they do not come.
      return Promise.race([read().catch(() => undefined), new Promise<undefined>((done) => { setTimeout(() => done(undefined), WAITS); })]);
    },
    async keep(house, pictures) {
      try {
        const both = (await opened).transaction([WALLS, ABOUT], 'readwrite');
        const own: Kept = { key: keyOf(house), version, used: Date.now(), bytes: bytesOf(pictures) };
        await new Promise<void>((done, fail) => {
          // All in the one answer, while the transaction is open.
          const asked = both.objectStore(ABOUT).getAll();
          asked.onsuccess = () => {
            const { gone, isKept } = toKeep(asked.result as Kept[], own);
            for (const key of gone) for (const store of [WALLS, ABOUT]) both.objectStore(store).delete(key);
            if (isKept) {
              both.objectStore(WALLS).put(pictures, own.key);
              both.objectStore(ABOUT).put(own);
            }
          };
          both.oncomplete = () => done();
          both.onerror = () => fail(both.error);
        });
      } catch { /* Painted again next time. */ }
    },
  };
}
