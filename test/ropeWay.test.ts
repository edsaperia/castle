// Bat's rope in a heist (docs/ROPES.md, *In a heist*): the castle has two windows for it, Bat strings it in his first scene,
// and Fox's later way goes by it.
import { beforeAll, describe, expect, it } from 'vitest';
import { ropeOf } from '../src/castle/ropeway';
import { distancesFrom } from '../src/guards/navigation';
import { findBatsWayIn, isByRope, startsIn, startsOverRoofs, withBatRope, withWayIn, type BatRope } from '../src/heist/batRope';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withLedges, withRopeWalk, withWindowRope } from '../src/heist/games/balance';
import type { Plan } from '../src/heist/plan';
import type { Course } from '../src/minigames/balance/place';
import { taskFor } from '../src/minigames/balance/words';
import { parOfOver } from '../src/minigames/roofs/over';
import { overRoofs } from '../src/minigames/roofs/overPage';
import { createRopes, isSameRope, lieOf } from '../src/ropes/ropes';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';
import { rove } from './helpers/rovers';

describe.each([3])('castle %i, with a place for Bat’s rope', (seed) => {
  let castle: HeistCastle;
  let way: BatRope;
  let plan: Plan;
  heistInHooks(seed, (one) => { castle = one; });
  beforeAll(() => {
    const { dressed, level, graph } = castle;
    const looking = findBatsWayIn({ dressed, level }, graph, castle.plan.starts!, seed);
    for (;;) {
      const { done, value } = looking.next();
      if (!done) continue;
      if (!isByRope(value)) throw new Error('Bat does not come in by the roofs');
      way = value;
      break;
    }
    const starts = startsOverRoofs(castle.plan.starts!, way, graph);
    plan = withWindowRope(withBatRope(planFromAnswer(dressed, graph, level, starts, 'bat', true)!.plan, way), dressed, level, graph);
  });
  const walk = () => plan.beats.findIndex(({ game }) => (game?.laid as Course | undefined)?.stretches?.[0].kind === 'rope');

  it('has two windows open for it, on one floor, with nothing between them', () => {
    const { ends, floor, foot } = castle.dressed.ropeway!;
    for (const { cell, side } of ends) expect(castle.dressed.windows.find((one) => one.cell === cell && one.side === side && one.floor === floor)).toMatchObject({ foot, isOpen: 'ledge' });
    const rope = ropeOf(castle.dressed.ropeway!, castle.level)!;
    expect(lieOf(rope)).toBe('level');
  });

  it('saves Fox a good part of the way there, which is walked if Bat strings none', () => {
    const i = walk();
    expect(plan.beats[i].who).toBe('fox');
    const { dressed, level, graph } = castle;
    const without = planFromAnswer(dressed, graph, level, startsOverRoofs(castle.plan.starts!, way, graph), 'bat')!.plan.beats[i];
    expect(without.where).toEqual(plan.beats[i].where);
    expect(without.route.stretches).toBeUndefined();
    expect(plan.beats[i].route.length).toBeLessThan(without.route.length * 0.9);
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('is strung before it is walked, in Bat’s first scene, which has its time as well and says whom it is for', () => {
    const first = plan.beats.findIndex(({ who }) => who === 'bat');
    expect(first).toBeLessThan(walk());
    expect(plan.beats[first].comesIn).toEqual({ name: 'over', round: 1, seed });
    expect(plan.beats[first].links).toContainEqual(expect.objectContaining({ kind: 'rope', for: 'fox', beat: walk() }));
    const plain = planFromAnswer(castle.dressed, castle.graph, castle.level, startsOverRoofs(castle.plan.starts!, way, castle.graph), 'bat', true)!.plan;
    expect(plan.beats[first].target - plain.beats[first].target).toBe(parOfOver(way.over));
  });

  it('puts Bat down inside the window that he came to, from where he can walk on', () => {
    if (way.node === undefined) return;
    const start = startsOverRoofs(castle.plan.starts!, way, castle.graph).find(({ who }) => who === 'bat')!;
    expect(start.at).toEqual(way.over.inside);
    const first = plan.beats.find(({ who }) => who === 'bat')!;
    expect(distancesFrom(castle.graph, way.node).has(first.route.path.at(-1)!)).toBe(true);
  });

  it('is got to by a leap and his wings, and once pulled tight it is the castle’s, where Fox will walk', () => {
    const ropes = createRopes();
    const playing = overRoofs(castle.level, way.over, ropes);
    rove(playing);
    expect(playing.result).toMatchObject({ grade: 'well', noises: 0, mistakes: 0 });
    expect(ropes.all).toHaveLength(1);
    expect(lieOf(ropes.all[0])).toBe('level');
    const { from, to } = (plan.beats[walk()].game!.laid as Course).stretches[0];
    const ends = ropes.all[0].ends.map(({ at }) => at);
    for (const place of [from, to]) expect(Math.min(...ends.map((end) => Math.hypot(end.x - place.x, end.y - place.y, end.z - place.z)))).toBeLessThan(0.05);
  });

  it('can be begun again from the roof, by one who has come down too low', () => {
    const playing = overRoofs(castle.level, way.over);
    const { kit, over: { begins } } = playing;
    const asks = (isHeld = false, up = 1) => ({ right: 0, up, press: isHeld, isHeld });
    for (let i = 0; i < 60 * 40 && !playing.actions!.some(({ name }) => name === 'back'); i++) playing.tick(1 / 60, asks(i % 70 === 69));
    expect(playing.actions!.map(({ name }) => name)).toContain('back');
    playing.act!('back');
    expect(kit.at).toEqual({ x: begins.x, y: begins.y, z: begins.z });
  });
});

describe('castle 22, with a high bridge let down', () => {
  let castle: HeistCastle;
  let way: BatRope;
  let plan: Plan;
  heistInHooks(22, (one) => { castle = one; });
  beforeAll(() => {
    const { dressed, level, graph } = castle;
    const looking = findBatsWayIn({ dressed, level }, graph, castle.plan.starts!, 22);
    let found = looking.next();
    while (!found.done) found = looking.next();
    if (!isByRope(found.value)) throw new Error('Bat does not come in by the roofs');
    way = found.value;
    const told = withWayIn(planFromAnswer(dressed, graph, level, startsIn(castle.plan.starts!, way, graph), 'bat')!.plan, way);
    plan = withRopeWalk(withWindowRope(withLedges(told, dressed, level, graph), dressed, level, graph), dressed, graph);
  });

  it('has Bat’s rope go over the bridge, and not from window to window as well', () => {
    expect([way.bridge, way.passage]).toEqual([plan.rope!.bridge, undefined]);
    expect(plan.beats.filter(({ game }) => (game?.laid as Course | undefined)?.stretches?.some(({ kind }) => kind === 'rope'))).toHaveLength(1);
  });

  it('has it left in the scene that he comes in by, before Fox’s', () => {
    const { by, for: later } = plan.rope!;
    expect(plan.beats[by]).toMatchObject({ who: 'bat', comesIn: { name: 'over' } });
    expect(plan.beats[later].who).toBe('fox');
    expect(plan.beats[by].links?.filter(({ kind }) => kind === 'rope')).toHaveLength(1);
    expect(checkPlan(plan, castle.dressed, castle.graph)).toEqual([]);
  });

  it('is the very rope that the plan has Fox walk, once Bat has pulled it tight', () => {
    const ropes = createRopes();
    const playing = overRoofs(castle.level, way.over, ropes);
    rove(playing);
    expect(playing.result?.grade).toBe('well');
    expect(ropes.all).toHaveLength(1);
    expect(isSameRope(ropes.all[0], plan.rope!.strung)).toBe(true);
    // His one rope is for this: no hook on the way.
    expect(playing.kit.happenings.map(({ kind }) => kind)).not.toContain('throws');
  });

  it('says why there is a rope at all: Bat is too light for the lever by him, and the one on Fox’s side is jammed', () => {
    const playing = overRoofs(castle.level, way.over);
    let [atLever, thrown] = [undefined, undefined] as [string | undefined, string | undefined];
    const tick = playing.tick.bind(playing);
    rove(Object.defineProperty(playing, 'tick', { value: (seconds: number, asked: Parameters<typeof tick>[1]) => {
      tick(seconds, asked);
      if (playing.stage === 'strings') atLever ??= playing.says.now;
      if (playing.kit.doing === 'throws across') thrown ??= playing.says.task;
    } }));
    expect(atLever).toBe('Bat’s too light for the lever. So he brought a rope.');
    expect(thrown).toBe('Over it goes.');
    const { laid } = plan.beats[plan.rope!.for].game!;
    expect(taskFor((laid as Course).stretches[0])).toBe('By the rope, to the far lever. This one’s jammed.');
  });
});
