// What burns in a house that is shut up for the winter (docs/ASLEEP.md, *Until spring*): night lights along the ways, low
// fires, and nothing else; and all that asks what burns has the same answer.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { walksOf } from '../src/castle/askedRooms';
import { buildStone, firesOf, planFor, type Stone } from '../src/castle/createCastle';
import type { Lamp } from '../src/castle/lamps';
import { burnsLowIn, SHUT_UP, watchIn } from '../src/castle/shutUp';
import { createSnuffed, EMBERS } from '../src/castle/snuffed';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { howLitIn } from '../src/guards/howLit';

const { recipe: asked } = castleNamed('bearbridge')!;
const SEED = 1;
let [shut, awake] = [] as unknown as [Stone, Stone];
const built = (household: 'asleep until spring' | 'any') => { const recipe = { ...settle(asked, SEED), household }; return buildStone(recipe, SEED, planFor(recipe, SEED, true)); };
beforeAll(() => { shut = built('asleep until spring'); }, 60_000);
beforeAll(() => { awake = built('any'); }, 60_000);
const inRooms = ({ dressed }: Stone) => dressed.lamps.filter((one): one is Lamp & { room: string } => one.room !== null);
const share = (stone: Stone, { room, light: [x, y] }: Pick<Lamp, 'room' | 'light'>) => burnsLowIn(stone.dressed)(room, x, y);

describe('a house shut up for the winter', () => {
  it('has at least two in five of its lamps out, and the others have all of theirs', () => {
    const lit = inRooms(shut).filter((one) => share(shut, one) > 0);
    expect(lit.length).toBeGreaterThan(0);
    expect(lit.length).toBeLessThan(inRooms(shut).length * 0.6);
    for (const one of inRooms(awake)) expect(share(awake, one)).toBe(1);
  });
  it('has a night light by every place on a way that had a lamp there', () => {
    const { storeys, plan } = shut.dressed;
    let looked = 0;
    for (const { floor, cell } of walksOf(plan).flat()) {
      const room = storeys.at(floor, cell);
      if (typeof room !== 'object') continue;
      const [x, y] = storeys.cells.get(cell)!.centre;
      const near = inRooms(shut).filter((one) => one.room === room.id && one.kind !== 'Fireplace' && Math.hypot(one.light[0] - x, one.light[1] - y) < SHUT_UP.within && one.light[2] > (floor - 1) * 2 && one.light[2] < (floor + 1) * 2);
      if (!near.length) continue;
      looked++;
      expect(near.some((one) => share(shut, one) > 0), `${room.id} ${floor} ${cell}`).toBe(true);
    }
    expect(looked).toBeGreaterThan(20);
  });
  it('has its fires down to embers, but the night watch’s if one has a hearth, no candle on a table, and the lanterns outside as ever', () => {
    const { furnishings, lamps } = shut.dressed;
    for (const { room, light: [x, y] } of firesOf(shut.dressed)) expect(burnsLowIn(shut.dressed)(room, x, y)).toBe(room === watchIn(shut.dressed.plan, lamps)?.room ? SHUT_UP.watch : EMBERS);
    // One that burns down has no flame, and does not crackle.
    const guards = { rooms: [{ id: 'a' }, { id: 'b', purpose: 'guard room' }] } as unknown as FloorPlan;
    expect(watchIn(guards, ['a', 'b'].map((room) => ({ kind: 'Fireplace', room }) as Lamp))?.room).toBe('b');
    expect(SHUT_UP.watch).toBeGreaterThan(EMBERS);
    for (const { room, light: [x, y] } of furnishings.candles) expect(burnsLowIn(shut.dressed)(room, x, y)).toBe(0);
    for (const one of lamps.filter(({ room }) => room === null)) expect(share(shut, one)).toBe(1);
    expect(shut.dressed.candlelit).toEqual([]);
  });
  it('is the same to the drawing as to the guards, and is so again once all is lit again', () => {
    const low = burnsLowIn(shut.dressed);
    const snuffed = createSnuffed(firesOf(shut.dressed), new Set(), low);
    const out = inRooms(shut).find((one) => share(shut, one) === 0)!;
    const lit = inRooms(shut).find((one) => share(shut, one) > 0 && one.kind !== 'Fireplace')!;
    for (const _ of [0, 1]) {
      expect(snuffed.shareOf(out.room, out.light[0], out.light[1])).toBe(0);
      expect(snuffed.shareOf(lit.room, lit.light[0], lit.light[1])).toBe(share(shut, lit));
      snuffed.putRoom(lit.room);
      expect(snuffed.shareOf(lit.room, lit.light[0], lit.light[1])).toBe(0);
      snuffed.clear();
    }
    const at = { x: out.light[0], y: out.at[2], z: -out.light[1] };
    expect(howLitIn({ dressed: shut.dressed })(at)).toBe(howLitIn({ dressed: shut.dressed, snuffed })(at));
  });
});
