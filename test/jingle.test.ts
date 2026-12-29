// The great prize that jingles on its way out (docs/heist/prizes.md, *Out with it*): what it does by how it is carried, who hears it,
// and the way that it is carried along.
import { describe, expect, it } from 'vitest';
import { createGaoler, loudnessOf } from '../src/guards/gaoler';
import { createJingling, JINGLE, type Jingles } from '../src/heist/jingle';
import { SLEEPER } from '../src/heist/lightSleeper';
import { CROUCH_SPEED, FAST_SPEED, WALK_SPEED } from '../src/player/measures';
import { metres } from '../src/scale';

interface How { speed: number; crouching?: boolean; standing?: (t: number) => boolean; asked?: (t: number) => number | undefined; isHeld?: boolean }
/** What is heard in so many seconds of going along so, with when. */
function heard(seconds: number, { speed, crouching = false, standing = () => true, asked = () => 0, isHeld = false }: How) {
  const own = createJingling();
  const all: [Jingles, number][] = [];
  let [z, most] = [0, 0];
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (!isHeld) z += speed / 60;
    const does = own.tick(1 / 60, { x: 0, z, vx: 0, vz: speed, standing: standing(t), crouching }, asked(t));
    if (does) all.push([does, t]);
    most = Math.max(most, Math.abs(own.tips));
  }
  return { all, what: [...new Set(all.map(([does]) => does))], most };
}

describe('a great prize that jingles', () => {
  it('is silent, and hangs still, with whoever creeps or stands', () => {
    for (const how of [{ speed: CROUCH_SPEED, crouching: true }, { speed: 0 }]) expect(heard(20, how)).toEqual({ all: [], what: [], most: 0 });
  });

  it('tinkles soon at a walk, so that it is known to, and now and then after', () => {
    const { all, what, most } = heard(12, { speed: WALK_SPEED });
    expect(what).toEqual(['tinkles']);
    expect(all[0][1]).toBeLessThan(1);
    for (let i = 1; i < all.length; i++) expect(all[i][1] - all[i - 1][1]).toBeCloseTo(JINGLE.tinkles.every, 1);
    expect(most).toBeGreaterThan(0.05);
  });

  it('rings at a run, at a sharp turn and at a landing, and not at a gentle turn', () => {
    expect(heard(4, { speed: FAST_SPEED }).what).toEqual(['rings']);
    expect(heard(2, { speed: WALK_SPEED, asked: (t) => (t < 1.5 ? 0 : Math.PI * 0.6) }).what).toContain('rings');
    expect(heard(2, { speed: WALK_SPEED, standing: (t) => t < 1 || t > 1.6 }).what).toContain('rings');
    expect(heard(6, { speed: WALK_SPEED, asked: (t) => t * 1.5 }).what).toEqual(['tinkles']);
  });

  it('makes nothing of what is not the player’s doing: being set down, held by a chair, or a stick let go of', () => {
    expect(heard(JINGLE.settled - 0.05, { speed: FAST_SPEED, standing: (t) => t > 0.1 }).all).toEqual([]);
    // Until it is seen that they get no further.
    expect(heard(6, { speed: FAST_SPEED, isHeld: true }).all.filter(([, at]) => at > 0.3)).toEqual([]);
    expect(heard(2, { speed: WALK_SPEED, asked: (t) => (t < 1.5 ? 2 : undefined) }).what).toEqual(['tinkles']);
  });

  it('has a light sleeper stir at a tinkle right by him, who has not woken by it; and a ring heard across the room', () => {
    const noise = (does: Jingles, far: number) => loudnessOf({ at: { x: far, y: 0, z: 0 }, carries: JINGLE[does].carries }, { x: 0, y: 0, z: 0 });
    const by = (loud: number) => { const one = createGaoler({ at: { x: 0, y: 0, z: 0, yaw: 0 }, soundness: SLEEPER.soundness }); one.hears(loud); return one.state; };
    expect(by(noise('tinkles', metres(1)))).toBe('stirring');
    expect(by(noise('tinkles', metres(3)))).toBe('asleep');
    expect(noise('rings', metres(7))).toBeGreaterThan(0);
    // Nor through a wall, where it is told that there is one.
    expect(loudnessOf({ at: { x: 1, y: 0, z: 0 }, carries: 9, reaches: ({ x }) => x > 1 }, { x: 0, y: 0, z: 0 })).toBe(0);
  });
});

describe('one who slept through anything', () => {
  it('sleeps lightly once what he slept by is gone, and soundly again when the heist begins again', () => {
    const cousin = createGaoler({ at: { x: 0, y: 0, z: 0, yaw: 0 }, soundness: 1 });
    const crash = () => { for (let i = 0; i < 6; i++) { cousin.hears(1); cousin.tick(0.5); } };
    crash();
    expect([cousin.canWake, cousin.state]).toEqual([false, 'stirring']);
    cousin.reset();
    cousin.lightens();
    crash();
    expect([cousin.canWake, cousin.state]).toEqual([true, 'awake']);
    cousin.reset();
    crash();
    expect([cousin.canWake, cousin.state]).toEqual([false, 'stirring']);
  });
});

describe('one who has just been robbed', () => {
  const robbed = () => { const one = createGaoler({ at: { x: 0, y: 0, z: 0, yaw: 0 }, soundness: SLEEPER.soundness }); one.lightens(); return one; };
  /** Heard at each of these seconds, as loud as a tinkle right by him or as a ring. */
  const states = (at: readonly number[], loud: number, seconds: number) => {
    const one = robbed();
    const all: string[] = [];
    for (let i = 0; i < seconds * 60; i++) {
      if (at.some((t) => Math.round(t * 60) === i)) one.hears(loud);
      one.tick(1 / 60);
      if (all.at(-1) !== one.state) all.push(one.state);
    }
    return all;
  };

  it('stirs with time to stop in: the ring straight after wakes nobody, and a run that goes on does, before they are at the door', () => {
    expect(states([0, 0.75], 0.8, 6)).toEqual(['stirring', 'asleep']);
    expect(states([0, 0.75, 1.5], 0.8, 2)).toEqual(['stirring', 'awake']);
    // Slowed to a walk, he only stirs again.
    expect(states([0, 0.75, 2.6], 0.75, 4)).not.toContain('awake');
  });

  it('is off again two seconds after it was a dream, and not nine', () => {
    const one = robbed();
    for (let i = 0; i < 8 && one.state !== 'awake'; i++) { one.hears(1); one.tick(0.75); }
    expect(one.state).toBe('awake');
    one.settles();
    one.tick(1);
    // Whatever else rings on their way out of the door.
    one.hears(1);
    expect(one.state).toBe('awake');
    one.tick(1.1);
    expect(one.state).toBe('asleep');
  });
});
