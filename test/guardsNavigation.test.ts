import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { buildNavGraph, clearJoins, findPath, heightOf, pathLength, reachable, type NavGraph } from '../src/guards/navigation';
import { guardCount, planPatrols, type Patrol } from '../src/guards/patrols';
import type { Point } from '../src/grid/grid';
import { each, flatGround } from './helpers/castleChecks';
import { USUAL_RECIPE } from './helpers/usualRecipe';

interface Walked { plan: DressedCastle['plan']; dressed: DressedCastle; level: Level; raw: NavGraph; guards: { graph: NavGraph; patrols: Patrol[] } }
let castles: Walked[] = [];
beforeAll(() => {
  castles = [firstPlan(DEMO_RECIPE, 1), firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7)].map((plan) => {
    const dressed = dressCastle(plan);
    const level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]);
    const graph = buildNavGraph(dressed.storeys);
    const raw = { ...graph, next: graph.next.map((next) => [...next]) };
    // As the page does, before any guard walks.
    while (!clearJoins(graph, level)(1000));
    return { plan, dressed, level, raw, guards: { graph, patrols: planPatrols(graph, plan.gate, plan.seed) } };
  });
}, 60_000);

/** A graph drawn by hand: a square a, b, c, d with sides of 1, and e off c by 3. */
function handGraph(): NavGraph {
  const at: Point[] = [[0, 0], [1, 0], [1, 1], [0, 1], [4, 1]];
  return {
    x: at.map(([x]) => x), y: at.map(([, y]) => y), height: at.map(() => 0), floor: at.map(() => 1),
    kind: at.map(() => 'cell'), cell: at.map((_, i) => `c${i}`), room: at.map(() => 'r'), roomKind: at.map(() => 'corridor'),
    next: [[1, 3], [0, 2], [1, 3, 4], [2, 0], [2]],
  };
}

describe('the paths finder', () => {
  it('finds the shortest walk on a graph drawn by hand', () => {
    const graph = handGraph();
    // a to e: a b c e or a d c e, both 1 + 1 + 3 = 5; b first, for it is found first at the same cost.
    const path = findPath(graph, 0, 4)!;
    expect(path[0]).toBe(0);
    expect(path.at(-1)).toBe(4);
    expect(path).toHaveLength(4);
    expect(pathLength(graph, path)).toBeCloseTo(5, 6);
    expect(findPath(graph, 3, 1)).toHaveLength(3);
    expect(findPath(graph, 2, 2)).toEqual([2]);
  });

  it('says when there is no way', () => {
    const graph = handGraph();
    graph.next[2] = graph.next[2].filter((id) => id !== 4);
    graph.next[4] = [];
    expect(findPath(graph, 0, 4)).toBeUndefined();
    expect([...reachable(graph, 0)].sort()).toEqual([0, 1, 2, 3]);
  });
});

/** Whether the segments p-q and r-s cross, ends not counted. */
function crosses([p, q]: readonly [Point, Point], [r, s]: readonly [Point, Point]): boolean {
  const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const [d1, d2, d3, d4] = [side(r, s, p), side(r, s, q), side(p, q, r), side(p, q, s)];
  return d1 * d2 < -1e-9 && d3 * d4 < -1e-9;
}

describe('the guards’ graph of a castle', () => {
  it('goes from the gate hall up every route to the top room', () => {
    each(castles, ({ plan, guards: { graph } }) => {
      const at = (floor: number, cell: string) => graph.cell.findIndex((own, id) => own === cell && graph.floor[id] === floor);
      const gate = at(plan.gate.floor, plan.gate.cell);
      expect(gate).toBeGreaterThanOrEqual(0);
      const inside = reachable(graph, gate);
      // The crown stands in the middle of its cell, but the top room's other cells can be got to.
      const top = graph.room.findIndex((_, id) => graph.roomKind[id] === 'topRoom' && inside.has(id));
      expect(top).toBeGreaterThanOrEqual(0);
      // Every cell a route stands in that is not on a stair, but for the crown's, is a place in the graph, and can be got to.
      for (const route of plan.routes) {
        for (const { floor, cell } of route) {
          const id = at(floor, cell);
          if (id >= 0 && cell !== plan.crown.cell) expect(inside.has(id), `${cell} on floor ${floor}`).toBe(true);
        }
      }
      // It climbs: the crown is some floors up.
      expect(graph.floor[top]).toBe(plan.crown.floor);
      expect(graph.height[top]).toBe(heightOf(plan.crown.floor));
    });
  });

  it('goes from cell to cell only through the plan’s openings', () => {
    each(castles, ({ plan, raw: graph }) => {
      const middles = new Set(plan.openings.map(({ floor, edge: [p, q] }) => `${floor} ${((p[0] + q[0]) / 2).toFixed(3)} ${((p[1] + q[1]) / 2).toFixed(3)}`));
      const ways = graph.kind.flatMap((kind, id) => (kind === 'way' ? [id] : []));
      expect(ways.length).toBeGreaterThan(100);
      for (const id of ways) expect(middles.has(`${graph.floor[id]} ${graph.x[id].toFixed(3)} ${graph.y[id].toFixed(3)}`), `a way at ${graph.x[id]}, ${graph.y[id]}`).toBe(true);
      // And a cell's middle is joined only to ways, or to the steps of an open stairwell's flight.
      graph.next.forEach((next, id) => {
        if (graph.kind[id] === 'cell') for (const other of next) expect(graph.kind[other]).not.toBe('cell');
      });
    });
  });

  it('never crosses or stops in a closed gate, a portcullis or railings', () => {
    each(castles, ({ dressed: { storeys }, raw: graph }) => {
      expect(storeys.grilles.length).toBeGreaterThan(2);
      for (const { floor, edge } of storeys.grilles) {
        const [[px, py], [qx, qy]] = edge;
        const length = Math.hypot(qx - px, qy - py);
        graph.x.forEach((x, id) => {
          if (graph.floor[id] !== floor) return;
          // How far from the grille's line, and how far along it.
          const along = ((x - px) * (qx - px) + (graph.y[id] - py) * (qy - py)) / length;
          const off = Math.abs((x - px) * (qy - py) - (graph.y[id] - py) * (qx - px)) / length;
          expect(along > -0.01 && along < length + 0.01 && off < 0.05, `place ${id} in the grille at ${x}, ${graph.y[id]}`).toBe(false);
        });
        graph.next.forEach((next, a) => {
          for (const b of next) {
            if (graph.floor[a] !== floor && graph.floor[b] !== floor) continue;
            expect(crosses([[graph.x[a], graph.y[a]], [graph.x[b], graph.y[b]]], edge), `${a} to ${b}`).toBe(false);
          }
        });
      }
    });
  });

  it('loses to furniture only joins in rooms that have some: none in corridors, on bridges, on wall-walks or up stairs', () => {
    each(castles, ({ raw, guards: { graph } }) => {
      let lost = 0;
      raw.next.forEach((next, a) => {
        for (const b of next) {
          if (graph.next[a].includes(b)) continue;
          lost++;
          // A light well's cell can have a wall on one side.
          if ([a, b].some((id) => raw.kind[id] === 'round')) continue;
          const kinds = [a, b].map((id) => raw.roomKind[id]).filter(Boolean);
          expect(kinds.length).toBeGreaterThan(0);
          for (const kind of kinds) expect(['chamber', 'greatHall', 'destinationRoom', 'courtyard', 'topRoom', 'towerRoom', 'gateHall', 'crypt', 'cellar', 'storeRoom']).toContain(kind);
        }
      });
      expect(lost).toBeGreaterThan(0);
    });
  });

  it('has nothing solid on any of its joins where its floors are level, once furniture is cleared', () => {
    each(castles, ({ level, guards: { graph } }) => {
      let tried = 0;
      graph.next.forEach((next, a) => {
        for (const b of next) {
          if (b < a || Number.isNaN(graph.height[a]) || Number.isNaN(graph.height[b]) || graph.height[a] !== graph.height[b]) continue;
          const length = Math.hypot(graph.x[b] - graph.x[a], graph.y[b] - graph.y[a]);
          for (let k = 0; k <= Math.ceil(length / 0.1); k++) {
            const t = k / Math.ceil(length / 0.1);
            const [x, y] = [graph.x[a] + (graph.x[b] - graph.x[a]) * t, graph.y[a] + (graph.y[b] - graph.y[a]) * t];
            // A guard's body, 0.2 m round, from over a step to its head.
            const thing = level.nearest(x, -y, graph.height[a] + 0.21, graph.height[a] + 0.85, 0.1);
            expect(thing, `between ${graph.cell[a] || 'a way'} and ${graph.cell[b] || 'a way'} on floor ${graph.floor[a]}, at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBeUndefined();
            tried++;
          }
        }
      });
      expect(tried).toBeGreaterThan(1000);
    });
  });
});

describe('the guards’ patrols', () => {
  it('number a handful, more in a larger castle', () => {
    expect([guardCount(10), guardCount(140), guardCount(280), guardCount(5000)]).toEqual([2, 2, 4, 6]);
    each(castles, ({ plan, guards: { patrols, graph } }) => {
      const gate = graph.cell.findIndex((cell, id) => cell === plan.gate.cell && graph.floor[id] === plan.gate.floor);
      const places = [...reachable(graph, gate)].filter((id) => graph.kind[id] === 'cell').length;
      expect(patrols).toHaveLength(guardCount(places));
    });
  });

  it('walk loops of joined places, through two or three posts each', () => {
    each(castles, ({ guards: { patrols, graph } }) => {
      expect(patrols.length).toBeGreaterThanOrEqual(2);
      for (const { loop, posts } of patrols) {
        expect(posts.length).toBeGreaterThanOrEqual(2);
        expect(posts.length).toBeLessThanOrEqual(3);
        loop.forEach((id, i) => expect(graph.next[id]).toContain(loop[(i + 1) % loop.length]));
        for (const post of posts) expect(graph.kind[loop[post]]).toBe('cell');
      }
      // Not all in one place.
      expect(new Set(patrols.map(({ loop }) => loop[0])).size).toBe(patrols.length);
    });
  });
});

