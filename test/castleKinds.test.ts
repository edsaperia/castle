import { describe, expect, it } from 'vitest';
import { readAddress } from '../src/castle/address';
import { placeCloths } from '../src/castle/cloths';
import { createCastle, firstPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { Sightlines } from '../src/castle/sight';
import { settle } from '../src/castle/wish';
import { siteEdge } from '../src/floorplan/siteEdge';
import { each, halfOf, look } from './helpers/castleChecks';
import { waypointsOf, walkTo, wayUp } from './helpers/walkRoutes';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** One castle of each kind of curtain wall, and of the symmetries that give it more gates than one. */
const KINDS = [
  createCastle({ ...USUAL_RECIPE, curtainWall: 'irregular', siteKind: 'crag' }, 1),
  createCastle({ ...USUAL_RECIPE, curtainWall: 'octagonal', symmetry: 'halfTurn' }, 1),
  createCastle({ ...USUAL_RECIPE, curtainWall: 'concentric', symmetry: 'eightfold' }, 1),
  createCastle({ ...USUAL_RECIPE, symmetry: 'quarterTurn', symmetryDegree: 'core' }, 1),
];

/** Here a corner of a bridge is on the middle of a tower's side, where its pier once came through the wall. */
const BRIDGE_AT_A_TOWER = (() => {
  const plan = firstPlan({ ...USUAL_RECIPE, curtainWall: 'irregular' }, 1);
  return { plan, dressed: dressCastle(plan) };
})();

describe('castles of every kind', () => {
  it('have the wall, the symmetry and the gates they are asked for', () => {
    expect(KINDS.map(({ plan: { recipe, gates } }) => [recipe.curtainWall, recipe.symmetry, gates.length])).toEqual([
      ['irregular', 'none', 1], ['octagonal', 'halfTurn', 2], ['concentric', 'eightfold', 4], ['square', 'quarterTurn', 4],
    ]);
  });

  it.each(KINDS.map((one) => [one.plan.recipe.symmetry, one] as const))('can be walked from the front gate along every route: %s', (_, one) => {
    each([one], ({ plan, level, start, ground }) => {
      expect(plan.routes).toHaveLength(4);
      for (const route of plan.routes) expect(walkTo(level, start, [...wayUp(plan, ground.approach), ...waypointsOf(plan, route)]).player.y).toBeCloseTo(10, 2);
    });
  });

  it('can be walked into by every gate, over level ground', () => {
    each(KINDS, ({ plan, level, start }) => {
      for (const { edge: [p, q], inward, cell } of plan.gates) {
        const [x, y] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const along = (t: number) => [x + inward[0] * t, y + inward[1] * t] as const;
        // From the head of a porch's steps, or on the bridge or the paving before a gatehouse. castleEntrances.test.ts starts further out.
        const outside = { ...start, x: along(-3.2)[0], y: 0.15, z: -along(-3.2)[1] };
        const { player } = walkTo(level, outside, [
          { at: along(-2), height: 0, name: `before the gate of ${cell}` }, { at: along(0.6), height: 0, name: `inside the gate of ${cell}` },
        ]);
        expect(player.y).toBeCloseTo(0, 2);
      }
    });
  });

  it('have two torches at every gate, and two lanterns by the front one', () => {
    each(KINDS, ({ plan, dressed }) => {
      const outdoors = dressed.lamps.filter(({ room, kind }) => room === null && kind === 'Wall torch');
      expect(dressed.lamps.filter(({ kind }) => kind === 'Lantern')).toHaveLength(2);
      // Of four gates only the front one has two torches, for no more than 8 lamps can be outside.
      const at = (gate: number) => (gate > 0 && plan.gates.length > 3 ? 1 : 2);
      expect(outdoors).toHaveLength(plan.gates.reduce((sum, _, i) => sum + at(i), 0));
      for (const [i, { edge: [p, q] }] of plan.gates.entries()) {
        // Beside the gate itself, or no further from it than the middle of a gatehouse's passage: hypot(0.9, 1.5) = 1.75.
        expect(outdoors.filter(({ at }) => Math.hypot(at[0] - (p[0] + q[0]) / 2, at[1] - (p[1] + q[1]) / 2) < 1.76)).toHaveLength(at(i));
      }
    });
  });

  it.each(([
    ['an irregular wall', BRIDGE_AT_A_TOWER], ['a half turn', KINDS[1]], ['two rings, eightfold', KINDS[2]],
  ] as const).flatMap(([name, one]) => [[name, 0, one], [name, 1, one]] as const))('have no holes, and draw all that is seen: %s, half %i of the rooms', (_, half, one) => {
    each([halfOf(one, half)], (castle) => {
      const sightlines = new Sightlines(castle.dressed.storeys);
      const wrong = new Set<string>();
      let last = { at: '', sight: sightlines.from(0, 0, 0) };
      look(castle, ({ room, x, y, feet }, hit) => {
        if (last.at !== `${x} ${y} ${feet}`) last = { at: `${x} ${y} ${feet}`, sight: sightlines.from(x, y, feet) };
        if (!hit && !last.sight.outside) wrong.add(`a hole seen from ${room}`);
        if (hit && !(hit.owner === 'outside' ? last.sight.outside : last.sight.rooms.has(hit.owner))) wrong.add(`${hit.owner} from ${room}`);
      });
      expect([...wrong]).toEqual([]);
    });
  });

  it('follow the edge of their own site, when the wall is irregular', () => {
    const [{ plan, ground }] = KINDS;
    const edge = siteEdge(ground.terrain, ground.turn);
    // The cells of the wall that stand furthest out one way, beside how far the site goes that way.
    const reach = edge.map(() => 0);
    for (const { cells } of plan.rooms) {
      for (const id of cells) {
        const [u, v] = id.split(':')[1].split(',').map(Number);
        const way = ((Math.round((Math.atan2(v, u) / (2 * Math.PI)) * edge.length) % edge.length) + edge.length) % edge.length;
        reach[way] = Math.max(reach[way], Math.hypot(u, v) * 1.2071);
      }
    }
    const pairs = edge.flatMap((far, i) => (reach[i] > 0 ? [[far, reach[i]]] : []));
    const mean = (k: 0 | 1) => pairs.reduce((sum, pair) => sum + pair[k], 0) / pairs.length;
    const [a, b] = [mean(0), mean(1)];
    const sum = (f: (x: number, y: number) => number) => pairs.reduce((total, [x, y]) => total + f(x - a, y - b), 0);
    expect(sum((x, y) => x * y) / Math.sqrt(sum((x) => x * x) * sum((_, y) => y * y))).toBeGreaterThan(0.5);
  });
});

describe('the castle’s age', () => {
  it('shows in a few broken towers and wall-tops, and in plants on its ledges, and not in the tower over the crown', () => {
    let [spires, broken] = [0, 0];
    each(KINDS, ({ plan, dressed }) => {
      for (const { kind, cell } of dressed.roofs.values()) {
        if (kind === 'broken') broken++;
        if (kind === 'spire') spires++;
        if (cell === plan.crown.cell) expect(kind).not.toBe('broken');
      }
      const sheets = dressed.outside.flat().filter(({ material }) => material === 'Ledge plants').reduce((sum, { index }) => sum + index.length / 6, 0);
      expect(sheets).toBeGreaterThan(100);
      expect(sheets).toBeLessThan(1500);
      // None of it is in the rooms.
      expect([...dressed.rooms.values()].flat().some(({ material }) => material === 'Ledge plants')).toBe(false);
    });
    expect(broken).toBeGreaterThan(0);
    expect(broken / (broken + spires)).toBeLessThan(0.3);
  });
});

describe('banners on the outside walls', () => {
  it('leave the arrow slits and the ivy bare', () => {
    let [banners, taken] = [0, 0];
    each(KINDS, ({ dressed }) => {
      const { hung } = placeCloths(dressed);
      taken += dressed.onWalls.length;
      for (const { room, at: [x, y, top], facing, width, height } of hung) {
        if (room !== null) continue;
        banners++;
        const [out, along] = [[Math.cos(facing), Math.sin(facing)], [-Math.sin(facing), Math.cos(facing)]];
        for (const { from, to, low, high } of dressed.onWalls) {
          const shares = [from, to].map(([px, py]) => (px - x) * along[0] + (py - y) * along[1]);
          // On the same face of the same wall: their places are in the wall's middle, 0.12 behind the banner.
          const isSameFace = [from, to].every(([px, py]) => Math.abs((px - x) * out[0] + (py - y) * out[1] + 0.12) < 0.02);
          const isBeside = Math.min(...shares) >= width / 2 || Math.max(...shares) <= -width / 2;
          expect(!isSameFace || isBeside || low >= top || high <= top - height).toBe(true);
        }
      }
    });
    expect(banners).toBeGreaterThan(20);
    expect(taken).toBeGreaterThan(20);
  });
});

describe('the address', () => {
  it('sets how much the symmetry holds for, and the curtain wall', () => {
    expect(settle(readAddress('?symmetry=quarterTurn&degree=core&wall=octagonal').recipe, 1)).toEqual({
      ...USUAL_RECIPE, symmetry: 'quarterTurn', symmetryDegree: 'core', curtainWall: 'octagonal', siteKind: 'valley',
      // The page's grand things, but for open stairwells and routes that go down, which leave no space with a quarter turn.
      roomSizes: 'large', chapel: 'long', greatArches: 2, greatTowers: 2, stairwells: 0, descents: 0, magic: 2, walkways: 'some', cloisters: 1, buttresses: 'some', floorsBelow: 1,
    });
  });
});
