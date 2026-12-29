// The lamps by the ways that are walked (docs/CASTLE.md, *Lamps*): nobody is to look for the way on in the dark.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { walksOf } from '../src/castle/askedRooms';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { MOST_LAMPS } from '../src/castle/lamps';
import { settle } from '../src/castle/wish';
import { isCell, type FloorPlan } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

/** Of the doorways and arches that a way goes through, both ways: at least this share have a lamp within 6 m, in the room one comes from, but for the rooms that want their walls for what they are. The rest have no wall free near them. */
const SHARE = 0.9;

describe.each(['mousehold', 'houndsmoor', 'foxhall'])('the ways through %s', (id) => {
  const { recipe } = CASTLES.find((one) => one.id === id)!;
  let plan: FloorPlan;
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { plan = planFor(settle(recipe, 21), 21, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });

  it('have a lamp by nearly every doorway that they go through', () => {
    const { storeys, lamps } = dressed;
    const walked = new Set(walksOf(plan).flat().map(({ floor, cell }) => `${floor} ${cell}`));
    const dark: string[] = [];
    let looked = 0;
    for (const { floor, kind, between, edge: [p, q] } of plan.openings) {
      if (kind !== 'doorway' || !between.every((cell) => walked.has(`${floor} ${cell}`))) continue;
      for (const cell of between) {
        const room = storeys.at(floor, cell);
        if (typeof room !== 'object' || room.openToSky || room.kind === 'bridge' || room.kind === 'wallWalk' || room.purpose || dressed.workRooms.has(room.id)) continue;
        looked++;
        const [x, y, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (floor - 1) * 2 + 1.2 - storeys.dropOf(room)];
        if (!lamps.some((lamp) => lamp.room === room.id && Math.hypot(lamp.light[0] - x, lamp.light[1] - y, lamp.light[2] - z) < 3)) dark.push(`${room.id} on ${floor}`);
      }
    }
    expect(looked).toBeGreaterThan(20);
    expect(1 - dark.length / looked, dark.join(', ')).toBeGreaterThan(SHARE);
  });

  it('leave every room within the lamps that one can have, and the cells of the dungeon dark', () => {
    const counts = new Map<string, number>();
    for (const { room } of dressed.lamps) if (room) counts.set(room, (counts.get(room) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(MOST_LAMPS);
    for (const { id: room, purpose } of dressed.plan.rooms) if (isCell({ purpose })) expect(counts.get(room)).toBeUndefined();
  });

  it('have every torch on its wall, with its flame in the air', () => {
    const torches = dressed.lamps.filter(({ kind, room }) => kind === 'Wall torch' && room);
    expect(torches.length).toBeGreaterThan(10);
    for (const { room, at, light: [x, y, z] } of torches) {
      const [dx, dy] = [at[0] - x, at[1] - y];
      const far = Math.hypot(dx, dy);
      // Up and down from the flame, and from beside the torch back to the wall: the flame itself may be close under a vault.
      for (const up of [1, -1]) expect(level.cast!(x, z, -y, 0, up, 0, up > 0 ? 0.05 : 0.25), `${room}, ${up}`).toBeUndefined();
      expect(level.cast!(x, z - 0.2, -y, dx / far, 0, -dy / far, 1)?.distance, room!).toBeGreaterThan(far - 0.03);
    }
  });
});
