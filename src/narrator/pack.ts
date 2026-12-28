// The narrator's recordings, many in a file: how long its list is (four bytes), the list, then the recordings one after
// another. Three files, to fetch in turn and to keep for playing offline: what every heist needs first, what comes on the way, and the rest. And each phrase is opened only when it is first said, for all
// of them opened at once would fill a phone's memory.
import { ownKey, quoted } from './crew';
import { keyOf, phrasesOf, type Phrase } from './phrases';

/** Where each phrase's recording begins, after the list, and how many bytes it is. */
type List = Readonly<Record<string, readonly [from: number, bytes: number]>>;

export interface Pack {
  has(key: string): boolean;
  /** A copy of a phrase's recording, for the browser to open. */
  recording(key: string): ArrayBuffer | undefined;
  readonly keys: readonly string[];
}

export function writePack(recordings: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const list: Record<string, [number, number]> = {};
  let from = 0;
  for (const [key, { length }] of recordings) {
    list[key] = [from, length];
    from += length;
  }
  const head = new TextEncoder().encode(JSON.stringify(list));
  const all = new Uint8Array(4 + head.length + from);
  new DataView(all.buffer).setUint32(0, head.length);
  all.set(head, 4);
  for (const [key, bytes] of recordings) all.set(bytes, 4 + head.length + list[key][0]);
  return all;
}

export function readPack(file: ArrayBuffer): Pack {
  const size = new DataView(file).getUint32(0);
  const list = new Map(Object.entries(JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as List));
  return {
    keys: [...list.keys()],
    has: (key) => list.has(key),
    recording(key) {
      const at = list.get(key);
      return at && file.slice(4 + size + at[0], 4 + size + at[0] + at[1]);
    },
  };
}

/** Two files as one. A phrase that both have is the first's. */
export const joinPacks = (first: Pack, rest: Pack): Pack => ({
  keys: [...first.keys, ...rest.keys.filter((key) => !first.has(key))],
  has: (key) => first.has(key) || rest.has(key),
  recording: (key) => first.recording(key) ?? rest.recording(key),
});

/** Between two recordings that make one phrase, in seconds: no breath, only what the ear needs. */
const JOIN = 0.03;
/** A phrase is made of at most so many recordings. */
const MOST = 3;

/**
 * A phrase as recordings: its own; or the one with the voice falling the other way; or else, for one too rare to have its
 * own, the fewest others that make it up, "the door by the green shield" and "ahead on your left".
 */
export function keysFor({ words, fall }: Pick<Phrase, 'words' | 'fall'>, pack: Pick<Pack, 'has'>, most = MOST): string[] | undefined {
  const other = fall === 'ends' ? 'goes on' : 'ends';
  const whole = [keyOf({ words, fall }), keyOf({ words, fall: other })].find((key) => pack.has(key));
  if (whole) return [whole];
  if (most < 2) return undefined;
  const each = words.split(' ');
  let best: string[] | undefined;
  // The longest beginning first, so that of two ways as short the one with the fuller phrase is taken.
  for (let k = each.length - 1; k > 0; k--) {
    const begin = keysFor({ words: each.slice(0, k).join(' '), fall: 'goes on' }, pack, 1);
    const rest = begin && keysFor({ words: each.slice(k).join(' '), fall }, pack, (best ? best.length - 1 : most) - 1);
    if (rest && (!best || rest.length + 1 < best.length)) best = [...begin, ...rest];
  }
  return best;
}

/**
 * A line as recordings, each with the breath after it. Undefined if any phrase cannot be made, for a line with a hole in it
 * misleads.
 */
export function recordingsFor(line: string, pack: Pick<Pack, 'has'>): { key: string; breath: number }[] | undefined {
  const own = quoted(line);
  if (own) return pack.has(ownKey(own)) ? [{ key: ownKey(own), breath: 0.3 }] : undefined;
  const said: { key: string; breath: number }[] = [];
  for (const phrase of phrasesOf(line)) {
    const keys = keysFor(phrase, pack);
    if (!keys) return undefined;
    keys.forEach((key, i) => said.push({ key, breath: i < keys.length - 1 ? JOIN : phrase.breath }));
  }
  return said.length ? said : undefined;
}
