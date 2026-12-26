import type { RecipeRequest } from '../recipe/recipe';

/**
 * - `entrance`: where every path starts, on floor 1.
 * - `topRoom`: the special destination room on the top floor, where every path ends.
 * - `destinationRoom`: any other room worth going to.
 * - `junction`: a place where paths meet or split, so it has three or four connections.
 * - `waypoint`: a place a path passes through without a choice, such as the foot or head of a stair.
 */
export type PlaceKind = 'entrance' | 'topRoom' | 'destinationRoom' | 'junction' | 'waypoint';

/** One node of the graph. */
export interface Place {
  id: string;
  kind: PlaceKind;
  /** Floor 1 is the ground floor. */
  floor: number;
}

/** One edge of the graph. It can be walked both ways; a climb is written from its lower end to its upper end. */
export interface Connection {
  from: string;
  to: string;
  kind: 'level' | 'climb';
}

/** The graph of a castle's rooms and paths, before any shapes. Plain data. */
export interface Topology {
  floors: number;
  places: Place[];
  connections: Connection[];
  /** The separate paths the recipe asked for, side by side in order, each the ids from the entrance to the top room. */
  paths: string[][];
  /** Each place's id and the id of its mirror image (its own, on the mirror line); null without mirror symmetry. */
  mirror: Record<string, string> | null;
}

export function createTopology(_request: RecipeRequest, _seed: number): Topology {
  return { floors: 0, places: [], connections: [], paths: [], mirror: null };
}
