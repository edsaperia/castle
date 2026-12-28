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
import { parOfOver, shownAt, type Over } from '../src/minigames/roofs/over';
import { startKit } from '../src/minigames/roofs/kit';
import { LOOK_BACK } from '../src/minigames/roofs/lookBack';
import { KIT } from '../src/minigames/roofs/measures';
import { overRoofs } from '../src/minigames/roofs/overPage';
import { metres } from '../src/scale';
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

  it('opens with a look back from there, along his own way through the air, that ends as soon as anything is pressed', () => {
    expect(looksWrong(castle, way.over)).toEqual([]);
    const playing = overRoofs(castle.level, way.over);
    const { begins } = way.over;
    const farFrom = ({ x, z }: { x: number; z: number }) => Math.hypot(x - begins.x, z - begins.z);
    playing.tick(1 / 60, { right: 0, up: 0, press: false, isHeld: false });
    expect(farFrom(playing.camera(1 / 60))).toBeGreaterThan(metres(6));
    playing.tick(1 / 60, { right: 0, up: 0.5, press: false, isHeld: false });
    expect(farFrom(playing.camera(1 / 60))).toBeLessThan(metres(6));
  });

  it('has two names for its button on the way, one on his feet and one in the air, and says how it is done until he has flown', () => {
    const playing = overRoofs(castle.level, way.over);
    const tick = playing.tick.bind(playing);
    const names: string[] = [];
    const taught: boolean[] = [];
    rove(Object.defineProperty(playing, 'tick', { value: (seconds: number, asked: Parameters<typeof tick>[1]) => {
      tick(seconds, asked);
      if (playing.stage !== 'over') return;
      if (names.at(-1) !== playing.button) names.push(playing.button);
      expect(playing.says.left !== '').toBe(!playing.kit.happenings.some(({ kind }) => kind === 'opens his wings'));
      taught.push(playing.says.left !== '');
    } }));
    expect([...new Set(names)].sort()).toEqual(['Leap', 'Wings']);
    expect([taught[0], taught.at(-1)]).toEqual([true, false]);
  });

  it('can be begun again from the roof, by one who has come down too low', () => {
    const playing = overRoofs(castle.level, way.over);
    const { kit, over: { begins } } = playing;
    const asks = (isHeld = false, up = 1) => ({ right: 0, up, press: isHeld, isHeld });
    for (let i = 0; i < 60 * 40 && !playing.actions!.some(({ name }) => name === 'back'); i++) playing.tick(1 / 60, asks(i % 70 === 69));
    expect(playing.actions!.map(({ name }) => name)).toContain('back');
    playing.act!('back');
    expect(kit.at).toEqual({ x: begins.x, y: begins.y, z: begins.z });
    // And he is shown the place again.
    const eye = playing.camera(1 / 60);
    expect(Math.hypot(eye.x - way.over.window.x, eye.z - way.over.window.z)).toBeLessThan(metres(15));
  });
});

/** What is wrong with how his scene opens: from the place he is sent to, back through the air to his shoulder. */
function looksWrong({ level }: Pick<HeistCastle, 'level'>, over: Over): string[] {
  const playing = overRoofs(level, over);
  const idle = { right: 0, up: 0, press: false, isHeld: false };
  const own = overRoofs(level, over);
  own.tick(1 / 60, { ...idle, turnLeft: 0.0001 });
  const wrong: string[] = [];
  let last = playing.camera(1 / 60);
  const place = shownAt(over);
  const [gx, gy, gz] = [place.x - last.x, place.y - last.y, place.z - last.z];
  if (Math.hypot(gx, gz) > metres(14)) wrong.push('it begins far from the place');
  // How far the place is from the middle of the first picture, as a cosine.
  const ahead = (gx * -Math.sin(last.yaw) * Math.cos(last.pitch) + gy * Math.sin(last.pitch) + gz * -Math.cos(last.yaw) * Math.cos(last.pitch)) / Math.hypot(gx, gy, gz);
  if (ahead < 0.98) wrong.push(`the place is not in the middle of the first picture (${ahead.toFixed(2)})`);
  for (let i = 1; i <= (LOOK_BACK.takes + 0.2) * 60; i++) {
    playing.tick(1 / 60, idle);
    own.camera(1 / 60);
    const eye = playing.camera(1 / 60);
    const [dx, dy, dz] = [eye.x - last.x, eye.y - last.y, eye.z - last.z];
    const step = Math.hypot(dx, dy, dz);
    if (step > metres(1.5)) wrong.push(`it leaps ${(step * 2).toFixed(1)} m at ${(i / 60).toFixed(2)} s`);
    if (step > 1e-6 && level.cast!(last.x, last.y, last.z, dx / step, dy / step, dz / step, step)) wrong.push(`it goes through stone at ${(i / 60).toFixed(2)} s`);
    last = eye;
  }
  const behind = own.camera(1 / 60);
  if (Math.hypot(last.x - behind.x, last.y - behind.y, last.z - behind.z) > metres(0.3)) wrong.push('it does not come to behind him');
  return wrong;
}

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

  it('opens with a look back from there, along his own way through the air, that ends as soon as anything is pressed', () => {
    expect(looksWrong(castle, way.over)).toEqual([]);
    const playing = overRoofs(castle.level, way.over);
    const { begins } = way.over;
    const farFrom = ({ x, z }: { x: number; z: number }) => Math.hypot(x - begins.x, z - begins.z);
    playing.tick(1 / 60, { right: 0, up: 0, press: false, isHeld: false });
    expect(farFrom(playing.camera(1 / 60))).toBeGreaterThan(metres(6));
    playing.tick(1 / 60, { right: 0, up: 0.5, press: false, isHeld: false });
    expect(farFrom(playing.camera(1 / 60))).toBeLessThan(metres(6));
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

  it('shows where he points from the first, goes slowly by the ring, and never turns from it', () => {
    const { sill, along, rope } = way.over;
    const goal = rope.ends.map(({ at }) => at).reduce((a, b) => (Math.hypot(a.x - sill.x, a.z - sill.z) > Math.hypot(b.x - sill.x, b.z - sill.z) ? a : b));
    for (const right of [1, -1]) {
      const kit = startKit(castle.level, way.over.begins, createRopes(), true);
      kit.strings(sill, along + 0.6 * right, rope);
      let on = 0;
      for (let i = 0; i < 60 * 5; i++) {
        kit.tick(1 / 60, { right, up: 0, isHeld: false, yaw: 0 });
        expect(kit.points!.goal).toEqual(goal);
        if (kit.across) on++;
      }
      // For half a second at the least it would hold, for one who does not let go of the stick.
      expect(on / 60).toBeGreaterThan(0.5);
      const { to } = kit.points!;
      const off = Math.atan2(to.x - sill.x, to.z - sill.z) - Math.atan2(goal.x - sill.x, goal.z - sill.z);
      expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeCloseTo(KIT.sent.most, 1);
    }
  });

  it('is aimed by a swipe on the page, too', () => {
    const { either } = way.over;
    const playing = overRoofs(castle.level, { ...way.over, begins: { ...either!.sill, yaw: 0 } });
    const idle = { right: 0, up: 0, press: false, isHeld: false };
    // On his way a finger that holds may move as it likes; as he aims, one that swipes turns him and throws nothing.
    expect(playing.swipeLooks).toBe(false);
    playing.tick(1 / 60, idle);
    expect([playing.stage, playing.swipeLooks]).toEqual(['strings', true]);
    for (let i = 0; i < 30; i++) playing.tick(1 / 60, idle);
    for (let i = 0; i < 6; i++) playing.tick(1 / 60, { ...idle, press: i === 0, isHeld: true });
    playing.tick(1 / 60, { ...idle, isLook: true });
    for (let i = 0; i < 90 && !playing.kit.across; i++) playing.tick(1 / 60, { ...idle, turnLeft: -0.01 });
    expect(playing.kit.happenings.at(-1)!.kind).toBe('aims across');
    expect(playing.kit.across).toBeDefined();
  });

  it('can be strung from either half of the bridge, for its lamps burn on both', () => {
    const { either, sill, inside } = way.over;
    expect(Math.hypot(either!.sill.x - sill.x, either!.sill.z - sill.z)).toBeGreaterThan(metres(5));
    const ropes = createRopes();
    const playing = overRoofs(castle.level, { ...way.over, begins: { ...either!.sill, yaw: 0 } }, ropes);
    rove(playing);
    expect(playing.camera(1 / 60)).toEqual(either!.seat);
    expect(playing.result?.grade).toBe('well');
    expect(isSameRope(ropes.all[0], plan.rope!.strung)).toBe(true);
    // And he goes on from where the plan has him.
    expect(playing.ends).toMatchObject(inside);
    expect(playing.verdict).toBe('And over he goes. That’s our way across, for later.');
  });

  it('costs time and never the heist where he throws too short', () => {
    const ropes = createRopes();
    const playing = overRoofs(castle.level, way.over, ropes);
    const tick = playing.tick.bind(playing);
    let shorts = 0;
    let held = 0;
    rove(Object.defineProperty(playing, 'tick', { value: (seconds: number, asked: Parameters<typeof tick>[1]) => {
      // Lets go a tenth of a second after he has begun to whirl it, five times.
      const isWhirling = playing.kit.doing === 'aims across' && playing.kit.across?.reach !== undefined;
      held = isWhirling ? held + 1 : 0;
      const isLetGo = shorts < 5 && held > 6;
      if (isLetGo) shorts++;
      tick(seconds, isLetGo ? { ...asked, press: false, isHeld: false } : asked);
    } }));
    expect(shorts).toBe(5);
    expect(playing.kit.happenings.filter(({ kind }) => kind === 'too short')).toHaveLength(5);
    expect(playing.result).toMatchObject({ mistakes: 0, noises: 0 });
    expect(playing.result!.grade).not.toBe('badly');
    expect(ropes.all).toHaveLength(1);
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
    expect(atLever).toBe('Our bat’s too light for the lever. So he brought a rope.');
    expect(thrown).toBe('Over it goes.');
    const { laid } = plan.beats[plan.rope!.for].game!;
    expect(taskFor((laid as Course).stretches[0])).toBe('By the rope, to the far lever. This one’s jammed.');
  });
});
