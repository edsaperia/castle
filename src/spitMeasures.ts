// The sizes of a kitchen's great spit (docs/MACHINES.md), for the machine, its hearth and what keeps clear of them.
/**
 * In metres: from the hearth's middle along the wall, up from the floor, and the wheels' radii where their teeth meet. All
 * of it is within one side of a cell, which is 3.4 m from corner to corner, with a pier in each that leaves 2.6 m.
 */
export const SPIT = {
  wide: 2.6,
  /** With the spit and its irons before it. */
  deep: 1.38,
  /** How far out from the wall the breast stands, with the wheels on it. */
  front: 0.97,
  /** Its throat, up in the breast. */
  flue: { up: 2.1, out: 0.5 },
  fan: { along: -0.5, up: 2.78, radius: 0.55 },
  small: { radius: 0.17, turn: -0.12 },
  great: { radius: 0.3, turn: -0.62 },
  wheel: { along: 0.99, up: 1.02, radius: 0.24 },
  spit: { up: 1.02, out: 1.24, long: 1.9 },
  lever: { along: -1.13, up: 1.5, long: 0.6 },
  /** Its shaft stands on its own wall; the tray's floor is `low` over that of the room, and the bell is over its head in the hall. */
  waiter: { wide: 1.2, deep: 0.92, out: 0.46, low: 0.85, high: 2.35, winder: { up: 3.2, out: 1.02, radius: 0.13 }, bell: 2.72, tray: 0.86 },
  /** The drums on the great cog, for the chain and for the rope, and how far out from the breast each is. */
  drum: { radius: 0.12, chain: 0.1, rope: 0.2 },
} as const;
