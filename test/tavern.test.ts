// The tavern (docs/TAVERN.md): its files, how the four sit, where they look, and how its lights burn.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import info from '../src/tavern/pictures/shapes.json';
import places from '../src/tavern/places.json';
import { createTavernCrew } from '../src/tavern/crew';
import { createRegards, nodding, SITTERS, type Sitter } from '../src/tavern/crewAtTable';
import { flicker } from '../src/tavern/lights';
import { readShapes } from '../src/tavern/room';

const PICTURES = 'src/tavern/pictures';
const file = readFileSync(`${PICTURES}/shapes.bin`);
const shapes = readShapes(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, info.parts, info.step);
const boxOf = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute);

describe('the pictures of the room', () => {
  it('were made from where things are now: after a change to places.json, run the scripts in art/tavern/ again', () => {
    expect([info.camera, info.lookAt].flat().map((value) => value.toFixed(3))).toEqual([places.camera, places.lookAt].flat().map((value) => value.toFixed(3)));
    expect([info.field, info.aspect]).toEqual([places.field, places.aspect]);
  });

  it('are one for each light on each layer, and small', () => {
    const files = readdirSync(PICTURES);
    expect(files.filter((name) => name.endsWith('.webp')).sort()).toEqual(['front-candle.webp', 'front-fire.webp', 'front-moon.webp', 'room-candle.webp', 'room-fire.webp', 'room-moon.webp']);
    const bytes = files.reduce((sum, name) => sum + statSync(`${PICTURES}/${name}`).size, 0);
    console.log(`the tavern's files: ${Math.round(bytes / 1000)} kB`);
    expect(bytes).toBeGreaterThan(50_000);
    expect(bytes).toBeLessThan(700_000);
  });

  it('are laid on few triangles', () => {
    const count = Object.values(shapes).reduce((sum, { index }) => sum + index!.count / 3, 0);
    console.log(`the tavern's room: ${count} triangles`);
    expect(count).toBeGreaterThan(1000);
    expect(count).toBeLessThan(20_000);
  });

  it('have the plan flat on the table, but for its curled corners, and all of its sheet drawn on', () => {
    const box = boxOf(shapes.plan);
    // The table's top is 0.74 m up; the sheet is 0.94 m by 0.66 m, turned by 7 degrees: 0.94 cos 7° + 0.66 sin 7° = 1.013 across.
    expect(box.min.y).toBeGreaterThan(0.74);
    expect(box.max.y).toBeLessThan(0.86);
    expect(box.max.x - box.min.x).toBeGreaterThan(0.96);
    expect(box.max.x - box.min.x).toBeLessThan(1.03);
    const uv = shapes.plan.getAttribute('uv');
    const across = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    expect([Math.min(...across), Math.max(...across)]).toEqual([0, 1]);
    // Its top edge is the far one, so that it reads the right way up for the viewer.
    const place = shapes.plan.getAttribute('position');
    const depth = (isTop: boolean) => Array.from({ length: uv.count }, (_, i) => i).filter((i) => uv.getY(i) === (isTop ? 1 : 0)).map((i) => place.getZ(i));
    expect(Math.max(...depth(true))).toBeLessThan(Math.min(...depth(false)));
  });
});

describe('the four at the table', () => {
  const crew = createTavernCrew({ shadow: { crewShadow: { value: null }, candleAt: { value: new THREE.Vector3(...(places.candle as [number, number, number])) } } }, 1);
  const viewer = new THREE.Vector3(0.2, 1.86, 3.95);
  const lights = { candle: 1, fire: 1, moon: 1 };
  for (let time = 0; time < 2; time += 0.1) crew.advance(time, 0.1, lights, viewer);
  crew.object.updateMatrixWorld(true);
  const figures = crew.object.children[0].children;
  const bone = (who: Sitter, name: string) => {
    let found: THREE.Object3D | undefined;
    figures[SITTERS.indexOf(who)].traverse((one) => { if (one.name === name) found = one; });
    return found!.getWorldPosition(new THREE.Vector3());
  };

  it('waits for no model file, which would change a figure after it was fitted to its seat, its light and its shadow', () => {
    const fetched = vi.fn(() => Promise.reject(new Error('nothing to fetch')));
    vi.stubGlobal('fetch', fetched);
    createTavernCrew({ shadow: { crewShadow: { value: null }, candleAt: { value: new THREE.Vector3() } } }, 1).dispose();
    vi.unstubAllGlobals();
    expect(fetched).not.toHaveBeenCalled();
  });

  it.each(['fox', 'mouse', 'dachshund'] as const)('has the %s on its seat, with both paws on the table and its feet off the ceiling and over the floor', (who) => {
    // By hand, in metres: how high each seat is.
    const seat = { fox: 0.56, mouse: 0.5, dachshund: 0.27 }[who];
    const hips = bone(who, 'hips');
    expect(hips.y).toBeGreaterThan(seat + 0.03);
    expect(hips.y).toBeLessThan(seat + 0.14);
    for (const name of ['handL', 'handR']) {
      const paw = bone(who, name);
      expect(paw.y, name).toBeGreaterThan(0.74);
      expect(paw.y, name).toBeLessThan(0.9);
      expect(Math.hypot(paw.x, paw.z), name).toBeLessThan(0.84);
    }
    for (const name of ['footL', 'footR']) expect(bone(who, name).y, name).toBeGreaterThan(0.02);
  });

  it('has the fox point at the plan: its right paw is over the sheet', () => {
    // The sheet's left edge is 0.47 m from its middle, at -0.02 m.
    const paw = bone('fox', 'handR');
    expect(paw.x).toBeGreaterThan(-0.5);
    expect(Math.abs(paw.z - 0.16)).toBeLessThan(0.33);
  });

  it('has the bat by its feet from the beam, whose foot is 2.17 m up, its toes over the edge, the right way round to see the plan from over it', () => {
    for (const name of ['footL', 'footR']) {
      expect(bone('bat', name).y).toBeGreaterThan(2.0);
      expect(bone('bat', name).y).toBeLessThan(2.26);
    }
    expect(bone('bat', 'head').y).toBeLessThan(1.65);
    // Clear of the candle's flame, at 1.075 m.
    expect(bone('bat', 'head').distanceTo(new THREE.Vector3(0.1, 1.075, -0.3))).toBeGreaterThan(0.4);
  });

  it('has nobody\'s head in another\'s', () => {
    for (const one of SITTERS) for (const other of SITTERS) if (one < other) expect(crew.headOf(one).distanceTo(crew.headOf(other)), `${one} and ${other}`).toBeGreaterThan(0.45);
  });
});

describe('what they look at', () => {
  const watch = (seed: number, speaker?: Sitter) => {
    const regards = createRegards(seed);
    if (speaker) regards.speak(speaker, 0);
    const seen: Record<Sitter, string[]> = { fox: [], mouse: [], bat: [], dachshund: [] };
    for (let time = 0; time < 120; time += 0.1) {
      regards.advance(time);
      for (const who of SITTERS) seen[who].push(regards.of(who).at);
    }
    return seen;
  };

  it('is never themselves, is the plan more than anything, and changes; the mouse\'s the most often', () => {
    const seen = watch(3);
    const changes = (who: Sitter) => seen[who].filter((at, i) => i > 0 && at !== seen[who][i - 1]).length;
    for (const who of SITTERS) {
      expect(seen[who]).not.toContain(who);
      expect(changes(who)).toBeGreaterThan(8);
      if (who !== 'mouse') expect(changes('mouse')).toBeGreaterThan(changes(who));
    }
    expect(SITTERS.flatMap((who) => seen[who]).filter((at) => at === 'plan').length).toBeGreaterThan(1200 * 4 * 0.2);
  });

  it('is mostly whoever speaks', () => {
    const seen = watch(3, 'bat');
    for (const who of ['fox', 'mouse', 'dachshund'] as const) expect(seen[who].filter((at) => at === 'bat').length, who).toBeGreaterThan(1200 * 0.4);
  });

  it('is the same for the same seed', () => expect(watch(5)).toEqual(watch(5)));
});

describe('small motions', () => {
  it('have the lights flicker about a level, and never go out', () => {
    for (const name of ['candle', 'fire', 'moon'] as const) {
      const burns = Array.from({ length: 4000 }, (_, i) => flicker(i * 0.05)[name]);
      const middle = burns.reduce((sum, value) => sum + value, 0) / burns.length;
      expect(Math.min(...burns), name).toBeGreaterThan(middle * 0.7);
      expect(Math.max(...burns), name).toBeLessThan(middle * 1.3);
      expect(Math.max(...burns) - Math.min(...burns), name).toBeGreaterThan(middle * 0.05);
    }
  });

  it('have the dachshund\'s head sink slowly and come up with a start, without a jump', () => {
    const sunk = Array.from({ length: 3100 }, (_, i) => nodding(i * 0.01));
    expect(Math.max(...sunk)).toBeGreaterThan(0.5);
    for (let i = 1; i < sunk.length; i++) expect(Math.abs(sunk[i] - sunk[i - 1])).toBeLessThan(0.05);
    expect(sunk.filter((value) => value === 0).length).toBeGreaterThan(1500);
  });
});
