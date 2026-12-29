// The golden glow round what there is to take (#408).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { standingPrize } from '../src/castle/crown';
import { AFTER_GLOW, createLootGlow, lootMaterial, reachOf } from '../src/castle/lootGlow';
import { LOOT } from '../src/heist/loot';
import { writeAsk } from '../src/heist/writeAsk';
import { createMaterialLibrary } from '../src/materials/library';
import { isGreatPrize, THING_SIZES, type ThingKind } from '../src/play/carry';

const KINDS = Object.keys(LOOT) as ThingKind[];
const thing = (kind: ThingKind, x: number, isTaken = false) => ({ kind, at: { x, y: 0.4, z: 0 }, isTaken });

describe('the glow of what there is to take', () => {
  it('reaches well past each thing, and any great prize’s further than any other thing’s', () => {
    for (const kind of KINDS) expect(reachOf(kind), kind).toBeGreaterThan(Math.max(THING_SIZES[kind].height / 2, THING_SIZES[kind].radius) + 0.09);
    const [great, others] = [true, false].map((isGreat) => KINDS.filter((kind) => isGreatPrize(kind) === isGreat).map(reachOf));
    expect(Math.min(...great)).toBeGreaterThan(Math.max(...others));
  });

  it('is one draw, round what is there and in sight, and goes in a moment as a thing is taken', () => {
    const glow = createLootGlow();
    const mesh = glow.object as THREE.Mesh<THREE.InstancedBufferGeometry>;
    const things = [thing('Silver ewer', 0), thing('Crown', 5), thing('Silver dog bowl', 9, true)];
    const count = (seconds: number, isSeen: (at: { x: number }) => boolean = () => true) => { glow.show(things, isSeen, seconds); return mesh.visible ? mesh.geometry.instanceCount : 0; };
    // What was taken before it was ever seen has none.
    expect(count(1)).toBe(2);
    expect(count(1.1, ({ x }) => x > 1)).toBe(1);
    things[0].isTaken = true;
    expect([count(2), count(2.4), count(3)]).toEqual([2, 2, 1]);
    // Another go: it is there again.
    things[0].isTaken = false;
    expect(count(4)).toBe(2);
    expect(count(5, () => false)).toBe(0);
    glow.dispose();
  });

  it('is drawn among what is solid, and before the things, a great prize on its stand among them: so nothing of it is ever over one', () => {
    const glow = createLootGlow();
    const mesh = glow.object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    expect(mesh.renderOrder).toBeLessThan(AFTER_GLOW);
    // What is see-through is drawn after all that is solid, whatever its order.
    expect([mesh.material.transparent, mesh.material.depthWrite, lootMaterial().transparent]).toEqual([false, false, false]);
    for (const kind of ['Jewelled bell', 'Orrery', 'Crown'] as const) {
      const stand = standingPrize(createMaterialLibrary(1), [0, 0, 0], kind);
      const parts: THREE.Mesh[] = [];
      stand.getObjectByName('Great prize')!.traverse((one) => { if (one instanceof THREE.Mesh) parts.push(one); });
      expect(parts.length).toBeGreaterThan(0);
      for (const one of parts) expect([one.renderOrder, [one.material].flat().some(({ transparent }) => transparent)], kind).toEqual([AFTER_GLOW, false]);
    }
    glow.dispose();
  });

  it('is held back close to, round what hangs before somebody, and round nothing else', () => {
    const glow = createLootGlow();
    glow.show([{ ...thing('Crown', 0), isHung: true }, thing('Crown', 5)], () => true, 1);
    const radius = (glow.object as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.getAttribute('radius');
    expect(radius.getY(0)).toBeGreaterThan(0.5);
    expect([radius.getX(0), radius.getY(1)]).toEqual([radius.getX(1), 0]);
    glow.dispose();
  });

  it('goes with a thing into the paws that take it, with no light left on the table', () => {
    const glow = createLootGlow();
    const own = thing('Ruby collar', 0);
    const { geometry } = glow.object as THREE.Mesh<THREE.InstancedBufferGeometry>;
    const [place, light] = ['place', 'own'].map((name) => geometry.getAttribute(name));
    glow.show([own], () => true, 1);
    expect([place.getX(0), place.getY(0)]).toEqual([0, expect.closeTo(0.4)]);
    expect(light.getW(0)).toBeGreaterThan(0);
    glow.show([{ ...own, held: { x: 0.3, y: 0.7, z: 0 } }], () => true, 1.1);
    expect([place.getX(0), place.getY(0)]).toEqual([expect.closeTo(0.3), expect.closeTo(0.7)]);
    expect(light.getW(0)).toBe(0);
    glow.dispose();
  });

  it('begins at the outline of a crown as it is worn, which is smaller than on its stand', () => {
    const glow = createLootGlow();
    const own = thing('Crown', 0);
    const { geometry } = glow.object as THREE.Mesh<THREE.InstancedBufferGeometry>;
    const [place, light, radius] = ['place', 'own', 'radius'].map((name) => geometry.getAttribute(name));
    const sizes = (size?: number) => { glow.show([{ ...own, held: { x: 0, y: 1, z: 0, ...(size && { size }) } }], () => true, 1); return [radius.getX(0), light.getX(0), place.getW(0)]; };
    const whole = sizes();
    expect(sizes(0.4)).toEqual(whole.map((one) => expect.closeTo(one * 0.4)));
    glow.dispose();
  });
});

it('the best bedchamber has a jewel box in some heists and a music box in others, and never both', () => {
  const asked = Array.from({ length: 200 }, (_, seed) => writeAsk(seed).stops.flatMap(({ thing: own }) => (own === 'Jewel box' || own === 'Music box' ? [own] : [])));
  for (const own of asked) expect(own.length).toBeLessThan(2);
  for (const kind of ['Jewel box', 'Music box']) expect(asked.filter(([own]) => own === kind).length, kind).toBeGreaterThan(20);
});

it('leaves each thing its own colours where no light falls on it', () => {
  const shader = { fragmentShader: '#include <emissivemap_fragment>' };
  lootMaterial().onBeforeCompile(shader as never, undefined as never);
  expect(shader.fragmentShader).toMatch(/totalEmissiveRadiance \+= diffuseColor\.rgb \* \(0\.[4-9]/);
});
