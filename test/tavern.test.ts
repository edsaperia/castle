// The tavern (docs/TAVERN.md): its files, how the four sit, where they look, and how its lights burn.
import { seenUp } from '../src/tavern/tavern';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import places from '../src/tavern/places.json';
import { CASTLES } from '../src/campaign/castles';
import { animalNamed } from '../src/crew/crew';
import { createTavernCrew, type TavernCrew } from '../src/tavern/crew';
import { createRegards, faceOf, nodding, SITTERS, type Mood, type Sitter } from '../src/tavern/crewAtTable';
import { flicker } from '../src/tavern/lights';
import type { ThingKind } from '../src/play/carry';
import { createLoot } from '../src/tavern/loot';
import { readShapes } from '../src/tavern/room';
import { ANY_TABLE, homeAt, tableAt, wordsFor } from '../src/tavern/tables';
import { planTableOf } from '../src/tavern/files';
import { webpSize } from './helpers/webpSize';
import { TAVERN_NAMES } from '../src/tavern/taverns';

/** Every tavern there are pictures of, and what its files hold. */
const TAVERN_FILES = TAVERN_NAMES.map((name) => {
  const folder = `src/tavern/pictures/${name}`;
  const info = JSON.parse(readFileSync(`${folder}/shapes.json`, 'utf8')) as typeof import('../src/tavern/pictures/corner/shapes.json');
  const file = readFileSync(`${folder}/shapes.bin`);
  return { name, folder, info, shapes: readShapes(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, info.parts, info.step) };
});
const boxOf = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute);

it('has pictures of every tavern, and of no other', () => expect(readdirSync('src/tavern/pictures').sort()).toEqual([...TAVERN_NAMES].sort()));

describe.each(TAVERN_FILES)('the pictures of the $name', ({ name, folder: PICTURES, info, shapes }) => {
  it('were made from where things are now: after a change to places.json, run the scripts in art/tavern/ again', () => {
    expect([info.camera, info.lookAt].flat().map((value) => value.toFixed(3))).toEqual([places.camera, places.lookAt].flat().map((value) => value.toFixed(3)));
    expect([info.field, info.aspect]).toEqual([places.field, places.aspect]);
  });

  it('are one for each light on each layer, and small', () => {
    // The table's own two, for the plan between scenes, are checked with whose table it is.
    const files = readdirSync(PICTURES).filter((name) => !['slant.webp', 'above.webp'].includes(name));
    expect(files.filter((name) => name.endsWith('.webp')).sort()).toEqual(['front-candle.webp', 'front-fire.webp', 'front-moon.webp', 'room-candle.webp', 'room-fire.webp', 'room-moon.webp']);
    const bytes = files.reduce((sum, name) => sum + statSync(`${PICTURES}/${name}`).size, 0);
    console.log(`the ${name}'s files: ${Math.round(bytes / 1000)} kB`);
    expect(bytes).toBeGreaterThan(50_000);
    expect(bytes).toBeLessThan(560_000);
  });

  it('are laid on few triangles', () => {
    const count = Object.values(shapes).reduce((sum, { index }) => sum + index!.count / 3, 0);
    console.log(`the ${name}'s room: ${count} triangles`);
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

// The plain ones first: once a storybook file is given, everyone after has it.
describe.each(['plain', 'storybook'] as const)('the four at the table, the %s ones', (kind) => {
  let crew: TavernCrew;
  let figures: THREE.Object3D[];
  beforeAll(() => {
    if (kind === 'storybook') {
      for (const who of SITTERS) {
        const { model } = animalNamed(who);
        if (!model) continue;
        const glb = readFileSync(`src/crew/storybook/${who}.glb`);
        model.give(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer);
      }
    }
    crew = createTavernCrew({ shadow: { crewShadow: { value: null }, candleAt: { value: new THREE.Vector3(...(places.candle as [number, number, number])) } } }, 1);
    for (let time = 0; time < 2; time += 0.1) crew.advance(time, 0.1, { candle: 1, fire: 1, moon: 1 }, new THREE.Vector3(0.2, 1.86, 3.95));
    crew.object.updateMatrixWorld(true);
    figures = crew.object.children[0].children;
  });

  it('is with that fox: the storybook fox has a brush of eight bones, the plain one of three', () => {
    const tail = new Set<string>();
    figures[0].traverse(({ name }) => { if (/^tail\d$/.test(name)) tail.add(name); });
    expect(tail.size).toBe(kind === 'plain' ? 3 : 8);
  });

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

  it('has the bat astride a chair turned round, its back between him and the table, his hips on its seat and his feet on the floor', () => {
    const chair = new THREE.Box3();
    crew.object.updateMatrixWorld(true);
    chair.setFromObject(crew.object.getObjectByName('chair')!, true);
    // On the floor, as high as a chair, and clear of the table, whose edge is 0.8 m from its middle.
    expect(chair.min.y).toBeCloseTo(0, 1);
    expect(chair.max.y).toBeCloseTo(0.86, 1);
    const rail = new THREE.Vector3((chair.min.x + chair.max.x) / 2, 0, chair.max.z);
    expect(Math.hypot(rail.x, rail.z)).toBeGreaterThan(0.79);
    const hips = bone('bat', 'hips');
    expect(hips.y).toBeGreaterThan(0.45);
    expect(hips.y).toBeLessThan(0.62);
    expect(hips.x).toBeGreaterThan(chair.min.x);
    expect(hips.x).toBeLessThan(chair.max.x);
    for (const name of ['footL', 'footR']) expect(bone('bat', name).y, name).toBeLessThan(0.45);
    // His arms are on its back, if he is the storybook one.
    if (kind === 'storybook') for (const name of ['foreL', 'foreR']) expect(Math.abs(bone('bat', name).y - 0.87), name).toBeLessThan(0.12);
    expect(bone('bat', 'head').y).toBeGreaterThan(0.85);
    // Clear of the candle's flame.
    expect(bone('bat', 'head').distanceTo(new THREE.Vector3(0.1, 1.075, -0.3))).toBeGreaterThan(0.4);
  });

  it('has nobody\'s head in another\'s', () => {
    for (const one of SITTERS) for (const other of SITTERS) if (one < other) expect(crew.headOf(one).distanceTo(crew.headOf(other)), `${one} and ${other}`).toBeGreaterThan(0.45);
  });
});

describe('what they look at', () => {
  const watch = (seed: number, addressed?: Sitter, mood: Mood = 'planning') => {
    const regards = createRegards(seed);
    regards.feel(mood);
    if (addressed) regards.address(addressed, 0);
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

  it('is each other never, and mostly the bare table, when they come back with nothing', () => {
    // They begin bent over the plan, for at most 15 s; from then on.
    const seen = watch(3, undefined, 'sorry');
    for (const who of SITTERS) {
      const later = seen[who].slice(160);
      expect(later.every((at) => at === 'plan' || at === 'candle'), who).toBe(true);
      expect(later.filter((at) => at === 'plan').length, who).toBeGreaterThan(later.length * 0.4);
    }
  });

  it('is mostly whoever is spoken to, who looks back at the viewer', () => {
    expect(watch(3, 'bat').bat.every((at) => at === 'viewer')).toBe(true);
    const seen = watch(3, 'bat');
    for (const who of ['fox', 'mouse', 'dachshund'] as const) expect(seen[who].filter((at) => at === 'bat').length, who).toBeGreaterThan(1200 * 0.4);
  });

  it('is the same for the same seed', () => expect(watch(5)).toEqual(watch(5)));
});

describe('a table with empty places', () => {
  const room = () => ({ shadow: { crewShadow: { value: null }, candleAt: { value: new THREE.Vector3(...(places.candle as [number, number, number])) } } });

  it('seats only whoever is there, each on their own seat, and they never look at a place where nobody is', () => {
    for (const present of [['fox'], ['fox', 'mouse'], ['fox', 'mouse', 'bat']] as Sitter[][]) {
      const crew = createTavernCrew(room(), 1, undefined, present);
      crew.advance(0, 0.1, { candle: 1, fire: 1, moon: 1 }, new THREE.Vector3(0.2, 1.86, 3.95));
      expect(crew.object.children[0].children).toHaveLength(present.length);
      // The fox's head is left of the table, whoever else is there.
      expect(crew.headOf('fox').x).toBeLessThan(-0.3);
      crew.dispose();
      const regards = createRegards(3, present);
      const seen = new Set<string>();
      for (let time = 0; time < 240; time += 0.1) {
        regards.advance(time);
        for (const who of present) seen.add(regards.of(who).at);
      }
      for (const who of SITTERS) if (!present.includes(who)) expect(seen, `${who} is not there`).not.toContain(who);
      expect(seen).toContain('plan');
      expect(seen).toContain('viewer');
    }
  });

  it('speaks to nobody who is not there', () => {
    const regards = createRegards(3, ['fox']);
    regards.address('mouse', 0);
    expect(regards.addressed).toBeUndefined();
    regards.address('fox', 0);
    regards.advance(0.1);
    expect(regards.of('fox').at).toBe('viewer');
  });

  it('is Fox alone in the barn for Mousehold, whose freed friend sits down after a win only', () => {
    const table = tableAt('mousehold');
    expect(table).toEqual({ at: 'barn', crew: ['fox'], freed: 'mouse', outfit: 1 });
    expect(homeAt(table, true)).toEqual(['fox', 'mouse']);
    expect(homeAt(table, false)).toEqual(['fox']);
    expect(wordsFor(table)).toContain('A fox sits at a table');
  });

  it('has whoever goes to each castle of the campaign, and one more at each until all four are there', () => {
    const tables = CASTLES.map(({ id }) => tableAt(id));
    expect(tables.map(({ crew }) => crew.length)).toEqual([1, 2, 3, 4, 4, 4, 4]);
    expect(tables.map(({ freed }) => freed)).toEqual(['mouse', 'bat', 'dachshund', undefined, undefined, undefined, undefined]);
    // Whoever is freed at one castle is at the table for the next.
    tables.slice(0, 3).forEach((table, i) => expect(homeAt(table, true)).toEqual(tables[i + 1].crew));
    expect(wordsFor(tables[1])).toContain('A fox and a mouse sit round a table');
    // Each its own tavern, and clothes no worse than at the castle before.
    expect(tables.map(({ at }) => at)).toEqual(['barn', 'corner', 'shepherds', 'harbour', 'inn', 'lodge', 'hotel']);
    expect(tables.map(({ outfit }) => outfit)).toEqual([1, 2, 3, 3, 4, 4, 5]);
  });

  it('has a table of its own for the plan between two scenes only where both its pictures are made, each as large as the corner\'s', () => {
    const files = { './pictures/barn/slant.webp': 'barn aslant', './pictures/barn/above.webp': 'barn above', './pictures/inn/slant.webp': 'inn aslant' };
    expect(planTableOf('barn', files)).toEqual({ slant: 'barn aslant', above: 'barn above' });
    expect(planTableOf('inn', files)).toBeUndefined();
    expect(planTableOf('corner', files)).toBeUndefined();
    for (const { id } of CASTLES) {
      const { at } = tableAt(id);
      const own = ['slant', 'above'].map((name) => `src/tavern/pictures/${at}/${name}.webp`).filter((path) => existsSync(path));
      expect(own.length === 0 || own.length === 2, at).toBe(true);
      expect(planTableOf(at) !== undefined, at).toBe(own.length === 2);
      for (const path of own) {
        const corner = webpSize(`src/heist/scenes/pictures/${path.split('/').at(-1)}`);
        expect(webpSize(path), path).toEqual(corner);
        expect(statSync(path).size, path).toBeLessThan(100_000);
      }
    }
  });

  it('is all four in the smoky corner for any other castle, in their leathers', () => {
    for (const castle of [undefined, null, '', 'elsewhere', 'toString']) expect(tableAt(castle)).toBe(ANY_TABLE);
    expect(ANY_TABLE).toEqual({ at: 'corner', crew: ['fox', 'mouse', 'bat', 'dachshund'], outfit: 3 });
    expect(wordsFor(ANY_TABLE)).toBe('A smoky corner of a tavern at night. A fox, a mouse, a bat and a dachshund sit round a table with a castle’s plan on it, by the light of a candle.');
  });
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

describe('the face of one that has a face', () => {
  const over = (how: Mood | 'addressed') => Array.from({ length: 1200 }, (_, i) => faceOf('fox', i / 20, how));
  it('blinks for a moment only, and nothing goes past its shape', () => {
    const shut = over('planning').filter(({ blink }) => blink > 0.5).length;
    expect(shut).toBeGreaterThan(12);
    expect(shut).toBeLessThan(60);
    for (const how of ['planning', 'glad', 'sorry', 'addressed'] as const) for (const face of over(how)) for (const [name, much] of Object.entries(face)) expect(much >= 0 && much <= 1, `${name} ${much}`).toBe(true);
  });

  it('is sly over a plan, alert when spoken to, delighted with the loot, and none of those without it', () => {
    const most = (how: Mood | 'addressed') => { const { blink: _, ...rest } = faceOf('fox', 10, how); return Object.entries(rest).sort(([, a], [, b]) => b - a)[0][0]; };
    expect((['planning', 'addressed', 'glad', 'sorry'] as const).map(most)).toEqual(['sly', 'alert', 'delighted', 'afraid']);
  });
});

describe('the loot on the table', () => {
  it.each([
    [['Goblet', 'Candlestick', 'Book', 'Chess king', 'Book', 'Goblet', 'Crown']],
    [['Jewelled book', 'Jewel box', 'Jewelled hat', 'Telescope', 'Silver ewer', 'Crown']],
    [['Silver dog bowl', 'Marble king', 'Scent bottle', 'Crown']],
  ] as [ThingKind[]][])('is all on the sheet, clear of the candle, each thing apart from the others: %j', (kinds) => {
    const loot = createLoot(kinds, (look) => new THREE.MeshLambertMaterial(look));
    loot.updateMatrixWorld(true);
    expect(loot.children.length).toBe(kinds.length);
    // Each thing's middle, and how far its furthest corner is from that over the table, from the shapes themselves.
    const things = loot.children.map((one) => {
      const [middle, corner, box] = [one.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(), new THREE.Box3().setFromObject(one, true)];
      let reach = 0;
      one.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        const at = part.geometry.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          corner.fromBufferAttribute(at, i).applyMatrix4(part.matrixWorld);
          reach = Math.max(reach, Math.hypot(corner.x - middle.x, corner.z - middle.z));
        }
      });
      return { middle, reach, box };
    });
    things.forEach(({ middle, reach, box }, i) => {
      // The table is 0.74 m high, and nothing on it is a third of a metre tall. The sheet is 0.94 m by 0.66 m about (-0.02, 0.16).
      expect(box.min.y).toBeGreaterThan(0.735);
      expect(box.min.y).toBeLessThan(0.76);
      expect(box.max.y).toBeLessThan(1.08);
      expect(Math.abs(middle.x + 0.02)).toBeLessThan(0.47);
      expect(Math.abs(middle.z - 0.16)).toBeLessThan(0.33);
      expect(Math.hypot(middle.x - places.candle[0], middle.z - places.candle[2]), `${i} and the candle`).toBeGreaterThan(reach + 0.02);
      things.slice(i + 1).forEach((other, j) => expect(middle.distanceTo(other.middle), `${i} and ${i + 1 + j}`).toBeGreaterThan(reach + other.reach));
    });
  });
});

it('has the ends of the room in the picture on a phone held any way, and never takes the figures nearer than before', () => {
  // The page as it is drawn: an iPhone 13 upright in its browser, held sideways there, and from the home screen.
  const shapes = [664 / 390, 750 / 342, 844 / 390];
  const across = shapes.map((aspect) => seenUp(aspect) * aspect);
  for (const wide of across) expect(wide).toBeGreaterThan(4.55);
  expect(Math.max(...across) - Math.min(...across)).toBeLessThan(0.1);
  // On a window that is as high as it is wide, all four are still in it, 3.25 m across.
  expect(seenUp(1)).toBeCloseTo(3.25, 6);
  // And nowhere does it go over as narrow a window with a jump.
  for (let aspect = 0.5; aspect < 3; aspect += 0.01) expect(Math.abs(seenUp(aspect + 0.01) - seenUp(aspect))).toBeLessThan(0.14);
});
