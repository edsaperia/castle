// The chimney over a kitchen's hearth (docs/CASTLE.md): in each of the campaign's castles.
import { beforeAll, describe, expect, it } from 'vitest';
import { distance } from '../src/architecture/plan';
import { CASTLES } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { FLOOR } from '../src/castle/measures';
import { isBuilt } from '../src/castle/storeys';

describe.each(CASTLES.map(({ name, recipe }) => ({ name, recipe })))('$name', ({ recipe }) => {
  let dressed: DressedCastle;
  beforeAll(() => { dressed = dressCastle(planFor(settle(recipe, 1), 1, true).plan); }, 60_000);

  it('has a chimney over its kitchen’s hearth, out of the roof there and higher than it', () => {
    const { furnishings: { models, pieces }, storeys, roofs, chimneys } = dressed;
    const [hearth, ...others] = pieces.filter(({ model }) => models[model].kind === 'Kitchen hearth');
    expect([hearth !== undefined, others.length, chimneys.length]).toEqual([true, 0, 1]);
    const [{ at, room, top, foot, mouths }] = chimneys;
    expect(room).toBe(hearth.room);
    expect(distance(at, [hearth.at[0], hearth.at[1]])).toBeLessThan(2);
    const cell = storeys.cellAt(...at)!;
    const floor = foot / FLOOR + 1;
    // Under it all the way down is building, in whose walls the flue is; and over it is sky.
    for (let f = storeys.plan.rooms.find(({ id }) => id === room)!.floor; f < floor; f++) expect(isBuilt(storeys.at(f, cell))).toBe(true);
    for (let f = floor; f <= storeys.highest; f++) expect(storeys.at(f, cell)).toBeUndefined();
    expect(top).toBeGreaterThan(foot + 0.5 + Math.max(roofs.get(`${floor} ${cell}`)!.middle, ...roofs.get(`${floor} ${cell}`)!.rim));
    for (const [, , z] of mouths) expect(z).toBeGreaterThan(top);
  });
});
