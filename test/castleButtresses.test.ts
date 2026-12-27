import { describe, expect, it } from 'vitest';
import { BUTTRESS_WIDTH, PIER_HALF, PIER_SIDES, type Buttress, type FlyingButtress } from '../src/castle/buttresses';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { wayThrough } from '../src/castle/measures';
import { placePlayer } from '../src/player/movement';
import type { Point } from '../src/grid/grid';
import type { RecipeRequest } from '../src/recipe/recipe';
import { MOTIONS } from '../src/symmetry/symmetry';
import { standInHooks } from './helpers/castleInHooks';
import { looker, lookRound, walkEveryRoute, type Standing } from './helpers/grandChecks';
import { walkTo } from './helpers/walkRoutes';

/** Among them are flying buttresses over walks, courts, bridges and roofs, one arch and two. */
const CASES: [string, RecipeRequest, number][] = [
  ['the demo’s, with some', DEMO_RECIPE, 16], ['one with a bridge under some', { ...DEMO_RECIPE, buttresses: 'many' }, 11],
  ['one with some over its roofs', { ...DEMO_RECIPE, buttresses: 'many' }, 8], ['a plain one', { buttresses: 'many' }, 28],
  ['one with courts one cell wide', { ...DEMO_RECIPE, floors: 4, otherDestinationRooms: 4, buttresses: 'many' }, 7],
  ['a mirrored one', { symmetry: 'mirror', buttresses: 'many' }, 49], ['one that turns by quarters', { symmetry: 'quarterTurn', pathsToTopRoom: 4, floors: 6, buttresses: 'some' }, 7],
];

/** A place seen from a buttress: this far out from the middle of its wall, and this far to its left. */
const from = ({ at: [x, y], out: [ox, oy] }: Pick<Buttress, 'at' | 'out'>, out: number, aside = 0): Point => [x + ox * out - oy * aside, y + oy * out + ox * aside];
const show = ({ at, out, place }: Buttress | FlyingButtress) => `${place} ${at.map((n) => n.toFixed(2))} facing ${out.map((n) => n.toFixed(1))}`;

describe.each(CASES)('the buttresses of %s castle', (_, recipe, seed) => {
  let castle: Standing;
  let see: ReturnType<typeof looker>;
  let plain: readonly Buttress[];
  let flying: readonly FlyingButtress[];
  standInHooks({ ...recipe, entrance: 'gatehouse' }, seed, (made) => {
    castle = made;
    see = looker(castle);
    ({ plain, flying } = castle.dressed.buttresses);
  });

  it('are there', () => {
    expect(plain.length).toBeGreaterThan(3);
    expect(flying.length).toBeGreaterThan(1);
  });

  it('keep clear of every window and way beside them', () => {
    const { windows, storeys, plan } = castle.dressed;
    const holes = [
      ...windows.map(({ cell, side, width, foot, top }) => { const { from: p, to: q } = storeys.cells.get(cell)!.sides[side]; return { p, q, width, foot, top }; }),
      ...[...plan.openings, ...storeys.grilles].filter(({ kind }) => kind !== 'open').map((one) => {
        const [p, q] = one.edge;
        const { width, top } = wayThrough('way' in one ? one.way : one.kind === 'arcade' ? 'arcade' : 'doorway', Math.hypot(q[0] - p[0], q[1] - p[1]));
        return { p, q, width, foot: (one.floor - 1) * 2, top: (one.floor - 1) * 2 + top };
      }),
    ];
    const met = [...plain.map((one) => ({ one, low: one.foot, high: one.top })), ...flying.map((one) => ({ one, low: one.flyers[0].springing, high: one.flyers.at(-1)!.head }))].filter(({ one: { at, out }, low, high }) => holes.some(({ p, q, width, foot, top }) => {
      const middle: Point = [(p[0] + q[0]) / 2 - at[0], (p[1] + q[1]) / 2 - at[1]];
      const [off, along] = [Math.abs(middle[0] * out[0] + middle[1] * out[1]), Math.abs(middle[1] * out[0] - middle[0] * out[1])];
      return off < 0.05 && along < width / 2 + BUTTRESS_WIDTH / 2 && foot < high && top > low;
    }));
    expect(met.map(({ one }) => show(one))).toEqual([]);
  });

  /** Looks straight in at stone from `off` before its face, at some heights, and says where there is none. */
  const gaps = (at: (out: number, aside?: number) => Point, out: Point, face: number, heights: number[], deepest = 0.3) => heights.filter((height) => {
    const hit = see([...at(face + 0.4), height], [-out[0], -out[1], 0]);
    return !hit || hit.distance > 0.4 + deepest;
  });
  const between = (low: number, high: number) => Array.from({ length: Math.ceil((high - low) / 0.2) }, (_, i) => low + 0.05 + i * 0.2).filter((z) => z < high);

  it('stand on something, and go up without a gap', () => {
    const wrong: string[] = [];
    for (const one of plain) {
      const at = (out: number, aside = 0) => from(one, out, aside);
      const holes = gaps(at, one.out, 0.12 + one.stages[0], between(one.foot + (one.place === 'roof' ? 0.9 : 0), one.top - 0.3), one.stages[0] - 0.02);
      // The land itself is not part of what is looked at.
      const under = one.foot === 0 ? { z: 0 } : see([...at(0.12 + one.stages[0] + 0.12), one.foot + (one.place === 'roof' ? 1.9 : 0.5)], [0, 0, -1]);
      if (holes.length || !under || under.z < one.foot - 0.1) wrong.push(`${show(one)}: ${holes}, on ${under?.z}`);
    }
    for (const one of flying) {
      const { pier, span } = one;
      const far = span + PIER_SIDES[pier.kind][1];
      const at = (out: number, aside = 0) => from(one, out, aside);
      const holes = gaps(at, one.out, far, between(pier.foot + (pier.kind === 'free' ? 0 : 0.05), pier.top));
      const under = pier.kind === 'on' || pier.foot === 0 ? { z: pier.foot } : see([...at(far + 0.25), pier.foot + 0.5], [0, 0, -1]);
      if (holes.length || !under || under.z < pier.foot - 0.1) wrong.push(`${show(one)}: ${holes}, on ${under?.z}`);
    }
    expect(wrong).toEqual([]);
  });

  it('carry an arch from the wall to each pier, with open air under it', () => {
    const wrong: string[] = [];
    for (const one of flying) {
      for (const { springing, head } of one.flyers) {
        for (const share of [0.15, 0.4, 0.65, 0.9]) {
          const out = 0.15 + (one.span - 0.35) * share;
          const under = see([...from(one, out), springing - 0.02], [0, 0, 1]);
          const over = see([...from(one, out), head + 0.08], [0, 0, -1]);
          if (!under || !over || under.z > head || over.z < springing || over.z - under.z < 0.15) wrong.push(`${show(one)} at ${out.toFixed(2)}: ${under?.z.toFixed(2)} to ${over?.z.toFixed(2)}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('are walked under, on the ground and high up', () => {
    const stuck: string[] = [];
    const walked = flying.filter(({ place }) => place !== 'roof');
    for (const one of walked) {
      const middle = one.span / 2 + 0.02;
      const [[x, y], to] = [from(one, middle, 0.45), from(one, middle, -0.45)];
      try { walkTo(castle.level, placePlayer(x, one.deck + 0.02, -y, 0), [{ at: to, height: one.deck, name: 'the other side' }]); } catch (error) { stuck.push(`${show(one)}: ${(error as Error).message}`); }
    }
    expect(walked.length).toBeGreaterThan(0);
    expect(stuck).toEqual([]);
  });

  it('have no post or battlement showing through their piers', () => {
    const through: string[] = [];
    for (const one of flying) {
      if (one.pier.kind === 'free') continue;
      // Past each side of the pier and its near side, just off its face, there is nothing but the low wall that runs into it.
      for (const height of [0.67, 0.69]) {
        const z = one.deck + height;
        for (const side of [-1, 1]) if ((see([...from(one, one.span - 0.4, side * (PIER_HALF + 0.004)), z], [one.out[0], one.out[1], 0])?.distance ?? 9) < 0.7) through.push(`${show(one)}, side ${side}, at ${z}`);
        if ((see([...from(one, one.span + PIER_SIDES[one.pier.kind][0] - 0.004, -0.4), z], [-one.out[1], one.out[0], 0])?.distance ?? 9) < 0.8) through.push(`${show(one)}, before it`);
      }
    }
    expect(through).toEqual([]);
  });

  it('leave 1.4 m to walk past the foot of each, before another wall, a stair or railings', () => {
    const tight: string[] = [];
    for (const one of plain) {
      if (one.place !== 'court' && one.place !== 'walk') continue;
      const face = 0.12 + one.stages[0] + 0.05;
      for (const height of [0.3, 0.6]) {
        const met = see([...from(one, face + 0.02), one.foot + height], [one.out[0], one.out[1], 0]);
        if (met && met.distance < 0.68) tight.push(`${show(one)}: ${met.distance.toFixed(2)}`);
      }
    }
    expect(tight).toEqual([]);
  });

  it('leave every route to be walked', () => walkEveryRoute(castle), 60_000);

  it('leave no hole in the castle, and draw nothing that is not drawn with what is outside', () => lookRound(castle), 60_000);
});

it('stand on both sides of a symmetry alike', () => {
  for (const [, recipe, seed] of CASES.slice(-2)) {
    const { buttresses: { plain, flying }, plan } = dressCastle(firstPlan(recipe, seed));
    /** In the grid's own two ways, as a symmetry moves them. */
    const key = (kind: string, [x, y]: Point, [ox, oy]: Point) => `${kind} ${[x, y, ox, oy].map((n) => Math.round(n * 100) + 0)}`;
    const all = [...plain.map((one) => ({ kind: `plain ${one.foot} ${one.top}`, ...one })), ...flying.map((one) => ({ kind: `flying ${one.deck} ${one.flyers.length}`, ...one }))];
    const known = new Set(all.map(({ kind, at, out }) => key(kind, at, out)));
    const lost = all.filter(({ kind, at, out }) => MOTIONS[plan.recipe.symmetry].some(({ aa, ab, ba, bb }) => {
      const moved = ([x, y]: Point): Point => {
        const [a, b] = [(x + y) / 2, (y - x) / 2];
        const [c, d] = [aa * a + ab * b, ba * a + bb * b];
        return [c - d, c + d];
      };
      return !known.has(key(kind, moved(at), moved(out)));
    }));
    // A door's open leaf, a torch or a gate can keep one from having its image.
    expect(lost.length / all.length).toBeLessThan(0.1);
  }
}, 60_000);

it('change nothing in a castle’s rooms, and are in none that does not ask for them', () => {
  const without = dressCastle(firstPlan({ ...DEMO_RECIPE, buttresses: 'none' }, 16));
  const { rooms, buttresses } = dressCastle(firstPlan({ ...DEMO_RECIPE, buttresses: 'many' }, 16));
  expect(without.buttresses).toEqual({ plain: [], flying: [] });
  expect(buttresses.flying.length).toBeGreaterThan(20);
  const corners = (all: typeof rooms) => [...all].map(([id, meshes]) => `${id} ${meshes.map(({ positions }) => positions.length)}`);
  expect(corners(rooms)).toEqual(corners(without.rooms));
}, 60_000);
