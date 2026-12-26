import { describe, expect, it } from 'vitest';
import { findCorridors, OutOfEffort, type Net } from '../src/floorplan/corridors';
import { imagesOf, makeLattice } from '../src/floorplan/lattice';
import { createRng, type Rng } from '../src/rng';
import { MOTIONS } from '../src/symmetry/symmetry';
import { plainCorridors } from './helpers/plainCorridors';

const lattice = makeLattice(14);
const halfTurn = MOTIONS.halfTurn.map((motion) => imagesOf(lattice, motion));
const ORBITS = Array.from({ length: lattice.count }, (_, cell) => [...new Set(halfTurn.map((image) => image[cell]))]);

/** A floor with walls strewn about, and corridors to find on it. */
function floorFor(seed: number, nets: number, walls = 0.2) {
  const rng = createRng(seed);
  const cell = () => Math.floor(rng() * lattice.count);
  const blocked = Uint8Array.from({ length: lattice.count }, () => (rng() < walls ? 1 : 0));
  const dear = Uint8Array.from({ length: lattice.count }, () => (rng() < 0.4 ? 1 : 0));
  const isOpen = (at: number) => blocked[at] === 0;
  return {
    nets: Array.from({ length: nets }, (_, i): Net => ({
      from: [cell(), cell()], to: i % 5 === 4 ? null : [cell()], allowed: i % 3 === 2 ? (at) => isOpen(at) && lattice.b(at) <= 3 : isOpen,
      ...(i % 10 === 9 ? { isEnd: (at: number) => lattice.a(at) === 2 } : {}), ownCells: i % 2 === 0,
    })),
    costOf: (at: number) => (dear[at] ? 1.6 : 1),
  };
}

type Find = typeof findCorridors;
function run(find: Find, seed: number, { nets, walls, rng, isTurned, left = 400 }: { nets: number; walls?: number; rng: Rng; isTurned?: boolean; left?: number }) {
  const floor = floorFor(seed, nets, walls);
  const effort = { left };
  let found: number[][] | null | 'out of effort';
  try {
    found = find(lattice, floor.nets, floor.costOf, effort, rng, isTurned ? ORBITS : undefined);
  } catch (error) {
    if (!(error instanceof OutOfEffort)) throw error;
    found = 'out of effort';
  }
  return { found, left: effort.left, next: rng() };
}

describe('Finding corridors', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i);
  /** Without chance many ways cost the same, and which is found hangs on the order they are looked at in. */
  const noChance = () => 0;

  it.each([
    ['', (seed: number) => ({ nets: 1 + (seed % 8), rng: createRng(seed), left: undefined })],
    [' where many ways cost the same', (seed: number) => ({ nets: 1 + (seed % 8), rng: noChance, left: undefined })],
    [' with a half turn', (seed: number) => ({ nets: 1 + (seed % 4), rng: createRng(seed), isTurned: true, left: undefined })],
    [' with little effort left', (seed: number) => ({ nets: 6, rng: createRng(seed), left: 14 })],
  ])('finds the very corridors that the plain way does, for the same effort and chance%s', (_, options) => {
    const [ours, plain] = [findCorridors, plainCorridors].map((find) => seeds.map((seed) => run(find, seed, options(seed))));
    expect(ours).toEqual(plain);
    expect(plain.some(({ found }) => Array.isArray(found))).toBe(true);
    expect(plain.some(({ found }) => found === 'out of effort')).toBe(options(0).left !== undefined);
  });

  it('says so in the same cases when corridors do not fit', () => {
    const [ours, plain] = [findCorridors, plainCorridors].map((find) => seeds.map((seed) => run(find, seed, { nets: 5, walls: 0.42, rng: createRng(seed) })));
    expect(ours).toEqual(plain);
    expect(plain.some(({ found }) => found === null)).toBe(true);
  });

  it('takes less than three quarters of the time that the plain way does [timed]', () => {
    const times: [number, number][] = Array.from({ length: 9 }, (_, turn) => [findCorridors, plainCorridors].map((find) => {
      const start = performance.now();
      for (const seed of seeds) run(find, seed, { nets: 6, walls: 0.1, rng: createRng(seed + turn) });
      return performance.now() - start;
    }) as [number, number]);
    const ratios = times.map(([ours, plain]) => ours / plain).sort((x, y) => x - y);
    expect(ratios[4]).toBeLessThan(0.75);
  });
});

describe('The lattice', () => {
  it('says of -1, which is off it, that it lies one beyond the edge both ways', () => {
    expect([lattice.a(-1), lattice.b(-1)]).toEqual([-15, -15]);
    expect([lattice.a(0), lattice.b(0), lattice.a(lattice.count - 1), lattice.b(lattice.count - 1)]).toEqual([-14, -14, 14, 14]);
  });
});
