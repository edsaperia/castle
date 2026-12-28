// The last scene of a castle with a strongroom (#407, docs/STRONGROOM.md): the great prize is in there, the last beat goes for it,
// the offer before it names it, and in Owlscar the star clock is put on to strike twelve as whoever goes gets to the door.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { ShutWay } from '../src/castle/shutWays';
import { openStrongroom, standIn, strongroomEars, type Strongroom } from '../src/castle/strongroom';
import { starClock } from '../src/castle/machines/starClock';
import { settle } from '../src/castle/wish';
import type { NavGraph } from '../src/guards/navigation';
import { HEIST } from '../src/heist/measures';
import type { Beat, Plan } from '../src/heist/plan';
import type { HeistNow } from '../src/heist/play';
import { isRoundEnd, nextRoundThings, offerWords, roundOf, vaultNext } from '../src/heist/rounds';
import { aloud } from '../src/heist/spoken';
import { STRIKES, VAULT, vaultOf } from '../src/heist/vault';
import { VAULT_LINES } from '../src/heist/vaultWords';
import { heistRecipe } from '../src/heist/writeAsk';
import { strikeTwelveIn, untilItStrikes } from '../src/machines/clock';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { whoDoesWhat } from '../src/tavern/briefing';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';

const LINES = VAULT_LINES.clock;
const wishOf = (id: string, seed: number) => settle(castleNamed(id)!.recipe, seed);

it('is what Owlscar’s heist asks for last, for anybody but Mouse, who is at the clock', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { stops } = heistRecipe(wishOf('owlscar', seed), seed).criticalRoute!;
    const last = stops.at(-1)!;
    expect([seed, last.purpose]).toEqual([seed, 'strongroom']);
    expect([seed, last.who === 'mouse']).toEqual([seed, false]);
    expect(stops.filter(({ purpose }) => purpose === 'crown room')).toEqual([]);
  }
});

describe.each([2, 10, 16])('Owlscar %i', (seed) => {
  let [dressed, graph, ways, plan] = [] as unknown as [DressedCastle, NavGraph, WaysIn, Plan];
  let [level, strong]: [ReturnType<typeof standOn>['level'], Strongroom] = [] as never;
  let runs: MachineRun[] = [];
  beforeAll(() => { dressed = dressCastle(planFor(wishOf('owlscar', seed), seed, true).plan); }, 60_000);
  beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); strong = openStrongroom({ dressed }, new Set<ShutWay>())!; }, 60_000);
  const last = (): Beat => plan.beats.at(-1)!;

  it('ends in the vault, with the great prize off its stand', () => {
    const [x, y] = standIn(dressed.storeys)!;
    expect(last()).toMatchObject({ kind: 'pick up', item: { kind: 'Orrery' }, where: { room: dressed.plan.strongroom!.room } });
    expect(Math.hypot(last().item!.at.x - x, last().item!.at.z + y)).toBeLessThan(0.01);
    expect(plan.beats.filter(({ item }) => item?.kind === 'Orrery')).toHaveLength(1);
  });

  it('has the great door among its doors, for that beat', () => {
    expect(vaultOf(plan)).toMatchObject({ for: plan.beats.length - 1, room: dressed.plan.strongroom!.before, other: dressed.plan.strongroom!.room, opener: 'clock' });
    expect(vaultOf(plan)!.by).toBeLessThanOrEqual(plan.beats.length - 1);
  });

  it('is offered by its name before its own round, and before no other', () => {
    const ends = plan.beats.flatMap((_, i) => (isRoundEnd(plan, i) ? [i] : []));
    expect(ends.length).toBeGreaterThan(0);
    for (const i of ends) expect(vaultNext(plan, i) !== undefined).toBe(roundOf(plan.beats[i + 1]) === roundOf(last()));
    expect(offerWords([], nextRoundThings(plan, ends.at(-1)!), 40, undefined, [vaultNext(plan, ends.at(-1)!)!.item!.kind])).toBe('We leave now with nothing, or we try the vault for the orrery. 40 s in hand.');
  });

  it('is told of at the table', () => {
    expect(whoDoesWhat(plan).map(({ words }) => words)).toContain(LINES.table);
  });

  describe('as it is played', () => {
    let heist: HeistNow;
    let tend: (seconds: number) => void;
    const clock = () => runs.find(({ machine }) => machine.name === 'star clock')!;
    /** Lets time pass, with whoever is played where they stand. */
    function pass(seconds: number, each: () => void = () => {}) {
      for (let t = 0; t < seconds; t += 1 / 20) {
        for (const run of runs) run.tick(1 / 20);
        tend(1 / 20);
        strong.tick(1 / 20, { x: 999, y: 0, z: 999 });
        VAULT.toBegin!(heist, 1 / 20);
        each();
      }
    }
    beforeAll(() => {
      runs = dressed.machines.map((machine) => startMachine(machine));
      setMachinesInPlay(dressed, runs);
      tend = starClock.tends!(clock());
      const beat = plan.beats.length - 1;
      const [from] = last().route.path;
      // With what is played on the way over and done.
      const beats = plan.beats.map((one, i) => (i === beat ? { ...one, game: undefined } : one));
      heist = { plan: { ...plan, beats }, graph, castle: { dressed, strongroom: strong }, clock: { state: 'running', beat, elapsed: 0, took: [] }, seen: { x: graph.x[from], y: (graph.floor[from] - 1) * 2, z: -graph.y[from] }, here: graph.room[from] } as unknown as HeistNow;
      VAULT.begin!(heist, undefined as never);
    });

    it('strikes twelve about as they get there at a walk, stands open meanwhile, and strikes again for whoever missed it', () => {
      const walk = Math.max(STRIKES.least, last().route.length / HEIST.pace + STRIKES.spare);
      pass(0.1);
      expect(VAULT.first!(heist, undefined as never, undefined as never, vaultOf(plan)!.room)).toBe(LINES.told);
      expect(untilItStrikes(clock())).toBeLessThan(walk + 1);
      expect(Math.abs(untilItStrikes(clock())! - walk)).toBeLessThan(6);
      const { at: [dx, dy, dz], out: [ox, oy] } = vaultOf(plan)!;
      /** So far out from the door, whatever the room there is called. */
      const saidFrom = (out: number, up = 0) => VAULT.near!(heist, undefined as never, { x: dx + ox * out, y: dz + up, z: -(dy + oy * out) } as never, 'whatever') as string;
      const near = () => saidFrom(0.5);
      // Not from within, from across a hall, nor from another floor of a stairwell.
      expect([saidFrom(-0.5), saidFrom(3), saidFrom(0.5, 2)]).toEqual([undefined, undefined, undefined]);
      expect([near(), strong.share]).toEqual([LINES.waits, 0]);
      let open = 0;
      const said: string[] = [];
      pass(walk + 60, () => { if (strong.share === 1) open += 1 / 20; if (said.at(-1) !== near()) said.push(near()); });
      // Twelve strokes, 1.9 s apart, and then the quarter's.
      expect(open).toBeGreaterThan(18);
      expect(said.slice(0, 4)).toEqual([LINES.waits, LINES.open, LINES.missed, LINES.open]);
    });
  });
});

describe('Owlscar 12, where Mouse’s shortest way to the clock is over the bridge that Bat is to string his rope over', () => {
  let [dressed, plan] = [] as unknown as [DressedCastle, Plan];
  let made: ReturnType<typeof standOn>;
  let ways: WaysIn;
  beforeAll(() => { dressed = dressCastle(planFor(wishOf('owlscar', 12), 12, true).plan); }, 60_000);
  beforeAll(() => { made = standOn(dressed); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, made.level, made.graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, made.level, made.graph, ways); }, 60_000);

  it('has her set it going all the same, by another way, and opens the vault by that', () => {
    const { bridge } = ways.flight as { bridge?: string };
    const at = plan.beats.findIndex(({ kind }) => kind === 'mend');
    expect([bridge !== undefined, at > 0, vaultOf(plan)!.by]).toEqual([true, true, at]);
    const { cells, floor } = dressed.drawnBridges.find(({ name }) => name === bridge)!;
    expect(plan.beats[at].route.path.filter((id) => made.graph.floor[id] === floor && cells.includes(made.graph.cell[id]))).toEqual([]);
  });
});

describe('a castle that found no room for one', () => {
  let [dressed, plan] = [] as unknown as [DressedCastle, Plan];
  let made: ReturnType<typeof standOn>;
  let ways: WaysIn;
  beforeAll(() => { dressed = dressCastle(planFor(settle({ ...castleNamed('owlscar')!.recipe, strongroom: 'none' }, 10), 10, true).plan); }, 60_000);
  beforeAll(() => { made = standOn(dressed); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, made.level, made.graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, made.level, made.graph, ways); }, 60_000);

  it('goes without: the prize is in its top room, and nothing is said of a vault', () => {
    expect(plan.beats.at(-1)!.item?.kind).toBe('Orrery');
    expect(dressed.plan.rooms.find(({ id }) => id === plan.beats.at(-1)!.where.room)!.kind).toBe('topRoom');
    expect([vaultOf(plan), vaultNext(plan, plan.beats.length - 2)]).toEqual([undefined, undefined]);
    expect(whoDoesWhat(plan).some(({ words }) => /vault/.test(words))).toBe(false);
  });
});

it('is said aloud by its name too, without the sums', () => {
  expect(aloud(offerWords(['Silver ewer'], ['Astrolabe', 'Orrery'], 300, undefined, ['Orrery']))).toBe('We leave now, or we try the vault, for the orrery.');
  expect(aloud(offerWords([], [], 5, undefined, []))).toBe('We leave now, or we try the vault.');
});

it('puts the clock on to strike twelve in so many seconds, whatever the hour', () => {
  for (const hour of [0.1, 7.6, 11.99, 23]) {
    let at = hour;
    const run = { movedOf: () => at, put: (_: string, to: number) => { at = to; }, stateOf: () => 'going' } as unknown as MachineRun;
    strikeTwelveIn(run, 30);
    expect(untilItStrikes(run)).toBeCloseTo(30, 3);
    expect((at + 30 / 900) % 12).toBeCloseTo(0, 5);
    expect(at).toBeGreaterThan(hour - 0.05);
  }
});

it('is heard as it opens and as it shuts, once each, and not when it is only put so', () => {
  const strong = { share: 0, place: { before: 'a', door: { at: [0, 0, 0] } } } as unknown as { share: number };
  const ears = strongroomEars(strong as unknown as Strongroom);
  const at = (share: number) => { strong.share = share; return ears().map(({ name }) => name); };
  expect([at(0), at(0.1), at(0.4), at(0.8), at(1), at(1)]).toEqual([[], ['armour lands', 'rope creaks'], [], [], [], []]);
  expect([at(0.8), at(0.4), at(0.1), at(0)]).toEqual([['rope creaks'], [], [], ['sack lands', 'armour lands']]);
  expect([at(1), at(0)]).toEqual([[], []]);
});

it('is told of all over the castle by each stroke of the clock that opens it', () => {
  let ago = Infinity;
  const ears = strongroomEars({ share: 0, place: { before: 'a', door: { at: [0, 0, 0] } } } as unknown as Strongroom, { rungAgo: () => ago });
  const at = (seconds: number) => { ago = seconds; return ears(); };
  expect([at(Infinity), at(0.01), at(1.8), at(0), at(0.1)].map((heard) => heard.map(({ name, at: where }) => [name, where]))).toEqual([[], [['bell rings', undefined]], [], [['bell rings', undefined]], []]);
});
