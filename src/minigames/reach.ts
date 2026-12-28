// What is joined to what, from a beginning on: which cogs a wheel turns, or which pipes water gets to (#267). Plain data.

export interface Reach {
  /** Everything it gets to, the beginning first, each after the one it is reached from. */
  readonly order: readonly number[];
  /** For each of all of them, the one it is reached from. */
  readonly from: readonly (number | undefined)[];
}

/** Of so many things, those that `first` is joined to, one after another. */
export function reachFrom(count: number, first: number, isJoined: (one: number, other: number) => boolean): Reach {
  const from = Array.from({ length: count }, (): number | undefined => undefined);
  const order = [first];
  const has = new Set(order);
  for (const one of order) for (let other = 0; other < count; other++) {
    if (has.has(other) || !isJoined(one, other)) continue;
    has.add(other);
    from[other] = one;
    order.push(other);
  }
  return { order, from };
}
