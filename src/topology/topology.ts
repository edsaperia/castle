import type { PlaceKind as FeatureKind, StopPurpose } from '../recipe/criticalRoute';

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
  /** Only for a stop of a critical route: which stop it is, and what its room is to be for. */
  stop?: { id: string; purpose: StopPurpose; isFromAbove?: boolean; /** For a crossing: the least block of tilted squares it is to have. */ squares?: readonly [number, number]; /** And the stop of the other of them, where both stop there. */ also?: string; /** And how many more it would like, off the ways. */ aside?: number; /** Whether it is to be two storeys high, for a room above to look down into it. */ isSeenFromAbove?: boolean; /** And for that room, whose stop it looks down on. */ looksDownOn?: string; /** The grand feature that its room is to be. */ is?: FeatureKind };
}

/** One edge of the graph. It can be walked both ways; a climb is written from its lower end to its upper end, whichever way its path goes. */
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
  /** Each place's id and the id of its mirror image (its own, on the mirror line); null with any other symmetry, or none. */
  mirror: Record<string, string> | null;
  /**
   * Only with open stairwells: the paths that climb by one, and the floors it joins. On the floors between, the path has
   * a single place, which is the stairwell's landing. Images are left out.
   */
  stairwells?: { path: number; from: number; to: number }[];
  /**
   * Only with descents: where a path climbs from `floor` to the one above, goes down again, and climbs back, with the
   * places it passes on the way: `upper` on the floor above, then `lower` on `floor`. Images are left out.
   */
  descents?: { path: number; floor: number; upper: string[]; lower: string[] }[];
  /** Only with a critical route: whose each path is, and the floors that their part of it goes over. */
  crew?: { who: string; path: number; from: number; to: number; /** Whether they come in over the wall. */ isOverWall?: boolean }[];
  /** Only where a way of a critical route wishes for a high bridge: the places on a path that are come to on that way by a corridor, which is to lead over open air. */
  overAir?: { path: number; places: string[] }[];
  /** Only with a symmetry about the castle's middle. */
  round?: RoundTopology;
}

/** A place with its image in each mirror and turn of the castle, itself among them. */
export const imagesOfPlace = ({ mirror, round }: Topology, id: string): string[] =>
  [...new Set([id, ...(mirror ? [mirror[id]] : []), ...(round?.images.map((image) => image[id]) ?? [])])];

/** How a symmetry about the castle's middle moves the places. */
export interface RoundTopology {
  /** For each motion of the symmetry, in the order of `MOTIONS`, each place's id and the id of its image. */
  images: Record<string, string>[];
  /** One place out of each set of images, joined to each other as far as can be: the motions carry them onto all the rest. */
  sector: string[];
}

/** The places that are to look down into another one, each with that one. */
export const overlooks = ({ places }: Topology): { from: string; over: string }[] => places.flatMap(({ id, stop }) => {
  const over = stop?.looksDownOn === undefined ? undefined : places.find((one) => one.stop && (one.stop.id === stop.looksDownOn || one.stop.also === stop.looksDownOn));
  return over ? [{ from: id, over: over.id }] : [];
});
