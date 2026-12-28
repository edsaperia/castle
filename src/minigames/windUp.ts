// Wind up and let go (#267, one of Ed's eight mechanics): held, Dog is wound up a force at a time, and let go she goes
// with the force she has. Her barge, her topple and her tray, which had a copy each. Plain data.

/** How hard she can be wound up: she breaks so many things before she stops, or sets off so fast. */
export type Force = 1 | 2 | 3 | 4;
export const FORCES: readonly Force[] = [1, 2, 3, 4];
/** Held for so long, in seconds, she is wound up to a force of 1, 2, 3 and 4. */
export const WINDS = [0, 0.42, 0.78, 1.14] as const;

/** The force that being wound up for so long gives: 1 before she is, or as soon as she is. */
export function forceAfter(wound: number | undefined): Force {
  let force: Force = 1;
  if (wound !== undefined) for (const one of FORCES) if (wound >= WINDS[one - 1]) force = one;
  return force;
}

export interface Wind {
  /** Seconds wound up so far, while she is. */
  readonly wound: number | undefined;
  readonly force: Force;
  /** She begins to wind up. */
  begin(): void;
  /** Held for so long more: whether that has wound her up to a greater force. */
  hold(seconds: number): boolean;
  /** Let go, or stopped: no longer wound up. */
  stop(): void;
}

export function createWind(): Wind {
  let wound: number | undefined;
  return {
    get wound() { return wound; },
    get force() { return forceAfter(wound); },
    begin() { wound = 0; },
    hold(seconds) {
      const was = forceAfter(wound);
      wound = (wound ?? 0) + seconds;
      return forceAfter(wound) > was;
    },
    stop() { wound = undefined; },
  };
}

/** What a greater force sounds like, by a game's own way of making a sound: a spring, higher for each. */
export const woundUpSound = (add: (name: 'clean spring', loud: number, pitch: number) => void, force: Force): void => { add('clean spring', 0.8, 0.9 + 0.2 * force); };
