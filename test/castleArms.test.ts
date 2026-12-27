import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { AGAINST_WALLS, modelKey, type Furnishing, type Model } from '../src/castle/furnish';
import { SHIELD_FORMS } from '../src/armsFitting';
import { HOUSES } from '../src/materials/flags';
import type { Room } from '../src/floorplan/floorPlan';
import { USUAL_RECIPE } from './helpers/usualRecipe';

interface Hung { model: Model; piece: Furnishing; room: Room }
let castles: { castle: DressedCastle; all: Hung[]; arms: Hung[] }[];
beforeAll(() => {
  castles = [firstPlan(DEMO_RECIPE, 1), firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7), firstPlan(DEMO_RECIPE, 3), firstPlan(DEMO_RECIPE, 5)].map((plan) => {
    const castle = dressCastle(plan);
    const { models, pieces } = castle.furnishings;
    const all = pieces.map((piece) => ({ piece, model: models[piece.model], room: plan.rooms.find(({ id }) => id === piece.room)! }));
    return { castle, all, arms: all.filter(({ model }) => model.arms) };
  });
}, 60_000);

/** The share of the pieces on a sort of room's walls that are arms. */
const shareOf = (all: readonly Hung[], isIn: (room: Room) => boolean) => {
  const own = all.filter(({ model, room }) => AGAINST_WALLS.has(model.kind) && isIn(room));
  return own.filter(({ model }) => model.arms).length / own.length;
};

describe('the arms of a castle', () => {
  it('are of every sort', () => {
    for (const { arms } of castles) expect(new Set(arms.map(({ model }) => model.kind))).toEqual(new Set(['Shield', 'Weapon', 'Crossed weapons', 'Trophy', 'Weapon rack', 'Suit of armour']));
  });

  it('are most of what is on the walls of the gate hall, a few in every great hall, and few in corridors', () => {
    for (const { castle, all, arms } of castles) {
      expect(shareOf(all, ({ kind }) => kind === 'gateHall')).toBeGreaterThan(0.6);
      expect(arms.filter(({ room, model }) => room.kind === 'gateHall' && model.kind !== 'Suit of armour').length).toBeGreaterThanOrEqual(7);
      const corridors = shareOf(all, ({ kind }) => kind === 'corridor');
      expect(corridors).toBeGreaterThan(0);
      for (const { id } of castle.plan.rooms.filter(({ kind }) => kind === 'greatHall')) {
        const walls = all.filter(({ room, model }) => room.id === id && AGAINST_WALLS.has(model.kind)).length;
        if (walls) expect(arms.some(({ room }) => room.id === id), `${castle.plan.seed} ${id}`).toBe(true);
      }
    }
    // One castle's corridors have only some 60 things on their walls, so their share is taken over all four.
    expect(shareOf(castles.flatMap(({ all }) => all), ({ kind }) => kind === 'corridor')).toBeLessThan(0.35);
  });

  it('are the houses’ own: each house has one form of shield, and the castle’s own house has the most', () => {
    for (const { castle, arms } of castles) {
      const forms = new Map<number, Set<string>>();
      const count = [0, 0, 0];
      for (const { model: { arms: part, kind } } of arms) {
        expect(part!.seed).toBe(castle.plan.seed);
        if (kind !== 'Shield') {
          expect(part!.house).toBe(0);
          continue;
        }
        count[part!.house]++;
        forms.set(part!.house, (forms.get(part!.house) ?? new Set()).add(part!.display!.kind === 'Shield' ? part!.display!.shield : ''));
      }
      expect(forms.size).toBe(HOUSES);
      expect(new Set([...forms.values()].flatMap((own) => [...own])).size).toBe(SHIELD_FORMS.length);
      for (const own of forms.values()) expect(own.size).toBe(1);
      expect(count[0]).toBeGreaterThan(Math.max(count[1], count[2]));
    }
  });

  it('never share a wall with a tapestry, a painting, a banner or a shelf', () => {
    for (const { all, arms } of castles) {
      const onWalls = all.filter(({ model }) => AGAINST_WALLS.has(model.kind));
      let count = 0;
      for (const one of arms) {
        const [x, y, z] = one.piece.at;
        const run = [-Math.sin(one.piece.facing), Math.cos(one.piece.facing)];
        for (const other of onWalls) {
          if (other === one || other.room !== one.room || Math.cos(other.piece.facing - one.piece.facing) < 0.99) continue;
          const [dx, dy, dz] = [other.piece.at[0] - x, other.piece.at[1] - y, other.piece.at[2] - z];
          if (Math.abs(dx * run[1] - dy * run[0]) > 0.1) continue;
          count++;
          const isBeside = Math.abs(dx * run[0] + dy * run[1]) > (one.model.width + other.model.width) / 2;
          const isOver = dz > one.model.length || -dz > other.model.length;
          expect(isBeside || isOver, `${one.model.kind} and ${other.model.kind} in ${one.room.id}`).toBe(true);
        }
      }
      expect(count).toBeGreaterThan(5);
    }
  });

  it('hang between a tapestry’s foot and its top, 0.22 to 1.52 over their floor, and stand on it', () => {
    for (const { arms, castle: { storeys } } of castles) {
      for (const { model: { kind, length }, piece: { at, block }, room } of arms) {
        // Those in the lower storey of a sunken hall are as much lower as its floor.
        const sunk = at[2] < 2 - storeys.dropOf(room) ? storeys.dropOf(room) : 0;
        const up = at[2] + sunk - Math.floor((at[2] + sunk) / 2 + 1e-6) * 2;
        if (kind === 'Weapon rack' || kind === 'Suit of armour') {
          expect(up).toBeCloseTo(0, 6);
          expect(block).not.toBeNull();
          continue;
        }
        expect(block).toBeNull();
        expect(up, kind).toBeGreaterThan(0.22 - 1e-6);
        expect(up + length, kind).toBeLessThan(1.52 + 1e-6);
      }
    }
  });

  it('leave every cell that is walked through clear of suits of armour', () => {
    for (const { castle: { plan, storeys }, arms } of castles) {
      const walked = new Set([...plan.routes.flat().map(({ floor, cell }) => `${floor} ${cell}`), ...plan.openings.filter(({ kind }) => kind !== 'open').flatMap(({ floor, between }) => between.map((cell) => `${floor} ${cell}`))]);
      const suits = arms.filter(({ model }) => model.kind === 'Suit of armour');
      for (const { piece: { at: [x, y], facing }, room } of suits) {
        expect(walked.has(`${room.floor} ${storeys.cellAt(x + Math.cos(facing) * 0.14, y + Math.sin(facing) * 0.14)}`)).toBe(false);
      }
      expect(suits.length).toBeGreaterThan(1);
    }
  });

  let again: ReturnType<typeof dressCastle>['furnishings'];
  beforeAll(() => { again = dressCastle(firstPlan(DEMO_RECIPE, 1)).furnishings; });

  it('are few enough different ones to be drawn quickly, and the same for the same castle', () => {
    for (const { castle } of castles) expect(castle.furnishings.models.filter(({ arms }) => arms).length).toBeLessThanOrEqual(16);
    const [{ castle }] = castles;
    expect(again.models.map(modelKey)).toEqual(castle.furnishings.models.map(modelKey));
    expect(again.pieces).toEqual(castle.furnishings.pieces);
  });
});
