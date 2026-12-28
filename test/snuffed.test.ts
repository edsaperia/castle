import { describe, expect, it } from 'vitest';
import { createCastleLight, lampPixels } from '../src/castle/castleLight';
import type { RoomLamp } from '../src/castle/daylight';
import { createSnuffed } from '../src/castle/snuffed';

describe('candles put out', () => {
  it('are those within reach in that room alone, until they are lit again', () => {
    const snuffed = createSnuffed();
    snuffed.put('hall', 1, 2, 0.4);
    expect([snuffed.has('hall', 1.2, 2.1), snuffed.has('hall', 1.5, 2), snuffed.has('study', 1, 2), snuffed.has(null, 1, 2)]).toEqual([true, false, false, false]);
    const { version } = snuffed;
    snuffed.clear('study');
    expect([snuffed.version, snuffed.countIn('hall')]).toEqual([version, 1]);
    snuffed.clear();
    expect([snuffed.has('hall', 1, 2), snuffed.version > version]).toEqual([false, true]);
  });

  it('are all of a room at once, but for the fire on its hearth, until they are lit again', () => {
    const snuffed = createSnuffed([{ room: 'hall', light: [5, 5, 0.3] }]);
    snuffed.put('hall', 1, 2, 0.4);
    const { version } = snuffed;
    snuffed.putRoom('hall');
    expect(snuffed.version).toBeGreaterThan(version);
    // Anywhere in it, and nowhere else; and on the hearth it burns on.
    expect([snuffed.has('hall', 9, 9), snuffed.has('hall', 1, 2), snuffed.has('study', 9, 9), snuffed.has('hall', 5.1, 5)]).toEqual([true, true, false, false]);
    snuffed.clear('hall');
    expect([snuffed.has('hall', 9, 9), snuffed.has('hall', 1, 2)]).toEqual([false, false]);
  });

  it('are eight to a candlelit hall, where another room has six', () => {
    const lamps = ['hall', 'study'].flatMap((room) => Array.from({ length: 9 }, (_, i): RoomLamp => ({ room, light: [i, 2, 0.8], strength: 0.8, reach: 4 })));
    const { at } = lampPixels(lamps, new Map([['hall', 1], ['study', 2]]), new Set(['hall']));
    expect(['hall', 'study'].map((room) => [...at.keys()].filter((one) => one.room === room).length)).toEqual([8, 6]);
  });

  it('take their light off the stone in a moment, and give it back', () => {
    const lamps: RoomLamp[] = [{ room: 'hall', light: [1, 2, 0.8], strength: 0.8, reach: 4 }, { room: 'hall', light: [4, 2, 0.8], strength: 0.6, reach: 4 }, { room: null, light: [1, 2, 0.8], strength: 1, reach: 4 }];
    const rooms = new Map([['hall', 1]]);
    const { width, at } = lampPixels(lamps, rooms);
    expect([...at.values()]).toEqual([width * 4 + 3, width * 4 + 11]);
    const [snuffed, light] = [createSnuffed(), createCastleLight()];
    light.setLamps(lamps, rooms, snuffed);
    const strengths = () => { const { data } = (light.uniforms.lamps.value as { image: { data: Float32Array } }).image; return [data[3], ...at.values()].map((one, i) => (i ? data[one] : one)); };
    const runs = (from: number, seconds: number) => { for (let t = 0; t <= seconds; t += 1 / 60) light.flicker(from + t); };
    runs(1, 0.1);
    expect(strengths()).toEqual([1, expect.closeTo(0.8, 5), expect.closeTo(0.6, 5)]);
    snuffed.put('hall', 1, 2, 0.4);
    runs(2, 0.12);
    expect(strengths()[1]).toBeGreaterThan(0.05);
    expect(strengths()[1]).toBeLessThan(0.7);
    runs(3, 0.6);
    // Never nothing: that would be the end of the room's list, and put out the rest.
    expect(strengths()[1]).toBeGreaterThan(0);
    expect(strengths()[1]).toBeLessThan(1e-3);
    expect(strengths().slice(2)).toEqual([expect.closeTo(0.6, 5)]);
    snuffed.clear();
    runs(4, 0.6);
    expect(strengths()[1]).toBeCloseTo(0.8, 5);
  });
});
