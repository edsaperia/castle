import { beforeAll, describe, expect, it } from 'vitest';
import { planFor } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { completeCells } from '../src/grid/grid';
import { gather, roomAt, spotKey, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

/** Castles as the page rolls them, one of each symmetry that has space for the chapel. */
const SEEDS = [1116, 1064, 1144, 1033, 1148, 1176, 1012];

describe.each(SEEDS)('the long chapel of castle %i', (seed) => {
  let made: { plan: ReturnType<typeof planFor>['plan']; dressed: ReturnType<typeof dressCastle> };
  beforeAll(() => {
    const { plan } = planFor(settle({}, seed), seed);
    made = { plan, dressed: dressCastle(plan) };
  }, 60_000);
  const chapelRoom = () => made.plan.rooms.filter(({ purpose }) => purpose === 'chapel');

  it('is one room, two storeys high, that no path goes through', () => {
    expect(made.plan.seed).toBe(seed);
    expect(chapelRoom()).toHaveLength(1);
    const [{ cells, floorsHigh, kind, floor }] = chapelRoom();
    expect([kind, floorsHigh]).toEqual(['destinationRoom', 2]);
    expect(cells.length).toBeGreaterThanOrEqual(6);
    const own = new Set(cells.map((cell) => spotKey({ floor, cell })));
    for (const route of made.plan.routes) expect(route.some((spot) => own.has(spotKey(spot)))).toBe(false);
  });

  it('is furnished as the chapel, with its altar in the apse if it has one', () => {
    const [room] = chapelRoom();
    const [chapel] = made.dressed.chapel.chapels;
    expect(chapel.room).toBe(room.id);
    const pieces = made.dressed.chapel.pieces.filter((piece) => piece.room === room.id).map((piece) => made.dressed.chapel.models[piece.model].kind);
    expect(pieces.filter((kind) => kind === 'Altar')).toHaveLength(1);
    expect(pieces).toContain('Pew');
    const octagons = new Set(completeCells(made.plan.floors[0].cuts).filter(({ shape }) => shape === 'octagon').map(({ id }) => id));
    // The largest have an apse. Another octagon can be in the room by chance, for they go through every floor.
    const altarCell = made.dressed.storeys.cellAt(...chapel.altar)!;
    expect(room.cells).toContain(altarCell);
    if (room.cells.length >= 13) expect(octagons.has(altarCell)).toBe(true);
  });

  it('leaves every room in reach, and as many separate paths to the crown as were asked for', () => {
    const { plan } = made;
    const [ways, at] = [walks(plan), roomAt(plan)];
    const reached = walkable(ways, spotKey(plan.gate));
    const [room] = chapelRoom();
    expect(room.cells.some((cell) => reached.has(spotKey({ floor: room.floor, cell })))).toBe(true);
    const nameOf = (key: string) => { const { kind, id } = at.get(key)!; return kind === 'gateHall' || kind === 'topRoom' ? kind : id; };
    expect(countSeparatePaths(gather(ways, nameOf), 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
  });
});

describe('a castle', () => {
  it('has no room for a chapel in its plan unless it is asked for, and its rooms are larger than usual', () => {
    const recipe = settle({}, 1144);
    expect(planFor({ ...recipe, chapel: 'any' }, 1144).plan.rooms.some(({ purpose }) => purpose)).toBe(false);
    expect(planFor({ ...recipe, roomSizes: 'usual' }, 1144).plan.rooms.some(({ purpose }) => purpose)).toBe(false);
  });
});
