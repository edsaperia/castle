// What Fox says of a door on the way that is only shut (latched.ts): whether anybody would hear it, by which the player can
// tell a door to be drawn open gently from one to be shoved. Before the way's own line, which names what is beyond it.
export const LATCHED_WORDS = {
  guard: 'It’s shut, with a guard near. We draw it open slowly.',
  sleeper: 'It’s shut, and somebody’s asleep near it. We draw it open slowly.',
  nobody: 'It’s shut, and nobody’s near to hear. We shove it open.',
  ajar: 'That’s enough to look through.',
  /** Walked at, and not opened. */
  pushed: 'It’s only shut. We open it by the handle.',
} as const;

/** Every line, for whoever records them. */
export const everyLatchedLine = (): string[] => Object.values(LATCHED_WORDS);
