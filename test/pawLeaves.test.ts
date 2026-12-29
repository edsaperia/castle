// Nobody is set down at the sleeper's table where furniture shuts them in (src/minigames/paw/place.ts, `canLeave`): in
// Houndsmoor 3 a reading table did, right across the room, and a player ran out of time behind it.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { canLeave, findTable, placeAt, type Table } from '../src/minigames/paw/place';
import { OUT } from '../src/minigames/paw/measures';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe('the sleeper’s table in Houndsmoor 3', () => {
  let castle: HeistCastle;
  let tables: Table[];
  heistInHooks(3, (own) => { castle = own; }, castleNamed('houndsmoor')!.recipe);
  const tableIn = (room: string) => { const search = findTable(castle.dressed.storeys, castle.level, 1, 1, room); let step = search.next(); while (!step.done) step = search.next(); return step.value; };
  beforeAll(() => { tables = castle.dressed.storeys.plan.rooms.filter(({ cells }) => cells.length > 1).slice(0, 60).flatMap(({ id }) => tableIn(id) ?? []); }, 60_000);

  it('is never where one can’t walk out of the room from', () => {
    expect(tables.length).toBeGreaterThan(5);
    const { dressed: { storeys }, level } = castle;
    for (const table of tables) expect(canLeave(storeys, level, table.room, placeAt(table, OUT.feet)), table.room).toBe(true);
    // The table that shut the player in is not in this castle since the house has things of its own means (#624): another place that has no way out on foot.
    const [x, y, z] = [-8.15, 0, 6.34];
    const room = storeys.under(x, y + 0.2, z);
    expect(canLeave(storeys, level, (room as { id: string }).id, { x, y, z })).toBe(false);
  });
});
