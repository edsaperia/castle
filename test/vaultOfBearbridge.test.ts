// Bearbridge's heist ends in the vault behind the mill's water (docs/STRONGROOM.md, *Bearbridge's, in a heist*): Dog stops the
// mill first, somebody else goes down for the great prize, and if her scene there was left the mill has been stopped all the same.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { type DressedCastle } from '../src/castle/dressCastle';
import type { ShutWay } from '../src/castle/shutWays';
import { openStrongroom, standIn, type Strongroom } from '../src/castle/strongroom';
import { isDry, STANDING_WATER } from '../src/castle/wetCellar';
import { settle } from '../src/castle/wish';
import type { NavGraph } from '../src/guards/navigation';
import { goesBehindWater } from '../src/heist/behindWater';
import type { Beat, Plan } from '../src/heist/plan';
import type { HeistNow } from '../src/heist/play/now';
import { nameRooms } from '../src/heist/places';
import { toldOf } from './helpers/told';
import { VAULT, vaultOf } from '../src/heist/vault';
import { VAULT_LINES } from '../src/heist/vaultWords';
import { heistRecipe } from '../src/heist/writeAsk';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { HAND_WHEEL } from '../src/minigames/sluice/place';
import { onFoot } from '../src/floorplan/onFoot';
import { whoDoesWhat } from '../src/tavern/briefing';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';
import { dressedInHooks } from './helpers/castleInHooks';

const LINES = VAULT_LINES.mill;
const wishOf = (seed: number) => settle(castleNamed('bearbridge')!.recipe, seed);

it('is what Bearbridge’s heist asks for last, for anybody but Dog, who is at the mill before', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { stops } = heistRecipe(wishOf(seed), seed).criticalRoute!;
    const mill = stops.findIndex(({ purpose }) => purpose === 'mill');
    expect([seed, stops.at(-1)!.purpose, stops.at(-1)!.who === 'dachshund']).toEqual([seed, 'strongroom', false]);
    expect([seed, stops[mill]?.who, mill < stops.length - 1]).toEqual([seed, 'dachshund', true]);
  }
});

describe.each([1, 13, 14])('Bearbridge %i', (seed) => {
  let [dressed, graph, level, ways, plan] = [] as unknown as [DressedCastle, NavGraph, ReturnType<typeof standOn>['level'], WaysIn, Plan];
  dressedInHooks(wishOf(seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);
  const last = (): Beat => plan.beats.at(-1)!;

  it('has the stair to it where one can come from the gate, not only through the top room', () => {
    const own = dressed.plan;
    const walk = onFoot(own);
    const cellsOf = (kind: string) => own.rooms.filter((room) => room.kind === kind).flatMap(({ id }) => walk.cellsOf(id));
    expect(walk.way(cellsOf('gateHall'), new Set([`1 ${own.wetCellar!.from}`]), new Set(cellsOf('topRoom')))).toBeDefined();
  });

  it('ends in the vault, with the great prize off its stand', () => {
    const [x, y] = standIn(dressed.storeys)!;
    expect(last()).toMatchObject({ kind: 'pick up', item: { kind: 'Honey pot' }, where: { room: dressed.plan.strongroom!.room } });
    expect(Math.hypot(last().item!.at.x - x, last().item!.at.z + y)).toBeLessThan(0.01);
  });

  it('has Dog stop the mill before that, which is what opens the door, and says why at the table and in the plan', () => {
    const { by, for: goesIn, opener } = vaultOf(plan)!;
    expect([opener, goesIn]).toEqual(['mill', plan.beats.length - 1]);
    expect(by).toBeLessThan(goesIn);
    expect(plan.beats[by]).toMatchObject({ who: 'dachshund', game: { name: 'hoist', isRough: true, laid: { isBeforeVault: true } } });
    expect(plan.beats.filter(({ game }) => game?.name === 'sluice' || game?.name === 'hoist')).toHaveLength(1);
    expect(goesBehindWater(plan.beats, dressed.plan)).toBe(true);
    expect(toldOf(plan, by, nameRooms(dressed), graph).words).toMatch(/ She stops the mill\. The guard goes to see why, and up he goes on the hoist\./);
    expect(toldOf(plan, goesIn, nameRooms(dressed), graph).words).toMatch(/ The river has run off by then, and the vault’s open\. /);
    expect(whoDoesWhat(plan).filter(({ words }) => words === LINES.table)).toHaveLength(1);
  });

  describe('as it is played, her scene at the mill left', () => {
    let [mill, strong, heist]: [MachineRun, Strongroom, HeistNow] = [] as never;
    beforeAll(() => {
      mill = startMachine(dressed.machines.find(({ name }) => name === 'mill')!);
      setMachinesInPlay(dressed, [mill]);
      strong = openStrongroom({ dressed }, new Set<ShutWay>())!;
      heist = { plan, graph, castle: { dressed, strongroom: strong }, clock: { state: 'running', beat: plan.beats.length - 2, elapsed: 0, took: [] } } as unknown as HeistNow;
      VAULT.begin!(heist, undefined as never);
    });
    afterAll(() => setMachinesInPlay(dressed, undefined));
    const pass = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 20) { mill.tick(1 / 20); strong.tick(1 / 20, { x: 999, y: 0, z: 999 }); VAULT.toBegin!(heist, 1 / 20); } };
    // On its outside, half a unit from it: it is said by the door, whatever the room there is called.
    const near = () => {
      const { at: [dx, dy, dz], out: [ox, oy] } = vaultOf(plan)!;
      return VAULT.near!(heist, undefined as never, { x: dx + ox * 0.5, y: dz, z: -(dy + oy * 0.5) } as never, undefined) as string;
    };

    it('runs on until the last scene, and then has been stopped: the river runs off, and the door opens', () => {
      pass(5);
      expect([mill.faultOf(HAND_WHEEL), strong.share]).toEqual([undefined, 0]);
      (heist.clock as { beat: number }).beat = plan.beats.length - 1;
      pass(0.1);
      expect(VAULT.first!(heist, undefined as never, undefined as never, vaultOf(plan)!.room)).toBe(LINES.told);
      expect([mill.faultOf(HAND_WHEEL), near()]).toEqual(['shut', LINES.waits]);
      pass(24);
      expect(isDry(mill.movedOf(STANDING_WATER))).toBe(true);
      expect([strong.share, near()]).toEqual([1, LINES.open]);
    });
  });
});
