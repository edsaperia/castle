import { HOUSE_NAMES } from '../src/houses';
import { describe, expect, it } from 'vitest';
import { CREW } from '../src/crew/crew';
import { spectrum } from '../src/music/measure';
import { createEars, TREADS, type Moment } from '../src/sounds/ears';
import { effect, EFFECT_RATE, effectsIn, loop, LOOPS, rateOf, SURFACES, VERSIONS, type EffectName, type LoopName } from '../src/sounds/effects';
import { levelled } from '../src/sounds/levelled';
import { birdsIn, createBirds, createThunder, RAIN, windLoudness } from '../src/sounds/nature';
import { assign, closest, nearest, placed, type Listener } from '../src/sounds/places';
import { loopsFor } from '../src/sounds/world';
import { EFFECT_LEVELS, LOOP_LEVELS } from '../src/sounds/worldSizes';
import { HOURS_TRIED } from './skyHours';

const NAMES = Object.keys(VERSIONS) as EffectName[];
const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);

describe('the sounds themselves', () => {
  it.each(NAMES)('is the same each time, ends quietly, and no two versions are alike: %s', (name) => {
    const made = Array.from({ length: VERSIONS[name] }, (_, version) => effect(name, version));
    expect(effect(name, 0)).toEqual(made[0]);
    for (const own of made) {
      expect(own.every(Number.isFinite)).toBe(true);
      expect(rms(own)).toBeGreaterThan(0.001);
      expect(Math.abs(own.at(-1)!)).toBeLessThan(0.002);
      // Nothing has a level of its own that the levels below don't settle.
      expect(levelled(own, EFFECT_LEVELS[name], 'peak').reduce((most, x) => Math.max(most, Math.abs(x)), 0)).toBeCloseTo(10 ** (EFFECT_LEVELS[name] / 20), 5);
    }
    for (let k = 1; k < made.length; k++) expect(made[k]).not.toEqual(made[0]);
  });

  it('has a step that is over before the next, dull on a rug and bright on grass and gravel', () => {
    const middle = Object.fromEntries(SURFACES.map((surface) => {
      const own = effect(`step on ${surface}`, 0);
      expect(own.length / EFFECT_RATE, surface).toBeLessThan(0.25);
      // In the middle of what is measured, for the ends of that count for nothing.
      const around = new Float32Array(8192);
      around.set(own.slice(0, 4096), 3600);
      const powers = spectrum(around, 8192);
      const [sum, weighed] = powers.reduce(([a, b], power, k) => [a + power, b + power * k], [0, 0]);
      return [surface, ((weighed / sum) * EFFECT_RATE) / 8192];
    }));
    expect(middle.rug).toBeLessThan(middle.stone);
    expect(middle.wood).toBeLessThan(middle.tile);
    for (const dull of ['rug', 'wood', 'stone', 'tile']) for (const bright of ['grass', 'gravel']) expect(middle[dull] * 2, `${dull}, ${bright}`).toBeLessThan(middle[bright]);
  });

  it.each(Object.keys(LOOPS) as LoopName[])('goes round without a seam: %s', (name) => {
    const own = loop(name);
    expect(own).toHaveLength(LOOPS[name].seconds * LOOPS[name].rate);
    const steps = own.slice(1).map((x, k) => Math.abs(x - own[k])).sort();
    expect(Math.abs(own[0] - own.at(-1)!)).toBeLessThanOrEqual(steps[Math.floor(steps.length * 0.999)]);
    expect(20 * Math.log10(rms(levelled(own, LOOP_LEVELS[name], 'average')))).toBeCloseTo(LOOP_LEVELS[name], 3);
  });
});

describe('what a phone has to hold', () => {
  const megabytes = (names: readonly EffectName[]) => names.reduce((sum, name) => sum + Array.from({ length: VERSIONS[name] }, (_, k) => effect(name, k).length * 4).reduce((a, b) => a + b, 0), 0) / 1e6;

  it('is each sound in one group, but for those that machines borrow, and under 5 MB of those that every castle has', () => {
    const groups = (['always', 'minigames', 'guards', 'storm', 'clatter', 'hunt', 'machines'] as const).map(effectsIn);
    const houses = HOUSE_NAMES.flatMap((house) => effectsIn(`guards of ${house}`));
    const machinery = groups.pop()!;
    const others = [...groups.flat(), ...houses];
    const borrowed = machinery.filter((name) => others.includes(name));
    expect([...borrowed].sort()).toEqual(['armour clinks', 'armour lands', 'lid rings', 'sack lands', 'stone lands']);
    expect([...others, ...machinery.filter((name) => !borrowed.includes(name))].sort()).toEqual([...NAMES].sort());
    expect(megabytes(machinery)).toBeLessThan(2);
    const [always, minigames, guards, storm, clatter, hunt] = groups.map(megabytes);
    expect(hunt).toBeLessThan(0.5);
    expect(always).toBeLessThan(5);
    expect(minigames).toBeLessThan(3);
    expect(guards).toBeLessThan(1.5);
    expect(storm).toBeLessThan(1);
    expect(clatter).toBeLessThan(1.5);
  });

  it('is only the loops that a castle has something for', () => {
    const none = { river: [], still: [], sea: [], fountain: [] };
    const some = [{ x: 0, y: 0, z: 0 }];
    const sky = { hour: 12, season: 'summer', weather: 'clear' } as const;
    expect(loopsFor({ sky, waters: none })).toEqual(['fire', 'torch', 'wind']);
    expect(loopsFor({ sky: { ...sky, weather: 'storm' }, waters: { ...none, still: some, fountain: some } })).toEqual(['fire', 'torch', 'wind', 'rain', 'lapping', 'fountain']);
    expect(loopsFor({ sky, waters: none, stones: [{ x: 0, y: 0, z: 0, room: 'mill' }] })).toEqual(['fire', 'torch', 'wind', 'millstones']);
    for (const name of loopsFor({ sky: { ...sky, weather: 'rain' }, waters: { river: some, still: some, sea: some, fountain: some } })) expect(LOOPS).toHaveProperty(name);
  });

  it('is nothing at a lower rate that has something higher in it', () => {
    for (const name of NAMES.filter((one) => rateOf(one) < EFFECT_RATE)) {
      // As made at the full rate, next to nothing of it is above what the lower one holds.
      const powers = spectrum(effect(name, 0, EFFECT_RATE), 65536);
      const top = Math.floor((rateOf(name) / 2 / EFFECT_RATE) * 65536);
      const sum = (from: number, to?: number) => powers.slice(from, to).reduce((a, b) => a + b, 0);
      expect(sum(top) / sum(0), name).toBeLessThan(0.02);
    }
  });
});

describe('water and weather', () => {
  /** The middle of what it is made of, in Hz. */
  const middle = (name: LoopName) => {
    const powers = spectrum(loop(name), 65536);
    const [sum, weighed] = powers.reduce(([a, b], power, k) => [a + power, b + power * k], [0, 0]);
    return ((weighed / sum) * LOOPS[name].rate) / 65536;
  };
  /** How much louder its loudest tenth of a second is than its quietest, in decibels. */
  const swings = (name: LoopName) => {
    const [own, block] = [loop(name), LOOPS[name].rate / 10];
    const all = Array.from({ length: Math.floor(own.length / block) }, (_, k) => rms(own.slice(k * block, (k + 1) * block))).sort((a, b) => a - b);
    return 20 * Math.log10(all[Math.floor(all.length * 0.95)] / all[Math.floor(all.length * 0.05)]);
  };

  it('is a deep river, a bright fountain and brighter rain, all steady, and a sea and a moat that come and go', () => {
    expect(middle('fountain')).toBeGreaterThan(2 * middle('river'));
    expect(middle('rain')).toBeGreaterThan(middle('fountain'));
    for (const name of ['rain', 'river', 'fountain'] as const) expect(swings(name), name).toBeLessThan(6);
    for (const name of ['sea', 'lapping'] as const) expect(swings(name), name).toBeGreaterThan(9);
  });

  it('is millstones deeper than a river, louder once in every turn', () => {
    expect(middle('millstones')).toBeLessThan(middle('river'));
    // The upper stone rides high in the first half of each of its four turns, and low in the second.
    const [own, half] = [loop('millstones'), (LOOPS.millstones.rate * 3.5) / 2];
    const [high, low] = [0, 1].map((k) => rms(Float32Array.from([0, 1, 2, 3].flatMap((turn) => [...own.slice((turn * 2 + k) * half, (turn * 2 + k + 1) * half)]))));
    expect(20 * Math.log10(high / low)).toBeGreaterThan(3);
  });

  it('is rain in the rain and harder in a storm, and none in the snow', () => {
    expect(RAIN.storm!).toBeGreaterThan(RAIN.rain!);
    expect(Object.keys(RAIN).sort()).toEqual(['rain', 'storm']);
  });

  it('thunders in a storm alone, some way in, and then every half minute or so', () => {
    const hear = (weather: 'rain' | 'storm') => {
      const next = createThunder(weather, 4);
      return Array.from({ length: 36000 }, (_, k) => ({ at: k / 60, one: next(1 / 60) })).filter(({ one }) => one);
    };
    expect(hear('rain')).toEqual([]);
    // In ten minutes, 14 to 48 s apart.
    const all = hear('storm');
    expect(all.length).toBeGreaterThan(12);
    expect(all.length).toBeLessThan(43);
    expect(all[0].at).toBeGreaterThan(4.9);
    for (let k = 1; k < all.length; k++) {
      expect(all[k].at - all[k - 1].at).toBeGreaterThan(13.9);
      expect(all[k].at - all[k - 1].at).toBeLessThan(48.1);
    }
  });

  it('is the nearest place on the water', () => {
    const spots = [[9, 0, 0], [3, 0, 1], [-4, 0, 0]].map(([x, y, z]) => ({ x, y, z }));
    expect(closest(spots, { x: 1, y: 0, z: 0 })).toBe(spots[1]);
    expect(closest([], { x: 1, y: 0, z: 0 })).toBeUndefined();
  });
});

describe('what is heard of the player', () => {
  const STILL: Moment = { seconds: 1 / 60, animal: 'fox', at: { x: 0, y: 0, z: 0 }, steps: 0, speed: 0, standing: true, crouching: false, vy: 0, surface: 'stone', doing: {} };
  /** Listens to so many pictures, each made from its number. */
  const listen = (count: number, picture: (k: number) => Partial<Moment>, seed = 1) => {
    const ears = createEars(seed);
    return Array.from({ length: count }, (_, k) => ears({ ...STILL, ...picture(k) })).flat();
  };
  const walk = (change: Partial<Moment> = {}, strides = 4) => listen(strides * 40 + 1, (k) => ({ steps: Math.floor(k / 20), speed: 0.7, at: { x: k * 0.01, y: 0, z: 0 }, ...change }));
  const steps = (heard: readonly { name: string; loud: number }[]) => heard.filter(({ name }) => name.startsWith('step on'));
  const average = (all: readonly { loud: number }[]) => all.reduce((sum, { loud }) => sum + loud, 0) / all.length;

  it('is one for each foot that comes down, and none standing still or put back', () => {
    expect(steps(walk())).toHaveLength(8);
    expect(listen(200, () => ({}))).toEqual([]);
    expect(steps(listen(80, (k) => ({ steps: Math.floor(k / 20) })))).toEqual([]);
    // A new castle counts from nothing.
    expect(steps(listen(80, (k) => ({ steps: k < 40 ? 30 : 0, speed: 0.7 })))).toEqual([]);
  });

  it('is on what the paws come down on', () => {
    for (const surface of SURFACES) expect(new Set(steps(walk({ surface })).map(({ name }) => name))).toEqual(new Set([`step on ${surface}`]));
    const claws = (surface: Moment['surface']) => walk({ surface }).some(({ name }) => name === 'claws');
    expect(SURFACES.filter(claws)).toEqual(['stone', 'tile', 'wood']);
    // Boards give now and then, and only boards.
    const creaks = (surface: Moment['surface']) => walk({ surface }, 100).filter(({ name }) => name === 'board creaks').length;
    expect(creaks('wood')).toBeGreaterThan(4);
    expect(creaks('wood')).toBeLessThan(40);
    expect(creaks('stone')).toBe(0);
  });

  it('is loud running and hardly there creeping', () => {
    const [creeping, walking, running] = [walk({ crouching: true, speed: 0.45 }), walk(), walk({ speed: 1.75 })].map((all) => average(steps(all)));
    expect(walking / creeping).toBeGreaterThan(1.8);
    expect(running / walking).toBeGreaterThan(1.8);
  });

  it('is each animal’s own', () => {
    expect(Object.keys(TREADS).sort()).toEqual(CREW.map(({ name }) => name).sort());
    const of = Object.fromEntries(CREW.map(({ name }) => [name, walk({ animal: name }, 20).filter((one) => one.name === 'step on stone')]));
    const pitch = (name: string) => of[name].reduce((sum, one) => sum + one.pitch, 0) / of[name].length;
    expect(CREW.map(({ name }) => name).sort((a, b) => pitch(a) - pitch(b))).toEqual(['dachshund', 'fox', 'bat', 'mouse']);
    expect(average(of.mouse)).toBeLessThan(average(of.fox));
  });

  /** Falls for so long, and lands. */
  const fall = (seconds: number) => listen(Math.round(seconds * 60) + 3, (k) => {
    const isDown = k === 0 || k > seconds * 60;
    return { standing: isDown, vy: isDown ? 0 : -4.9 * (k / 60) };
  });
  it('is a landing as hard as the fall, and none for a step down', () => {
    expect(fall(0.1).filter(({ name }) => name === 'landing')).toEqual([]);
    const [low, high] = [0.4, 1.2].map((seconds) => fall(seconds).filter(({ name }) => name === 'landing'));
    expect([low.length, high.length]).toEqual([1, 1]);
    expect(high[0].loud).toBeGreaterThan(low[0].loud * 1.4);
    expect(listen(4, (k) => (k > 1 ? { standing: false, vy: 1.5 } : {})).map(({ name }) => name)).toEqual(['jump']);
  });

  it('is the rope, the climb, the bow and what is carried, once each', () => {
    const names = (count: number, picture: (k: number) => Partial<Moment>) => listen(count, picture).map(({ name }) => name);
    const rope = { hold: { on: 'rope', up: [0, 1, 0], isPulled: true } } as const;
    expect(names(30, (k) => (k > 4 ? { standing: false, doing: rope } : {}))).toEqual(['hook thrown', 'hook bites']);
    expect(names(600, (k) => (k > 4 ? { standing: false, doing: rope } : {})).filter((name) => name === 'rope creaks').length).toBeGreaterThan(3);
    const wall = { hold: { on: 'wall', out: [1, 0] } } as const;
    expect(names(100, (k) => ({ standing: false, doing: wall, at: { x: 0, y: k * 0.01, z: 0 } }))).toEqual(['climbing', 'climbing', 'climbing']);
    expect(names(100, () => ({ standing: false, doing: wall }))).toEqual([]);
    expect(names(9, (k) => ({ doing: k === 4 ? { shot: true } : {} }))).toEqual(['bow looses', 'bow winds']);
    expect(names(9, (k) => ({ doing: k > 2 && k < 6 ? { isCarrying: true } : {} }))).toEqual(['taken', 'put down']);
    expect(names(9, (k) => ({ doing: k > 2 && k < 6 ? { isCarrying: true } : k === 6 ? { threw: true } : {} }))).toEqual(['taken']);
  });

  it('is nothing when the player is put somewhere else', () => {
    expect(listen(9, (k) => (k > 4 ? { at: { x: 30, y: 0, z: 0 } } : { standing: false, vy: -3, seconds: 0.2 }))).toEqual([]);
  });
});

describe('where they are', () => {
  const here: Listener = { x: 0, y: 0, z: 0, yaw: 0 };

  it('is quieter further off, and gone in the end', () => {
    const gains = [0.5, 1, 2, 4, 6.9, 7, 20].map((x) => placed(here, { x, y: 0, z: 0 }, 1, 7).gain);
    expect(gains[0]).toBe(1);
    for (let k = 2; k < gains.length - 1; k++) expect(gains[k]).toBeLessThan(gains[k - 1]);
    expect(gains[4]).toBeLessThan(0.02);
    expect(gains.slice(5)).toEqual([0, 0]);
  });

  it('is on the side it is on, whichever way the player looks', () => {
    const side = (x: number, z: number, yaw: number) => placed({ ...here, yaw }, { x, y: 0, z }, 1, 9).side;
    // Looking along -z, +x is to the right.
    expect(side(3, 0, 0)).toBeCloseTo(0.8);
    expect(side(-3, 0, 0)).toBeCloseTo(-0.8);
    expect(side(0, -3, 0)).toBeCloseTo(0);
    // Turned a quarter to the left, along -x, what was ahead is to the right.
    expect(side(0, -3, Math.PI / 2)).toBeCloseTo(0.8);
    expect(side(3, 0, Math.PI)).toBeCloseTo(-0.8);
    expect(Math.abs(side(0.1, 0, 0))).toBeLessThan(0.1);
  });

  it('is of the lamps in the room first, and one that goes on being heard keeps its place', () => {
    const lamp = (x: number, room: string) => ({ x, y: 0, z: 0, room });
    const [near, own, far, away] = [lamp(1, 'next door'), lamp(3, 'hall'), lamp(5, 'hall'), lamp(9, 'hall')];
    expect(nearest([away, far, near, own], here, 'hall', 7, 2)).toEqual([own, near]);
    expect(nearest([away, far, near, own], here, 'hall', 7, 9)).toEqual([own, near, far]);
    expect(assign([undefined, undefined], [own, near])).toEqual([own, near]);
    expect(assign([own, near], [near, far])).toEqual([far, near]);
    expect(assign([own, near], [])).toEqual([undefined, undefined]);
  });
});

describe('the wind and the birds', () => {
  it('has the owl by night and no other, birds by day, and none of them in a storm', () => {
    for (const { hour, season, isNight } of HOURS_TRIED) {
      const birds = Object.keys(birdsIn({ hour, season, weather: 'clear' }));
      expect(birds.length, `${season} at ${hour}`).toBeGreaterThan(0);
      expect(birds.every((name) => name.startsWith('owl') === isNight), `${season} at ${hour}: ${birds}`).toBe(true);
      expect(birdsIn({ hour, season, weather: 'storm' })).toEqual({});
    }
    expect(birdsIn({ hour: 12, season: 'winter', weather: 'clear' })).not.toHaveProperty('blackbird');
    expect(birdsIn({ hour: 12, season: 'spring', weather: 'rain' }).blackbird).toBeGreaterThan(birdsIn({ hour: 12, season: 'spring', weather: 'clear' }).blackbird!);
  });

  it('calls about as often as it should, from places round the player, the same for the same seed', () => {
    const sky = { hour: 12, season: 'spring', weather: 'clear' } as const;
    const hear = (seed: number) => {
      const birds = createBirds(sky, seed);
      return Array.from({ length: 6000 }, (_, k) => birds(0.1, { x: k * 0.02, y: 0, z: 0 }).map((call) => ({ ...call, from: k * 0.02 }))).flat();
    };
    const calls = hear(3);
    expect(hear(3)).toEqual(calls);
    expect(hear(4)).not.toEqual(calls);
    const often = 600 / 22 + 600 / 17 + 600 / 60;
    expect(calls.length).toBeGreaterThan(often * 0.7);
    expect(calls.length).toBeLessThan(often * 1.4);
    for (const { at, from } of calls) {
      expect(at.y).toBeGreaterThan(1);
      expect(Math.hypot(at.x - from, at.z)).toBeLessThanOrEqual(45);
    }
  });

  it('blows up on the walls more than in the court, hardly indoors, and not at all in still air', () => {
    expect(windLoudness(0.6, 6, false)).toBeGreaterThan(1.8 * windLoudness(0.6, 0, false));
    expect(windLoudness(0.6, 6, true)).toBeLessThan(0.3 * windLoudness(0.6, 6, false));
    expect(windLoudness(1, 6, false)).toBeGreaterThan(windLoudness(0.4, 6, false));
    expect(windLoudness(0, 6, false)).toBe(0);
    expect(windLoudness(1, 40, false)).toBeLessThanOrEqual(1);
  });
});
