import { describe, expect, it } from 'vitest';
import { CROWDS, drawnBeside, shareTaken } from '../src/crew/crowding';

/** A phone held sideways, 60° high; the camera at 1.9 m, looking along -z and a little down, as behind the shoulder. */
const [HIGH, WIDE] = [Math.PI / 6, 844 / 390];
const seen = { x: 0, y: 0.95, z: 0, yaw: 0, pitch: -0.12 };
const at = (ahead: number, aside = 0) => ({ x: aside / 2, y: 0, z: -ahead / 2 });
const drawn = (place: ReturnType<typeof at>, onlyWaits = true, player = at(2.8, 3)) => drawnBeside(seen, place, HIGH, WIDE, onlyWaits, player, undefined, 0);

describe('one of the crew who is not being played', () => {
  it('takes more of the picture the nearer they stand, and none of it behind the camera or beside it', () => {
    const taken = [6, 4, 3, 2, 1.2].map((far) => shareTaken(seen, at(far), HIGH, WIDE));
    for (let k = 1; k < taken.length; k++) expect(taken[k]).toBeGreaterThan(taken[k - 1]);
    expect(taken[0]).toBeLessThan(0.05);
    expect(taken[4]).toBeGreaterThan(CROWDS.gone);
    expect([shareTaken(seen, at(-2), HIGH, WIDE), shareTaken(seen, at(1, 6), HIGH, WIDE)]).toEqual([0, 0]);
  });

  it('is drawn whole a few steps off, and not at all where they would fill the picture while they only wait', () => {
    expect([drawn(at(4)), drawn(at(1.2)), drawn(at(0.4)), drawn(at(-0.3))]).toEqual([1, 0, 0, 0]);
    expect(drawn(at(2))).toBeGreaterThan(0);
    expect(drawn(at(2))).toBeLessThan(1);
  });

  it('is hardly drawn between the camera and whoever is played, and whole beyond them', () => {
    const player = at(3.4);
    expect(drawn(at(2.6), true, player)).toBeLessThan(0.15);
    expect([drawn(at(4), true, player), drawn(at(2.7, 1.4), true, player)]).toEqual([1, 1]);
  });

  it('is there to be seen where they do something, but where the camera all but touches them', () => {
    expect([drawn(at(1.2), false), drawn(at(0.4), false)]).toEqual([1, 0]);
  });

  it('goes and comes back within a few pictures, and not in one', () => {
    let share: number | undefined = 1;
    const over = [0.05, 0.4].map((until) => { for (let t = 0; t < until; t += 1 / 60) share = drawnBeside(seen, at(1.2), HIGH, WIDE, true, at(2.8, 3), share, 1 / 60); return share!; });
    expect(over[0]).toBeGreaterThan(0.5);
    expect(over[1]).toBeLessThan(0.05);
  });
});
