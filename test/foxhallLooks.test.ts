// The rooms of state on Foxhall's ways (#213): each room and corridor that a way goes through, and that is no stop, has a
// look of its own, the family's portraits, arms, the house's banners or tapestries, and is no spare chamber; its kitchen,
// stables and store rooms are what they are. The guide
// names none of them as it names the one before it on the same floor, so that nobody needs "the corridor with a torch".
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { propsOf } from '../src/castle/features';
import { floorOf } from '../src/castle/floorOf';
import { wayThrough, FLOOR } from '../src/castle/measures';
import { isIndoors } from '../src/castle/storeys';
import { waysLooks } from '../src/castle/waysLooks';
import { chanceOf } from '../src/castle/chance';
import { settle } from '../src/castle/wish';
import { nameRooms, type NamedRoom } from '../src/heist/places';
import { planInHooks } from './helpers/castleInHooks';

/** What there is on the walls of a room of state, by its look. */
const ON_WALLS = /Portrait painting|Banner|Tapestry|Trophy|Shield|Suit of armour|Crossed weapons/;

describe.each([2, 5, 8])('Foxhall %i, its ways', (seed) => {
  let dressed: DressedCastle;
  let names: Map<string, NamedRoom>;
  /** What stands in each room: its kinds, and whether each is chamber furniture. */
  const kinds = new Map<string, { kind: string; isFurniture: boolean }[]>();
  /** The rooms of its ways that are dressed by their looks, of two cells or more, in order along each way. */
  let ways: string[][] = [];
  let planned: Planned;
  planInHooks(settle(castleNamed('foxhall')!.recipe, seed), seed, true, (own) => { planned = own; });
  beforeAll(() => { dressed = planned.dressed ?? dressCastle(planned.plan); });
  beforeAll(() => {
    names = nameRooms(dressed);
    for (const { props: { models, pieces } } of propsOf(dressed)) {
      for (const { room, model } of pieces) if (!models[model].isOverDoorway) kinds.set(room, [...kinds.get(room) ?? [], { kind: models[model].kind, isFurniture: models[model].furniture !== undefined }]);
    }
    const { plan } = dressed;
    // Which rooms have looks does not hang on the chances, only which look each has.
    const looks = waysLooks(plan, () => 0, new Set(dressed.workRooms.keys()));
    const cells = new Map(plan.rooms.map(({ id, cells: own }) => [id, own.length]));
    ways = plan.critical!.ways.flatMap((way) => (way.given ? [way.rooms.filter((id) => looks.has(id) && cells.get(id)! >= 2 && names.has(id))] : []));
  });

  it('has rooms of state between its stops', () => {
    expect(ways.flat().length).toBeGreaterThan(5);
  });

  it('has no spare chamber on a way: no bed, couch, table or chest, only what is on the walls, a runner or a rug, and armour', () => {
    for (const id of ways.flat()) expect((kinds.get(id) ?? []).filter(({ isFurniture }) => isFurniture).map(({ kind }) => `${id}: ${kind}`)).toEqual([]);
  });

  it('shows the look of nearly every one of them on its walls', () => {
    const all = [...new Set(ways.flat())];
    const shown = all.filter((id) => (kinds.get(id) ?? []).some(({ kind }) => ON_WALLS.test(kind)));
    expect(shown.length).toBeGreaterThanOrEqual(all.length * 0.9);
  });

  it('never has two alike in a row on one floor, as the guide names them', () => {
    const { plan } = dressed;
    const floors = new Map(plan.rooms.map(({ id, floor }) => [id, floor]));
    const tell = (id: string) => { const named = names.get(id)!; return named.sights[0]?.words.replace(/^a (room|corridor) with /, '') ?? named.short; };
    for (const way of plan.critical!.ways) {
      if (!way.given) continue;
      const dressedHere = new Set(ways.flat());
      way.rooms.forEach((id, i) => {
        const next = way.rooms[i + 1];
        if (!dressedHere.has(id) || !next || !dressedHere.has(next) || floors.get(id) !== floors.get(next)) return;
        expect(`${id} ${tell(id)}`).not.toBe(`${id} ${tell(next)}`);
      });
    }
  });

  it("has the house's arms over each doorway of its ways, on both faces, just over the arch, where there is room under the beams", () => {
    const { plan, storeys, furnishings: { models, pieces } } = dressed;
    const onWays = new Set(plan.critical!.ways.flatMap((way) => (way.given ? way.rooms : [])));
    const shields = pieces.filter(({ model }) => models[model].kind === 'Shield' && models[model].arms?.house === 0);
    let [faces, skipped] = [0, 0];
    for (const { floor, kind, between, edge: [p, q] } of plan.openings) {
      const [one, other] = between.map((cell) => storeys.at(floor, cell));
      if (kind !== 'doorway' || !isIndoors(one) || !isIndoors(other) || !onWays.has(one.id) || !onWays.has(other.id)) continue;
      const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const over = (floor - 1) * FLOOR + wayThrough('doorway', Math.hypot(q[0] - p[0], q[1] - p[1])).top;
      for (const room of [one, other]) {
        // A wide doorway's arch leaves no room under the beams of a room one storey high.
        if (room.floorsHigh === 1 && Math.hypot(q[0] - p[0], q[1] - p[1]) >= 1.5) { [skipped] = [skipped + 1]; continue; }
        faces++;
        expect(shields.some(({ room: own, at: [x, y, z] }) => own === room.id && Math.hypot(x - mx, y - my) < 0.25 && z > over && z < over + 0.2), `${room.id} at ${mx.toFixed(2)} ${my.toFixed(2)}`).toBe(true);
      }
    }
    expect(faces).toBeGreaterThan(4);
  });

  it('has each corridor of its ways floored by its look: boards under portraits and tapestries, stone under arms and banners', () => {
    const { plan, workRooms } = dressed;
    const looks = waysLooks(plan, chanceOf(plan.seed), new Set(workRooms.keys()));
    const corridors = plan.rooms.filter(({ id, kind }) => kind === 'corridor' && looks.has(id));
    expect(corridors.length).toBeGreaterThan(0);
    for (const room of corridors) {
      expect(floorOf(room, workRooms, chanceOf(plan.seed), plan), room.id).toBe(['portraits', 'tapestries'].includes(looks.get(room.id)!) ? 'Plank floor' : 'Flagstone floor');
    }
  });
});
