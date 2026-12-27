// The lid of the puzzle box as plain data: bolts in grooves, six squares by six, each of which slides along its own
// length and no other way. The gold one has to come out at the right. No drawing, no browser.

/** So many squares each way. */
export const WIDE = 6;

/** Squares are counted from the near left. `place` is the bolt's first square along its groove, and `row` which groove, or column, it is in. */
export interface Bolt { readonly long: 2 | 3; readonly isAcross: boolean; readonly row: number; readonly place: number }
/** The first bolt is the gold one. `best` is the fewest slides that free it, however far each goes. */
export interface Lid { readonly bolts: readonly Bolt[]; readonly best: number }

/** Where every bolt is along its groove: all of a lid that changes. */
export type Places = readonly number[];
export interface Slide { readonly bolt: number; readonly to: number }

export const placesOf = ({ bolts }: Lid): Places => bolts.map(({ place }) => place);
/** Free, once it is all the way to the right: from there it slides out. */
export const isFree = ({ bolts: [gold] }: Lid, [place]: Places): boolean => place === WIDE - gold.long;

/** How far a bolt can go, from and to, with the rest where they are. */
export function roomFor({ bolts }: Lid, places: Places, which: number): readonly [from: number, to: number] {
  const { long, isAcross, row } = bolts[which];
  let [from, to] = [0, WIDE - long];
  bolts.forEach((other, k) => {
    if (k === which) return;
    // The squares of the other that lie in this one's groove, as a stretch along it.
    const isAlong = other.isAcross === isAcross;
    if (isAlong ? other.row !== row : row < places[k] || row >= places[k] + other.long) return;
    const [low, high] = isAlong ? [places[k], places[k] + other.long] : [other.row, other.row + 1];
    if (high <= places[which]) from = Math.max(from, high);
    else if (low >= places[which] + long) to = Math.min(to, low - long);
  });
  return [from, to];
}

/** A lid written as six rows of squares, from the far one to the near: `G` the gold bolt, a letter for each of the others. */
export function lidOf(written: string, best: number): Lid {
  const rows = [...written].map((letter, i) => ({ letter, x: i % WIDE, y: WIDE - 1 - Math.floor(i / WIDE) }));
  const letters = ['G', ...[...new Set(written)].filter((letter) => letter !== 'G' && letter !== '.').sort()];
  return {
    best,
    bolts: letters.map((letter) => {
      const own = rows.filter((one) => one.letter === letter);
      const isAcross = own[0].y === own[1].y;
      return { long: own.length as 2 | 3, isAcross, row: isAcross ? own[0].y : own[0].x, place: Math.min(...own.map(({ x, y }) => (isAcross ? x : y))) };
    }),
  };
}

/** The other way up: the far groove nearest. */
export const turnedOver = ({ bolts, best }: Lid): Lid => ({ best, bolts: bolts.map((bolt) => (bolt.isAcross ? { ...bolt, row: WIDE - 1 - bolt.row } : { ...bolt, place: WIDE - bolt.long - bolt.place })) });

export const keyOf = (places: Places) => places.reduce((sum, place) => sum * 5 + place, 0);

/** The fewest slides that free the gold bolt from where everything is, nothing if there is no way. It stops after every so many places looked at. */
export function* waysOut(lid: Lid, from: Places): Generator<void, Slide[] | undefined> {
  const seen = new Map<number, { places: Places; before?: number; slide?: Slide }>([[keyOf(from), { places: from }]]);
  let looked = 0;
  for (const [key, { places }] of seen) {
    if (isFree(lid, places)) {
      const slides: Slide[] = [];
      for (let at = seen.get(key)!; at.slide; at = seen.get(at.before!)!) slides.unshift(at.slide);
      return slides;
    }
    for (let bolt = 0; bolt < places.length; bolt++) {
      const [low, high] = roomFor(lid, places, bolt);
      for (let to = low; to <= high; to++) {
        if (to === places[bolt]) continue;
        const next = places.map((place, k) => (k === bolt ? to : place));
        const own = keyOf(next);
        if (!seen.has(own)) seen.set(own, { places: next, before: key, slide: { bolt, to } });
      }
    }
    if (++looked % 200 === 0) yield;
  }
  return undefined;
}

/** The same at one go. */
export function wayOut(lid: Lid, from: Places = placesOf(lid)): Slide[] | undefined {
  const looking = waysOut(lid, from);
  for (;;) {
    const { done, value } = looking.next();
    if (done) return value;
  }
}
