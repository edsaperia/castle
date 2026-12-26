import type { Place, Topology } from '../topology/topology';

export interface Spot {
  x: number;
  y: number;
}

export interface PlacedCircle extends Spot {
  place: Place;
  radius: number;
}

export interface PlacedLine {
  from: string;
  to: string;
  kind: 'level' | 'climb';
  /** Which of the topology's paths it is part of, or null when it only joins or leaves one. */
  path: number | null;
  points: Spot[];
}

export interface Diagram {
  width: number;
  height: number;
  /** One band per floor, the top floor first. */
  bands: { floor: number; top: number; bottom: number }[];
  circles: PlacedCircle[];
  lines: PlacedLine[];
  /** Where each path's number is written: on every floor, just after the path comes onto it. */
  pathNumbers: (Spot & { path: number })[];
}

/** The space between neighbouring paths, and between rows of places. */
const COLUMN = 72;
const ROW = 34;
/** From the outer paths to the sides: a side room and the floor's label fit here. */
const MARGIN = 56;
const LEAST_WIDTH = 240;
/** How far a side room stands from its path. Two of them fit side by side between neighbouring paths. */
const SIDE_ROOM = 23;
/** The space above and below the rows of a floor. */
const BAND_PADDING = 28;
/** From the entrance (or the top room) to where the paths turn to run side by side, and to the nearest row. */
const FAN = 38;
const FAN_TO_ROW = 60;
/** From a path to the middle of its number, clear of its stairs, and from the number's foot to where the path comes in. */
const NUMBER_ASIDE = 13;
const NUMBER_UP = 4;
/** From the entrance (or the top room) to the edge of its band, with space for its name. */
const END_PADDING = 38;

const opposite = { left: 'right', right: 'left' } as const;

const RADIUS = { entrance: 14, topRoom: 16, destinationRoom: 11, junction: 6, waypoint: 4 };

/**
 * Where to draw everything. Each path runs up its own column, so its climbs are straight up; what joins two
 * paths is drawn level between them. It relies on what `createTopology` promises: every place is on a path,
 * beside one, or between two neighbouring ones, and neighbours are joined at most once on each floor.
 */
export function layOut(topology: Topology): Diagram {
  const { floors, places, paths } = topology;
  const width = Math.max(LEAST_WIDTH, 2 * MARGIN + (paths.length - 1) * COLUMN);
  const centre = (paths.length - 1) / 2;
  const columnX = (path: number) => width / 2 + (path - centre) * COLUMN;

  const pathOf = new Map(paths.flatMap((path, i) => path.slice(1, -1).map((id) => [id, i] as const)));
  const floorOf = new Map(places.map(({ id, floor }) => [id, floor]));
  const beside = new Map(places.filter(({ id, kind }) => kind === 'destinationRoom' && !pathOf.has(id)).map(({ id }) => [id, neighbours(topology, id)]));

  // Places joined across a gap share a row, so the line between them is level. So do mirror images.
  const joined: [string, string][] = [
    ...topology.connections.filter(({ from, to }) => pathOf.has(from) && pathOf.has(to) && pathOf.get(from) !== pathOf.get(to)).map(({ from, to }): [string, string] => [from, to]),
    ...[...beside.values()].filter((ends) => ends.length === 2).map(([a, b]): [string, string] => [a, b]),
  ];
  const mirrored = Object.entries(topology.mirror ?? {}).filter(([id]) => pathOf.has(id));
  const row = assignRows(paths, floorOf, [...joined, ...mirrored]);

  // Bands, from the ground up; y is turned over at the end so the top floor is at the top.
  const rows = Array.from({ length: floors }, (_, i) => 1 + Math.max(...[...row].filter(([id]) => floorOf.get(id) === i + 1).map(([, r]) => r)));
  const below = (floor: number) => (floor === 1 ? END_PADDING + FAN_TO_ROW : BAND_PADDING);
  const above = (floor: number) => (floor === floors ? FAN_TO_ROW + END_PADDING : BAND_PADDING);
  const bottoms: number[] = [];
  let height = 0;
  for (let floor = 1; floor <= floors; floor++) {
    bottoms.push(height);
    height += below(floor) + (rows[floor - 1] - 1) * ROW + above(floor);
  }
  const rowY = (id: string) => height - (bottoms[floorOf.get(id)! - 1] + below(floorOf.get(id)!) + row.get(id)! * ROW);

  const spots = new Map<string, Spot>();
  const [entrance, topRoom] = [paths[0][0], paths[0].at(-1)!];
  spots.set(entrance, { x: width / 2, y: height - END_PADDING });
  spots.set(topRoom, { x: width / 2, y: END_PADDING });
  for (const [id, path] of pathOf) spots.set(id, { x: columnX(path), y: rowY(id) });

  // Joining rooms go halfway between their paths. A side room goes opposite its mirror image if that is placed
  // already, or else on its path's outer side if that is free.
  const taken = new Set<string>();
  const sideOf = new Map<string, 'left' | 'right'>();
  for (const [a, b] of joined) {
    const [left, right] = pathOf.get(a)! < pathOf.get(b)! ? [a, b] : [b, a];
    taken.add(`${left} right`).add(`${right} left`);
  }
  for (const [id, ends] of beside) {
    const anchor = spots.get(ends[0])!;
    if (ends.length === 2) {
      spots.set(id, { x: (anchor.x + spots.get(ends[1])!.x) / 2, y: anchor.y });
      continue;
    }
    const outer = pathOf.get(ends[0])! > centre ? 'right' : 'left';
    const twinSide = sideOf.get(topology.mirror?.[id] ?? '');
    const side = twinSide ? opposite[twinSide] : taken.has(`${ends[0]} ${outer}`) ? opposite[outer] : outer;
    sideOf.set(id, side);
    taken.add(`${ends[0]} ${side}`);
    spots.set(id, { x: anchor.x + (side === 'left' ? -SIDE_ROOM : SIDE_ROOM), y: anchor.y });
  }

  const step = new Map(paths.flatMap((path, i) => path.slice(1).map((id, s) => [`${path[s]}>${id}`, i] as const)));
  const lines = topology.connections.map(({ from, to, kind }): PlacedLine => {
    const [start, end] = [spots.get(from)!, spots.get(to)!];
    const points = [start, end];
    if (from === entrance) points.splice(1, 0, { x: end.x, y: start.y - FAN });
    if (to === topRoom) points.splice(1, 0, { x: start.x, y: end.y + FAN });
    return { from, to, kind, path: step.get(`${from}>${to}`) ?? null, points };
  });

  return {
    width,
    height,
    bands: bottoms.map((bottom, i) => ({ floor: i + 1, top: height - (bottoms[i + 1] ?? height), bottom: height - bottom })).reverse(),
    circles: places.map((place) => ({ place, radius: RADIUS[place.kind], ...spots.get(place.id)! })),
    lines,
    pathNumbers: bottoms.flatMap((bottom, i) => {
      const comesIn = height - (i === 0 ? END_PADDING + FAN : bottom);
      return paths.map((_, path) => ({ path, x: columnX(path) + NUMBER_ASIDE, y: comesIn - NUMBER_UP }));
    }),
  };
}

function neighbours(topology: Topology, id: string): string[] {
  return topology.connections.flatMap(({ from, to }) => (from === id ? [to] : to === id ? [from] : []));
}

/** The lowest rows that keep each path in walking order and every pair in `together` level with each other. */
function assignRows(paths: string[][], floorOf: Map<string, number>, together: [string, string][]): Map<string, number> {
  const row = new Map(paths.flatMap((path) => path.slice(1, -1)).map((id) => [id, 0]));
  let settled = false;
  while (!settled) {
    settled = true;
    const raise = (id: string, least: number) => {
      if (row.get(id)! >= least) return;
      if (least > row.size) throw new Error(`No row fits ${id}: its floor's connections cross.`);
      row.set(id, least);
      settled = false;
    };
    for (const path of paths) {
      for (let i = 2; i < path.length - 1; i++) {
        if (floorOf.get(path[i]) === floorOf.get(path[i - 1])) raise(path[i], row.get(path[i - 1])! + 1);
      }
    }
    for (const [a, b] of together) {
      raise(a, row.get(b)!);
      raise(b, row.get(a)!);
    }
  }
  return row;
}
