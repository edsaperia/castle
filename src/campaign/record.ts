// What is kept of the campaign between visits: the best stars of each castle, on this device and nowhere else. What is open,
// who is in the crew and where they stand all follow from those, so that they cannot disagree.
//
// A later version of the game may add, take out or reorder castles. A castle that this one does not know is left as it is,
// and so is anything else in the entry, so that going back a version loses nothing.
import { CASTLES, type CampaignCastle } from './castles';
import type { Stars } from './verdict';

const KEY = 'castle campaign';
/** Where an entry goes that cannot be read, so that it is not lost under the next one. */
const ASIDE = `${KEY} unread`;
const VERSION = 1;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
interface Entry { version: number; stars: Record<string, unknown>; [other: string]: unknown }

export interface CampaignRecord {
  starsOf(id: string): Stars;
  /** Won before, or the first, or next after one that is won. */
  isOpen(castle: CampaignCastle): boolean;
  /** The furthest along the road that is open. */
  readonly furthest: CampaignCastle;
  /** Takes a heist's stars, if they are more than there were. Whether a castle was opened by it: the next, if it was shut. */
  won(id: string, stars: Stars): CampaignCastle | undefined;
}

const isObject = (one: unknown): one is Record<string, unknown> => typeof one === 'object' && one !== null && !Array.isArray(one);
const starsIn = (stars: Record<string, unknown>, id: string): Stars => {
  const kept = Object.hasOwn(stars, id) ? stars[id] : 0;
  return typeof kept === 'number' && Number.isInteger(kept) ? (Math.min(3, Math.max(0, kept)) as Stars) : 0;
};

export function createRecord(store: Store | undefined, castles: readonly CampaignCastle[] = CASTLES): CampaignRecord {
  /** For a browser that keeps nothing, such as a private window: it holds for this visit. */
  let own: Entry = { version: VERSION, stars: {} };

  /** Read again each time, for another tab may have written to it. */
  function read(): Entry {
    let text: string | null | undefined;
    try { text = store?.getItem(KEY); } catch { return own; }
    if (!text) return own;
    try {
      const entry: unknown = JSON.parse(text);
      if (isObject(entry) && isObject(entry.stars)) return own = { ...entry, version: typeof entry.version === 'number' ? entry.version : VERSION, stars: entry.stars };
    } catch { /* Not of this game's making, or cut short. */ }
    try { store?.setItem(ASIDE, text); } catch { /* Then it is lost, as it was. */ }
    return own;
  }

  /** The most there are under its id now, and any it had before. The old ones are left where they are, for an older version of the game. */
  const bestIn = (stars: Record<string, unknown>, id: string): Stars =>
    Math.max(...[id, ...castles.find((one) => one.id === id)?.was ?? []].map((one) => starsIn(stars, one))) as Stars;
  const starsOf = (id: string) => bestIn(read().stars, id);
  const isOpen = (castle: CampaignCastle) => {
    const { stars } = read();
    // One that was put in before a castle already won is open too.
    const at = castles.indexOf(castle);
    return at === 0 || castles.some(({ id }, i) => i >= at - 1 && bestIn(stars, id) > 0);
  };
  const furthest = () => [...castles].reverse().find(isOpen) ?? castles[0];

  return {
    starsOf,
    isOpen,
    get furthest() { return furthest(); },
    won(id, stars) {
      const entry = read();
      if (stars <= bestIn(entry.stars, id)) return undefined;
      const before = furthest();
      own = { ...entry, stars: { ...entry.stars, [id]: stars } };
      try { store?.setItem(KEY, JSON.stringify(own)); } catch { /* It holds for this visit. */ }
      const now = furthest();
      return now === before ? undefined : now;
    },
  };
}
