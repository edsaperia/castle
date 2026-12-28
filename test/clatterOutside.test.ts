// Pots of flowers and small statues under the sky (docs/CLATTER.md): on the wall-walks and in the courts of a heist's ways, by the rules that hold indoors, and never where somebody could be squeezed over a drop.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { carriesOf, createClatter, type Placed } from '../src/clatter/clatter';
import { FALLS } from '../src/clatter/kinds';
import { BY_A_DROP, PLACING } from '../src/clatter/measures';
import type { NavGraph } from '../src/guards/navigation';
import { nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { placedIn, roomBeside, waysOf } from './helpers/clatterCastles';
import { WALKERS, walkWay } from './helpers/heistWalkers';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';

const OPEN = ['wallWalk', 'courtyard'];

describe('the pots and statues of Houndsmoor 9', () => {
  let [dressed, level, graph, ways, plan, things] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Plan, Placed[]];
  beforeAll(() => { dressed = dressCastle(planFor(settle(castleNamed('houndsmoor')!.recipe, 9), 9, true).plan); }, 60_000);
  beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);
  const castle = () => ({ dressed, level, graph, plan, names: nameRooms(dressed) });
  beforeAll(() => { things = placedIn(castle()); }, 60_000);
  const kindOf = (room: string | undefined) => dressed.storeys.plan.rooms.find(({ id }) => id === room)!.kind;
  const outside = () => things.filter(({ isOutside }) => isOutside);

  it('stand on its battlements and in its court, and what stands indoors stays indoors', () => {
    expect(new Set(outside().map(({ room }) => kindOf(room)))).toEqual(new Set(OPEN));
    for (const { kind, room, isOutside } of things) {
      expect(isOutside ?? false).toBe(OPEN.includes(kindOf(room)));
      expect(kind === 'flowers' || kind === 'statue').toBe([...OPEN, 'cloister'].includes(kindOf(room)));
    }
  });
  it('leave room for whoever goes by, and have floor or a wall all round them', () => {
    for (const one of outside()) {
      expect(roomBeside({ graph }, one)).toBeGreaterThan(PLACING.at(-1)!.room - 1e-3);
      const { at: { x, y, z }, kind } = one;
      const far = FALLS[kind].radius + BY_A_DROP;
      for (let k = 0; k < 12; k++) {
        const [dx, dz] = [Math.cos((k * Math.PI) / 6), -Math.sin((k * Math.PI) / 6)];
        expect(level.cast!(x, y + 0.2, z, dx, 0, dz, far) ?? level.surfaceBelow(x + dx * far, z + dz * far, y + 0.2, y - 0.2)).toBeDefined();
      }
    }
  });
  it('are not touched by somebody who looks where they go', () => {
    const clatter = createClatter(things, level, 1);
    for (const { path } of waysOf({ plan }).filter(({ path }) => path.some((id) => OPEN.includes(graph.roomKind[id])))) walkWay(level, graph, path, clatter, WALKERS.careful);
    expect(clatter.heard().filter(({ kind, of }) => things[of].isOutside && (kind === 'goes over' || kind === 'rocks'))).toEqual([]);
  });
});

it('a crash under the sky is heard further than the same indoors', () => {
  expect(carriesOf({ kind: 'statue', isOutside: true })).toBeCloseTo(1.5 * carriesOf({ kind: 'statue' }));
});
