// The great spit of Mousehold's kitchen (docs/MACHINES.md, #263): as plain data, and in the castles that have it.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { distance } from '../src/architecture/plan';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { burnsByItsFlue, LOW } from '../src/castle/machines/hearthFire';
import { puffAt } from '../src/castle/machines/smoke';
import { createSnuffed } from '../src/castle/snuffed';
import { greatSpit, ringsForDinner, type SpitPlace } from '../src/castle/machines/spit';
import { spitWallsOf } from '../src/castle/machines/spitPlace';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { carriesUnder, COVER } from '../src/machines/cover';
import { createMachineEars } from '../src/machines/ears';
import { PAWS_UP, throwingLever } from '../src/heist/leverScene';
import { createLevers, knobOf, LEVER_REACH } from '../src/machines/levers';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { machineRefusals, type Part } from '../src/machines/machine';
import { outOfOrder, startMachine } from '../src/machines/run';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick as step } from '../src/player/movement';
import { teethOf } from '../src/props/machineParts';
import { metres } from '../src/scale';
import { SPIT } from '../src/spitMeasures';
import { askedMachines } from '../src/castle/drawnBridges';
import { dressedInHooks } from './helpers/castleInHooks';

const yaw = 0.7;
const hearth = { foot: { x: 3, y: 0, z: -2 }, yaw };
/** Before a wall so many units along to the right, which faces the hearth's at a right angle. */
const waiterAt = (along: number) => ({ foot: { x: 3 + Math.cos(yaw) * along, y: 0, z: -2 - Math.sin(yaw) * along }, yaw: yaw - Math.PI / 2 });
const PLACE: SpitPlace = { kitchen: 'kitchen', hall: 'hall', hearth, waiter: waiterAt(3), storey: 2 };
const machine = greatSpit(PLACE);
const named = (parts: readonly Part[], id: string) => parts.find((one) => one.id === id)!;
const apart = ({ at: a }: Part, { at: b }: Part) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const going = (run: ReturnType<typeof startMachine>) => run.machine.parts.filter(({ id }) => run.stateOf(id) === 'going').map(({ id }) => id);

describe.each([['to the right', 3], ['to the left', -3]])('the great spit, its waiter %s', (_, along) => {
  const own = greatSpit({ ...PLACE, waiter: waiterAt(along) });

  it('is a machine that nothing is wrong with', () => { expect(machineRefusals(own)).toEqual([]); });

  it.each([['fan', 'small cog'], ['small cog', 'great cog']])('has teeth that meet, and that go by tooth for tooth the other way: %s, %s', (one, other) => {
    const [a, b] = [named(own.parts, one), named(own.parts, other)];
    expect(apart(a, b)).toBeCloseTo(a.size + b.size, 6);
    expect(a.rate * teethOf(a.size)).toBeCloseTo(-b.rate * teethOf(b.size), 6);
  });

  it('has its wheels on the hearth’s wall, between the piers and under the beams, the last on the waiter’s side', () => {
    const from = ({ at }: Part) => [at.x - hearth.foot.x, at.z - hearth.foot.z] as const;
    const out = (one: Part) => { const [x, z] = from(one); return x * Math.sin(yaw) + z * Math.cos(yaw); };
    const across = (one: Part) => { const [x, z] = from(one); return x * Math.cos(yaw) - z * Math.sin(yaw); };
    for (const id of ['fan', 'small cog', 'great cog', 'spit wheel']) {
      const one = named(own.parts, id);
      expect(out(one), id).toBeCloseTo(metres(SPIT.front), 6);
      expect(Math.abs(across(one)) + one.size, id).toBeLessThan(metres(SPIT.wide) / 2);
      expect(one.at.y + one.size, id).toBeLessThan(metres(3.4));
    }
    expect(Math.sign(across(named(own.parts, 'great cog')))).toBe(Math.sign(along));
    expect(named(own.parts, 'dinner bell').at.y).toBeGreaterThan(PLACE.storey);
  });
});

describe('the great spit, going', () => {
  it('has all of it going as one finds it, with the waiter below', () => {
    const run = startMachine(machine);
    expect(going(run)).toHaveLength(machine.parts.length);
    expect([named(machine.parts, 'dinner bell').room, run.movedOf('dumb waiter'), outOfOrder([run])]).toEqual(['hall', 0, []]);
  });

  it('comes to rest, all but the fire, when the flue is shut, and begins again when it is opened', () => {
    const run = startMachine(machine);
    run.fail('flue', 'shut');
    run.tick(8);
    // The lever stays over, as it was left.
    expect([going(run), run.movedOf('lever')]).toEqual([['kitchen fire'], 1]);
    run.mend('flue');
    run.tick(8);
    expect([going(run).length, run.movedOf('lever')]).toEqual([machine.parts.length, 1]);
  });

  it('has its fire burn low while the flue is shut, and flare up once it draws, whatever is done to the candles', () => {
    const run = startMachine(greatSpit({ ...PLACE, isShut: true }));
    const snuffed = createSnuffed();
    const burns = burnsByItsFlue(run, snuffed);
    const { at: { x, z } } = named(machine.parts, 'kitchen fire');
    const share = () => snuffed.shareOf('kitchen', x, -z);
    const go = (seconds: number) => { for (let t = 0; t < seconds; t += 0.05) { run.tick(0.05); burns(0.05); } };
    go(0.1);
    // As one finds it, it has been so all along.
    expect([share(), snuffed.shareOf('hall', x, -z), snuffed.shareOf('kitchen', x + 3, -z)]).toEqual([LOW, 1, 1]);
    // At the wall's foot, where the hearth itself stands, as well.
    expect(snuffed.shareOf('kitchen', hearth.foot.x, -hearth.foot.z)).toBe(LOW);
    snuffed.clear();
    expect(share()).toBe(LOW);
    run.mend('flue');
    go(4);
    expect(share()).toBe(1);
    const { version } = snuffed;
    go(2);
    expect(snuffed.version).toBe(version);
    run.fail('flue', 'shut');
    go(1.5);
    expect(share()).toBeGreaterThan(LOW);
    expect(share()).toBeLessThan(1);
    go(4);
    expect(share()).toBe(LOW);
  });

  it('smokes under its timbers and before its breast, and thinly enough to see its wheels through', () => {
    for (let nth = 0; nth < 16; nth++) for (let share = 0; share <= 1; share += 0.05) {
      const { up, out, along, size, leans, thick } = puffAt(nth, share);
      // None of it is in the stone, or among the beams.
      expect(up + (Math.cos(leans) * size) / 2).toBeLessThan(3.6);
      expect(up).toBeGreaterThan(1.7);
      expect(out - (Math.sin(leans) * size) / 2).toBeGreaterThan(SPIT.front + 0.2);
      expect(out).toBeLessThan(4);
      expect(Math.abs(along)).toBeLessThan(2.6);
      expect(thick).toBeLessThan(0.69);
      if (share === 0) expect(thick).toBe(0);
    }
  });

  it('is found shut where that is asked, and once it is opened dinner is up in the hall within a quarter of a minute', () => {
    const run = startMachine(greatSpit({ ...PLACE, isShut: true }));
    const tend = ringsForDinner(run);
    run.tick(3);
    expect([going(run), run.movedOf('dumb waiter'), outOfOrder([run]).map(({ part: { id, room }, fault }) => [id, room, fault])]).toEqual([['kitchen fire'], 0, [['flue', 'kitchen', 'shut']]]);
    run.mend('flue');
    let seconds = 0;
    while (run.rungAgo('dinner bell') === Infinity && seconds < 60) { run.tick(0.1); tend(0.1); seconds += 0.1; }
    // Long enough to be watched, and not so long that one gives it up.
    expect(seconds).toBeGreaterThan(6);
    expect(seconds).toBeLessThan(15);
    expect(run.movedOf('waiter in the hall')).toBe(1);
  });

  it('has its fan spin, and nothing after it, while the small cog is gone', () => {
    const run = startMachine(machine);
    run.fail('small cog', 'missing');
    run.tick(8);
    expect(going(run).sort()).toEqual(['fan', 'flue', 'kitchen fire', 'lever']);
  });

  it('sends the waiter up and down again and again, the tray in the kitchen and in the hall as one, and rings once for each time it is up', () => {
    const run = startMachine(machine);
    const tend = ringsForDinner(run);
    let [rings, most, last] = [0, 0, 0];
    for (let k = 0; k < 1000; k++) {
      run.tick(0.1);
      tend(0.1);
      expect(run.movedOf('waiter in the hall')).toBe(run.movedOf('dumb waiter'));
      most = Math.max(most, Math.abs(run.movedOf('dinner bell')));
      const number = run.happenings.filter(({ kind }) => kind === 'rings').at(-1)?.number ?? 0;
      if (number !== last) { rings++; last = number; }
    }
    // Seven seconds up, five there, seven down and five below.
    expect(rings).toBe(4);
    expect(most).toBeGreaterThan(0.2);
  });

  it('goes on from where it stopped', () => {
    const run = startMachine(machine);
    run.tick(3);
    run.fail('flue', 'shut');
    run.tick(8);
    const stopped = run.movedOf('dumb waiter');
    expect(stopped).toBeGreaterThan(0.2);
    expect(stopped).toBeLessThan(1);
    run.tick(5);
    expect(run.movedOf('dumb waiter')).toBe(stopped);
    run.mend('flue');
    run.tick(6);
    expect(run.movedOf('dumb waiter')).toBeGreaterThan(stopped);
  });
});

describe('the great spit, heard', () => {
  it('clicks, creaks and is set down at each end, and its bell is heard near the hall and not all over the castle', () => {
    const run = startMachine(machine);
    const [tend, ears] = [ringsForDinner(run), createMachineEars([run])];
    const heard = Array.from({ length: 480 }, () => { run.tick(0.05); tend(0.05); return ears(); }).flat();
    const of = (name: string) => heard.filter((one) => one.name === name);
    expect(of('bell rings')).toHaveLength(1);
    expect(of('bell rings')[0].far).toBeLessThan(metres(40));
    expect(of('put down').map(({ room }) => room)).toEqual(['hall', 'kitchen']);
    expect(of('rope creaks').length).toBeGreaterThanOrEqual(6);
    expect(of('bow is ready').length).toBeGreaterThan(20);
  });

  it('hides a noise near its bell for a moment, and none further off', () => {
    const run = startMachine(machine);
    const { at } = named(machine.parts, 'dinner bell');
    const far = { ...at, x: at.x + metres(15) };
    expect(carriesUnder([run], at)).toBe(1);
    run.ring('dinner bell');
    expect([carriesUnder([run], at), carriesUnder([run], far), carriesUnder([run])]).toEqual([COVER.carries, 1, 1]);
    run.tick(3);
    expect(carriesUnder([run], at)).toBe(1);
  });
});

describe('the lever of the great spit, in a heist', () => {
  const lever = named(machine.parts, 'lever').at;
  const [away, by] = [{ x: lever.x + 4, y: 0, z: lever.z }, { x: lever.x, y: 0, z: lever.z + metres(1) }];

  it('is found with the flue shut and the waiter below, and sets it going for whoever comes up to it, once', () => {
    const [run, levers] = [startMachine(machine), createLevers()];
    // It had been going a while, with the waiter on its way down.
    run.tick(15);
    expect(levers.come([run], away, true)).toBeUndefined();
    run.tick(8);
    expect([run.faultOf('flue'), going(run), run.movedOf('dumb waiter'), run.movedOf('waiter in the hall')]).toEqual(['shut', ['kitchen fire'], 0, 0]);
    const found = levers.come([run], by, true)!;
    expect([found.run, found.lever.id, run.faultOf('flue'), run.movedOf('lever')]).toEqual([run, 'lever', 'shut', 0]);
    found.throws();
    expect([levers.come([run], by, true), run.movedOf('lever')]).toEqual([undefined, 1]);
    run.tick(14);
    expect([run.faultOf('flue'), run.movedOf('waiter in the hall')]).toEqual([undefined, 1]);
  });

  it('is not thrown from the floor above, is shut again for another go, and open where there is no heist', () => {
    const [run, levers] = [startMachine(machine), createLevers()];
    levers.come([run], away, true);
    expect(levers.come([run], { ...by, y: 2 }, true)).toBeUndefined();
    levers.come([run], by, true)!.throws();
    levers.reset();
    levers.come([run], away, true);
    expect([run.faultOf('flue'), run.movedOf('lever')]).toEqual(['shut', 0]);
    levers.open();
    expect(run.faultOf('flue')).toBeUndefined();
  });

  it('is not thrown by somebody who only goes past it, but by whoever goes right up to it', () => {
    const [run, levers] = [startMachine(machine), createLevers()];
    expect(levers.come([run], by, false)).toBeUndefined();
    expect(levers.come([run], { ...by, z: lever.z + metres(0.8) }, false)?.run).toBe(run);
  });

  it('leaves a fault of another kind as it is, and a machine without a lever alone', () => {
    const broken = startMachine({ ...machine, parts: machine.parts.map((one) => (one.id === 'flue' ? { ...one, fault: 'broken' as const } : one)) });
    const bare = startMachine({ ...machine, parts: machine.parts.filter(({ kind }) => kind !== 'lever') });
    const levers = createLevers();
    expect([levers.come([broken, bare], by, true), broken.faultOf('flue'), bare.faultOf('flue')]).toEqual([undefined, 'broken', undefined]);
  });
});

describe('throwing it', () => {
  const lever = named(machine.parts, 'lever');
  const start = { x: lever.at.x + Math.sin(lever.yaw) * metres(1.2), y: 0, z: lever.at.z + Math.cos(lever.yaw) * metres(1.2) };
  const begin = () => {
    const [run, levers] = [startMachine(machine), createLevers()];
    const found = levers.come([run], start, true)!;
    return { run, found, playing: throwingLever(found, {}, start) };
  };
  /** Goes on until `until`, with the machine going too, as on the page. */
  function goOn({ run, playing }: ReturnType<typeof begin>, until: () => boolean, each = () => {}): number {
    let time = 0;
    for (; !until() && time < 15; time += 1 / 60) { playing.tick(1 / 60, NOTHING_ASKED); run.tick(1 / 60); each(); }
    return time;
  }

  it('is seen past a doorpost beside it, though the seat behind the post has room', () => {
    const { at, yaw: out } = lever;
    // How far a place is along the wall from the lever, and out from it.
    const from = (x: number, z: number) => [(x - at.x) * Math.cos(out) - (z - at.z) * Math.sin(out), (x - at.x) * Math.sin(out) + (z - at.z) * Math.cos(out)] as const;
    /** A post so far along, that stands out 0.49 m from the wall. */
    const post = metres(0.33);
    const cast = (x: number, _y: number, z: number, dx: number, _dy: number, dz: number, far: number) => {
      const [[a, b], [c, d]] = [from(x, z), from(x + dx, z + dz)];
      const distance = (post - a) / (c - a);
      const isHit = distance > 0 && distance < far && b + (d - b) * distance < metres(0.49);
      return isHit ? { distance, nx: 0, ny: 0, nz: 0 } : undefined;
    };
    /** Whether the lever's own plate can be seen from where the picture is, past the post. */
    const seesPlate = (level: object) => {
      const eye = throwingLever(begin().found, level, start).camera(1 / 60)!;
      const [x, z] = [at.x + Math.sin(out) * metres(0.12), at.z + Math.cos(out) * metres(0.12)];
      const far = Math.hypot(eye.x - x, eye.z - z);
      return cast(x, 0, z, (eye.x - x) / far, 0, (eye.z - z) / far, far) === undefined;
    };
    expect(seesPlate({})).toBe(false);
    expect(seesPlate({ cast })).toBe(true);
  });

  it('has them hang by their paws from the knob, off the floor, until it goes over with them', () => {
    const own = begin();
    const { run, playing } = own;
    expect(playing.body).toMatchObject({ x: start.x, y: 0, z: start.z });
    let hung = 0;
    goOn(own, () => run.faultOf('flue') === undefined, () => {
      if (!playing.body.doing.play?.startsWith('rope')) return;
      hung++;
      const [{ x, y, z }, knob] = [playing.body, knobOf(lever, run.movedOf('lever'))];
      expect(Math.hypot(x - knob.x, y + PAWS_UP - knob.y, z - knob.z)).toBeLessThan(metres(0.12));
    });
    // About a second and a half of it.
    expect(hung).toBeGreaterThan(80);
    expect(run.movedOf('lever')).toBe(1);
    // The lowest of any of the crew on a rope is 0.86 m over their place: they never come down through the floor.
    expect(knobOf(lever, 1).y - PAWS_UP + metres(0.86)).toBeGreaterThan(0);
  });

  it('is over once the last wheel goes, with them on the floor before the hearth, in under seven seconds', () => {
    const own = begin();
    const took = goOn(own, () => own.playing.result !== undefined);
    expect([took < 7, own.run.machine.parts.every(({ id }) => own.run.stateOf(id) === 'going')]).toEqual([true, true]);
    const { x, y, z } = own.playing.ends;
    expect([y, Math.hypot(x - lever.at.x, z - lever.at.z) > metres(0.8)]).toEqual([0, true]);
  });

  it('is thrown all the same if it is broken off, but only once', () => {
    const { run, playing } = begin();
    playing.dispose();
    expect(run.faultOf('flue')).toBeUndefined();
    run.fail('flue', 'broken');
    playing.dispose();
    expect(run.faultOf('flue')).toBe('broken');
  });
});

it('a part that goes to and fro is refused without ends', () => {
  expect(machineRefusals({ name: 'spit', parts: [{ ...named(machine.parts, 'kitchen fire'), rests: 2 }] })).toEqual(['The kitchen fire goes to and fro, and has no ends, or goes back by itself.']);
});

describe.each([1, 4, 7, 11, 16, 17])('the kitchen of Mousehold, seed %i', (seed) => {
  it('has floor before its lever that is walked to from the nearest place on the kitchen’s ways', () => {
    const graph = buildNavGraph(castle.storeys);
    const { kitchen } = spitWallsOf(castle.storeys)!;
    const { at, yaw: faces } = named(castle.machines[0].parts, 'lever');
    const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(castle)]);
    while (!clearJoins(graph, level)(1000));
    // A step out from the hearth, on the lever's side of it.
    const goal = { x: at.x + Math.sin(faces) * metres(0.85), z: at.z + Math.cos(faces) * metres(0.85) };
    const [start] = graph.kind.flatMap((kind, id) => (kind === 'cell' && graph.room[id] === kitchen.id ? [id] : [])).sort((a, b) => Math.hypot(graph.x[a] - goal.x, -graph.y[a] - goal.z) - Math.hypot(graph.x[b] - goal.x, -graph.y[b] - goal.z));
    let player = placePlayer(graph.x[start], 0.02, -graph.y[start], 0);
    let nearest = Infinity;
    for (let k = 0; k < 600; k++) {
      player = step(level, { ...player, yaw: Math.atan2(player.x - goal.x, player.z - goal.z) }, { right: 0, forward: 1, fast: false });
      nearest = Math.min(nearest, Math.hypot(player.x - at.x, player.z - at.z));
    }
    expect(nearest).toBeLessThan(LEVER_REACH);
  });

  let castle: DressedCastle;
  dressedInHooks(settle(castleNamed('mousehold')!.recipe, seed), seed, true, (own) => { castle = own; });

  it('has the great spit on a wall of its own, with nothing else in its way', () => {
    const { kitchen, hearth: wall, hall, waiter } = spitWallsOf(castle.storeys)!;
    expect(askedMachines(castle).map(({ name }) => name)).toEqual(['spit']);
    const { models, pieces } = castle.furnishings;
    const inKitchen = pieces.filter(({ room }) => room === kitchen.id);
    const hearths = inKitchen.filter(({ model }) => models[model].kind === 'Kitchen hearth');
    expect(hearths.map(({ model }) => models[model].furniture!.design)).toEqual(['Great spit']);
    expect(distance([hearths[0].at[0], hearths[0].at[1]], wall.middle)).toBeLessThan(0.25);
    expect(castle.windows.filter((one) => one.floor === 1 && one.cell === wall.cell && one.side === wall.side)).toEqual([]);
    if (!waiter || !hall) return;
    // Neither a window nor furniture where the waiter goes up, in either room.
    expect(castle.windows.filter((one) => one.floor <= 2 && one.cell === waiter.cell && one.side === waiter.side)).toEqual([]);
    // Banners hang high over it.
    const at = [waiter.middle[0] + waiter.inwards[0] * 0.23, waiter.middle[1] + waiter.inwards[1] * 0.23] as const;
    for (const { room, at: [x, y, z] } of [...pieces, ...castle.lamps.map((lamp) => ({ room: lamp.room, at: lamp.at }))]) if (z < metres(6.6) && (room === kitchen.id || room === hall.id)) expect(distance([x, y], [...at])).toBeGreaterThan(0.3);
  });
});
