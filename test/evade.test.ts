import { describe, expect, it } from 'vitest';
import { hearingOf, turnBetween, yawTowards } from '../src/guards/senses';
import { heardBehind } from '../src/minigames/evade/onPage';
import { isClearIn } from '../src/minigames/evade/sight';
import { startEvade } from '../src/minigames/evade/evade';
import { EVADE, tuningOf, WATCHING } from '../src/minigames/evade/measures';
import { offLine, watchIn, type Watch } from '../src/minigames/evade/place';
import { lengthOf, poseAt, type GuardRound } from '../src/minigames/evade/round';
import { besideOf, habitOf, saysNow, taskOf, wayOutOf } from '../src/minigames/evade/words';
import { ROUNDS } from '../src/minigames/frame';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';
import { playEvade, stickFor } from './helpers/playEvade';

const STILL = { right: 0, up: 0, press: false, isHeld: false };
const TICK = 1 / 60;

describe('a guard’s round', () => {
  const round: GuardRound = { posts: [{ x: 0, y: 0, z: 0, yaw: 0, stands: 4 }, { x: 5, y: 0, z: 0, yaw: Math.PI / 2, stands: 3 }], pace: 0.5 };
  it('is the same each time', () => {
    const whole = lengthOf(round);
    for (let t = 0; t < whole; t += 0.37) {
      const [{ stride: _, ...now }, { stride: __, ...then }] = [poseAt(round, t), poseAt(round, t + 3 * whole)];
      for (const key of Object.keys(now) as (keyof typeof now)[]) expect(then[key]).toBeCloseTo(now[key], 6);
    }
  });
  it('never jumps: neither where he is, nor the way he looks, nor his stride', () => {
    for (let t = 0; t < lengthOf(round) * 2; t += TICK) {
      const [a, b] = [poseAt(round, t), poseAt(round, t + TICK)];
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.51 * TICK);
      const turn = b.yaw + b.head - a.yaw - a.head;
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(0.12);
      expect(b.stride - a.stride).toBeGreaterThanOrEqual(-1e-6);
      expect(b.stride - a.stride).toBeLessThan(0.05);
    }
  });
  it('has him look to both sides while he stands', () => {
    const heads = Array.from({ length: 40 }, (_, i) => poseAt(round, i / 10).head);
    expect(Math.max(...heads)).toBeGreaterThan(0.4);
    expect(Math.min(...heads)).toBeLessThan(-0.4);
  });
});

describe('past the guards', () => {
  let castle!: HeistCastle;
  let watch!: Watch;
  let seed: number;
  firstHeistInHooks({ what: 'a scene past the guards for a first round', has: (own, at) => { const found = watchIn(own.dressed.storeys, own.level, 1, at); return found && { own, found }; } }, ({ own, found }, at) => { [castle, watch, seed] = [own, found, at]; });
  const start = () => startEvade(watch, castle.level);
  /** After the look at the way out that it opens with. */
  const begun = (own = watch) => {
    const run = startEvade(own, castle.level);
    while (run.isLooking) run.tick(TICK, STILL);
    return run;
  };
  /** Walks straight to the way out, with no thought of the guards, once `wait` seconds have gone, until something happens. */
  const walkOn = (wait: number) => {
    const run = begun();
    const { straight, exit, out } = watch;
    const way = [...straight, { ...exit, x: exit.x + out.x, z: exit.z + out.z }];
    const from = run.time + wait;
    let gone = 0;
    while (run.time < from) run.tick(TICK, STILL);
    while (!run.result && run.heldFor === undefined && run.time < from + 60) {
      const { x, z, yaw } = run.player;
      while (gone < way.length - 1 && Math.hypot(way[gone].x - x, way[gone].z - z) < 0.2) gone++;
      const [dx, dz] = [way[gone].x - x, way[gone].z - z];
      const size = Math.hypot(dx, dz) || 1;
      run.tick(TICK, { ...STILL, right: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / size, up: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / size });
    }
    return run;
  };
  /** Whoever sets off at each of ten moments of a round, and one of those who were caught. */
  const all = () => Array.from({ length: 10 }, (_, i) => walkOn((i * watch.period) / 10));
  const blunder = () => all().find((run) => run.heldFor !== undefined)!;

  it('is the same for the same castle, round and seed', () => expect(watchIn(castle.dressed.storeys, castle.level, 1, seed)).toEqual(watch));

  it('can be got past unseen by the way that was found, and then went well', () => {
    const run = playEvade(start());
    expect(run.wentRound).toBe(false);
    expect(run.result).toMatchObject({ mistakes: 0, clean: 1, lost: 0 });
    // Less the round it waits for.
    expect(run.result!.seconds - watch.period).toBeLessThan(run.par);
  });

  it('opens with a look at the way out, which a push of the stick ends, and nobody walks meanwhile', () => {
    const { glance, exit, out, room } = watch;
    const here = castle.dressed.storeys.under(glance.x, watch.start.y, glance.z);
    expect(typeof here === 'object' && here.id).toBe(room);
    // From before it, not from beside it.
    const far = Math.hypot(exit.x - glance.x, exit.z - glance.z);
    expect(((exit.x - glance.x) * out.x + (exit.z - glance.z) * out.z) / far).toBeGreaterThan(0.45);
    const [patient, hasty] = [start(), start()];
    while (patient.isLooking) patient.tick(TICK, STILL);
    while (hasty.isLooking) hasty.tick(TICK, { ...STILL, up: 1 });
    expect(patient.time).toBeCloseTo(EVADE.looksFor, 1);
    expect(hasty.time).toBeCloseTo(EVADE.looksLeast, 1);
    expect(hasty.player).toMatchObject({ x: watch.start.x, z: watch.start.z });
    // Whoever cuts it short finds the guards where they would have been, then and for the whole of a round.
    for (let t = 0; t < watch.period; t += TICK) {
      patient.tick(TICK, STILL);
      hasty.tick(TICK, STILL);
      expect(Math.hypot(hasty.guards[0].x - patient.guards[0].x, hasty.guards[0].z - patient.guards[0].z)).toBeLessThan(0.05);
    }
  });

  it('has a guard in that look, well inside the picture and in plain view, with the way out or before it', () => {
    const { glance, exit, guards, begins } = watch;
    expect(glance.hasGuard).toBe(true);
    const isTurning = glance.from !== undefined;
    const inPicture = (yaw: number, at: { x: number; z: number }) => Math.abs(turnBetween(yaw, yawTowards(glance, { ...at, y: 0 }))) < 0.8;
    expect(inPicture(glance.yaw, exit)).toBe(true);
    const seen = [0, 0.5, 1].filter((k) => !isTurning || k <= 0.5).map((k) => guards.map((guard) => poseAt(guard, begins + k * EVADE.looksFor)).some((at) => inPicture(glance.from ?? glance.yaw, at) && isClearIn(castle.level)(glance, { x: at.x, y: at.y + 0.6, z: at.z })));
    expect(seen.every(Boolean)).toBe(true);
  });

  it('is heard doing what he does louder where he is behind them, and no otherwise before them', () => {
    const step = (z: number) => ({ name: 'step on stone' as const, loud: 1, pitch: 1, at: { x: 0, y: 0, z }, near: 1, far: 11 });
    const listener = { x: 0, z: 0, yaw: 0 };
    // Facing along -z.
    expect(heardBehind(step(-3), listener)).toEqual(step(-3));
    expect(heardBehind(step(3), listener)).toEqual({ ...step(3), loud: 1.7, near: 2 });
    expect(heardBehind({ name: 'step on stone', loud: 1, pitch: 1 }, listener)).toEqual({ name: 'step on stone', loud: 1, pitch: 1 });
  });

  it('has nobody stand before the way out while it is looked at', () => {
    const { glance, exit, guards, begins } = watch;
    for (let t = 0; t <= EVADE.looksFor; t += 0.25) for (const guard of guards) expect(offLine(poseAt(guard, begins + t), glance, exit)).toBeGreaterThan(0.25);
  });

  it('has a guard who has lost sight of them go on with his round in five seconds', () => {
    const run = all().map((_, i) => walkOn((i * watch.period) / 10)).find((one) => one.happenings.some(({ kind }) => kind === 'unsure'))!;
    while (run.heldFor !== undefined) run.tick(TICK, STILL);
    // Seen again for a moment, and then hidden: put behind a wall, by being told of a noise.
    const [{ x, y, z }] = run.guards;
    run.noise({ x, y, z: z + 1 }, 9);
    const from = run.time;
    while (run.guards.some(({ state }) => state !== 'patrolling')) run.tick(TICK, STILL);
    expect(run.time - from).toBeLessThan(5);
  });

  it('says that he has seen something once he has, whether or not he heard it first', () => {
    const run = startEvade(watch, castle.level);
    while (run.isLooking) run.tick(TICK, STILL);
    const [{ x, y, z }] = run.guards;
    const said = new Set<string | undefined>();
    // Right behind the player, so that he turns their way.
    run.noise({ x: 2 * run.player.x - x, y, z: 2 * run.player.z - z }, 99);
    while (run.heldFor === undefined && run.time < 20) {
      said.add(saysNow(run));
      run.tick(TICK, { ...STILL, up: 1 });
    }
    expect([...said].filter((one) => one?.startsWith('He’s'))).toEqual(['He’s heard something. Don’t be there when he looks!', 'He’s seen something. Out of his light!']);
  });

  it('has something to wait for: whoever walks straight on once they can is seen', () => {
    // Or but for a whisker, for one of the three.
    const seen = [0, 0.7, 1.4].map((wait) => walkOn(wait).happenings.map(({ kind }) => kind));
    expect(seen.filter((kinds) => kinds.includes('unsure')).length).toBeGreaterThanOrEqual(2);
    for (const kinds of seen) expect(kinds.some((kind) => kind === 'unsure' || kind === 'nearly')).toBe(true);
  });

  it('is over once they are through the doorway, and not before', () => {
    const { exit, out } = watch;
    const run = startEvade({ ...watch, start: { ...exit, x: exit.x - out.x * 0.5, z: exit.z - out.z * 0.5 } }, castle.level);
    let last = run.player;
    while (!run.result && run.time < 20) {
      last = run.player;
      const { yaw } = last;
      run.tick(TICK, { ...STILL, right: out.x * Math.cos(yaw) - out.z * Math.sin(yaw), up: -out.x * Math.sin(yaw) - out.z * Math.cos(yaw) });
    }
    expect(run.happenings.at(-1)!.kind).toBe('past');
    expect((run.player.x - exit.x) * out.x + (run.player.z - exit.z) * out.z).toBeGreaterThan(0.1);
  });

  it('is seen by whoever walks straight through: first unsure, for a second at least, and then sure', () => {
    expect(all().filter(({ timesCaught }) => timesCaught > 0).length).toBeGreaterThanOrEqual(3);
    const run = blunder();
    expect(run.happenings.map(({ kind }) => kind).slice(-2)).toEqual(['unsure', 'caught']);
    const [unsure, caught] = run.happenings.slice(-2);
    expect(caught.at - unsure.at).toBeGreaterThan(1);
    expect(run.guards.some(({ state }) => state === 'chasing')).toBe(true);
  });

  it('holds the caught up by the scarf, puts them back where they last hid, and goes on, some seconds the worse', () => {
    const run = blunder();
    const { hide, time } = run;
    const floor = run.player.y;
    let highest = 0;
    while (run.heldFor !== undefined) {
      run.tick(TICK, { ...STILL, up: 1 });
      highest = Math.max(highest, run.player.y - floor);
    }
    expect(highest).toBeGreaterThan(0.15);
    expect(run.time - time).toBeCloseTo(EVADE.heldFor, 1);
    expect(run.took - run.time).toBeCloseTo(EVADE.caughtCosts);
    expect(run.player).toMatchObject({ x: hide.x, y: hide.y, z: hide.z });
    expect(run.guards.every(({ state }) => state === 'patrolling')).toBe(true);
    // Nothing is over: whoever is caught once can still get past.
    expect(run.result).toBeUndefined();
    const { period } = watch;
    if (hide === watch.start) {
      const late = Math.ceil(run.time / period) * period;
      while (!run.result && run.time < late + period * 3) run.tick(TICK, { ...STILL, ...stickFor({ watch, time: run.time, player: run.player }, late) });
      expect(run.happenings.at(-1)!.kind).toBe('past');
      expect(run.result).toMatchObject({ mistakes: 1, lost: EVADE.caughtCosts });
    }
  });

  it('has guards that nobody can walk through, nor see from the inside of', () => {
    // In the middle of his line, walked at from beside it, whoever he is unsure of included.
    const { posts: [p, q] } = watch.guards[0];
    const run = startEvade({ ...watch, start: { x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2 } }, castle.level);
    let nearest = Infinity;
    while (run.time < watch.period && run.heldFor === undefined) {
      const [{ x, z, yaw }, guard] = [run.player, run.guards[0]];
      const [dx, dz] = [guard.x - x, guard.z - z];
      const size = Math.hypot(dx, dz);
      run.tick(TICK, { ...STILL, right: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / size, up: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / size });
      nearest = Math.min(nearest, Math.hypot(run.guards[0].x - run.player.x, run.guards[0].z - run.player.z));
    }
    // His body and theirs, which a step of his may squeeze for a moment.
    expect(nearest).toBeGreaterThan(0.22);
    expect(nearest).toBeLessThan(0.6);
  });

  it.each([0, 1, 2, 3])('never sees anybody in a hiding place, however long they wait there: share %i of 4', (share) => {
    for (const hide of watch.hides.filter((_, i) => i % 5 === 0 && (i / 5) % 4 === share)) {
      const run = startEvade({ ...watch, start: hide }, castle.level);
      // The edge of what he sees may come by, which is *by a whisker*. Whoever is seen there is held, and the time stands still.
      const seen = () => run.happenings.filter(({ kind }) => kind !== 'nearly');
      while (run.time < watch.period + 1 && !seen().length) run.tick(TICK, STILL);
      expect(seen(), `at ${hide.x} ${hide.z}`).toEqual([]);
    }
  });

  it('lets nobody hear who runs while something louder is heard, such as the castle’s bells', () => {
    /** Behind his back, running away from him, at eight moments of his round: in how many he notices. */
    const noticed = (isUnderNoise: () => boolean) => Array.from({ length: 8 }, (_, k) => {
      const begins = watch.begins + (k * watch.period) / 8;
      const { x, y, z, yaw } = poseAt(watch.guards[0], begins + EVADE.looksFor);
      const run = startEvade({ ...watch, begins, start: { x: x + Math.sin(yaw) * 0.9, y, z: z + Math.cos(yaw) * 0.9 } }, castle.level, undefined, undefined, isUnderNoise);
      while (run.isLooking) run.tick(TICK, STILL);
      for (const until = run.time + 1.5; run.time < until && !run.result;) run.tick(TICK, { ...STILL, up: -1, fast: true });
      return run.happenings.some(({ kind }) => kind === 'unsure');
    }).filter(Boolean).length;
    const [heard, unheard] = [noticed(() => false), noticed(() => true)];
    expect(heard).toBeGreaterThanOrEqual(7);
    // He still has eyes: now and then he turns round and sees them.
    expect(unheard).toBeLessThanOrEqual(heard - 3);
  });

  it('has the guards wait while one of them is unsure, so that their rounds stay as they were learnt', () => {
    const run = blunder();
    const unsure = run.happenings.find(({ kind }) => kind === 'unsure')!;
    const lost = run.time - unsure.at + EVADE.heldFor;
    while (run.heldFor !== undefined) run.tick(TICK, STILL);
    // They are on their rounds again, the time they lost behind, all the way through one.
    for (const until = run.time + watch.period; run.time < until && !run.result;) {
      run.tick(TICK, STILL);
      const { x, z } = poseAt(watch.guards[0], watch.begins + run.time - lost);
      expect(Math.hypot(run.guards[0].x - x, run.guards[0].z - z)).toBeLessThan(0.1);
    }
    expect(run.result).toBeUndefined();
  });

  it('has a guard who hears something fall turn to look there, and go back to his round, and one too far off not', () => {
    // Once the look at the way out is over, for he turns to nothing till then.
    const run = begun();
    const from = run.time;
    const [{ x, y, z }] = run.guards;
    // On the far side of him: turning to one nearer them, he may well see who did it.
    const [ax, az] = [x - run.player.x, z - run.player.z].map((one) => one / Math.hypot(x - run.player.x, z - run.player.z));
    // A place in the room, 2 to 6 m from him with nothing between, as nearly straight on from them as there is one.
    const clear = isClearIn(castle.level);
    const beyond = (one: { x: number; z: number }) => ((one.x - x) * ax + (one.z - z) * az) / Math.hypot(one.x - x, one.z - z);
    const at = watch.places.filter((one) => { const far = Math.hypot(one.x - x, one.z - z); return far > 1 && far < 3 && clear({ x, y: y + 0.8, z }, { ...one, y: one.y + 0.3 }); }).reduce((best, one) => (beyond(one) > beyond(best) ? one : best));
    run.noise(at, 1);
    expect(run.guards[0].state).toBe('patrolling');
    run.noise(at, 5);
    /** How nearly he looks at it, 1 being right at it: once he has had the time to turn right round. */
    let [nearest, atThem] = [-1, -1];
    while (run.time < from + 2) {
      run.tick(TICK, STILL);
      const [he] = run.guards;
      const nearly = (to: { x: number; z: number }) => Math.cos(he.yaw + he.head! - Math.atan2(he.x - to.x, he.z - to.z));
      nearest = Math.max(nearest, nearly(at));
      atThem = nearly(run.player);
    }
    expect(run.guards[0].state).toBe('searching');
    // Nobody has been seen: to be out of his light is not the point.
    expect(saysNow(run)).toBe('He’s heard something. Don’t be there when he looks!');
    // Unless he sees them as he turns, and looks there.
    expect(Math.max(nearest, atThem)).toBeGreaterThan(0.95);
    while (run.time < from + 7) run.tick(TICK, STILL);
    expect(run.guards[0].state).toBe('patrolling');
    // Nobody is caught for a noise.
    expect(run.timesCaught).toBe(0);
  });

  it('ends as another way round for whoever goes off somewhere else', () => {
    const run = begun({ ...watch, places: [{ x: 500, y: watch.start.y, z: 0 }] });
    run.tick(TICK, STILL);
    expect(run.wentRound).toBe(true);
    expect(run.result!.mistakes).toBe(0);
  });

  it('goes on from where the player walks in, but not from the other end of the castle', () => {
    const { start: at } = watch;
    const near = { x: at.x + 0.3, y: at.y, z: at.z };
    const [one, other] = [start(), start()];
    one.joins(near);
    expect(one.player).toMatchObject(near);
    other.joins({ ...near, x: at.x + 30 });
    expect(other.player).toMatchObject({ x: at.x, z: at.z });
  });

  it('says where to, and never when', () => {
    expect(taskOf(watch, 'the kitchen', 'on your left')).toBe('Past the guard, unseen, and out by the doorway on your left, to the kitchen.');
    const { exit } = watch;
    const seen = (yaw: number) => wayOutOf(watch, { x: exit.x, z: exit.z + 4, yaw });
    expect([seen(0), seen(Math.PI), seen(-Math.PI / 2), seen(Math.PI / 2)]).toEqual(['straight ahead', 'behind you', 'on your left', 'on your right']);
    expect([seen(-0.5), seen(0.5)]).toEqual(['ahead on your left', 'ahead on your right']);
    const [post] = watch.guards[0].posts;
    expect(habitOf(watch, [{ words: 'the window', x: post.x, y: -post.z }])).toBe('He always stops by the window.');
    // Two of them, and nobody could tell which.
    expect(habitOf(watch, [{ words: 'the window', x: post.x, y: -post.z }, { words: 'the window', x: post.x + 9, y: -post.z }])).toBeUndefined();
    expect(habitOf(watch, [{ words: 'the window', x: post.x + 40, y: -post.z }])).toBeUndefined();
    // The way out by the nearest thing beside it that there is only one of.
    const beside = (words: string, off: number) => ({ words, x: watch.exit.x + off, y: -watch.exit.z });
    expect(besideOf(watch, [beside('the window', 0.4), beside('the window', 20), beside('the tapestry', 0.9), beside('the shield', 0.7)])).toBe('the shield');
    expect(besideOf(watch, [beside('the tapestry', 5)])).toBeUndefined();
    expect(taskOf(watch, 'the kitchen', 'on your left', 'the shield')).toBe('Past the guard, unseen, and out by the doorway by the shield, on your left, to the kitchen.');
    const run = blunder();
    while (run.heldFor! < 1) run.tick(TICK, STILL);
    expect(saysNow(run)).toBe('“Got you!” By the scarf, too.');
    expect(saysNow(run, undefined, { isStriking: true })).toBe('“Got you!” By the scarf, too.');
  });
});

describe('the guards’ measures, round by round', () => {
  it('are each harder than the one before', () => {
    for (const round of ROUNDS.slice(1)) {
      const [own, easier] = [WATCHING[round], WATCHING[(round - 1) as typeof round]];
      expect(own.guards).toBeGreaterThanOrEqual(easier.guards);
      expect(own.reach).toBeGreaterThanOrEqual(easier.reach);
      expect(own.notices).toBeGreaterThan(easier.notices);
      expect(own.margin).toBeLessThan(easier.margin);
    }
  });
  it('have a run heard across a room, a walk close by, and creeping hardly at all', () => {
    const at = (far: number, pace: 'creeping' | 'walking' | 'running') => hearingOf({ x: 0, y: 0, z: 0 }, { x: far, y: 0, z: 0 }, pace, () => true, tuningOf(1)) > 0;
    expect([at(3, 'running'), at(3, 'walking'), at(1, 'walking'), at(1, 'creeping'), at(0.4, 'creeping')]).toEqual([true, false, true, false, true]);
  });
});
