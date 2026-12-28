// The spiral stairs (#213, Ed: "Spiral staircases are less fun to go up and down because they have no features. Can we
// give them windows?" and "They should also have carpets in the castle livery"). In Foxhall 2 and 5, dressed as the heist
// has them.
import { beforeAll, describe, expect, it } from 'vitest';
import { spiralSteps } from '../src/architecture/stairs';
import { castleNamed } from '../src/campaign/castles';
import type { Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { landingOf, stepBefore } from '../src/castle/stairs';
import { settle } from '../src/castle/wish';
import { isInStone, nameHouse } from '../src/houses';
import { nicheKind, type NicheKind } from '../src/nicheFitting';
import { BODY_RADIUS } from '../src/player/measures';
import { planInHooks } from './helpers/castleInHooks';

describe.each([[2, 'swank'], [5, 'nod']] as const)('the spiral stairs of Foxhall %i, the house of %s\'s', (seed, house) => {
  let dressed: DressedCastle;
  /** What each wall of each turn has, by `room floor side`: a window, an opening or a niche. */
  let has: Map<string, 'window' | 'opening' | 'niche'>;
  // Whose castle it is, as the page tells it, for its livery.
  // The house by the seed that it was planned with in the end; and dressed in a hook of its own, in that house's livery.
  let planned: Planned;
  planInHooks(settle(castleNamed('foxhall')!.recipe, seed), seed, true, (own) => { planned = own; });
  beforeAll(() => { nameHouse(planned.plan.seed, house); dressed = dressCastle(planned.plan); });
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
    for (const { model } of runners) expect(models[model].livery).toBe(house);
  });

  it('has clear windows to see out of, and openings too narrow for anybody', () => {
    const stairs = new Set(dressed.plan.rooms.filter(({ kind }) => kind === 'stairTower').map(({ id }) => id));
    const own = dressed.windows.filter(({ room, isOpen }) => stairs.has(room) && !isOpen);
    expect(own.length).toBeGreaterThan(10);
    for (const window of own) expect(window.isClear).toBe(true);
    expect(dressed.peeps.length).toBeGreaterThan(10);
    for (const { width } of dressed.peeps) expect(width).toBeLessThan(BODY_RADIUS * 2);
  });

  it('has something in every niche: no two in a row up a stair alike, the shield in at most one of four, and mostly lights', () => {
    const { models, pieces, candles } = dressed.furnishings;
    const niches = new Set(dressed.niches.map(({ room }) => room));
    const up = new Map<string, string[]>();
    for (const { model, room } of pieces) if (room && niches.has(room) && NICHE_KINDS.has(models[model].kind) && !models[model].isOverDoorway) up.set(room, [...(up.get(room) ?? []), models[model].kind]);
    expect([...up.values()].flat()).toHaveLength(dressed.niches.length);
    for (const kinds of up.values()) {
      kinds.forEach((kind, k) => {
        expect(kind).not.toBe(kinds[k - 1]);
        if (kind === 'Shield') expect(kinds.slice(Math.max(0, k - 3), k)).not.toContain('Shield');
      });
    }
    const lit = [...up.values()].flat().filter((kind) => kind === 'Niche candle' || kind === 'Oil lamp').length;
    expect(lit).toBeGreaterThan(dressed.niches.length * 0.3);
    for (const kinds of up.values()) expect(kinds.filter((kind) => kind === 'Niche candle' || kind === 'Oil lamp').length).toBeLessThanOrEqual(3);
    expect(candles.filter(({ room }) => room !== null && niches.has(room)).length).toBeGreaterThanOrEqual(lit);
  });

  it('has something on two walls in three at most, a light in every turn, and one niche in three at least with a light', () => {
    let [walls, used] = [0, 0];
    for (const { room, bottom: { floor, cell: id } } of turns()) {
      const cell = dressed.storeys.cells.get(id)!;
      for (const [i, side] of cell.sides.entries()) {
        if (stepBefore(dressed.plan, cell, floor, side) === undefined || side.length < 0.99) continue;
        walls++;
        // Or on the same wall a storey up, where the turn has climbed to it.
        if (has.has(`${room} ${floor} ${i}`) || (has.has(`${room} ${floor + 1} ${i}`) && has.get(`${room} ${floor + 1} ${i}`) !== 'window')) used++;
      }
    }
    expect(used / walls).toBeGreaterThan(0.3);
    // As few as leave something in sight from every step: about two in three (before, nine in ten).
    expect(used / walls).toBeLessThan(0.75);
    const { models, pieces } = dressed.furnishings;
    // What is in each niche: the piece of its kind nearest the middle of its wall.
    const inNiche = dressed.niches.map((niche) => {
      const { from, to } = dressed.storeys.cells.get(niche.cell)!.sides[niche.side];
      const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      const [own] = pieces.filter(({ room, model }) => room === niche.room && NICHE_KINDS.has(models[model].kind) && !models[model].isOverDoorway).sort((a, b) => Math.hypot(a.at[0] - mx, a.at[1] - my, a.at[2] - niche.foot) - Math.hypot(b.at[0] - mx, b.at[1] - my, b.at[2] - niche.foot));
      return { ...niche, isLit: ['Niche candle', 'Oil lamp'].includes(models[own.model].kind) };
    });
    for (const { room, bottom: { floor } } of turns()) expect(inNiche.some(({ turn, isLit }) => turn === `${room} ${floor}` && isLit), `${room} ${floor}`).toBe(true);
    for (const room of new Set(inNiche.map(({ room }) => room))) {
      const lit = inNiche.filter((one) => one.room === room).map(({ isLit }) => isLit);
      lit.forEach((_, k) => k >= 2 && expect(lit.slice(k - 2, k + 1).some(Boolean), room).toBe(true));
    }
  });

  it('has its house\'s animal in stone in some niches, if its guards have a model file to carve it from, and else none', () => {
    const { models, pieces } = dressed.furnishings;
    const heads = pieces.filter(({ model }) => models[model].kind === 'Stone beast');
    if (!isInStone(house)) {
      expect(heads).toEqual([]);
      return;
    }
    expect(heads.length).toBeGreaterThan(3);
    for (const { model } of heads) expect([models[model].livery, models[model].width, models[model].length]).toEqual([house, 0.4, 0.26]);
  });

  it('has a lamp in every room that an opening looks into', () => {
    const lit = new Set(dressed.lamps.map(({ room }) => room));
    for (const { beyond } of dressed.peeps) expect(lit.has(beyond.room), beyond.room).toBe(true);
  });
});

const NICHE_KINDS = new Set<string>(['Niche candle', 'Oil lamp', 'Carved head', 'Jug', 'Stone beast', 'Shield']);

describe('what is in the next niche up a stair', () => {
  // The weights are candle 3, oil lamp 2, beast 1.5, head 1, jug 1, shield 1: 9.5 in all.
  it('takes them by their weights, in order', () => {
    expect(nicheKind(0, [], true)).toBe('Niche candle');
    expect(nicheKind(2.9 / 9.5, [], true)).toBe('Niche candle');
    expect(nicheKind(3.1 / 9.5, [], true)).toBe('Oil lamp');
    expect(nicheKind(6.6 / 9.5, [], true)).toBe('Carved head');
    expect(nicheKind(0.999, [], true)).toBe('Shield');
  });
  it('never takes what is in the niche below', () => {
    // Without the candle there is 6.5: the first half of it is the lamp's 2 and the beast's 1.5.
    expect(nicheKind(0, ['Niche candle'], true)).toBe('Oil lamp');
    expect(nicheKind(3.4 / 6.5, ['Niche candle'], true)).toBe('Stone beast');
  });
  it('never takes the shield if one of the three below has it, nor the beast in a castle that is nobody\'s', () => {
    const below: NicheKind[] = ['Shield', 'Jug', 'Oil lamp'];
    // Without the shield and the lamp there is 6.5, and the last of it is the jug's.
    expect(nicheKind(0.999, below, true)).toBe('Jug');
    expect(nicheKind(0.999, ['Shield', 'Jug', 'Oil lamp', 'Carved head'], true)).toBe('Shield');
    // Without the beast there is 8: candle 3, lamp 2, then the head from 5 to 6.
    expect(nicheKind(5.5 / 8, [], false)).toBe('Carved head');
  });
  it('takes a light where the two below have none, or where the turn must have one, whatever the stair has', () => {
    // Only the candle's 3 and the lamp's 2 are left: the last of it is the lamp's.
    expect(nicheKind(0.999, ['Jug', 'Carved head'], true)).toBe('Oil lamp');
    expect(nicheKind(0.999, [], true, true, true)).toBe('Oil lamp');
    expect(nicheKind(0.999, ['Niche candle', 'Oil lamp', 'Niche candle', 'Jug'], true, true, true)).toBe('Oil lamp');
    // With the candle just below, the lamp is all there is.
    expect(nicheKind(0, ['Jug', 'Niche candle'], true, true, true)).toBe('Oil lamp');
  });
  it('takes no light once three niches of the stair have one', () => {
    // Three lights are below and the head is just below: the beast's 1.5, the jug's 1 and the shield's 1 are left, 3.5 in all.
    const below: NicheKind[] = ['Niche candle', 'Jug', 'Oil lamp', 'Carved head', 'Niche candle', 'Carved head'];
    expect(nicheKind(0, below, true)).toBe('Stone beast');
    expect(nicheKind(1.6 / 3.5, below, true)).toBe('Jug');
    expect(nicheKind(0.999, below, true)).toBe('Shield');
  });
});
