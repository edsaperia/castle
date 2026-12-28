// The spiral stairs (#213, Ed: "Spiral staircases are less fun to go up and down because they have no features. Can we
// give them windows?" and "They should also have carpets in the castle livery"). In Foxhall 2 and 5, dressed as the heist
// has them.
import { beforeAll, describe, expect, it } from 'vitest';
import { spiralSteps } from '../src/architecture/stairs';
import { castleNamed } from '../src/campaign/castles';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { landingOf, stepBefore } from '../src/castle/stairs';
import { settle } from '../src/castle/wish';
import { nameHouse } from '../src/houses';
import { BODY_RADIUS } from '../src/player/measures';
import { planInHooks } from './helpers/castleInHooks';

describe.each([2, 5])('the spiral stairs of Foxhall %i', (seed) => {
  let dressed: DressedCastle;
  /** What each wall of each turn has, by `room floor side`: a window, an opening or a niche. */
  let has: Map<string, 'window' | 'opening' | 'niche'>;
  // Whose castle it is, as the page tells it, for its livery.
  planInHooks(settle(castleNamed('foxhall')!.recipe, seed), seed, true, (planned) => {
    nameHouse(planned.plan.seed, 'swank');
    dressed = dressCastle(planned.plan);
  });
  beforeAll(() => {
    const stairs = new Set(dressed.plan.rooms.filter(({ kind }) => kind === 'stairTower').map(({ id }) => id));
    has = new Map([
      ...dressed.windows.filter(({ room }) => stairs.has(room)).map(({ room, floor, side }) => [`${room} ${floor} ${side}`, 'window'] as const),
      ...dressed.peeps.map(({ room, floor, side }) => [`${room} ${floor} ${side}`, 'opening'] as const),
      ...dressed.niches.map(({ room, floor, side }) => [`${room} ${floor} ${side}`, 'niche'] as const),
    ]);
  });
  const turns = () => dressed.plan.stairs.filter(({ kind }) => kind === 'spiral');

  it('has something in sight from every step going up: on the wall before it, or the next one up the turn', () => {
    let steps = 0;
    for (const { room, bottom: { floor, cell: id } } of turns()) {
      const cell = dressed.storeys.cells.get(id)!;
      const [cx, cy] = cell.centre;
      const angles = cell.sides.map(({ from, to }) => Math.atan2((from[1] + to[1]) / 2 - cy, (from[0] + to[0]) / 2 - cx));
      for (const { outline: [, middle] } of spiralSteps(cell.cell.outline, cell.centre, landingOf(dressed.plan, floor, cell)).steps) {
        steps++;
        const at = Math.atan2(middle[1] - cy, middle[0] - cx);
        const off = (angle: number) => Math.atan2(Math.sin(angle - at), Math.cos(angle - at));
        // An eighth of a turn behind the step's middle to three eighths ahead of it: the wall before it and the next.
        const ahead = angles.flatMap((angle, side) => (off(angle) > -Math.PI / 8 - 0.01 && off(angle) < (3 * Math.PI) / 8 ? [side] : []));
        expect(ahead.some((side) => has.has(`${room} ${floor} ${side}`) || has.has(`${room} ${floor + 1} ${side}`)), `${room} on floor ${floor}, at ${middle.map((v) => v.toFixed(2))}`).toBe(true);
      }
    }
    expect(steps).toBeGreaterThan(200);
  });

  it('has no two turns alike: what their walls have, from the landing round, so that one knows which stair one is on', () => {
    // From the landing round the turn: one side after another.
    const pattern = ({ room, bottom: { floor, cell: id } }: ReturnType<typeof turns>[number]) => {
      const cell = dressed.storeys.cells.get(id)!;
      // Round the turn from its landing, as the steps before the walls climb.
      const round = cell.sides.map((side, i) => ({ i, step: stepBefore(dressed.plan, cell, floor, side) })).filter(({ step }) => step !== undefined).sort((a, b) => a.step! - b.step!).map(({ i }) => i);
      return round.map((side) => [floor, floor + 1].map((one) => has.get(`${room} ${one} ${side}`) ?? '-').join('/')).join(' ');
    };
    const seen = new Map<string, string>();
    for (const turn of turns()) {
      const own = pattern(turn);
      expect(seen.get(own), `${turn.room} is like ${seen.get(own)}: ${own}`).toBeUndefined();
      seen.set(own, turn.room);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('has a runner in the house\'s livery up every turn', () => {
    const { models, pieces } = dressed.furnishings;
    const runners = pieces.filter(({ model }) => models[model].kind === 'Stair runner');
    expect(runners.length).toBe(turns().length);
    for (const { model } of runners) expect(models[model].livery).toBe('swank');
  });

  it('has clear windows to see out of, and openings too narrow for anybody', () => {
    const stairs = new Set(dressed.plan.rooms.filter(({ kind }) => kind === 'stairTower').map(({ id }) => id));
    const own = dressed.windows.filter(({ room, isOpen }) => stairs.has(room) && !isOpen);
    expect(own.length).toBeGreaterThan(10);
    for (const window of own) expect(window.isClear).toBe(true);
    expect(dressed.peeps.length).toBeGreaterThan(10);
    for (const { width } of dressed.peeps) expect(width).toBeLessThan(BODY_RADIUS * 2);
  });
});
