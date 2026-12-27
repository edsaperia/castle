// What the fault hunter finds, and how it ranks it (docs/HUNTER.md).

/** Each kind of fault the hunter looks for, with how badly it shows when it is there: 3 at a glance, 2 when looked for, 1 hardly. */
export const KINDS = {
  'hole': { visibility: 3, what: 'a look from inside a room meets nothing, where nothing of the outside should be in sight' },
  'back face': { visibility: 3, what: 'a look from inside a room meets the back of a face: a crack or gap seen into the inside of the stone' },
  'vault gap': { visibility: 3, what: 'a look up at a ceiling meets the back of a face, nothing, or a room that cannot be seen from there' },
  'vault seam': { visibility: 3, what: 'where the vaults of two cells of one room meet, they are at different heights, or one is seen from behind: webs that do not meet, and gaps between them' },
  'vault step': { visibility: 2, what: 'neighbouring places under one ceiling, away from its arches and piers, have ceilings at very different heights: vaults or webs meet at different heights' },
  'unseen room': { visibility: 2, what: 'a look from inside a room meets a room that the page does not draw from there' },
  'z-fighting': { visibility: 2, what: 'two faces of different materials lie in the same plane, facing the same way, and overlap: they flicker' },
  'floating piece': { visibility: 2, what: 'a piece of stone touches nothing else' },
  'stuck on a route': { visibility: 3, what: 'walking a route from the road to the top room, the player is stuck or on the wrong floor' },
  'room unreachable': { visibility: 3, what: 'walking from the gate to a room through the plan’s ways, the player is stuck or on the wrong floor' },
  'heist plan': { visibility: 3, what: 'the plan of a castle built round its heist breaks one of its own rules, such as a way that can’t be walked' },
  'props overlap': { visibility: 2, what: 'two solid props stand in each other' },
  'prop in stone': { visibility: 2, what: 'a solid prop stands in a wall, pier or column' },
  'prop in doorway': { visibility: 3, what: 'a solid prop stands in a way between two cells' },
  'prop on road': { visibility: 2, what: 'a tree or a solid prop stands on the road' },
  'degenerate triangle': { visibility: 1, what: 'a triangle with no area, or with a corner that is not a number' },
} as const satisfies Record<string, { visibility: number; what: string }>;

export type Kind = keyof typeof KINDS;

/** Places are in plan: x and y on the ground, z up, in grid units (2 m). */
export interface Finding {
  kind: Kind;
  at: readonly [number, number, number];
  room?: string;
  detail: string;
  /** Where to see it from, where that is not plain: a player's eye in plan. */
  eye?: readonly [number, number, number];
  /** How much of it there is, such as the rays that saw it: findings of a kind close together are merged and their sizes summed. */
  size: number;
}

/** One castle that was hunted through. */
export interface Hunted {
  name: string;
  recipe: Record<string, unknown>;
  /** The page's address of this very castle. */
  address: string;
  /** The seed asked for, and the seed whose plan it has. */
  seed: number;
  planSeed: number;
  seconds: number;
  /** How long building it and each check took, in seconds. */
  timings: Record<string, number>;
  findings: Finding[];
  /** A check that threw, by name. */
  errors: Record<string, string>;
}

/** Findings of one kind within this distance of each other, in plan, are one fault. */
const MERGE = 1;

/** Merges findings of the same kind that are close together, keeping the place of the biggest. */
export function merged(findings: readonly Finding[]): Finding[] {
  const kept: Finding[] = [];
  for (const one of [...findings].sort((a, b) => b.size - a.size)) {
    const near = kept.find((other) => other.kind === one.kind && Math.hypot(other.at[0] - one.at[0], other.at[1] - one.at[1], other.at[2] - one.at[2]) < MERGE);
    if (near) near.size += one.size;
    else kept.push({ ...one, at: one.at.map((v) => Math.round(v * 100) / 100) as unknown as Finding['at'] });
  }
  return kept;
}
