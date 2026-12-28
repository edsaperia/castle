// Makes the lids that the puzzle box chooses from (`src/minigames/box/lids.ts`), so that none has to be looked for as it
// is played: `npm run boxes`. Bolts are laid at random; then, of every way they can lie,
// one that takes as many slides as its round asks.
import { createRng } from '../../src/rng';
import { isFree, keyOf, lidOf, placesOf, roomFor, WIDE, type Lid, type Places } from '../../src/minigames/box/lid';

/** For each round: the fewest slides, from and to, and how many bolts besides the gold one. */
const ROUNDS = [{ slides: [3, 4], bolts: [4, 6] }, { slides: [5, 6], bolts: [5, 7] }, { slides: [7, 8], bolts: [7, 9] }, { slides: [9, 11], bolts: [8, 10] }, { slides: [12, 15], bolts: [9, 12] }] as const;
const EACH = 24;
/** The gold one's first, and no other the same. */
const LETTERS = 'GABCDEFHIJKLMNOP';
const rng = createRng(20_262);
const pick = (from: number, to: number) => from + Math.floor(rng() * (to - from + 1));

const written = (squares: readonly string[]) => Array.from({ length: WIDE }, (_, r) => squares.slice((WIDE - 1 - r) * WIDE, (WIDE - r) * WIDE).join('')).join('');
function draw({ bolts }: Lid, places: Places): string {
  const squares = new Array<string>(WIDE * WIDE).fill('.');
  bolts.forEach(({ long, isAcross, row }, k) => { for (let i = 0; i < long; i++) squares[isAcross ? row * WIDE + places[k] + i : (places[k] + i) * WIDE + row] = LETTERS[k]; });
  return written(squares);
}

function laid(many: number): Lid | undefined {
  const squares = new Array<string>(WIDE * WIDE).fill('.');
  const put = (letter: string, long: number, isAcross: boolean, row: number, place: number) => {
    const own = Array.from({ length: long }, (_, i) => (isAcross ? row * WIDE + place + i : (place + i) * WIDE + row));
    if (own.some((one) => squares[one] !== '.')) return false;
    for (const one of own) squares[one] = letter;
    return true;
  };
  put('G', 2, true, 3, pick(0, 2));
  for (let k = 0, tries = 0; k < many; tries++) {
    if (tries > 200) return undefined;
    const [long, isAcross, row] = [rng() < 0.65 ? 2 : 3, rng() < 0.42, pick(0, WIDE - 1)];
    // Another along the gold one's groove could never let it by.
    if (isAcross && row === 3) continue;
    if (put(LETTERS[k + 1], long, isAcross, row, pick(0, WIDE - long))) k++;
  }
  return lidOf(written(squares), 0);
}

/** Every way that the bolts can lie, by the fewest slides from it to one with the gold one free. */
function byFar(lid: Lid): { places: Places; slides: number }[] | undefined {
  const all = [placesOf(lid)];
  const numbers = new Map<number, number>([[keyOf(all[0]), 0]]);
  const nextTo: number[][] = [];
  for (let i = 0; i < all.length; i++) {
    if (all.length > 12_000) return undefined;
    nextTo.push([]);
    for (let k = 0; k < all[i].length; k++) {
      const [low, high] = roomFor(lid, all[i], k);
      for (let to = low; to <= high; to++) {
        if (to === all[i][k]) continue;
        const next = all[i].map((one, j) => (j === k ? to : one));
        const key = keyOf(next);
        if (!numbers.has(key)) { numbers.set(key, all.length); all.push(next); }
        nextTo[i].push(numbers.get(key)!);
      }
    }
  }
  const slides = new Array<number>(all.length).fill(-1);
  const queue = [...all.keys()].filter((i) => isFree(lid, all[i]));
  for (const i of queue) slides[i] = 0;
  for (const i of queue) for (const next of nextTo[i]) if (slides[next] < 0) { slides[next] = slides[i] + 1; queue.push(next); }
  return queue.length ? all.map((places, i) => ({ places, slides: slides[i] })) : undefined;
}

const found = ROUNDS.map(({ slides: [least, most], bolts }) => {
  const own = new Map<string, number>();
  while (own.size < EACH) {
    const lid = laid(pick(bolts[0], bolts[1]));
    const far = lid && byFar(lid);
    if (!lid || !far) continue;
    // Not with the gold one half out already.
    const ways = far.filter(({ places, slides }) => slides >= least && slides <= most && places[0] <= 1);
    if (!ways.length) continue;
    const { places, slides } = ways[Math.floor(rng() * ways.length)];
    own.set(draw(lid, places), slides);
  }
  return own;
});
console.log(`// The lids of the puzzle box, made by \`tools/box/make.ts\` and not by hand: for each round, each as its six rows of six
// squares from the far one to the near, with the fewest slides that free the gold bolt (\`G\`).
export const LIDS: readonly (readonly (readonly [written: string, best: number])[])[] = [
${found.map((own) => `  [\n${[...own].map(([lid, best]) => `    ['${lid}', ${best}],`).join('\n')}\n  ],`).join('\n')}
];`);
