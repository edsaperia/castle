import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import { BODY_HEIGHT, BODY_RADIUS, EYE_HEIGHT, STEP_HEIGHT } from '../src/player/measures';
import { Sightlines } from '../src/castle/sight';
import type { LightWell, Room } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { placePlayer, tick } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { looker, lookRound, standCastle, walkEveryRoute, type Standing } from './helpers/grandChecks';

const VALLEY = { ...DEMO_RECIPE, siteKind: 'valley' } as const;
/** Among them are sunken halls, wells, routes that go down, and rooms two floors down. */
const CASES: [string, RecipeRequest, number][] = [
  ['the demo’s castle', { ...VALLEY, floorsBelow: 1 }, 1], ['the demo’s with two floors', { ...VALLEY, floorsBelow: 2 }, 9], ['another with two', { ...VALLEY, floorsBelow: 2 }, 4],
  ['one across a river', { ...VALLEY, siteKind: 'river', floorsBelow: 2 }, 9], ['a plain one with two floors', { floorsBelow: 2 }, 3],
  ['a mirrored one', { symmetry: 'mirror', floorsBelow: 2 }, 9], ['one that turns by halves', { symmetry: 'halfTurn', floorsBelow: 2 }, 3],
];

/** Every place on the ground floor and below that is come to from the gate, looked for on a fine grid: the heights walked at in each cell, to the nearest half. */
function onFoot({ plan, level, dressed: { storeys } }: Standing): Map<string, Set<number>> {
  const STEP = 0.1;
  // The far bank of a river can be come to by the first floor alone.
  const highest = plan.channel ? 2.5 : 0.5;
  const reached = new Map<string, Set<number>>();
  const seen = new Set<string>();
  const [gx, gy] = storeys.cells.get(plan.gate.cell)!.centre;
  const next: [i: number, j: number, height: number][] = [[Math.round(gx / STEP), Math.round(gy / STEP), 0]];
  for (let at = next.pop(); at; at = next.pop()) {
    const [i, j, from] = at;
    const [x, y] = [i * STEP, j * STEP];
    const height = level.surfaceBelow(x, -y, from + STEP_HEIGHT + 0.01, from - STEP_HEIGHT - 0.01);
    if (height === undefined || height > highest) continue;
    const key = `${i} ${j} ${Math.round(height * 5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const cell = storeys.cellAt(x, y);
    if (cell === undefined || !storeys.isInside(cell) || level.nearest(x, -y, height + STEP_HEIGHT + 0.01, height + BODY_HEIGHT, BODY_RADIUS)) continue;
    if (!reached.has(cell)) reached.set(cell, new Set());
    reached.get(cell)!.add(Math.round(height * 2) / 2);
    next.push([i + 1, j, height], [i - 1, j, height], [i, j + 1, height], [i, j - 1, height]);
  }
  return reached;
}

describe.each(CASES)('the castle below the ground: %s', (_, recipe, seed) => {
  let castle: Standing;
  let see: ReturnType<typeof looker>;
  let reached: Map<string, Set<number>>;
  let sight: Sightlines;
  let below: Room[];
  let halls: Room[];
  let wells: readonly LightWell[];
  beforeAll(() => {
    castle = standCastle({ entrance: 'gatehouse', ...recipe }, seed);
    see = looker(castle);
    sight = new Sightlines(castle.dressed.storeys);
    reached = onFoot(castle);
    const { rooms, underground } = castle.plan;
    below = rooms.filter(({ floor, kind }) => floor < 1 && kind !== 'straightStair');
    halls = underground!.sunkenHalls.map(({ room }) => rooms.find(({ id }) => id === room)!);
    wells = underground!.lightWells;
  }, 60_000);

  it('has rooms there', () => expect(below.length).toBeGreaterThan(2));

  it('every route is walked from end to end', () => walkEveryRoute(castle));

  it('every cell of every room there, and of every sunken hall, is come to on foot from the gate', () => {
    for (const room of [...below, ...halls]) {
      const height = (room.floor - 1) * 2 - castle.dressed.storeys.dropOf(room);
      expect(room.cells.filter((cell) => !castle.dressed.storeys.sunken.get(cell)?.steps && !reached.get(cell)?.has(height)), room.id).toEqual([]);
    }
  });

  it('there are no holes to be seen, and all that is seen is drawn', () => lookRound(castle));
});
