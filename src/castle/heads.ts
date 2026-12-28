// Where the head of a column meets the foot of the vault over it, worked out in one place for both (#303). The ribs
// that start over a column say how high its head is: its abacus is under the lowest of their undersides, so that each
// rib starts on it and none stands inside it, and on the abacus a low springer, as wide as it, rises to the highest of
// their tops where they start, so that no gap or thin neck is left between them over it.

/** The foot of a rib over a column: how high its underside and its top are there, over the floor of the storey, and whether it only passes over the column, starting elsewhere. */
export interface RibFoot { under: number; top: number; passes?: boolean }

/**
 * A column's head, over the floor of the storey: the top of its abacus, and of the springer on it. A rib that only
 * passes over it, higher than those that start on it, stands on a `stilt` as thick as the column, up to its underside.
 */
export interface Head { abacus: number; springer: number; stilt?: number }

/** The head under the feet of the ribs over a column. With no rib over it, it stops at `otherwise`, with nothing on it. */
export function headUnder(feet: readonly RibFoot[], otherwise: number): Head {
  if (feet.length === 0) return { abacus: otherwise, springer: otherwise };
  const [starting, passing] = [feet.filter(({ passes }) => !passes), feet.filter(({ passes }) => passes)];
  if (starting.length === 0) return { abacus: otherwise, springer: otherwise, stilt: Math.max(...passing.map(({ under }) => under)) };
  const head: Head = { abacus: Math.min(...starting.map(({ under }) => under)), springer: Math.max(...starting.map(({ top }) => top)) };
  return passing.length ? { ...head, stilt: Math.max(...passing.map(({ under }) => under)) } : head;
}

/** The profile of what stands on a column's abacus, as [radius, height] from its top: the springer, `wide` round, and any stilt, `narrow`. */
export function overAbacus({ abacus, springer, stilt }: Head, wide: number, narrow: number): [number, number][] {
  const over: [number, number][] = springer > abacus + 1e-6 ? [[wide, abacus], [wide, springer]] : [];
  if (stilt === undefined || stilt < springer + 0.02) return over;
  // Up to the rib it carries, with a little cap under it where there is height for one.
  if (stilt < springer + 0.1) return [...over, [narrow, springer], [narrow, stilt]];
  return [...over, [narrow, springer], [narrow, stilt - 0.05], [narrow + 0.03, stilt - 0.02], [narrow + 0.03, stilt]];
}

/** A head that has been drawn, for tests: where, how far its abacus reaches, and how high it and its springer are. */
export interface DrawnHead { room: string; /** The storey whose vault it is under. */ floor: number; at: readonly [number, number]; reach: number; abacus: number; springer: number; stilt?: number }
