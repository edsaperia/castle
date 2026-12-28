// Belfry Crag's jewelled bell on its hook (docs/HEIST.md, *The bell that does not ring*): it hangs under a bat asleep on his
// bar, and is lifted by the steady paw, by whoever's turn it is.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { bellHookIn, prizeHookIn } from '../src/castle/bellHook';
import type { OpenCastle } from '../src/castle/createCastle';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { inTheDark } from '../src/castle/sleepers';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import type { Plan } from '../src/heist/plan';
import { wholePlan } from '../src/heist/wholePlan';
import { OUT } from '../src/minigames/paw/measures';
import { paw } from '../src/minigames/paw/onPage';
import { canLeave, crownTable, placeAt, type Table } from '../src/minigames/paw/place';
import { BELL_TASK } from '../src/minigames/paw/words';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';
import { planInHooks } from './helpers/castleInHooks';

describe.each([1, 2, 3])('the jewelled bell of Belfry Crag %i', (seed) => {
  let [dressed, level, graph, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  planInHooks(settle(castleNamed('belfry-crag')!.recipe, seed), seed, true, (own) => { dressed = own.dressed ?? dressCastle(own.plan); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  beforeAll(() => { plan = wholePlan(dressed, level, graph)!.plan; });

  it('hangs in the middle of the top room, under one of the house, with nothing standing there', () => {
    const top = dressed.plan.rooms.find(({ kind }) => kind === 'topRoom')!;
    const [x, y, z, how] = dressed.crown;
    expect(how).toBe('from a bar');
    expect(Math.hypot(x - dressed.plan.crown.at[0], y - dressed.plan.crown.at[1])).toBeLessThan(metres(0.5));
    expect(level.surfaceBelow(x, -y, z + 1, z + 0.05)).toBeUndefined();
    const [over, ...more] = dressed.sleepers.asleep.filter(({ room }) => room === top.id);
    expect([over.how, more.length]).toEqual(['hanging', 0]);
    expect(Math.hypot(over.at[0] - x, over.at[1] - y)).toBeLessThan(metres(1));
    // It is light there: only the bedchambers are dark, and have their curtains drawn.
    expect(inTheDark(dressed.sleepers.asleep).map(({ room }) => room)).not.toContain(top.id);
    expect(dressed.windows.some(({ room, isCurtained }) => room === top.id && isCurtained)).toBe(false);
  });

  it('is lifted in the last scene, by whoever has it, who has room to stand before him and a way out', () => {
    const last = plan.beats.find(({ item }) => item?.kind === 'Jewelled bell')!;
    const laid = last.game!.laid as Table;
    expect([last.game!.name, laid.takes, laid.who]).toEqual(['paw', 'bell', last.who]);
    const feet = placeAt(laid, OUT.feet);
    expect(fits(level, feet)).toBe(true);
    expect(canLeave(dressed.storeys, level, laid.room, feet)).toBe(true);
    // He is behind the hook, as they see it, and so is not in the way of the paw.
    const over = dressed.sleepers.asleep.find(({ room }) => room === laid.room)!;
    expect((over.at[0] - laid.wall.x) * laid.out.x + (-over.at[1] - laid.wall.z) * laid.out.z).toBeLessThan(OUT.hook);
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    expect(paw.beginLaid!({ dressed, level } as unknown as OpenCastle, laid)!.says.task).toBe(BELL_TASK);
  });
});

it('is in no castle whose bats are not at home asleep, nor where the great prize is no bell', () => {
  for (const recipe of [castleNamed('owlscar')!.recipe, castleNamed('mousehold')!.recipe, { ...castleNamed('belfry-crag')!.recipe, household: 'any' as const }]) {
    const { storeys } = dressCastle(planFor(settle(recipe, 2), 2, true).plan);
    expect(bellHookIn(storeys)).toBeUndefined();
    expect([prizeHookIn(storeys), crownTable(storeys, {} as Level, 2, 2)]).toEqual([undefined, undefined]);
  }
}, 60_000);
