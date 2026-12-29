// Foxhall's last scene (#407, docs/STRONGROOM.md, *Foxhall's*): its vault takes all four of the crew, one after another at one door.
// Bat brings the key there, Mouse picks the lock, Dog hauls the door open, and Fox lifts the crown off its hook.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor, type OpenCastle } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import { openStrongroom, type Strongroom } from '../src/castle/strongroom';
import { isLanternDown } from '../src/castle/doorLantern';
import { lightsOf } from '../src/castle/features';
import { MOST_LAMPS } from '../src/castle/lamps';
import { settle } from '../src/castle/wish';
import type { NavGraph } from '../src/guards/navigation';
import { kindOf } from '../src/heist/beats';
import { checkPlan } from '../src/heist/checkPlan';
import type { Plan } from '../src/heist/plan';
import type { HeistNow } from '../src/heist/play/now';
import { nameRooms } from '../src/heist/places';
import { toldOf } from './helpers/told';
import { VAULT, vaultOf } from '../src/heist/vault';
import { VAULT_LINES } from '../src/heist/vaultWords';
import { heistRecipe } from '../src/heist/writeAsk';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { familysDoor } from '../src/minigames/greatDoor';
import { haul, type LaidHaul } from '../src/minigames/haul/onPage';
import type { Playing } from '../src/minigames/minigame';
import type { TugRun } from '../src/minigames/tug/tug';
import type { Level } from '../src/player/level';
import { whoDoesWhat } from '../src/tavern/briefing';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';

const wishOf = (seed: number) => settle(castleNamed('foxhall')!.recipe, seed);

it('asks no other castle than it did: its last stop is the crown room, and its heist is turned to the vault as it is told', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { stops } = heistRecipe(wishOf(seed), seed).criticalRoute!;
    expect([seed, stops.at(-1)!.purpose, stops.some(({ purpose }) => purpose === 'strongroom')]).toEqual([seed, 'crown room', false]);
  }
});

// In the last of them crates stood just within the door, and no way that a plan goes by led to the crown.
describe.each([4, 7, 18])('Foxhall %i', (seed) => {
  let [dressed, level, graph, ways, plan, strong] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Plan, Strongroom];
  const shut = new Set<ShutWay>();
  beforeAll(() => { dressed = dressCastle(planFor(wishOf(seed), seed, true).plan); }, 60_000);
  beforeAll(() => {
    ({ level, graph } = standOn(dressed));
    strong = openStrongroom({ dressed }, shut)!;
    level = withShutWays(level, shut);
  }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);
  const four = () => plan.beats.slice(-4);

  it('ends with all four of them at the one door', () => {
    const { room, before } = dressed.plan.strongroom!;
    expect(four().map(({ who, kind, where, game }) => [who, kind, where.room, game?.name])).toEqual([
      ['bat', 'pass', before, four()[0].game?.name], ['mouse', 'lock', before, 'fit'], ['dachshund', 'haul', before, 'haul'], ['fox', 'pick up', room, 'paw'],
    ]);
    expect(four()[3].item).toMatchObject({ kind: 'Crown', on: 'its hook' });
    // Nobody but Bat has far to walk: each is there as the last one ends, and goes on from that place.
    const [bat, ...rest] = four();
    for (const { route } of rest) expect(route.length).toBeLessThan(10);
    expect(rest.map(({ route }) => route.path.at(-1)).slice(0, 2)).toEqual([bat.route.path.at(-1), bat.route.path.at(-1)]);
    expect(rest[2].route.path[0]).toBe(bat.route.path.at(-1));
    // Each waits for what the last one has done.
    for (const [i, { needs }] of rest.entries()) expect(four()[i].leaves).toEqual(expect.arrayContaining(needs));
    expect(new Set(rest.map(({ needs }) => needs.length))).toEqual(new Set([1]));
  });

  it('is a plan that can be carried out', () => {
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('has Bat take a key on the way, for Mouse', () => {
    const last = plan.beats.length - 1;
    const key = plan.keys!.at(-1)!;
    expect(key.hands).toEqual([{ who: 'bat', beat: last - 3 }, { who: 'mouse', beat: last - 3 }]);
    expect(plan.beats[last - 3].hand).toBe(2);
    expect(plan.beats[last - 3].route.path.some((id) => graph.room[id] === key.room)).toBe(true);
    expect(vaultOf(plan)).toMatchObject({ opener: 'family', by: last - 1, for: last });
    expect(plan.doors![key.door]).toBe(vaultOf(plan));
    // On the face of the wall, and not inside a doorpost that stands out from it: seen from 1 m before it, all down its length.
    const [fx, fz] = [key.facing[0], -key.facing[1]];
    for (const down of [0, 0.1, 0.18]) expect(level.cast!(key.at.x + fx * 0.5, key.at.y - down, key.at.z + fz * 0.5, -fx, 0, -fz, 0.49), `${down}`).toBeUndefined();
  });

  it('has the steady paw on keys before, in one of Fox’s scenes', () => {
    const paws = plan.beats.filter(({ game }) => game?.name === 'paw');
    expect(paws).toHaveLength(2);
    expect(paws.map(({ who }) => who)).toEqual(['fox', 'fox']);
    expect(paws[0].round).toBeLessThan(paws[1].round!);
    expect(paws[0].game!.round).toBeLessThan(paws[1].game!.round);
  });

  it('is told at the table, and as each of them comes to it', () => {
    expect(whoDoesWhat(plan).map(({ words }) => words)).toContain(VAULT_LINES.family.table);
    const names = nameRooms(dressed);
    const last = plan.beats.length - 1;
    // One opens the next before our eyes: all four are told of at once.
    const { beats, words } = toldOf(plan, last - 3, names, graph);
    expect(beats).toEqual([3, 2, 1, 0].map((k) => last - k));
    expect(words).toMatch(/^(?:Last of all|And to finish|And then, at last), .* the door of the vault[,.] .*(?:The|Our) mouse(?: friend)? picks the lock\. (?:The|Our) dog(?: friend)? hauls the door open\. And in I go\. My cousin’s asleep in there, with the crown on his hook\. /);
  });

  it('is shut until Dog has hauled at it, ajar as she does, and open for good after', () => {
    const { door } = strong.place;
    const outside = { x: door.at[0] + door.out[0], y: door.at[2], z: -(door.at[1] + door.out[1]) };
    strong.put(false);
    const own = four()[2].game!;
    const game = haul.beginLaid!({ dressed, level, strongroom: strong } as unknown as OpenCastle, own.laid) as Playing & { run: TugRun };
    const { run } = game;
    const opened: number[] = [];
    for (let t = 0; t < 200 && !game.result; t += 1 / 60) {
      // Dug in as it pulls, and as she winds up; let go of as it hangs, and as it goes.
      const isHeld = !run.isDown && (run.phase === 'heaves all' ? run.through < 0.3 : run.phase !== 'rests' || run.charge < 1);
      game.tick(1 / 60, { ...NOTHING_ASKED, isHeld });
      strong.tick(1 / 60, outside);
      if (run.flungAt === undefined) {
        opened.push(strong.share);
        expect(shut.has(door)).toBe(true);
      }
    }
    expect(game.result).toBeDefined();
    expect(Math.max(...opened)).toBeGreaterThan(0.1);
    expect(Math.max(...opened)).toBeLessThan(0.3);
    expect([strong.share, shut.has(door)]).toEqual([1, false]);
    // Called off, it is as shut as before.
    strong.put(false);
    const other = haul.beginLaid!({ dressed, level, strongroom: strong } as unknown as OpenCastle, own.laid)!;
    other.tick(1 / 60, NOTHING_ASKED);
    strong.tick(1 / 60, outside);
    expect(strong.share).toBeGreaterThan(0);
    other.dispose?.();
    for (let t = 0; t < 4; t += 1 / 60) strong.tick(1 / 60, outside);
    expect(strong.share).toBe(0);
  });

  it('has Bat’s lantern on the floor by it, clear of whoever stands there, once Bat has been', () => {
    const own = dressed.doorLantern!;
    const { door, before } = strong.place;
    const [x, y] = own.at;
    expect(own.room).toBe(before);
    expect(level.surfaceBelow(x, -y, own.base + 0.2, own.base - 0.2)).toBeCloseTo(own.base, 2);
    const aside = Math.abs((x - door.at[0]) * -door.out[1] + (y - door.at[1]) * door.out[0]);
    expect(aside).toBeGreaterThan(door.half);
    // Its light is among the room's, and none of them is one too many to be lit by.
    const lamps = lightsOf(dressed).filter(({ room }) => room === before);
    expect(lamps.some(({ light }) => light[0] === x && light[1] === y)).toBe(true);
    expect(lamps.length).toBeLessThanOrEqual(MOST_LAMPS);
    const heist = { plan, castle: { dressed, strongroom: strong }, clock: { state: 'running', beat: 0 } } as unknown as HeistNow;
    const first = plan.beats.length - 4;
    expect([0, first, first + 1, first + 3].map((i) => { VAULT.backTo!(heist, i); return isLanternDown(dressed); })).toEqual([false, false, true, true]);
  });

  it('is hauled open for an eye on the side away from its hinges, which it does not swing across', () => {
    const { place: { camera, at } } = four()[2].game!.laid as LaidHaul;
    const { right, hinges } = familysDoor(dressed, level)!;
    expect(((camera.x - at.x) * right.x + (camera.z - at.z) * right.z) * hinges).toBeLessThan(0);
  });

  it('is open after Dog’s scene however it went, and for whoever begins later', () => {
    const { door } = strong.place;
    const outside = { x: door.at[0] + door.out[0], y: door.at[2], z: -(door.at[1] + door.out[1]) };
    const last = plan.beats.length - 1;
    const heist = { plan, castle: { dressed, strongroom: strong }, clock: { state: 'running', beat: last - 1 } } as unknown as HeistNow;
    strong.put(false);
    VAULT.ended!(heist, last - 2);
    expect(strong.isEntered).toBe(false);
    VAULT.ended!(heist, last - 1);
    for (let t = 0; t < 4; t += 1 / 60) strong.tick(1 / 60, outside);
    expect(strong.share).toBe(1);
    VAULT.backTo!(heist, last - 1);
    expect(strong.share).toBe(0);
    VAULT.backTo!(heist, last);
    expect(strong.share).toBe(1);
  });
});

it('has kinds of scene for it that are done as their game is over', () => {
  for (const kind of ['lock', 'haul']) expect([undefined, true].map((isGameOver) => kindOf(kind).isDone({} as never, { room: 'a', hasItem: false, ...(isGameOver && { isGameOver }) }))).toEqual([false, true]);
});
