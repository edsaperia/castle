// Whoever is locked up where they live is shut in their own room (docs/UNDERGROUND.md, *A room of one's own*): at Mousehold
// our mouse, with her small bed and her things, and a guard with the keys asleep by her door. Every other castle has its dungeon.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { crawlsInside } from '../src/castle/crawled';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createModelMaker } from '../src/castle/models';
import { settle } from '../src/castle/wish';
import { isCell, isJail } from '../src/floorplan/floorPlan';
import { nameRooms } from '../src/heist/places';
import { createMaterialLibrary } from '../src/materials/library';

const HERS = CASTLES.filter(({ recipe }) => recipe.keptIn === 'own room');

it('is so at Mousehold alone, where whoever is locked up lives', () => {
  expect(HERS.map(({ id, frees }) => [id, frees])).toEqual([['mousehold', 'mouse']]);
});

describe('our mouse’s room at Mousehold', () => {
  const castles: DressedCastle[] = [];
  // One castle to a hook. Many seeds end in one castle, so that each is looked for beyond the last.
  for (let k = 0; k < 8; k++) beforeAll(() => {
    const seed = k ? castles[k - 1].plan.seed + 1 : 1;
    castles.push(dressCastle(planFor(settle(HERS[0].recipe, seed), seed, true).plan));
  }, 60_000);

  it('is upstairs, one small room that no way leads into but its own door', () => {
    for (const { plan, dungeon } of castles) {
      expect(plan.dungeon, `${plan.seed}`).toMatchObject({ isOwnRoom: true, breach: null });
      expect(plan.dungeon!.floor).toBeGreaterThan(1);
      expect(plan.dungeon!.cells).toHaveLength(1);
      const [own, nursery] = [plan.rooms.filter(isCell), plan.rooms.filter(isJail)];
      expect([own.map(({ purpose }) => purpose), nursery.map(({ purpose }) => purpose)]).toEqual([['own room'], ['nursery']]);
      expect(plan.openings.filter(({ floor, between }) => floor === own[0].floor && between.includes(own[0].cells[0]))).toEqual([]);
      expect(dungeon!.places).toMatchObject({ isOwnRoom: true, isBelow: false });
    }
  });

  it('has no way out that a mouse could take: no hole in its wall, no door that leads nowhere, and nobody else in her bed', () => {
    for (const { plan, mouseholes, doors, sleepers } of castles) {
      const { id, cells, floor } = plan.rooms.find(isCell)!;
      expect(mouseholes.holes.filter(({ room }) => room === id)).toEqual([]);
      expect(crawlsInside(plan).filter(({ from, to }) => [from.room, to.room].includes(id))).toEqual([]);
      expect([...doors.blind.values()].filter((one) => one.floor === floor && one.cell === cells[0])).toEqual([]);
      expect(sleepers.asleep.filter(({ room }) => isCell(plan.rooms.find((one) => one.id === room)!))).toEqual([]);
    }
  });

  it('has her small bed in it, nothing of a dungeon, and in most of them her shelf of locks', () => {
    const kindsIn = ({ furnishings: { pieces, models } }: DressedCastle, room: string) => pieces.filter((piece) => piece.room === room).map(({ model }) => models[model].kind);
    const shelves = castles.filter((dressed) => {
      const [own, nursery] = [isCell, isJail].map((is) => kindsIn(dressed, dressed.plan.rooms.find(is)!.id));
      expect(own, `${dressed.plan.seed}`).toContain('Straw bed');
      expect(nursery, `${dressed.plan.seed}`).toContain('Gaoler table');
      for (const kind of ['Cell bench', 'Wall chain', 'Key board', 'Turned portrait']) expect([...own, ...nursery]).not.toContain(kind);
      return own.includes('Lock shelf');
    });
    expect(shelves.length).toBeGreaterThan(castles.length / 2);
  });

  it('has nothing in it that is not drawn', () => {
    const [{ plan, furnishings: { pieces, models } }] = castles;
    const rooms = plan.rooms.filter((room) => isCell(room) || isJail(room)).map(({ id }) => id);
    const own = [...new Set(pieces.filter(({ room }) => rooms.includes(room)).map(({ model }) => models[model]))];
    const drawn = createModelMaker(createMaterialLibrary(1))(own).models;
    expect(own.length).toBeGreaterThan(3);
    own.forEach(({ kind }, i) => expect(drawn[i].pieces.length, kind).toBeGreaterThan(0));
  });

  it('is told of as what it is', () => {
    for (const dressed of castles) {
      const names = nameRooms(dressed);
      expect([isJail, isCell].map((is) => names.get(dressed.plan.rooms.find(is)!.id)!.short)).toEqual(['nursery', 'little bedchamber']);
      expect([...names.values()].some(({ name }) => /dungeon/.test(name))).toBe(false);
    }
  });
});
