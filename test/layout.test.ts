import { describe, expect, it } from 'vitest';
import css from '../src/topology.css?raw';
import { layOut, type Diagram, type PlacedLine, type Spot } from '../src/diagram/layout';
import type { Symmetry } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import type { Topology } from '../src/topology/topology';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const DRAWN = [2, 3, 4, 8, 12].flatMap((floors) =>
  [0, 1, 4, 7, 12, 24].flatMap((otherDestinationRooms) =>
    range(1, 8).flatMap((pathsToTopRoom) =>
      (['none', 'mirror'] satisfies Symmetry[]).flatMap((symmetry) =>
        range(1, 4).map((seed) => {
          const topology = createTopology({ floors, otherDestinationRooms, pathsToTopRoom, symmetry }, seed);
          return { name: JSON.stringify({ floors, otherDestinationRooms, pathsToTopRoom, symmetry, seed }), topology, diagram: layOut(topology) };
        }),
      ),
    ),
  ),
);

/** Tested in two groups, so that no one test takes long. */
const GROUPS = [
  { name: 'up to 8 floors', drawn: DRAWN.filter(({ topology }) => topology.floors <= 8), count: 1536 },
  { name: '12 floors', drawn: DRAWN.filter(({ topology }) => topology.floors === 12), count: 384 },
];

const segments = (line: PlacedLine) => line.points.slice(1).map((end, i) => [line.points[i], end] as const);

function distance(p: Spot, [a, b]: readonly [Spot, Spot]): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const along = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - along * dx, p.y - a.y - along * dy);
}

function meet([a, b]: readonly [Spot, Spot], [c, d]: readonly [Spot, Spot]): boolean {
  // Lines whose surrounding boxes are apart cannot meet: most pairs, answered quickly.
  const apart = (p: number, q: number, r: number, s: number) => Math.max(p, q) < Math.min(r, s) - 1e-6 || Math.max(r, s) < Math.min(p, q) - 1e-6;
  if (apart(a.x, b.x, c.x, d.x) || apart(a.y, b.y, c.y, d.y)) return false;
  const turn = (p: Spot, q: Spot, r: Spot) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  if (Math.min(distance(a, [c, d]), distance(b, [c, d]), distance(c, [a, b]), distance(d, [a, b])) < 1e-6) return true;
  return turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);
}

describe.each(GROUPS)('the diagram of a topology of $name', ({ drawn, count }) => {
  function everyDiagram(problems: (diagram: Diagram, topology: Topology) => string[]) {
    expect(drawn).toHaveLength(count);
    expect(drawn.flatMap(({ name, topology, diagram }) => problems(diagram, topology).map((problem) => `${name}: ${problem}`))).toEqual([]);
  }

  it('draws every place once and every connection once', () => {
    everyDiagram((diagram, topology) => {
      const missing = topology.places.filter(({ id }) => diagram.circles.filter((circle) => circle.place.id === id).length !== 1);
      const same = topology.connections.every(({ from, to, kind }) => diagram.lines.filter((line) => line.from === from && line.to === to && line.kind === kind).length === 1);
      return [
        ...missing.map(({ id }) => `${id} is not drawn once`),
        ...(same && diagram.lines.length === topology.connections.length ? [] : ['the lines are not the connections']),
      ];
    });
  });

  it('starts and ends each line on its two places', () => {
    everyDiagram((diagram) => {
      const at = new Map(diagram.circles.map(({ place, x, y }) => [place.id, `${x},${y}`]));
      const spot = (p: Spot) => `${p.x},${p.y}`;
      return diagram.lines
        .filter(({ from, to, points }) => spot(points[0]) !== at.get(from) || spot(points.at(-1)!) !== at.get(to))
        .map(({ from, to }) => `${from} to ${to} is drawn elsewhere`);
    });
  });

  it('stacks the floors with the top one highest, each place inside its own band', () => {
    everyDiagram((diagram, topology) => {
      const problems = diagram.bands.map(({ floor }) => floor).join() === range(1, topology.floors).reverse().join() ? [] : ['the bands are out of order'];
      diagram.bands.slice(1).forEach((band, i) => {
        if (band.top !== diagram.bands[i].bottom) problems.push(`there is a gap above floor ${band.floor}`);
      });
      for (const { place, x, y, radius } of diagram.circles) {
        const band = diagram.bands.find(({ floor }) => floor === place.floor);
        if (!band || y - radius < band.top || y + radius > band.bottom) problems.push(`${place.id} is outside its floor`);
        if (x - radius < 0 || x + radius > diagram.width) problems.push(`${place.id} is off the side`);
      }
      return problems;
    });
  });

  it('keeps circles apart, and keeps lines off places they do not lead to', () => {
    everyDiagram((diagram) => {
      const problems: string[] = [];
      diagram.circles.forEach((a, i) => {
        for (const b of diagram.circles.slice(i + 1)) {
          if (Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius + 2) problems.push(`${a.place.id} touches ${b.place.id}`);
        }
        for (const line of diagram.lines) {
          if (line.from === a.place.id || line.to === a.place.id) continue;
          if (segments(line).some((segment) => distance(a, segment) < a.radius + 2)) problems.push(`${line.from} to ${line.to} runs over ${a.place.id}`);
        }
      });
      return problems;
    });
  });

  it('never crosses two lines', () => {
    everyDiagram((diagram) => {
      const problems: string[] = [];
      diagram.lines.forEach((a, i) => {
        for (const b of diagram.lines.slice(i + 1)) {
          if ([a.from, a.to].some((id) => id === b.from || id === b.to)) continue;
          if (segments(a).some((s) => segments(b).some((t) => meet(s, t)))) problems.push(`${a.from} to ${a.to} crosses ${b.from} to ${b.to}`);
        }
      });
      return problems;
    });
  });

  it('marks each path’s lines, and only those', () => {
    everyDiagram((diagram, topology) =>
      topology.paths.flatMap((path, i) => {
        const marked = diagram.lines.filter((line) => line.path === i).map(({ from, to }) => `${from}>${to}`).sort();
        const walked = path.slice(1).map((id, step) => `${path[step]}>${id}`).sort();
        return marked.join() === walked.join() ? [] : [`path ${i + 1} is marked wrongly`];
      }),
    );
  });

  it('writes each path’s number beside it on every floor, clear of places, lines and floor names', () => {
    everyDiagram((diagram, topology) => {
      const problems: string[] = [];
      for (const { floor, top, bottom } of diagram.bands) {
        const here = diagram.pathNumbers.filter(({ y }) => y > top && y <= bottom);
        const paths = here.map(({ path }) => path).sort((a, b) => a - b).join();
        if (paths !== range(0, topology.paths.length - 1).join()) problems.push(`floor ${floor} has the numbers of paths ${paths}`);
        for (const { path, x, y } of here) {
          // A digit is about 8 wide and 9 high, standing on y.
          const middle = { x, y: y - 4.5 };
          const beside = Math.min(...diagram.lines.filter((line) => line.path === path).flatMap(segments).map((segment) => distance(middle, segment)));
          if (beside > 14) problems.push(`number ${path + 1} on floor ${floor} is not beside its path`);
          for (const line of diagram.lines) {
            // A stair is drawn 12 wide, other lines at most 4.
            const clear = 4 + (line.kind === 'climb' ? 6 : 2);
            if (segments(line).some((segment) => distance(middle, segment) < clear)) problems.push(`number ${path + 1} on floor ${floor} is on a line`);
          }
          if (diagram.circles.some((circle) => distance(middle, [circle, { x: circle.x + 1e-3, y: circle.y }]) < circle.radius + 5)) problems.push(`number ${path + 1} on floor ${floor} is on a place`);
        }
      }
      // "Floor 12" is about 42 wide, from 6; a stair is drawn 6 to each side.
      const stairs = diagram.lines.filter(({ kind }) => kind === 'climb').flatMap(({ points }) => points);
      if (stairs.some(({ x }) => x - 6 < 48)) problems.push('a stair runs into the floor names');
      return problems;
    });
  });

  it('draws a mirrored castle as its own mirror image', () => {
    everyDiagram((diagram, topology) => {
      if (!topology.mirror) return [];
      const at = new Map(diagram.circles.map((circle) => [circle.place.id, circle]));
      return diagram.circles
        .filter(({ place, x, y }) => {
          const twin = at.get(topology.mirror![place.id])!;
          return Math.abs(twin.x - (diagram.width - x)) > 1e-6 || twin.y !== y;
        })
        .map(({ place }) => `${place.id} is not opposite its mirror image`);
    });
  });
});

it('gives each of the 8 paths a colour of its own', () => {
  const colours = range(1, 8).map((path) => css.match(new RegExp(`^\\.path-${path} \\{ --path: (#[0-9a-f]{6}); \\}$`, 'm'))?.[1]);
  expect(colours).not.toContain(undefined);
  expect(new Set(colours).size).toBe(8);
});
