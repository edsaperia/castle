// Whose castle it is, on a thread that is told only the seed that was asked for, when its plan moves on to another (#213).
import { afterEach, expect, it } from 'vitest';
import { carryHouse, houseOf, nameHouse, takeHouses } from '../src/houses';

afterEach(() => takeHouses([]));

it('gives the seeds after one the house of its castle, so many, up to the next that is named', () => {
  nameHouse(2, 'swank');
  nameHouse(6, 'crumb');
  carryHouse(2, 64);
  expect([2, 3, 4, 5, 6, 7].map(houseOf)).toEqual(['swank', 'swank', 'swank', 'swank', 'crumb', undefined]);
  carryHouse(6, 3);
  expect([7, 8, 9, 10].map(houseOf)).toEqual(['crumb', 'crumb', 'crumb', undefined]);
});

it('gives none where the seed asked for is nobody\'s', () => {
  carryHouse(2, 64);
  expect(houseOf(3)).toBeUndefined();
});
