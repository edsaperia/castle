import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { fitGreatWindow, fitLancetRow, fitRoseWindow } from '../src/fitting';
import { roomSides } from '../src/lighting/pools';
import { createWindowLights, windowOfProp } from '../src/lighting/windowLights';
import { createMaterialLibrary } from '../src/materials/library';
import { bookshelf } from '../src/props/bookshelves';
import { carpet, CARPET_RAISE } from '../src/props/carpets';
import { fireplace } from '../src/props/fires';
import { propBounds } from '../src/props/parts';
import { banquetTable, chair, highTable } from '../src/props/tables';
import { fittedRoseWindow, greatWindow, lancetRow } from '../src/props/tallWindows';
import { wallTapestry } from '../src/props/wallTapestry';
import { greatWindowPlan, lancetRowPlan, roseWindowPlan, TRACERIES, type WindowPlan } from '../src/props/windowPlans';
import { createSky } from '../src/sky/sky';
import { expectWithin } from './helpers/pace';

const library = createMaterialLibrary(5);
const sizeOf = (piece: THREE.Object3D | undefined) => propBounds(piece!).getSize(new THREE.Vector3());
const meshOf = (piece: THREE.Object3D | undefined, material: string): THREE.Mesh => {
  let found: THREE.Mesh | undefined;
  piece!.traverse((object) => { if (object instanceof THREE.Mesh && (object.material as THREE.Material).name === material) found = object; });
  return found!;
};
const flames = (piece: THREE.Object3D | undefined) => {
  let count = 0;
  piece!.traverse(({ name }) => { if (name === 'Flame') count++; });
  return count;
};

describe('fitted furnishings', () => {
  // The sizes are worked out by hand in fitting.test.ts: x across, y up, z out from the wall or along the floor.
  it.each<[string, () => THREE.Object3D | undefined, { x?: number; y?: number; z?: number }]>([
    ['Lancet row', () => lancetRow(library, { width: 1.707, height: 1.9 }, { depth: 0.1 }), { x: 1.68, y: 1.6, z: 0.1 }],
    ['Lancet row', () => lancetRow(library, { width: 6.83, height: 3.9 }), { x: 6.48, y: 3.52 }],
    ['Great window', () => greatWindow(library, { width: 1.707, height: 1.9 }, { tracery: 'Quatrefoils' }), { x: 1.24, y: 1.388467 }],
    ['Great window', () => greatWindow(library, { width: 4.4, height: 6 }, { tracery: 'Circles' }), { x: 4.24, y: 5.878268 }],
    ['Great window', () => greatWindow(library, { width: 4.4, height: 6 }, { tracery: 'Branching bars' }), { x: 4.24, y: 5.878268 }],
    ['Rose window', () => fittedRoseWindow(library, { width: 3, height: 2 }), { x: 2, y: 2 }],
    // Without the fringe, which lies past a carpet's length where there is room.
    ['Large rug', () => carpet(library, { width: 2, length: 3 }, { isFringed: false }), { x: 1.9, y: 0.012, z: 2.7 }],
    ['Runner', () => carpet(library, { width: 0.9, length: 7 }, { kind: 'Runner' }), { x: 0.6, y: 0.012, z: 7 }],
    // A bench on each side stands 0.04 off and is 0.15 wide, so 0.38 more in all. A flame's tip is the highest thing.
    ['Trestle table', () => banquetTable(library, { width: 2, length: 2.174 }), { x: 0.78, z: 1.2 }],
    ['Feasting table', () => banquetTable(library, { width: 2.174, length: 6.588 }, { kind: 'Feasting table' }), { x: 1.03, z: 5.4 }],
    ['High table', () => highTable(library, { width: 5, length: 3 }), { x: 4.8, z: 1.4 }],
    ['Bookshelf', () => bookshelf(library, { width: 2, height: 1.9 }, { depth: 0.2 }), { x: 1.8, y: 1.8, z: 0.2 }],
  ])('%s is the size its fit says', (name, make, size) => {
    const piece = make();
    expect(piece!.name).toBe(name);
    const measured = sizeOf(piece);
    for (const axis of ['x', 'y', 'z'] as const) if (size[axis] !== undefined) expect(measured[axis], axis).toBeCloseTo(size[axis], 2);
  });

  it('are nothing where not even the smallest fits', () => {
    for (const make of [lancetRow, greatWindow, fittedRoseWindow, bookshelf]) expect(make(library, { width: 0.3, height: 0.3 })).toBeUndefined();
    for (const make of [carpet, banquetTable, highTable]) expect(make(library, { width: 0.3, length: 0.3 })).toBeUndefined();
  });

  it('are the same for the same seed and size, and different for another seed', () => {
    const shapes = (seed: number) => [
      greatWindow(library, { width: 3, height: 4 }, { seed, glazing: 'Figures', tracery: 'Circles' }),
      carpet(library, { width: 3, length: 4 }, { seed, design: 'Floral' }),
      banquetTable(library, { width: 3, length: 5 }, { seed }),
      bookshelf(library, { width: 3, height: 2 }, { seed, kind: 'Leather books' }),
    ].map((piece) => {
      const numbers: number[] = [];
      piece!.traverse((object) => {
        if (object instanceof THREE.Mesh && object.name !== 'Flame') for (const key of ['position', 'uv']) numbers.push(...(object.geometry.getAttribute(key)?.array ?? []));
      });
      return numbers;
    });
    const [first, second, other] = [shapes(1), shapes(1), shapes(2)];
    first.forEach((numbers, k) => {
      expect(numbers.length).toBeGreaterThan(100);
      expect(numbers.length === second[k].length && numbers.every((n, i) => n === second[k][i])).toBe(true);
      expect(numbers.length === other[k].length && numbers.every((n, i) => n === other[k][i])).toBe(false);
    });
  });
});

const inside = (outline: readonly THREE.Vector2[], { x, y }: THREE.Vector2) => outline.reduce((is, a, k) => {
  const b = outline[(k + 1) % outline.length];
  return a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !is : is;
}, false);
const area = (outline: readonly THREE.Vector2[]) => THREE.ShapeUtils.area([...outline]);

describe('the stone of a window', () => {
  const plans: [string, WindowPlan][] = [
    ...[0.6, 1.7, 5].map((width): [string, WindowPlan] => [`lancets on ${width}`, lancetRowPlan(fitLancetRow({ width, height: 1.9 })!)]),
    ...TRACERIES.flatMap((tracery) => [2, 3, 4, 5, 7, 8, 12].map((lights): [string, WindowPlan] => {
      const fit = fitGreatWindow({ width: lights * 0.5 + 0.25, height: 20 })!;
      expect(fit.lights).toBe(lights);
      return [`${tracery} over ${lights} lights`, greatWindowPlan(fit, tracery)];
    })),
    ...[0.6, 0.9, 1.3, 1.59, 1.6, 2, 2.4, 3.1, 3.2, 3.6, 4.5, 6].map((size): [string, WindowPlan] => [`rose of ${size}`, roseWindowPlan(fitRoseWindow({ width: size, height: size })!)]),
  ];

  it.each(plans)('is whole between every two openings: %s', (_, plan) => {
    const edge = plan.outline(plan.surround);
    const outlines = plan.openings.map((opening) => opening.outline(0));
    const boxes = outlines.map((outline) => new THREE.Box2().setFromPoints(outline).expandByScalar(0.02));
    outlines.forEach((outline, i) => {
      // Anticlockwise, and big enough to see.
      expect(area(outline)).toBeGreaterThan(0.001);
      for (const point of outline) expect(inside(edge, point)).toBe(true);
      outlines.forEach((other, j) => {
        if (j === i || !boxes[i].intersectsBox(boxes[j])) return;
        // No opening's edge comes within 0.02 (4 cm) of another, or lies in it.
        for (const point of outline) {
          expect(inside(other, point)).toBe(false);
          for (const its of other) expect(point.distanceTo(its)).toBeGreaterThan(0.02);
        }
      });
    });
  });

  it('is the same on the left as on the right', () => {
    for (const [name, plan] of plans) {
      const middles = plan.openings.map((opening) => opening.outline(0).reduce((sum, p) => sum.add(p), new THREE.Vector2()).divideScalar(opening.outline(0).length));
      for (const { x, y } of middles) expect(middles.some((other) => Math.hypot(other.x + x, other.y - y) < 0.002), name).toBe(true);
    }
  });

  it('has a light for each that fits, and quatrefoils in rows above them', () => {
    // Eight lights carry rows of 7, 6, 5 and so on, up to where the arch closes in, and more beside them under its curve.
    const plan = greatWindowPlan({ lights: 8, panels: 4, width: 4.24, height: 5.88 }, 'Quatrefoils');
    expect(plan.openings.filter(({ glazing }) => 'foot' in glazing)).toHaveLength(8);
    const large = plan.openings.filter(({ glazing }) => 'heart' in glazing && Math.abs(glazing.radius - 0.21) < 1e-9);
    expect(large.length).toBeGreaterThanOrEqual(7 + 6 + 5 + 4 + 3 + 2 + 1);
    // Branching bars cross 8 × 7 / 2 times.
    expect(greatWindowPlan({ lights: 8, panels: 4, width: 4.24, height: 5.88 }, 'Branching bars').openings).toHaveLength(8 + 28);
  });
});

describe('the light through a fitted window', () => {
  const pixelAt = ({ image }: THREE.DataTexture, across: number, up: number) => {
    const { width, height, data } = image as { width: number; height: number; data: Uint8Array };
    const i = (Math.floor(up * height) * width + Math.floor(across * width)) * 4;
    return data[i] + data[i + 1] + data[i + 2];
  };

  it('has a picture of the whole window: glass in its colours, and the stone black', () => {
    // Four lights of 0.32 with 0.08 between them: 1.52 of glass from side to side.
    const { pane, picture, glass } = windowOfProp(lancetRow(library, { width: 1.707, height: 1.9 }, { glazing: 'Pale quarries' })!, 0.1);
    // The glass is tucked 0.006 into the stone on every side.
    expect(pane.width).toBeCloseTo(1.532, 3);
    expect(picture).not.toBe(glass!.emissiveMap);
    const { width, height } = picture.image as { width: number; height: number };
    expect(width / height).toBeCloseTo(pane.width / pane.height, 1);
    expect(Math.max(width, height)).toBeLessThanOrEqual(512);
    // The most light in a small patch, for a single place may fall on a lead.
    const around = (x: number, up: number) => Math.max(...[-2, -1, 0, 1, 2].flatMap((a) => [-2, -1, 0, 1, 2].map((b) => pixelAt(picture, (x + a * 0.01 + 0.766) / 1.532, up + b * 0.01))));
    for (const x of [-0.6, -0.2, 0.2, 0.6]) for (const up of [0.1, 0.5, 0.8]) expect(around(x, up)).toBeGreaterThan(200);
    for (const x of [-0.4, 0, 0.4]) for (const up of [0.1, 0.5, 0.95]) expect(pixelAt(picture, (x + 0.766) / 1.532, up)).toBe(0);
    // The heads are pointed, so there is stone beside them at the top, and none at the foot.
    expect(pixelAt(picture, 0.02, 0.97)).toBe(0);
    expect(around(-0.73, 0.05)).toBeGreaterThan(200);
  });

  it('is found by the lighting for every kind of window, with glass in a good part of it', () => {
    const wall = { width: 2, height: 3 };
    for (const window of [lancetRow(library, wall), fittedRoseWindow(library, wall), ...TRACERIES.map((tracery) => greatWindow(library, wall, { tracery }))]) {
      const { picture } = windowOfProp(window!, 0);
      const { data } = picture.image as { data: Uint8Array };
      let lit = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 0) lit++;
      expect(lit / (data.length / 4), window!.name).toBeGreaterThan(0.3);
    }
  });
});

describe('a carpet', () => {
  it('lies above the floor and under the pools of light', () => {
    const rug = carpet(library, { width: 3, length: 4 });
    const { min, max } = propBounds(rug!);
    // Its edge comes down to the floor, and its binding stands 0.002 over its pile.
    expect(min.y).toBeCloseTo(0, 6);
    expect(max.y).toBeCloseTo(CARPET_RAISE + 0.002, 6);
    expect(CARPET_RAISE).toBeGreaterThanOrEqual(0.002);

    const window = lancetRow(library, { width: 2, height: 2 })!;
    window.position.set(0, 1, 0);
    window.rotation.y = Math.PI;
    const sides = roomSides([{ x: -5, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 20 }, { x: -5, y: 20 }], 0, 5);
    const lights = createWindowLights([{ ...windowOfProp(window, 0), sides }]);
    lights.show(createSky({ hour: 12, season: 'spring', weather: 'clear' }));
    const pools = lights.object.children[0].children.filter(({ name }) => name === 'Light pool');
    expect(pools).toHaveLength(1);
    expect(propBounds(pools[0]).min.y).toBeGreaterThan(max.y + 0.001);
    lights.dispose();
  });

  it('is whole repeats, each a square that shows one whole version, within an unbroken border', () => {
    // 2 by 3: 4 by 6 field units, twice as many border units along each side, and 4 corners.
    const rug = carpet(library, { width: 2, length: 3 });
    const quads = (material: string) => meshOf(rug, material).geometry.getAttribute('position').count / 4;
    expect(quads('Carpet field')).toBe(24);
    expect(quads('Carpet border')).toBe((8 + 12) * 2);
    expect(quads('Carpet corner')).toBe(4);
    const { geometry } = meshOf(rug, 'Carpet field');
    const [position, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
    for (let k = 0; k < 24; k++) {
      expect(position.getX(k * 4 + 1) - position.getX(k * 4)).toBeCloseTo(0.4);
      expect(position.getZ(k * 4) - position.getZ(k * 4 + 3)).toBeCloseTo(0.4);
      expect(uv.getX(k * 4 + 1) - uv.getX(k * 4)).toBeCloseTo(1 / 3);
      expect(uv.getY(k * 4 + 3) - uv.getY(k * 4)).toBeCloseTo(1 / 2);
    }
    // The pieces cover the whole and no more: 1.9 × 2.7.
    let covered = 0;
    for (const material of ['Carpet field', 'Carpet border', 'Carpet corner']) {
      const its = meshOf(rug, material).geometry.getAttribute('position');
      for (let k = 0; k < its.count; k += 4) {
        const [a, b, d] = [k, k + 1, k + 3].map((i) => new THREE.Vector3().fromBufferAttribute(its, i));
        covered += b.sub(a).cross(d.sub(a)).y;
      }
    }
    expect(covered).toBeCloseTo(1.9 * 2.7);
  });
});

describe('a banquet table', () => {
  it('has a candle for each middle unit, and one on the shortest', () => {
    const laid = (length: number) => flames(banquetTable(library, { width: 2, length }));
    // 0.8 is left to pass, and 0.6 are the ends.
    expect(laid(1.4)).toBe(1);
    expect(laid(2)).toBe(1);
    expect(laid(2.6)).toBe(2);
    expect(laid(6.588)).toBe(8);
    expect(flames(banquetTable(library, { width: 2, length: 6.588 }, { isDressed: false }))).toBe(0);
  });

  it('has at most one lamp, however long it is', () => {
    const lamps = (piece: THREE.Object3D) => piece.children.filter((child) => child instanceof THREE.PointLight).length;
    expect(lamps(banquetTable(library, { width: 2, length: 9 })!)).toBe(1);
    expect(lamps(banquetTable(library, { width: 2, length: 9 }, { isLamp: false })!)).toBe(0);
  });

  it('is made of the same timbers over again for each middle unit', () => {
    const timbers = (length: number) => meshOf(banquetTable(library, { width: 2, length }, { isDressed: false }), 'Rough timber').geometry.getAttribute('position').count;
    const [one, two, five] = [2, 2.6, 4.4].map(timbers);
    expect(two).toBeGreaterThan(one);
    expect(five - one).toBe((two - one) * 4);
  });

  it('stands on the floor, 0.38 high without its dressing', () => {
    const { min, max } = propBounds(banquetTable(library, { width: 2, length: 3 }, { isDressed: false })!);
    expect(min.y).toBeCloseTo(0, 3);
    expect(max.y).toBeCloseTo(0.38);
  });

  it('stands wholly on its dais as a high table, nothing behind the wall', () => {
    const { min, max } = propBounds(highTable(library, { width: 4, length: 2 })!);
    // The table is 0.3 shorter at each end than the dais, which is 3.6 wide and 1.4 deep.
    expect(min.x).toBeCloseTo(-1.8);
    expect(max.x).toBeCloseTo(1.8);
    expect(min.z).toBeGreaterThanOrEqual(-1e-6);
    expect(max.z).toBeCloseTo(1.4);
    expect(min.y).toBeCloseTo(0, 3);
  });

  it('has chairs to go with it', () => {
    expect(chair(library).name).toBe('Oak chair');
    // 0.98 m and 1.45 m of back and their knobs, and a pointed crest on the high one.
    expect(sizeOf(chair(library)).y).toBeCloseTo(0.513, 2);
    expect(sizeOf(chair(library, { isHigh: true })).y).toBeCloseTo(0.858, 2);
  });
});

describe('the largest of each', () => {
  let fresh: ReturnType<typeof createMaterialLibrary>;
  // The stone and timber are timed in materials.test.ts. Made in a hook, which vitest times apart from the test,
  // so that the test's own 5 s covers only the work its 4 s limit is about.
  beforeAll(() => {
    fresh = createMaterialLibrary(9);
    for (const name of ['Carved stone', 'Flagstone floor', 'Rough timber', 'Tapestry', 'Gilding', 'Wrought iron'] as const) fresh.get(name);
  });

  it('is made in under 4 seconds in all, its pictures included [timed]', () => {
    const times: string[] = [];
    const largest = [
      ['great window', () => greatWindow(fresh, { width: 40, height: 40 }, { tracery: 'Quatrefoils' })],
      ['lancet row', () => lancetRow(fresh, { width: 12, height: 6 })],
      ['rose window', () => fittedRoseWindow(fresh, { width: 9, height: 9 })],
      ['carpet', () => carpet(fresh, { width: 12, length: 16 })],
      ['table', () => banquetTable(fresh, { width: 6, length: 16 }, { kind: 'Feasting table' })],
      ['tapestry', () => wallTapestry(fresh, { width: 12, height: 6 }, { design: 'Hunting scenes' })],
      ['fireplace', () => fireplace(fresh, { width: 12, height: 6 })],
      ['bookshelf', () => bookshelf(fresh, { width: 12, height: 6 })],
    ] as const;
    expectWithin('the largest furnishings', 4000, () => {
      for (const [name, make] of largest) {
        const from = performance.now();
        make();
        times.push(`${name} ${Math.round(performance.now() - from)} ms`);
      }
    });
    console.info(`The largest: ${times.join(', ')}`);
  });
});
