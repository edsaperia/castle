// Which cell somebody is in, and how whoever comes gets them out of it (friend.ts): for the plan, of a friend who has been
// locked up since before it (fromAnswer.ts), and in play, of one of the crew whom a guard has caught (lockedUp.ts).
import type { DressedCastle } from '../castle/dressCastle';
import { openDungeon } from '../castle/dungeon';
import { gaolersHook } from '../castle/gaolersHook';
import type { NavGraph } from '../guards/navigation';
import { FIT } from '../minigames/fit/measures';
import { lockedCells } from '../minigames/fit/place';
import type { Round } from '../minigames/frame';
import { OUT } from '../minigames/paw/measures';
import { parOf as pawPar } from '../minigames/paw/paw';
import { placeAt } from '../minigames/paw/place';
import { snatchIn } from '../minigames/snatch/lay';
import { parOf as snatchPar } from '../minigames/snatch/snatch';
import { fits } from '../play/body';
import type { Level } from '../player/level';
import type { CrewName } from './ask';
import type { Friend } from './friend';
import { routeTo } from './route';

/** A friend in a cell, how much further it is by way of the keys, and for a minigame, what it is meant to take. */
export type Held = Friend & { readonly past: number; readonly par?: number };

export interface JailAsk {
  readonly graph: NavGraph;
  readonly dressed: DressedCastle;
  readonly level: Level;
  /** The places of the jail that can be walked to. */
  readonly inRoom: readonly number[];
  /** Where `by` comes in to it. */
  readonly come: number;
  readonly who: CrewName;
  readonly by: CrewName;
  readonly game: { readonly round: Round; readonly seed: number };
  /** Cells that somebody is in already. */
  readonly full?: ReadonlySet<number>;
}

/** Whoever is locked up, and whose room it is, if it is somebody's own. */
export function heldIn(asked: JailAsk): Held | undefined {
  const { dungeon, recipe } = asked.dressed.storeys.plan;
  const held = inACell(asked);
  return held && dungeon?.isOwnRoom && recipe.frees ? { ...held, roomOf: recipe.frees } : held;
}

/** In the cell whose door is seen best from where one comes in. Undefined if every cell is full. */
function inACell({ graph, dressed, level, inRoom, come, who, by, game, full }: JailAsk): Held | undefined {
  const { cells, keys } = dressed.dungeon!.places;
  const [x, y, height] = [graph.x[come], graph.y[come], graph.height[come] + 0.7];
  const fronts = cells.map(({ door: { at: [ax, ay], out: [ox, oy] } }) => ({ x: ax + ox * 0.4, y: ay + oy * 0.4 }));
  const inSight = fronts.map((front, cell) => {
    const [dx, dy] = [front.x - x, front.y - y];
    const far = Math.hypot(dx, dy);
    const isHidden = far > 0.01 && level.cast?.(x, height, -y, dx / far, 0, -dy / far, far) !== undefined;
    return { cell, by: far + (isHidden ? 100 : 0) };
  }).filter(({ cell }) => !full?.has(cell)).sort((a, b) => a.by - b.by);
  if (!inSight.length) return undefined;
  const [seen] = inSight;
  const to = (spot: { x: number; y: number }) => (id: number) => Math.hypot(graph.x[id] - spot.x, graph.y[id] - spot.y);
  const nearest = (away: (id: number) => number) => [...inRoom].sort((a, b) => away(a) - away(b))[0];
  const before = (cell: number) => nearest(to(fronts[cell]));
  const dungeon = openDungeon(dressed.dungeon!.places)!;
  // Mouse goes straight to the door, if there is room before it to be at its lock.
  if (by === 'mouse' && lockedCells(dungeon, level).some(({ into }) => into === cells[seen.cell].room)) {
    return { who, cell: seen.cell, by: 'lock', node: before(seen.cell), game, past: 0, par: FIT[game.round].par };
  }
  // And Bat flies, in a jail with the air for it, to whichever cell it can be done at.
  if (by === 'bat') for (const { cell } of inSight) {
    const ring = snatchIn({ dressed, dungeon, level }, cell, game.round, game.seed);
    if (ring) return { who, cell, by: 'snatch', node: before(cell), game, ring, past: 0, par: snatchPar(ring) };
  }
  const [node, byKeys] = [before(seen.cell), nearest(to({ x: keys.x, y: -keys.z }))];
  const past = 2 * (routeTo(graph, node, [byKeys])?.length ?? 0);
  // Fox has them off the gaoler's own hook, where they hang there and there is room behind him.
  const hook = by === 'fox' ? gaolersHook(dressed.plan, dressed.dungeon!.places) : undefined;
  if (hook && fits(level, placeAt(hook, OUT.feet))) return { who, cell: seen.cell, by: 'paw', node, game: { round: hook.round, seed: hook.seed }, past, par: pawPar(hook.round) };
  return { who, cell: seen.cell, by: 'keys', node, past };
}
