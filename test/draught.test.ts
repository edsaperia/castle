// The sleeping draught that Mouse brews is drunk (docs/heist/guards.md, *The draught in his cup*): which guard has it, that he drinks
// it and drops, and that nothing is brewed for nobody.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { drinkerAfter, untilBrewed, withDraught } from '../src/heist/draught';
import { nameRooms } from '../src/heist/places';
import { endsWith, type Beat, type Plan } from '../src/heist/plan';
import { toldOf } from './helpers/told';
import { doneWords } from '../src/heist/scenes/words';
import { usedHere } from '../src/heist/usedWords';
import { wholePlan } from '../src/heist/wholePlan';
import { startEvade, type EvadeRun } from '../src/minigames/evade/evade';
import { EVADE } from '../src/minigames/evade/measures';
import type { Watch } from '../src/minigames/evade/place';
import { DRAUGHT, saysNow } from '../src/minigames/evade/words';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { firstCastleInStepHooks } from './helpers/firstCastle';

const STILL = { right: 0, up: 0, press: false, isHeld: false };
const wait = (run: EvadeRun, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) run.tick(1 / 60, STILL); };
/** At a walk or a run for the way out, with no thought of anybody. */
function goStraight(run: EvadeRun, fast = false): EvadeRun {
  const { straight, exit, out } = run.watch;
  const way = [...straight, { ...exit, x: exit.x + out.x, z: exit.z + out.z }];
  for (let at = 0, t = 0; !run.result && run.timesCaught === 0 && t < 90; t += 1 / 60) {
    const { x, z, yaw } = run.player;
    while (at < way.length - 1 && Math.hypot(way[at].x - x, way[at].z - z) < 0.2) at++;
    const [dx, dz] = [way[at].x - x, way[at].z - z];
    const far = Math.hypot(dx, dz) || 1;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    run.tick(1 / 60, { right: (dx * cos - dz * sin) / far, up: (-dx * sin - dz * cos) / far, fast, press: false, isHeld: false });
  }
  return run;
}

describe.each(['houndsmoor', 'owlscar'])('a heist in which she brews, in %s', (id) => {
  let [dressed, level, plan, by, at, graph] = [] as unknown as [DressedCastle, Level, Plan, number, number, NavGraph];
  let watch: Watch;
  let fed: Watch;
  firstCastleInStepHooks({
    id, what: 'a sleeping draught brewed', steps: 5,
    *has({ plan: floors }) {
      const own = dressCastle(floors);
      yield;
      const walked = createMeshLevel(castleSolids(own));
      const ways = buildNavGraph(own.storeys);
      while (!clearJoins(ways, walked)(1000));
      yield;
      const whole = wholePlan(own, walked, ways)!.plan;
      return whole.beats.some(({ game }) => game?.name === 'brew') ? { own, walked, whole, ways } : undefined;
    },
  }, ({ own, walked, whole, ways }) => { [dressed, level, plan] = [own, walked, whole]; graph = ways; });
  beforeAll(() => {
    by = plan.beats.findIndex(({ game }) => game?.name === 'brew');
    at = plan.beats.findIndex(({ game }) => game?.fed?.cup);
    [watch, fed] = [plan.beats[at]?.game!.watch!, plan.beats[at]?.game!.fed!];
  });

  it('has it in the cup of the first guard met after, and says so at the table, at the pot and by him', () => {
    expect(at).toBeGreaterThan(by);
    expect(plan.beats[at].round).toBe(plan.beats[by].round);
    expect(plan.beats.slice(by + 1, at).some(({ game }) => game?.watch && !game.fed && !game.watch.isOnStair)).toBe(false);
    const { who } = plan.beats[at];
    expect(plan.beats[by].draught).toEqual({ for: who });
    // As she sets off for it.
    const ends = endsWith(plan, by);
    expect(toldOf(plan, by, nameRooms(dressed), graph).words).toMatch(who === 'mouse' ? /brews a sleeping draught, so that she can slip past a guard\./ : /brews a sleeping draught, so that .* can slip past a guard\./);
    // And of whoever comes to him, by what he has in his cup; but not where she left the pot as it was.
    expect(toldOf(plan, at, nameRooms(dressed), graph).words).toMatch(/ drinks our draught, and down he goes\./);
    expect(toldOf(plan, at, nameRooms(dressed), graph, { undone: new Set([by]) }).words).not.toMatch(/draught/);
    const link = plan.beats[by].links?.find(({ kind }) => kind === 'draught');
    expect(link?.beat).toBe(who === 'mouse' ? undefined : at);
    if (!link) return;
    expect(link.words).toMatch(/^(The|Our) mouse( friend)? brews a sleeping draught, so that .* can slip past the guard\.$/);
    const { x, z } = watch.start;
    expect(usedHere({ ...plan, beats: plan.beats.map((beat) => ({ ...beat, links: beat.links?.filter(({ kind }) => kind === 'draught') })) }, at, x, -z)).toMatch(/^(The|Our) mouse( friend)? has seen to the guard’s cup\.$/);
    // But not where she left the pot as it was.
    expect(String(usedHere(plan, at, x, -z, ({ kind }) => kind !== 'draught'))).not.toMatch(/cup/);
    expect(doneWords(untilBrewed(plan), ends, nameRooms(dressed))).not.toMatch(/draught/);
  });

  it('is the same scene with nothing brewed: he walks his round, and nobody drops', () => {
    expect(watch.cup).toBeUndefined();
    expect({ ...fed, cup: undefined, glance: undefined }).toEqual({ ...watch, cup: undefined, glance: undefined });
    const run = startEvade(watch, level);
    wait(run, 20);
    expect(run.guards.map(({ state }) => state)).not.toContain('stunned');
  });

  it('has him awake until he is thirsty, and whoever waits out of his sight has him drink and drop', () => {
    const run = startEvade(fed, level);
    const seen: string[] = [];
    const said: (string | undefined)[] = [];
    for (let i = 0; i < 60 * 12; i++) { run.tick(1 / 60, STILL); if (seen.at(-1) !== run.cup) { seen.push(run.cup!); said.push(run.isLooking ? undefined : saysNow(run)); } }
    expect(seen).toEqual(['waits', 'drinks', 'asleep']);
    expect(said.slice(1)).toEqual([DRAUGHT.drinks, fed.guards.length > 1 ? DRAUGHT.other : DRAUGHT.asleep]);
    expect(run.timesCaught).toBe(0);
    const him = run.guards[fed.cup!.by];
    expect(him).toMatchObject({ state: 'stunned', down: 1, cup: 'on the floor' });
    expect(run.cones[fed.cup!.by].reach).toBe(0);
    // Where there are two, the other goes on with his round.
    run.guards.forEach((guard, i) => { if (i !== fed.cup!.by) expect(guard.state).toBe('patrolling'); });
  });

  it('hears nobody run by him then, nor a crash beside him', () => {
    const alone = { ...fed, guards: fed.guards.map(() => fed.guards[fed.cup!.by]), cup: { ...fed.cup!, by: 0 } };
    const run = startEvade({ ...alone, guards: [alone.guards[0]] }, level);
    wait(run, EVADE.looksFor + EVADE.cup.waits + EVADE.cup.drinks + 1);
    expect(run.cup).toBe('asleep');
    const him = run.guards[0];
    run.noise(him, 9);
    goStraight(run, true);
    expect([run.result !== undefined, run.wentRound, run.timesCaught, run.happenings.some(({ kind }) => kind === 'unsure')]).toEqual([true, false, 0, false]);
  });
});

describe('a guard who stands in the only way', () => {
  it('is stepped over once he is down', () => {
    // A passage 1.2 m wide, on a flat floor, with him in the middle of it.
    const at = (x: number, z: number) => ({ x, y: 0, z });
    const flat: Level = { surfaceBelow: (_x, _z, top, bottom) => (top >= 0 && bottom <= 0 ? 0 : undefined), nearest: (x, _z, _low, _high, reach) => (Math.abs(x) + reach > 0.3 ? { x: Math.sign(x) * 0.3, z: _z, distance: 0.3 - Math.abs(x) } as never : undefined), cast: () => undefined };
    const him = { posts: [{ ...at(0, 0), yaw: Math.PI, stands: 5 }, { ...at(0, 0.5), yaw: Math.PI, stands: 5 }] as const, pace: 0.4 };
    const straight = Array.from({ length: 13 }, (_, i) => at(0, -3 + i * 0.5));
    const watch = { round: 1, seed: 1, room: 'passage', guards: [him], period: 20, start: at(0, -3), exit: at(0, 3), out: { x: 0, z: 1 }, hides: [at(0, -3)], begins: 0, glance: { ...at(0, -3), yaw: Math.PI }, places: straight, way: [], straight, takes: 10, walk: 5, cup: { by: 0, post: 0 } } as unknown as Watch;
    const run = startEvade(watch, flat);
    wait(run, EVADE.looksFor + EVADE.cup.waits + EVADE.cup.drinks + 1);
    expect(run.cup).toBe('asleep');
    expect(goStraight(run).result).toBeDefined();
  });
});

describe('who can have it', () => {
  const beat = (name?: string, watch?: object, fed?: object, inRound = 1) => ({ who: 'fox', round: inRound, ...(name && { game: { name, ...(watch && { watch }), ...(fed && { fed }) } }) }) as unknown as Beat;
  const round = beat('evade', {});
  it('is no guard on a stair, at his dinner or by his fountain, nor one who was met before', () => {
    expect(drinkerAfter([round, beat('brew'), beat('evade', { isOnStair: true }), beat('evade', { dinner: 'hungry' }, {}), beat('evade', { fountain: 'running' }, {}), beat()], 1)).toBeUndefined();
    expect(drinkerAfter([beat('brew'), beat('evade', { dinner: 'hungry' }, {}), round, round], 0)).toBe(2);
    // Nor one of a later round, which they may never go on to.
    expect(drinkerAfter([beat('brew'), beat('evade', {}, undefined, 2)], 0)).toBeUndefined();
  });
  it('and a plan with none of it is left as it is', () => {
    const plan = { beats: [round, beat('brew')] } as unknown as Plan;
    expect(withDraught(plan, {} as Level)).toBe(plan);
    const none = { beats: [round, round] } as unknown as Plan;
    expect(withDraught(none, {} as Level)).toBe(none);
  });
});
