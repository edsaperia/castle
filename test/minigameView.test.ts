import { describe, expect, it } from 'vitest';
import { seenIn } from '../src/minigames/play';

describe('the body, as a minigame is seen', () => {
  const own = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, distance: 3, body: 0.4, isFirstPerson: false };
  const at = { x: 1, y: 2, z: 3, yaw: 0, pitch: 0 };

  it('is not drawn where the eye is where its head is, as at Mouse’s lock', () => {
    expect(seenIn(own, { ...at, distance: 0 }).body).toBe(0);
  });
  it('is drawn whole from anywhere else, however near the walk’s camera had come', () => {
    expect(seenIn(own, at)).toMatchObject({ ...at, body: 1, isFirstPerson: false });
  });
  it('is thinned out as the minigame’s own camera says', () => {
    expect(seenIn(own, { ...at, body: 0.3 }).body).toBe(0.3);
  });
});
