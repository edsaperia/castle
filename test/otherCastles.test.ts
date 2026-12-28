// The run of the tests with other castles (`npm run othercastles`) does what it says.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { otherCastles, withOtherDice } from '../tools/othercastles/otherCastles';

const FILE = 'src/floorplan/createFloorPlan.ts';
const source = readFileSync(FILE, 'utf8');

describe('the castles of other dice', () => {
  it('are made by one number changed where a floor plan’s dice are thrown, and nothing else', () => {
    const [one, two] = [1, 2].map((which) => withOtherDice(source, which));
    expect(new Set([source, one, two]).size).toBe(3);
    const changed = (own: string) => own.split('\n').filter((line, i) => line !== source.split('\n')[i]);
    expect([changed(one), changed(two)].map((lines) => lines.length)).toEqual([1, 1]);
  });

  it('say so when the dice are thrown some other way, and do not run the tests as they are', () => {
    expect(() => withOtherDice(source.replace('7919', '7907'), 1)).toThrow('has to be told');
  });

  it('are for the generator alone', () => {
    const transform = otherCastles(1).transform as (source: string, id: string) => string | undefined;
    expect(transform('anything', `/somewhere/src/recipe/recipe.ts`)).toBeUndefined();
    expect(transform(source, `/somewhere/${FILE}`)).toBe(withOtherDice(source, 1));
  });

  it('are not kept from one run for the next, which may ask for others', async () => {
    const { default: config } = await import('../tools/othercastles/vitest.config');
    expect(config.test.fsModuleCache).toBe(false);
  });
});
