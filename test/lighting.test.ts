import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chordPicture } from '../src/lighting/chordPicture';
import { openingPicture } from '../src/lighting/openingPicture';
import { poolsOf, roomSides, shaftLength, sideOf } from '../src/lighting/pools';
import { createSharpness } from '../src/lighting/sharpness';
import { darkenRoundPictures } from '../src/lighting/pictureLight';
import { eyesUsedTo, glassGlow, placeInShaft, pointInShaft, shaftThrough, type DirectLight, type Shaft, type WindowPane } from '../src/lighting/shaft';
import { shaftMatrix, windowOfProp } from '../src/lighting/windowLights';
import { createMaterialLibrary } from '../src/materials/library';
import { pointedWindow, roseWindow, traceriedWindow } from '../src/props/windows';
import type { Season, Weather } from '../src/sky/settings';
import { createSky } from '../src/sky/sky';

/** Glass 1 wide and 2 high, its foot 2 above the ground, in a south wall: light goes north through it. */
const south: WindowPane = { foot: { x: 0, y: 0, z: 2 }, inward: { x: 0, y: 1 }, width: 1, height: 2, reveal: 0 };
const facing = (x: number, y: number): WindowPane => ({ ...south, inward: { x, y } });

/** The sun due south, with sides of 3, 4 and 5: for every 0.6 the light goes north, it falls 0.8. */
const sun: DirectLight = { direction: { x: 0, y: -0.6, z: 0.8 }, colour: 0xffeedd, strength: 2 };

/** A room 4 wide and 10 long, its south wall on y = 0. */
const longRoom = roomSides([{ x: -2, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 10 }, { x: -2, y: 10 }], 0, 6);
/** The same, only 2.4 long. */
const shortRoom = roomSides([{ x: -2, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2.4 }, { x: -2, y: 2.4 }], 0, 6);

const lit = (pane: WindowPane, light: DirectLight): Shaft => {
  const shaft = shaftThrough(pane, light);
  if (!shaft) throw new Error('no shaft');
  return shaft;
};
const direct = (hour: number, season: Season = 'spring', weather: Weather = 'clear') => createSky({ hour, season, weather }).direct;
/** The least and most of a coordinate over a pool's corners. */
const extent = (values: number[]) => [Math.min(...values), Math.max(...values)];
const expectExtent = (values: number[], [low, high]: [number, number]) => {
  expect(extent(values)[0]).toBeCloseTo(low);
  expect(extent(values)[1]).toBeCloseTo(high);
};

describe('a light shaft', () => {
  it('runs along the light, away from the sun', () => {
    expect(lit(south, sun).travel).toEqual({ x: -0, y: 0.6, z: -0.8 });
    // In spring the noon sun stands 49° high in the south, so its light goes north and down.
    const { travel } = lit(south, direct(12));
    expect(travel.x).toBeCloseTo(0);
    expect(travel.y).toBeCloseTo(0.656);
    expect(travel.z).toBeCloseTo(-0.755);
  });

  it('takes the colour and strength of the light', () => {
    expect(lit(south, sun)).toMatchObject({ colour: 0xffeedd, strength: 2 });
  });

  it('is not there when the light is behind the wall, or only runs along it', () => {
    expect(shaftThrough(facing(0, 1), sun)).toBeDefined();
    expect(shaftThrough(facing(0, -1), sun)).toBeUndefined();
    expect(shaftThrough(facing(1, 0), sun)).toBeUndefined();
  });

  it('is not there when the light is on or below the horizon', () => {
    expect(shaftThrough(south, { ...sun, direction: { x: 0, y: -1, z: 0 } })).toBeUndefined();
    expect(shaftThrough(south, { ...sun, direction: { x: 0, y: -0.6, z: -0.8 } })).toBeUndefined();
  });

  it('is not there when there is no light', () => {
    expect(shaftThrough(south, { ...sun, strength: 0 })).toBeUndefined();
  });

  it('comes through east windows in the morning, west windows in the evening, and none in the north', () => {
    const [fromEast, fromWest, fromNorth] = [facing(-1, 0), facing(1, 0), facing(0, -1)];
    expect(shaftThrough(fromEast, direct(8))).toBeDefined();
    expect(shaftThrough(fromWest, direct(8))).toBeUndefined();
    expect(shaftThrough(fromEast, direct(16))).toBeUndefined();
    expect(shaftThrough(fromWest, direct(16))).toBeDefined();
    for (let hour = 7; hour <= 17; hour++) expect(shaftThrough(fromNorth, direct(hour, 'autumn'))).toBeUndefined();
  });

  it('is stronger in clear weather than overcast, and fainter still in a storm', () => {
    const strength = (weather: Weather) => lit(south, direct(12, 'spring', weather)).strength;
    // The noon sun is 3.2, and overcast lets 0.14 of it through, a storm 0.03.
    expect(strength('clear')).toBeCloseTo(3.2);
    expect(strength('overcast')).toBeCloseTo(0.448);
    expect(strength('storm')).toBeCloseTo(0.096);
  });

  it('is faint by the full moon, which stands in the south at midnight', () => {
    const moonlit = lit(south, direct(0));
    expect(moonlit.strength).toBeCloseTo(0.6);
    expect(moonlit.travel.y).toBeGreaterThan(0);
    expect(moonlit.travel.z).toBeLessThan(0);
  });

  it('loses the light that the thickness of the wall cuts off', () => {
    // 0.3 further in the light is 0.4 lower, so the bottom 0.4 of the 2 high glass lights only the sill.
    expect(lit({ ...south, reveal: 0.3 }, sun).open).toEqual({ left: 0, right: 1, bottom: expect.closeTo(0.2), top: 1 });
    // This light goes 0.4 west and 0.4 down for each 0.3 in. Looking south, west is on the right, so it loses its right 0.4.
    const fromSouthEast = { ...sun, direction: { x: 0.4 / 0.64, y: -0.3 / 0.64, z: 0.4 / 0.64 } };
    expect(lit({ ...south, reveal: 0.3 }, fromSouthEast).open).toEqual({ left: 0, right: expect.closeTo(0.6), bottom: expect.closeTo(0.2), top: 1 });
    // In a wall 2 thick, none of it gets past the sill.
    expect(shaftThrough({ ...south, reveal: 2 }, sun)).toBeUndefined();
  });

  it('can be followed from the glass into the room and back', () => {
    const shaft = lit(south, sun);
    const place = { across: 0.75, up: 0.5, along: 2 };
    const point = pointInShaft(south, shaft, place);
    // Seen from the room, looking south, right is west. Halfway up is 3 high; 2 along the light is 1.2 north and 1.6 down.
    expect(point.x).toBeCloseTo(-0.25);
    expect(point.y).toBeCloseTo(1.2);
    expect(point.z).toBeCloseTo(1.4);
    const back = placeInShaft(south, shaft, point);
    for (const key of ['across', 'up', 'along'] as const) expect(back[key]).toBeCloseTo(place[key]);
  });
});

describe('a light pool', () => {
  it('lands where the light from the window meets the floor', () => {
    const pools = poolsOf(south, lit(south, sun), longRoom);
    expect(pools).toHaveLength(1);
    const [{ side, corners, squareness }] = pools;
    expect(side).toBe(longRoom[0]);
    expect(squareness).toBeCloseTo(0.8);
    // The foot of the glass is 2 up, so its light goes 2 × 6/8 = 1.5 north; the top is 4 up, and goes 3.
    expectExtent(corners.map(({ point }) => point.x), [-0.5, 0.5]);
    expectExtent(corners.map(({ point }) => point.y), [1.5, 3]);
    expectExtent(corners.map(({ point }) => point.z), [0, 0]);
    // The window's picture lies with its foot towards the window.
    for (const { point, up } of corners) expect(up).toBeCloseTo(point.y < 2 ? 0 : 1);
    expect(shaftLength(pools, 99)).toBeCloseTo(5);
  });

  it('bends up the far wall of a short room', () => {
    const pools = poolsOf(south, lit(south, sun), shortRoom);
    expect(pools).toHaveLength(2);
    const [onFloor, onWall] = pools;
    expectExtent(onFloor.corners.map(({ point }) => point.y), [1.5, 2.4]);
    expect(onWall.side.facing).toEqual({ x: expect.closeTo(0), y: expect.closeTo(-1), z: expect.closeTo(0) });
    expect(onWall.squareness).toBeCloseTo(0.6);
    // Light reaching the wall has fallen 2.4 × 8/6 = 3.2, so the top of the glass, 4 up, lights the wall to 0.8.
    expectExtent(onWall.corners.map(({ point }) => point.z), [0, 0.8]);
    expectExtent(onWall.corners.map(({ point }) => point.y), [2.4, 2.4]);
    // Both parts meet at the same height on the glass: 3.2 up, or 1.2 of its 2.
    expectExtent(onFloor.corners.map(({ up }) => up), [0, 0.6]);
    expectExtent(onWall.corners.map(({ up }) => up), [0.6, 1]);
  });

  it('faces into the room, its corners going anticlockwise like those of the side it lies on', () => {
    for (const { side, corners } of poolsOf(south, lit(south, sun), shortRoom)) {
      const pool = sideOf(corners.map(({ point }) => point));
      for (const axis of ['x', 'y', 'z'] as const) expect(pool.facing[axis]).toBeCloseTo(side.facing[axis]);
    }
  });

  it('is long at dusk, reaching up the wall across the room', () => {
    const west: WindowPane = { ...south, foot: { x: -2, y: 5, z: 2 }, inward: { x: 1, y: 0 } };
    const highest = (hour: number) => Math.max(...poolsOf(west, lit(west, direct(hour, 'summer')), longRoom)
      .flatMap(({ corners }) => corners.map(({ point }) => point.z)));
    expect(highest(15)).toBeCloseTo(0);
    expect(highest(19)).toBeGreaterThan(2);
  });

  it('is nowhere when there is nothing for the light to fall on', () => {
    const pools = poolsOf(south, lit(south, sun), []);
    expect(pools).toEqual([]);
    expect(shaftLength(pools, 7)).toBe(7);
  });

  it('is the same for the same settings', () => {
    const make = () => poolsOf(south, lit(south, direct(14.3, 'winter', 'hazy')), longRoom);
    const first = make();
    poolsOf(south, lit(south, direct(10, 'summer')), shortRoom);
    expect(make()).toEqual(first);
  });
});

describe('the glass', () => {
  it('shines brighter with the sun behind it than without, and brighter by day than by night', () => {
    const noon = createSky({ hour: 12, season: 'spring', weather: 'clear' });
    const night = createSky({ hour: 0, season: 'spring', weather: 'clear' });
    expect(glassGlow(south, noon).strength).toBeGreaterThan(glassGlow(facing(0, -1), noon).strength);
    expect(glassGlow(facing(0, -1), noon).strength).toBeGreaterThan(glassGlow(facing(0, -1), night).strength);
    expect(glassGlow(south, night).strength).toBeGreaterThan(0);
  });
});

describe('the picture of a plain opening', () => {
  it('is its colour inside the outline and black outside', () => {
    // A triangle on its base, 2 wide and 2 high.
    const { width, height, pixels } = openingPicture([{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 2 }], 0x204060, 8);
    expect([width, height]).toEqual([8, 8]);
    const at = (x: number, y: number) => [...pixels.slice((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)];
    expect(at(4, 1)).toEqual([0x20, 0x40, 0x60, 255]);
    expect(at(0, 7)).toEqual([0, 0, 0, 255]);
    expect(at(7, 7)).toEqual([0, 0, 0, 255]);
    expect(at(1, 0)).toEqual([0x20, 0x40, 0x60, 255]);
  });
});

describe('the average colour along lines across a picture', () => {
  /** The left half black and the right half white. */
  const halves = { width: 4, height: 4, data: Array.from({ length: 64 }, (_, i) => (i % 4 === 3 || i % 16 >= 8 ? 255 : 0)) };
  const chords = chordPicture(halves);
  /** `angle` in 64ths of half a turn; `offset` from 0 to 127, 64 being just past the middle. */
  const at = (angle: number, offset: number) => [...chords.data.slice((angle * 128 + offset) * 4, (angle * 128 + offset) * 4 + 3)];

  it('mixes the light of both halves along a level line', () => {
    // Half the light of white is 188 as a colour, not 128.
    expect(at(0, 64)).toEqual([188, 188, 188]);
    expect(at(0, 30)).toEqual([188, 188, 188]);
  });

  it('is one half\'s own colour along an upright line', () => {
    // An upright line goes up, so its left side is a quarter turn anticlockwise.
    expect(at(32, 80)).toEqual([0, 0, 0]);
    expect(at(32, 48)).toEqual([255, 255, 255]);
  });

  it('is the picture\'s own colour when it has only one', () => {
    const plain = chordPicture({ width: 2, height: 2, data: [200, 100, 30, 255, 200, 100, 30, 255, 200, 100, 30, 255, 200, 100, 30, 255] });
    expect([...plain.data.slice(64 * 4, 64 * 4 + 4)]).toEqual([200, 100, 30, 255]);
  });

  it('is black where a line misses the picture', () => {
    expect(at(0, 2)).toEqual([0, 0, 0]);
    expect(at(0, 125)).toEqual([0, 0, 0]);
  });

  it('ends where it began, the other way round', () => {
    for (const offset of [20, 50, 64, 100]) expect(at(64, offset)).toEqual(at(0, 127 - offset));
    // Steeply, a line on the right is mostly white and its twin on the left mostly black.
    expect(at(24, 48)[0]).toBeGreaterThan(at(24, 79)[0]);
  });
});

describe('the drawing', () => {
  it('stretches each shaft along the same light as the plain numbers do', () => {
    const shaft = lit(south, direct(10, 'summer'));
    const matrix = shaftMatrix(south, shaft);
    for (const [across, up, along] of [[0, 0, 0], [1, 0, 0], [0.3, 1, 2], [0.5, 0.5, 5]]) {
      const drawn = new THREE.Vector3(across, up, along).applyMatrix4(matrix);
      const point = pointInShaft(south, shaft, { across, up, along });
      // Three's y is up, and its -z is north.
      expect(drawn.x).toBeCloseTo(point.x);
      expect(drawn.y).toBeCloseTo(point.z);
      expect(drawn.z).toBeCloseTo(-point.y);
    }
  });

  it('finds the glass of each of the three windows, wherever it is put', () => {
    const library = createMaterialLibrary(3);
    for (const window of [
      pointedWindow(library, { width: 1, height: 2 }), traceriedWindow(library, { width: 1, height: 2 }), roseWindow(library, { diameter: 1 }),
    ]) {
      // In an east wall, 3 east and 4 north: it looks west.
      window.position.set(3, 1.5, -4);
      window.rotation.y = -Math.PI / 2;
      const { pane, picture, glass } = windowOfProp(window, 0.1);
      expect(pane.inward.x).toBeCloseTo(-1);
      expect(pane.inward.y).toBeCloseTo(0);
      expect(pane.foot.y).toBeCloseTo(4);
      // Within the stone surround.
      expect(pane.foot.z).toBeGreaterThan(1.5);
      expect(pane.foot.z).toBeLessThan(1.7);
      expect(pane.width).toBeGreaterThan(0.75);
      expect(pane.width).toBeLessThan(0.95);
      expect(pane.reveal).toBe(0.1);
      expect(glass!.emissiveMap).toBe(picture);
    }
    expect(() => windowOfProp(new THREE.Group(), 0)).toThrow('has no glass');
  });

  it('keeps a lamp with a picture dark outside its picture, in this version of Three.js', () => {
    expect(darkenRoundPictures()).toBe(true);
  });
});

describe('eyes', () => {
  it('are used to a clear day, and find the light of a clear night brighter', () => {
    expect(eyesUsedTo(createSky({ hour: 12, season: 'spring', weather: 'clear' }))).toBeCloseTo(1);
    expect(eyesUsedTo(createSky({ hour: 0, season: 'spring', weather: 'clear' }))).toBeGreaterThan(2);
  });

  it('never make overcast light look as strong as clear light', () => {
    const seen = (weather: Weather) => eyesUsedTo(createSky({ hour: 12, season: 'spring', weather })) * direct(12, 'spring', weather).strength;
    for (const weather of ['overcast', 'mist', 'rain', 'storm', 'snow'] as const) expect(seen(weather)).toBeLessThan(seen('clear') / 2);
  });
});

describe('the sharpness of the picture', () => {
  /** Draws for some seconds at one picture every `gap` milliseconds, from a start time. */
  const draw = (sharpness: ReturnType<typeof createSharpness>, from: number, seconds: number, gap: number) => {
    for (let now = from; now < from + seconds * 1000; now += gap) sharpness.count(now);
  };

  it('stays as asked on a device that keeps up', () => {
    const sharpness = createSharpness(2);
    draw(sharpness, 0, 20, 16.7);
    expect(sharpness.now()).toBe(2);
  });

  it('goes down on one that does not, but never below 1', () => {
    for (const gap of [40, 400]) {
      const sharpness = createSharpness(2);
      draw(sharpness, 0, 5, gap);
      expect(sharpness.now()).toBeLessThan(2);
      draw(sharpness, 5000, 30, gap);
      expect(sharpness.now()).toBe(1);
    }
  });

  it('does not mind a slow start, or the page being hidden for a while', () => {
    const sharpness = createSharpness(2);
    draw(sharpness, 0, 1.4, 100);
    draw(sharpness, 1400, 4, 16.7);
    draw(sharpness, 60_000, 4, 16.7);
    expect(sharpness.now()).toBe(2);
  });
});
