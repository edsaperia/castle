import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, type Player, type Wish } from '../src/player/movement';
import { createWalk } from '../src/player/walk';
import { createAbilities } from '../src/play/abilities';
import { castIn, createQuarrels, flyBolts, loose } from '../src/play/bolts';
import { createThings, moveThings, pickUp, placeThing, putDown, thingAimedAt, throwHeld } from '../src/play/carry';
import { climbTick, grab, type Grip } from '../src/play/climb';
import { aimHook, ropeTick, throwRope, type Rope } from '../src/play/grapple';
import { capsuleTarget, createHits, type HitEvent, type Struck } from '../src/play/hits';
import { createTargets } from '../src/prototypes/hits';
import { createPrototypeMode } from '../src/prototypes/mode';
import { vec, type Vec } from '../src/play/vec';

// Expected numbers are worked out by hand, in grid units (2 m each), as in player.test.ts: gravity is 4.905 a second each
// second, a bolt leaves at 27.5 a second, the body is 0.125 in radius and 0.875 tall, and the eye 0.8 over the feet.
const TICK = 1 / 60;
const UP: Wish = { right: 0, forward: 1, fast: false };
const DOWN: Wish = { right: 0, forward: -1, fast: false };

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** A floor whose top is at 0. */
const floor = () => box(-40, -0.1, -40, 40, 0, 40);
/** A wall 3 high and 0.4 thick, whose face is at z = -5. */
const wall = () => box(-5, 0, -5.4, 5, 3, -5);

const hitsHeard = () => {
  const heard: { struck: Struck; point: Vec; hit: HitEvent }[] = [];
  const targets = createTargets();
  const hits = createHits(targets);
  hits.onHit((struck, point, hit) => heard.push({ struck, point, hit }));
  return { hits, heard, targets };
};

describe('crossbow bolts', () => {
  it('fall as they fly: shot level from 2.4525 up, a bolt lands 27.5 away a second later, and sticks', () => {
    const cast = castIn(createMeshLevel([floor()]));
    const quarrels = createQuarrels();
    const { hits, heard } = hitsHeard();
    loose(quarrels, vec(0, 2.4525, 0), vec(0, 0, -1));
    // Half a second in, it has fallen ½ × 4.905 × 0.25.
    flyBolts(quarrels, 0.5, cast, hits);
    expect(quarrels.bolts[0].at.z).toBeCloseTo(-13.75, 4);
    expect(quarrels.bolts[0].at.y).toBeCloseTo(2.4525 - 0.613125, 4);
    flyBolts(quarrels, 0.7, cast, hits);
    expect(heard).toHaveLength(1);
    expect(heard[0].struck).toBe('stone');
    expect(heard[0].point.z).toBeCloseTo(-27.5, 2);
    expect(heard[0].point.y).toBeCloseTo(0, 3);
    // Coming down at 4.905 and along at 27.5: 27.934 a second.
    expect(heard[0].hit.speed).toBeCloseTo(27.934, 2);
    expect(heard[0].hit.normal!.y).toBeCloseTo(1, 6);
    const [bolt] = quarrels.bolts;
    expect(bolt.state).toBe('stuck');
    // Stuck 0.025 in, along its flight: (0, -0.1756, -0.9845).
    expect(bolt.at.z).toBeCloseTo(-27.5 - 0.0246, 3);
    expect(bolt.at.y).toBeCloseTo(-0.0044, 3);
  });

  it('hit a wall 5 away 0.0811 below where they were aimed, after 0.1818 s', () => {
    const cast = castIn(createMeshLevel([floor(), wall()]));
    const quarrels = createQuarrels();
    const { hits, heard } = hitsHeard();
    loose(quarrels, vec(0, 1, 0), vec(0, 0, -1));
    flyBolts(quarrels, 0.18, cast, hits);
    expect(heard).toHaveLength(0);
    flyBolts(quarrels, 0.01, cast, hits);
    expect(heard).toHaveLength(1);
    expect(heard[0].point.z).toBeCloseTo(-5, 4);
    expect(heard[0].point.y).toBeCloseTo(0.918926, 4);
    expect(heard[0].hit.normal!.z).toBeCloseTo(1, 6);
    expect(heard[0].hit.speed).toBeCloseTo(27.5145, 3);
  });

  it('hit a target before the wall behind it, strike it, tell the listeners, and drop from it to lie on the floor', () => {
    const cast = castIn(createMeshLevel([floor(), wall()]));
    const quarrels = createQuarrels();
    const { hits, heard, targets } = hitsHeard();
    const struck: number[] = [];
    const remove = targets.add(capsuleTarget(() => vec(0, 0, -3), 0.15, 0.9, (_, along) => struck.push(along)));
    loose(quarrels, vec(0, 0.5, 0), vec(0, 0, -1));
    flyBolts(quarrels, 2, cast, hits);
    expect(heard.map(({ struck: what }) => what)).toEqual(['target']);
    // Struck once, in the step of flight that reached it.
    expect(struck).toHaveLength(1);
    // Its side, at z = -2.85, is reached in 0.10364 s, by when the bolt has fallen 0.02634.
    expect(heard[0].point.z).toBeCloseTo(-2.85, 4);
    expect(heard[0].point.y).toBeCloseTo(0.47366, 4);
    expect(heard[0].hit.normal).toBeUndefined();
    expect(quarrels.bolts[0].state).toBe('lying');
    expect(quarrels.bolts[0].at.y).toBeCloseTo(0, 6);
    remove();
    loose(quarrels, vec(0, 0.5, 0), vec(0, 0, -1));
    flyBolts(quarrels, 2, cast, hits);
    expect(heard.map(({ struck: what }) => what)).toEqual(['target', 'stone']);
    expect(struck).toHaveLength(1);
  });

  it('meet an upright capsule on its round top', () => {
    const target = capsuleTarget(() => vec(1, 0, -3), 0.15, 0.9);
    const down = (x: number) => ({ from: vec(x, 5, -3), way: vec(0, -1, 0) });
    expect(target.hitAlong(down(1), 10)).toBeCloseTo(4.1, 9);
    expect(target.hitAlong(down(1), 4)).toBeUndefined();
    expect(target.hitAlong(down(1.2), 10)).toBeUndefined();
  });

  it('are kept to 32 in the world, losing the oldest that is not flying', () => {
    const quarrels = createQuarrels();
    for (let i = 0; i < 40; i++) loose(quarrels, vec(0, 1, 0), vec(0, 0, -1));
    // All are flying, so the oldest go.
    expect(quarrels.bolts).toHaveLength(32);
    expect(quarrels.bolts[0].id).toBe(9);
    quarrels.bolts[5].state = 'stuck';
    loose(quarrels, vec(0, 1, 0), vec(0, 0, -1));
    expect(quarrels.bolts).toHaveLength(32);
    expect(quarrels.bolts.some(({ id }) => id === 14)).toBe(false);
    expect(quarrels.bolts[0].id).toBe(9);
  });

  it('take 1.1 s to span again, come from a quiver of 12, and can be picked up into it', () => {
    const level = createMeshLevel([floor(), wall()]);
    const abilities = createAbilities(level, createHits());
    const player = placePlayer(0, 0, -3);
    const eye = { x: 0, y: 0.8, z: -3, yaw: 0, pitch: 0 };
    abilities.fire(eye);
    abilities.fire(eye);
    expect(abilities.quarrels.bolts).toHaveLength(1);
    expect(abilities.quiver).toBe(11);
    abilities.pass(1.09, player);
    abilities.fire(eye);
    expect(abilities.quiver).toBe(11);
    abilities.pass(0.02, player);
    abilities.fire(eye);
    expect(abilities.quiver).toBe(10);
    abilities.pass(0.2, player);
    // Both are in the wall 2 away by now. Walked up to it, the eye finds them.
    expect(abilities.quarrels.bolts.map(({ state }) => state)).toEqual(['stuck', 'stuck']);
    const [first] = abilities.quarrels.bolts;
    abilities.use({ x: 0, y: first.at.y, z: -4.4, yaw: 0, pitch: 0 });
    expect(abilities.quiver).toBe(11);
    expect(abilities.quarrels.bolts).toHaveLength(1);
  });
});

describe('the grappling hook', () => {
  const eye = vec(0, 0.8, 0);
  const towards = (x: number, y: number, z: number) => {
    const size = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    return vec((x - eye.x) / size, (y - eye.y) / size, (z - eye.z) / size);
  };

  it('catches on the top of a wall when it hits the wall just below the top', () => {
    const cast = castIn(createMeshLevel([floor(), wall()]));
    const aim = aimHook(cast, eye, towards(0, 2.7, -5), 0);
    // Looked for 0.45 up and 0.1 in: the top is at 3.
    expect(aim).toEqual({ hold: { anchor: expect.objectContaining({ y: expect.closeTo(3, 4), z: expect.closeTo(-5.1, 4) }), over: 'top' } });
  });

  it('slides down a smooth wall, and holds nothing out of reach or too low', () => {
    const cast = castIn(createMeshLevel([floor(), wall()]));
    expect(aimHook(cast, eye, towards(0, 1.5, -5), 0)).toEqual({ refusal: 'Nothing to hold' });
    expect(aimHook(cast, eye, vec(0, 1, 0), 0)).toEqual({ refusal: 'Out of reach' });
    expect(aimHook(cast, eye, towards(0, 0, -2), 0)).toEqual({ refusal: 'Too low' });
    // Out of reach beyond 9 (18 m).
    const far = castIn(createMeshLevel([box(-5, 0, -20.4, 5, 3, -20)]));
    expect(aimHook(far, eye, towards(0, 2.7, -20), 0)).toEqual({ refusal: 'Out of reach' });
  });

  it('holds on anything overhead', () => {
    const cast = castIn(createMeshLevel([floor(), box(-2, 3, -2, 2, 3.2, 2)]));
    expect(aimHook(cast, eye, vec(0, 1, 0), 0)).toEqual({ hold: { anchor: expect.objectContaining({ y: expect.closeTo(3, 6) }), over: 'overhead' } });
  });

  it('pulls the player up the wall and over its top', () => {
    const level = createMeshLevel([floor(), wall()]);
    let player: Player = placePlayer(0, 0, -4);
    let rope: Rope | undefined = throwRope(player, { anchor: vec(0, 3, -5.1), over: 'top' });
    let ticks = 0;
    while (rope && ticks < 600) {
      ({ player, rope } = ropeTick(level, player, rope, STAND_STILL, TICK));
      ticks++;
    }
    expect(rope).toBeUndefined();
    // Over the edge by 0.225 from the hold, standing on the top.
    expect(player).toMatchObject({ x: expect.closeTo(0, 6), y: expect.closeTo(3, 4), z: expect.closeTo(-5.325, 4), standing: true });
    // About 2.6 of rope at 2.5 a second.
    expect(ticks / 60).toBeGreaterThan(0.9);
    expect(ticks / 60).toBeLessThan(1.6);
  });

  it('hangs from a hold overhead, climbs down the rope, and lets go once on the ground', () => {
    const level = createMeshLevel([floor(), box(-2, 3, -2, 2, 3.2, 2)]);
    let player: Player = placePlayer(0, 0, 0);
    let rope: Rope | undefined = throwRope(player, { anchor: vec(0, 3, 0), over: 'overhead' });
    for (let i = 0; i < 120; i++) ({ player, rope } = ropeTick(level, player, rope!, STAND_STILL, TICK));
    // Hands 0.35 below the hold: the chest at 2.65, so the feet at 2.
    expect(rope).toMatchObject({ phase: 'hang', length: expect.closeTo(0.35, 3) });
    expect(player.y).toBeCloseTo(2, 2);
    // A second down the rope at 0.6 a second.
    for (let i = 0; i < 60; i++) ({ player, rope } = ropeTick(level, player, rope!, DOWN, TICK));
    expect(rope!.length).toBeCloseTo(0.95, 6);
    expect(player.y).toBeCloseTo(1.4, 2);
    let ticks = 0;
    while (rope && ticks < 600) {
      ({ player, rope } = ropeTick(level, player, rope, DOWN, TICK));
      ticks++;
    }
    expect(rope).toBeUndefined();
    expect(player).toMatchObject({ y: expect.closeTo(0, 6), standing: true });
  });
});

describe('climbing', () => {
  const wallLevel = () => createMeshLevel([floor(), wall()]);

  it('takes a wall the player faces within reach, and not one behind them', () => {
    const level = wallLevel();
    expect(grab(level, placePlayer(0, 0, -4.8), 1)).toEqual({ on: 'wall', out: expect.objectContaining({ z: expect.closeTo(1, 6) }) });
    expect(grab(level, placePlayer(0, 0, -4.8, Math.PI), 1)).toBeUndefined();
    // Out of reach: the hands reach 0.3 from the middle.
    expect(grab(level, placePlayer(0, 0, -4.6), 1)).toBeUndefined();
    // Too tired.
    expect(grab(level, placePlayer(0, 0, -4.8), 0.1)).toBeUndefined();
  });

  it('climbs at 0.7 m a second, tiring by 1/14 and 1/28 a second, and steps on to the top', () => {
    const level = wallLevel();
    let player: Player = placePlayer(0, 0, -4.8);
    let grip: Grip | undefined = grab(level, player, 1)!;
    let stamina = 1;
    for (let i = 0; i < 60; i++) ({ player, grip, stamina } = climbTick(level, player, grip!, stamina, UP, TICK));
    expect(player.y).toBeCloseTo(0.35, 6);
    expect(player.z).toBeCloseTo(-4.875, 2);
    expect(stamina).toBeCloseTo(1 - 1 / 14 - 1 / 28, 6);
    let ticks = 60;
    while (grip && ticks < 1200) {
      ({ player, grip, stamina } = climbTick(level, player, grip, stamina, UP, TICK));
      ticks++;
    }
    // The hands lose the wall once they are over its top at 3, when the feet are at 2.55; the top is stepped on to 0.1875 in.
    expect(player).toMatchObject({ y: expect.closeTo(3, 6), z: expect.closeTo(-5.0625, 3), standing: true });
    expect(ticks / 60).toBeCloseTo(2.55 / 0.35, 1);
    expect(stamina).toBeGreaterThan(0);
  });

  it('lets go when the hands are worn out, after 14 s holding still', () => {
    const level = wallLevel();
    let player: Player = placePlayer(0, 0, -4.8);
    let grip: Grip | undefined = grab(level, player, 1)!;
    let stamina = 1;
    for (let i = 0; i < 13.9 * 60; i++) ({ player, grip, stamina } = climbTick(level, player, grip!, stamina, STAND_STILL, TICK));
    expect(grip).toBeDefined();
    for (let i = 0; i < 0.2 * 60 && grip; i++) ({ player, grip, stamina } = climbTick(level, player, grip, stamina, STAND_STILL, TICK));
    expect(grip).toBeUndefined();
    expect(stamina).toBe(0);
  });

  it('goes along a wall to the right, and stands again at its foot', () => {
    const level = wallLevel();
    let player: Player = placePlayer(0, 0.5, -4.8);
    let grip: Grip | undefined = grab(level, player, 1)!;
    let stamina = 1;
    for (let i = 0; i < 60; i++) ({ player, grip, stamina } = climbTick(level, player, grip!, stamina, { right: 1, forward: 0, fast: false }, TICK));
    // Facing -z, the right is +x.
    expect(player.x).toBeCloseTo(0.35, 6);
    while (grip) ({ player, grip, stamina } = climbTick(level, player, grip, stamina, DOWN, TICK));
    expect(player).toMatchObject({ y: expect.closeTo(0, 6), standing: true });
  });

  it('clings to a ceiling within reach, moves along it, and drops where it ends', () => {
    const level = createMeshLevel([floor(), box(-1, 1.1, -1, 1, 1.3, 1)]);
    let player: Player = placePlayer(0, 0, 0);
    let grip: Grip | undefined = grab(level, player, 1);
    expect(grip).toEqual({ on: 'ceiling', height: expect.closeTo(1.1, 6) });
    let stamina = 1;
    for (let i = 0; i < 60; i++) ({ player, grip, stamina } = climbTick(level, player, grip!, stamina, UP, TICK));
    // Hung with the head 0.05 below the ceiling, and 0.3 on.
    expect(player).toMatchObject({ y: expect.closeTo(0.175, 4), z: expect.closeTo(-0.3, 6), standing: false });
    expect(stamina).toBeCloseTo(1 - 1 / 7 - 1 / 28, 6);
    let ticks = 0;
    while (grip && ticks < 1200) {
      ({ player, grip, stamina } = climbTick(level, player, grip, stamina, UP, TICK));
      ticks++;
    }
    // At its edge, before the hands tire.
    expect(grip).toBeUndefined();
    expect(player.z).toBeCloseTo(-1, 1);
    expect(stamina).toBeGreaterThan(0);
  });
});

describe('carrying', () => {
  const eye = vec(0, 0.8, 0);
  const towards = (x: number, y: number, z: number) => {
    const size = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    return vec((x - eye.x) / size, (y - eye.y) / size, (z - eye.z) / size);
  };

  it('picks up what the eye is on within reach, and puts it down where the eye looks', () => {
    const cast = castIn(createMeshLevel([floor()]));
    const things = createThings();
    const goblet = placeThing(things, 'Goblet', vec(0, 0, -0.7));
    placeThing(things, 'Book', vec(0, 0, -3));
    expect(thingAimedAt(things, eye, towards(0, 0.04, -0.7))).toBe(goblet);
    // The book is 3.1 away; the hands reach 1.1.
    expect(thingAimedAt(things, eye, towards(0, 0.03, -3))).toBeUndefined();
    pickUp(things, goblet);
    expect(things.held).toBe(goblet);
    expect(putDown(things, cast, eye, towards(0, 0, -0.6), 0)).toBe('put');
    expect(goblet).toMatchObject({ state: 'resting', at: { x: expect.closeTo(0, 6), y: expect.closeTo(0, 6), z: expect.closeTo(-0.6, 6) } });
    expect(things.held).toBeUndefined();
  });

  it('drops what is put down where the eye finds no top in reach', () => {
    const cast = castIn(createMeshLevel([floor()]));
    const things = createThings();
    pickUp(things, placeThing(things, 'Candlestick', vec(0, 0, -1)));
    expect(putDown(things, cast, eye, vec(0, 0, -1), 0)).toBe('dropped');
    moveThings(things, 1, cast);
    expect(things.all[0]).toMatchObject({ state: 'resting', at: { y: expect.closeTo(0, 6), z: expect.closeTo(-0.25, 6) } });
  });

  it('throws gently: from 0.7575 up at 2.25 along and 0.75 up, it lands 1.791 away', () => {
    const cast = castIn(createMeshLevel([floor()]));
    const things = createThings();
    pickUp(things, placeThing(things, 'Goblet', vec(0, 0, -1)));
    const thrown = throwHeld(things, eye, vec(0, 0, -1), 0)!;
    expect(thrown.at.y).toBeCloseTo(0.7575, 6);
    moveThings(things, 2, cast);
    // 0.7575 + 0.75 t - 2.4525 t² = 0 at t = 0.72932: -0.15 - 2.25 t.
    expect(thrown).toMatchObject({ state: 'resting', at: { y: expect.closeTo(0, 6), z: expect.closeTo(-1.79097, 3) } });
  });

  it('bounces off a wall, losing most of its pace', () => {
    const cast = castIn(createMeshLevel([floor(), box(-5, 0, -1.4, 5, 3, -1)]));
    const things = createThings();
    pickUp(things, placeThing(things, 'Goblet', vec(0, 0, -0.5)));
    const thrown = throwHeld(things, eye, vec(0, 0, -1), 0)!;
    moveThings(things, 2, cast);
    expect(thrown.state).toBe('resting');
    expect(thrown.at.y).toBeCloseTo(0, 6);
    expect(thrown.at.z).toBeGreaterThan(-1);
    expect(thrown.at.z).toBeLessThan(-0.6);
  });

  it('throws what is held when the bow is fired, and shoots no bolt', () => {
    const abilities = createAbilities(createMeshLevel([floor()]), createHits());
    const goblet = placeThing(abilities.things, 'Goblet', vec(0, 0, -0.7));
    abilities.use({ x: 0, y: 0.8, z: 0, yaw: 0, pitch: Math.atan2(-0.76, 0.7) });
    expect(abilities.things.held).toBe(goblet);
    abilities.fire({ x: 0, y: 0.8, z: 0, yaw: 0, pitch: 0 });
    expect(abilities.things.held).toBeUndefined();
    expect(goblet.state).toBe('moving');
    expect(abilities.quarrels.bolts).toHaveLength(0);
    expect(abilities.quiver).toBe(12);
  });
});

describe('the abilities in the walk', () => {
  it('walk as before when nothing is held', () => {
    const abilities = createAbilities(createMeshLevel([floor()]), createHits());
    expect(abilities.ownTick(UP)).toBeUndefined();
  });

  it('take the place of walking in each tick when the walk is given them', () => {
    const level = createMeshLevel([floor(), wall()]);
    const abilities = createAbilities(level, createHits());
    const walk = createWalk(level, { ...placePlayer(0, 0, -4.8), standing: true });
    abilities.grab(true);
    // A picture each sixtieth of a second.
    for (let i = 0; i < 60; i++) walk.advance(TICK, UP, abilities.ownTick(UP));
    expect(abilities.grip?.on).toBe('wall');
    expect(walk.player.y).toBeCloseTo(0.35, 2);
    abilities.grab(false);
    for (let i = 0; i < 120; i++) walk.advance(TICK, STAND_STILL, abilities.ownTick(STAND_STILL));
    expect(walk.player).toMatchObject({ y: expect.closeTo(0, 6), standing: true });
  });

  it('say why the hook will not hold', () => {
    const abilities = createAbilities(createMeshLevel([floor(), wall()]), createHits());
    abilities.grapple({ x: 0, y: 0.8, z: 0, yaw: 0, pitch: Math.PI / 2 - 0.01 }, placePlayer(0, 0, 0));
    expect(abilities.sign).toEqual({ words: 'Out of reach', number: 1 });
    expect(abilities.rope).toBeUndefined();
  });
});

describe('the prototype mode', () => {
  const storeOf = (kept: Record<string, string> = {}) => ({
    kept,
    getItem: (key: string) => kept[key] ?? null,
    setItem: (key: string, value: string) => { kept[key] = value; },
  });

  it('is off unless turned on; the switch is kept on the device, and ?play turns it on for the visit', () => {
    const store = storeOf();
    expect(createPrototypeMode('', store).isOn()).toBe(false);
    expect(createPrototypeMode('?seed=3&play', store).isOn()).toBe(true);
    expect(createPrototypeMode('?seed=3', store).isOn()).toBe(false);
    const mode = createPrototypeMode('', store);
    const heard: boolean[] = [];
    mode.listen((on) => heard.push(on));
    mode.set(true);
    expect(createPrototypeMode('', store).isOn()).toBe(true);
    mode.set(false);
    expect(heard).toEqual([true, false]);
    expect(createPrototypeMode('', store).isOn()).toBe(false);
  });

  it('is off where nothing can be kept', () => {
    const refusing = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(createPrototypeMode('', refusing).isOn()).toBe(false);
    expect(createPrototypeMode('?play', refusing).isOn()).toBe(true);
  });
});
