// The guards of the houses: their files, what they do as their bodies go, and their arms on the castle's cloths.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { readAddress, writeAddress } from '../src/castle/address';
import { SCRUFF_AT } from '../src/crew/storybook/together';
import { newStance, readModel, sampleClip, type Model } from '../src/crew/storybook/readModel';
import type { GuardBody } from '../src/guards/guards';
import { createGaoler, GAOLER_TAKES, loudnessOf } from '../src/guards/gaoler';
import { createGuardActing } from '../src/guards/storybook/acting';
import { heldAt, HELMETS } from '../src/guards/storybook/holds';
import { GUARD_MODELS } from '../src/guards/storybook/houses';
import { createHouseGuard } from '../src/guards/storybook/view';
import { HOUSE_NAMES, houseOf, nameHouse, namedHouses, takeHouses } from '../src/houses';
import { housesOf } from '../src/materials/flags';
import { HANGING_BAR, hangingBar } from '../src/props/hangingBar';
import { readRecipe } from '../src/recipe/recipe';
import { metres } from '../src/scale';

const HOUSES = Object.keys(GUARD_MODELS) as (keyof typeof GUARD_MODELS)[];
const files = Object.fromEntries(HOUSES.map((house) => [house, readFileSync(`src/guards/storybook/${house}.glb`)]));
const read = (house: string): Model => { const file = files[house]; return readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer); };
const models = Object.fromEntries(HOUSES.map((house) => [house, read(house)]));

const STILL: GuardBody = { x: 0, y: 0, z: 0, yaw: 0, state: 'patrolling', awareness: 0, stride: 0, speed: 0, down: 0, hasLantern: true };
const TICK = 1 / 60;
const EVERY = ['stand', 'walk', 'lead', 'run', 'turn', 'wonder', 'alarm', 'hold up', 'holding', 'fall', 'asleep', 'get up', 'habit begins', 'habit', 'habit ends', 'drinks',
  'seated asleep', 'seated', 'stirs', 'snorts', 'nods off', 'slumps', 'rises'];

/** The lowest of him, in metres, of the corners that go mostly with none of some bones. */
function lowest(guard: ReturnType<typeof createHouseGuard>, model: Model, without: readonly string[]): number {
  const mesh = guard.object.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
  const left = new Set(without.map((name) => model.bones.findIndex((bone) => bone.name === name)));
  const index = mesh.geometry.getAttribute('skinIndex');
  const at = new THREE.Vector3();
  let low = Infinity;
  for (let i = 0; i < index.count; i++) {
    if (left.has(index.getX(i))) continue;
    mesh.getVertexPosition(i, at);
    low = Math.min(low, at.applyMatrix4(mesh.matrixWorld).y);
  }
  return low / metres(1);
}

describe.each(HOUSES)('House %s', (house) => {
  const model = models[house];

  it('has a small file with every movement, whose rounds close', () => {
    expect(files[house].byteLength).toBeLessThan(245_000);
    expect(model.triangles.length / 3).toBeLessThan(4000);
    for (const name of EVERY) expect(model.clips[name], name).toBeDefined();
    const [first, last] = [newStance(model), newStance(model)];
    for (const clip of Object.values(model.clips).filter(({ loops }) => loops)) {
      sampleClip(model, clip, 0, first);
      sampleClip(model, clip, 1, last);
      for (let i = 0; i < first.turns.length; i += 4) {
        const same = Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + first.turns[i + k] * last.turns[i + k], 0));
        expect(same, `${clip.name} ${model.bones[i / 4].name}`).toBeGreaterThan(0.999);
      }
    }
  });

  it('keeps his feet on the floor as he stands, walks and runs, and lies on it when he is down', () => {
    const guard = createHouseGuard(model);
    const held = ['halberd', 'lantern', 'treat'];
    for (const speed of [0, 1.1, 2.9]) {
      const lows: number[] = [];
      for (let i = 0; i < 40; i++) {
        guard.show({ ...STILL, speed: metres(speed) }, 1 / 20, 1, true);
        // While one movement becomes another his feet are between the two.
        if (i > 5 && i % 3 === 0) lows.push(lowest(guard, model, [...held, 'capeL2', 'capeM2', 'capeR2']));
      }
      expect(Math.min(...lows), `${speed} m/s`).toBeGreaterThan(-0.03);
      expect(Math.max(...lows), `${speed} m/s`).toBeLessThan(0.08);
    }
    for (let i = 0; i < 60; i++) guard.show({ ...STILL, state: 'stunned', down: 1 }, 1 / 20, 1, true);
    expect(guard.acting.clip).toBe('asleep');
    expect(Math.abs(lowest(guard, model, held))).toBeLessThan(0.08);
    guard.dispose();
  });

  it('falls asleep on duty, and is up again before he goes on', () => {
    const acting = createGuardActing(model);
    const seen: string[] = [];
    const go = (seconds: number, body: Partial<GuardBody>) => {
      for (let t = 0; t < seconds; t += TICK) {
        acting.tick(TICK, { ...STILL, ...body });
        if (seen.at(-1) !== acting.clip) seen.push(acting.clip);
      }
    };
    go(1, { speed: metres(1.1) });
    go(3, { state: 'stunned', down: 1 });
    expect(acting.performance.face.asleep).toBe(1);
    go(0.3, { state: 'stunned', down: 0.5 });
    go(3, { state: 'searching', speed: metres(1.8) });
    expect(seen).toEqual(['walk', 'fall', 'asleep', 'get up', 'stand', 'walk']);
  });

  it('has whoever he holds in his fist, and his helmet where a bonk is told it is', () => {
    const guard = createHouseGuard(model);
    const wrist = new THREE.Vector3();
    for (const [clip, isLeading] of [['lead', true], ['holding', false]] as const) {
      const { right, ahead, up } = heldAt(house, 'fox', isLeading);
      for (let i = 0; i < 90; i++) guard.show({ ...STILL, act: { clip } }, TICK, 1, true);
      (guard.object.getObjectByName('handR') ?? guard.object).getWorldPosition(wrist).divideScalar(metres(1));
      expect(wrist.distanceTo(new THREE.Vector3(right, up + SCRUFF_AT.fox, -ahead)), clip).toBeLessThan(0.12);
    }
    const helmet = model.bones.findIndex(({ name }) => name === 'helmet');
    const heights = Array.from({ length: model.places.length / 3 }, (_, i) => i).filter((i) => model.joints[i * 4] === helmet).map((i) => model.places[i * 3 + 1]).sort((a, b) => a - b);
    // Over its brim, and under its plume.
    expect(HELMETS[house]!).toBeGreaterThan(heights[Math.floor(heights.length * 0.4)]);
    expect(HELMETS[house]!).toBeLessThan(heights[Math.floor(heights.length * 0.95)]);
    guard.dispose();
  });

  it('drinks what is in his cup with both paws at his mouth, and drops with it beside him, wherever he stands', () => {
    for (const [x, yaw] of [[0, 0], [5, 2]]) {
      const guard = createHouseGuard(model);
      const his = { ...STILL, x, yaw };
      const cup = () => new THREE.Vector3().setFromMatrixPosition(guard.object.children.find((one) => one instanceof THREE.Mesh && one.name === 'mug')!.matrixWorld);
      const from = new THREE.Vector3();
      const go = (body: Partial<GuardBody>, seconds: number) => { for (let t = 0; t < seconds; t += TICK) guard.show({ ...his, ...body }, TICK, 1, true); };
      go({ cup: 'on his belt' }, 0.5);
      expect(cup().distanceTo(from.set(x, metres(0.7), 0))).toBeLessThan(metres(0.7));
      go({ cup: 'in his paws', act: { clip: 'drinks' } }, 1.9);
      expect(guard.acting.clip).toBe('drinks');
      expect(cup().distanceTo(guard.at('head', from))).toBeLessThan(metres(0.45));
      go({ cup: 'on the floor', state: 'stunned', down: 1 }, 2);
      expect(guard.acting.clip).toBe('asleep');
      expect(cup().y).toBeLessThan(metres(0.1));
      const far = Math.hypot(cup().x - x, cup().z);
      expect([far > metres(0.6), far < metres(1.2)]).toEqual([true, true]);
      guard.dispose();
    }
  });

  it('puts down what he holds and leaves it there, whatever he does meanwhile', () => {
    const guard = createHouseGuard(model);
    const at = new THREE.Vector3();
    const places: string[] = [];
    for (let i = 0; i < 60; i++) {
      guard.show({ ...STILL, act: { clip: 'holding' } }, TICK * 2, 1, true);
      if (i > 20) places.push(guard.at('halberd', at).toArray().map((value) => value.toFixed(3)).join());
    }
    expect(new Set(places).size).toBe(1);
    expect(guard.acting.put('lantern')).toBeUndefined();
    guard.dispose();
  });

  it('sits at the gaoler’s table on his stool, with his head on it and no lower', () => {
    const guard = createHouseGuard(model);
    const gaoler = createGaoler({ at: { x: 0, y: 0, z: 0, yaw: 0 }, soundness: 1, hasKeys: true });
    for (let i = 0; i < 20; i++) guard.show(gaoler.body, 1 / 10, 1, true);
    expect(guard.acting.clip).toBe('seated asleep');
    const head = guard.at('head', new THREE.Vector3()).divideScalar(metres(1));
    // The table's edge is 0.64 m before his place, and its top 0.74 m up.
    expect(-head.z).toBeGreaterThan(0.64);
    expect(-head.z).toBeLessThan(1.3);
    expect(head.y).toBeGreaterThan(0.74);
    expect(head.y).toBeLessThan(1.15);
    expect(lowest(guard, model, ['halberd', 'lantern', 'treat', 'tail3', 'tail4'])).toBeGreaterThan(-0.03);
    for (const [name, seconds] of Object.entries(GAOLER_TAKES)) expect(model.clips[name].seconds, name).toBeCloseTo(seconds, 3);
    guard.dispose();
  });

  it('does what a scene tells him once, and what follows of itself', () => {
    const acting = createGuardActing(model);
    const seen: string[] = [];
    for (let t = 0; t < 4; t += TICK) {
      acting.tick(TICK, { ...STILL, act: { clip: 'habit begins' } });
      if (seen.at(-1) !== acting.clip) seen.push(acting.clip);
    }
    expect(seen).toEqual(['habit begins', 'habit']);
    acting.tick(TICK, { ...STILL, act: { clip: 'hold up', at: 0.5 } });
    expect(acting.performance.layers.at(-1)!.clips[0]).toMatchObject({ clip: 'hold up', at: 0.5 });
  });
});

it('Crumb has a biscuit in his habit, and only there', () => {
  const acting = createGuardActing(models.crumb);
  acting.tick(TICK, STILL);
  expect(acting.showsTreat).toBe(false);
  for (let i = 0; i < 90; i++) acting.tick(TICK, { ...STILL, act: { clip: 'habit begins' } });
  expect([acting.clip, acting.showsTreat, acting.put('lantern') !== undefined]).toEqual(['habit', true, true]);
});

it('Dangle hangs by his feet from his bar, with his lantern on it', () => {
  const guard = createHouseGuard(models.dangle);
  for (let i = 0; i < 40; i++) guard.show({ ...STILL, act: { clip: 'habit' } }, 1 / 20, 1, true);
  const [head, lantern] = (['head', 'lantern'] as const).map((bone) => guard.at(bone, new THREE.Vector3()).divideScalar(metres(1)));
  const [bar, body] = [new THREE.Box3().setFromObject(hangingBar()), new THREE.Box3()];
  const mesh = guard.object.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
  const [index, at, feet] = [mesh.geometry.getAttribute('skinIndex'), new THREE.Vector3(), ['footL', 'footR'].map((name) => models.dangle.bones.findIndex((bone) => bone.name === name))];
  for (let i = 0; i < index.count; i++) if (feet.includes(index.getX(i))) body.expandByPoint(mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld).clone());
  // The highest of his feet is at the bar, within 4 cm; his head and all of him is under it, and in front of the wall.
  expect(Math.abs(body.max.y / metres(1) - HANGING_BAR.high)).toBeLessThan(0.04);
  expect(head.y).toBeLessThan(HANGING_BAR.high - 0.7);
  expect(Math.abs(lantern.y - HANGING_BAR.high)).toBeLessThan(0.04);
  expect(Math.abs(lantern.x)).toBeLessThan(HANGING_BAR.half);
  // Its stays are let into the wall a little.
  expect(bar.max.z / metres(1) - HANGING_BAR.out).toBeGreaterThanOrEqual(0);
  expect(bar.max.z / metres(1) - HANGING_BAR.out).toBeLessThan(0.02);
  guard.dispose();
});

describe('the gaoler', () => {
  const at = { x: 1, y: 2, z: 3, yaw: 0 };
  const wait = (one: ReturnType<typeof createGaoler>, seconds: number) => { for (let t = 0; t < seconds; t += TICK) one.tick(TICK); };

  it('sleeps through anything if he sleeps soundly, and only stirs', () => {
    const one = createGaoler({ at, soundness: 1 });
    for (let i = 0; i < 40; i++) { one.hears(1); wait(one, 0.5); expect(['asleep', 'stirring']).toContain(one.state); }
    one.knockDown();
    expect([one.state, one.body.act!.clip]).toEqual(['down', 'seated asleep']);
  });

  it('stirs first, and wakes if the noise goes on', () => {
    const one = createGaoler({ at, soundness: 0.25 });
    one.hears(0.55);
    expect([one.state, one.body.act!.clip]).toEqual(['stirring', 'stirs']);
    wait(one, GAOLER_TAKES.stirs + 0.1);
    expect(one.state).toBe('asleep');
    one.hears(0.55);
    one.hears(0.55);
    expect([one.state, one.body.act!.clip]).toEqual(['awake', 'snorts']);
    one.rise();
    expect([one.state, one.body.act!.clip]).toEqual(['up', 'rises']);
    one.reset();
    expect([one.state, one.roused]).toEqual(['asleep', 0]);
  });

  it('has a crash as loud as it is near: one in his room makes the soundest sleeper stir, and one out of reach does not', () => {
    const crash = (x: number) => ({ at: { x: at.x + x, y: at.y, z: at.z }, carries: metres(12) });
    expect(loudnessOf(crash(0), at)).toBe(1);
    expect(loudnessOf(crash(metres(6)), at)).toBeCloseTo(0.7);
    expect(loudnessOf(crash(metres(12.1)), at)).toBe(0);
    const one = createGaoler({ at, soundness: 0.25 });
    one.hears(loudnessOf(crash(metres(13)), at));
    expect(one.state).toBe('asleep');
    const sound = createGaoler({ at, soundness: 1 });
    sound.hears(loudnessOf(crash(metres(2)), at));
    expect(sound.state).toBe('stirring');
  });

  it('forgets a small noise, and nods off again when nothing follows', () => {
    const one = createGaoler({ at, soundness: 0.25 });
    for (let i = 0; i < 20; i++) { one.hears(0.2); wait(one, 2.5); expect(one.state).toBe('asleep'); }
    one.hears(1);
    expect(one.state).toBe('awake');
    wait(one, 10);
    expect([one.state, one.body.act!.clip]).toEqual(['asleep', 'nods off']);
  });

  it('has his keys until they are taken, and again when it all begins afresh', () => {
    const one = createGaoler({ at, soundness: 1, hasKeys: true });
    one.takeKeys();
    expect(one.body.hasKeys).toBe(false);
    one.reset();
    expect(one.body).toMatchObject({ ...at, hasKeys: true, isBareheaded: true });
  });
});

describe('whose castle it is', () => {
  afterEach(() => { for (const [seed] of namedHouses()) nameHouse(seed); });

  // Before #213 the guests kept their own arms, rolled from the seed. Ed, 2026-12-27: "We should stick to one livery
  // (flags, banners, etc) for each castle (that of the animal)": so they are now the house's own, in its other forms.
  it('is in the arms of its seed, and its guests carry those too', () => {
    const before = housesOf(7);
    nameHouse(7, 'crumb');
    const [own, ...guests] = housesOf(7);
    expect(own).toMatchObject({ field: [79, 168, 224], metal: [255, 255, 255], division: 'sides' });
    for (const guest of guests) expect(guest).toMatchObject({ field: [79, 168, 224], metal: [255, 255, 255] });
    expect(guests.map(({ division }) => division)).toEqual(['stripe', 'plain']);
    expect(housesOf(8)).toEqual(housesOf(8));
    nameHouse(7, 'none');
    expect(housesOf(7)).toEqual(before);
  });

  it('is told to another thread, and only what there is', () => {
    nameHouse(3, 'drool');
    nameHouse(4, 'nobody' as 'none');
    const told = structuredClone(namedHouses());
    takeHouses([]);
    expect(houseOf(3)).toBeUndefined();
    takeHouses(told);
    expect([houseOf(3), houseOf(4)]).toEqual(['drool', undefined]);
  });

  it.each(HOUSE_NAMES)('gives House %s a beast that fills its shield', (house) => {
    nameHouse(1, house);
    const [{ figure }] = housesOf(1);
    let on = 0;
    for (let i = 0; i < 400; i++) if (figure((i % 20) / 10 - 0.95, Math.floor(i / 20) / 10 - 0.95)) on++;
    expect(on).toBeGreaterThan(60);
    expect(on).toBeLessThan(280);
  });

  it('is named by the recipe and the address', () => {
    expect(readRecipe({ house: 'dangle' })).toMatchObject({ ok: true, recipe: { house: 'dangle' } });
    expect(readRecipe({ house: 'fox' as 'none' }).ok).toBe(false);
    const { recipe } = readAddress('?seed=3&house=crumb');
    expect(recipe.house).toBe('crumb');
    expect(new URLSearchParams(writeAddress('?seed=3', { symmetry: 'mirror', curtainWall: 'square', house: 'crumb' }, 3)).get('house')).toBe('crumb');
    expect(new URLSearchParams(writeAddress('?seed=3&house=crumb', { symmetry: 'mirror', curtainWall: 'square' }, 3)).get('house')).toBeNull();
  });
});
