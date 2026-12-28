// Where the things that can be carried are at first: a few on the ground before the player, to try at once, some on the
// castle's long tables, and the great prize on its stand.
import type { OpenCastle } from '../castle/createCastle';
import { prizeUp } from '../castle/crown';
import { prizeOf } from '../heist/loot';
import { propsOf } from '../castle/features';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { placeThing, type ThingKind, type Things } from './carry';
import { vec } from './vec';

/** The top of a trestle table over the floor, with its cloth (src/props/tables.ts). */
const TABLE_TOP = metres(0.765);
/** Tables laid with things: not every table in a grand castle. */
const MOST_TABLES = 10;
const BEFORE_THE_PLAYER: readonly ThingKind[] = ['Goblet', 'Book', 'Candlestick', 'Chess king', 'Chess pawn'];
const ON_TABLES: readonly ThingKind[] = ['Goblet', 'Candlestick', 'Goblet', 'Book', 'Chess pawn', 'Goblet'];

export function layThings(things: Things, castle: Pick<OpenCastle, 'dressed' | 'start'>, level: Level): void {
  // In a row across the way the player faces at the start, 3 m ahead.
  const { x, y, z, yaw } = castle.start;
  const [ahead, right] = [vec(-Math.sin(yaw), 0, -Math.cos(yaw)), vec(Math.cos(yaw), 0, -Math.sin(yaw))];
  BEFORE_THE_PLAYER.forEach((kind, i) => {
    const across = (i - (BEFORE_THE_PLAYER.length - 1) / 2) * metres(0.4);
    const [px, pz] = [x + ahead.x * metres(3) + right.x * across, z + ahead.z * metres(3) + right.z * across];
    const ground = level.surfaceBelow(px, pz, y + metres(1), y - metres(2));
    if (ground !== undefined) placeThing(things, kind, vec(px, ground, pz), yaw + i);
  });

  // The great prize, on its stand in the top room.
  const [cx, cy, cz] = castle.dressed.crown;
  placeThing(things, prizeOf(castle.dressed.storeys.plan), vec(cx, cz + prizeUp(castle.dressed.crown), -cy));

  let k = 0;
  for (const { props: { models, pieces } } of propsOf(castle.dressed)) {
    for (const { model, at: [px, py, pz], facing } of pieces) {
      const { kind, width, length } = models[model];
      if (kind !== 'Trestle table' || k >= MOST_TABLES * ON_TABLES.length) continue;
      // Along the table, in the drawing's coordinates, and across it.
      const [along, across] = [vec(Math.cos(facing), 0, -Math.sin(facing)), vec(Math.sin(facing), 0, Math.cos(facing))];
      ON_TABLES.forEach((thing, i) => {
        const s = ((i + 0.5) / ON_TABLES.length - 0.5) * length * 0.8;
        const t = (i % 2 === 0 ? 1 : -1) * width * 0.22;
        placeThing(things, thing, vec(px + along.x * s + across.x * t, pz + TABLE_TOP, -py + along.z * s + across.z * t), facing + i);
        k++;
      });
    }
  }
}
