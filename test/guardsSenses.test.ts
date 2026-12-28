import { describe, expect, it } from 'vitest';
import { CALM, think, type Mind, type Percept } from '../src/guards/brain';
import { coneOf, crouchedTuning, daylightOf, hearingOf, lightBefore, rayHitsBody, sightOf, turnBetween, yawTowards } from '../src/guards/senses';
import { GUARDS, type GuardTuning } from '../src/guards/tuning';

/** Round numbers, so that every expected value can be worked out by hand. */
const T: GuardTuning = {
  ...GUARDS,
  sightRange: 10, sightHalfAngle: Math.PI / 4, eyeHeight: 0.8, chestHeight: 0.6, catchReach: 0.5,
  inDark: { reach: 0.4, angle: 0.6 },
  hearRunning: 6, hearWalking: 2, crouchedSight: 0.5, crouchedChest: 0.3, hearCreeping: 1,
  noticeRate: 1, forgetRate: 0.5, suspicious: 0.3, hearRate: 1, loseAfter: 2, searchFor: 3, stunnedFor: 4,
};
const CLEAR = () => true;
const WALLED = () => false;
const guard = { x: 0, y: 0, z: 0, yaw: 0 };

describe('a guard’s sight', () => {
  it('sees ahead within the reach the light gives, more weakly further off', () => {
    // Reach 10; at 5, (1 − 0.5) × 1 × 1.15.
    expect(sightOf(guard, { x: 0, y: 0, z: -5 }, 1, CLEAR, T)).toBeCloseTo(0.575, 6);
    // At 2: (1 − 0.2) × 1.15 = 0.92.
    expect(sightOf(guard, { x: 0, y: 0, z: -2 }, 1, CLEAR, T)).toBeCloseTo(0.92, 6);
    expect(sightOf(guard, { x: 0, y: 0, z: -10.5 }, 1, CLEAR, T)).toBe(0);
  });

  it('has a much smaller cone in the dark, two fifths as long and three fifths as wide, and between the two in between', () => {
    expect(coneOf(1, T)).toEqual({ reach: 10, halfAngle: Math.PI / 4 });
    expect(coneOf(0, T).reach).toBeCloseTo(4, 9);
    expect(coneOf(0, T).halfAngle).toBeCloseTo((0.6 * Math.PI) / 4, 9);
    // 0.4 + 0.6 × 0.5 = 0.7 of its length; 0.6 + 0.4 × 0.5 = 0.8 of its width.
    expect(coneOf(0.5, T).reach).toBeCloseTo(7, 9);
    expect(coneOf(0.5, T).halfAngle).toBeCloseTo((0.8 * Math.PI) / 4, 9);
  });

  it('sees nobody beyond that cone in the dark, and whoever is in it by how far into it they are', () => {
    // At light 0.2 the reach is 10 × (0.4 + 0.6 × 0.2) = 5.2.
    expect(sightOf(guard, { x: 0, y: 0, z: -5.3 }, 0.2, CLEAR, T)).toBe(0);
    // At 2.6: half of the way, × 1.15 = 0.575.
    expect(sightOf(guard, { x: 0, y: 0, z: -2.6 }, 0.2, CLEAR, T)).toBeCloseTo(0.575, 6);
    // 35° aside is in the cone of 45° each way, and not in that of 27° in full dark.
    const aside = { x: -Math.sin(0.61) * 2, y: 0, z: -Math.cos(0.61) * 2 };
    expect(sightOf(guard, aside, 1, CLEAR, T)).toBeGreaterThan(0);
    expect(sightOf(guard, aside, 0, CLEAR, T)).toBe(0);
  });

  it('still knows who is right beside it in the dark', () => {
    expect(sightOf(guard, { x: 0, y: 0, z: 0.4 }, 0, CLEAR, T)).toBe(1);
  });

  it('sees only in its cone, but knows who is right beside it', () => {
    // 30° off is in a cone of 45° each way; 60° off is not; behind is not.
    expect(sightOf(guard, { x: -Math.sin(Math.PI / 6) * 4, y: 0, z: -Math.cos(Math.PI / 6) * 4 }, 1, CLEAR, T)).toBeGreaterThan(0);
    expect(sightOf(guard, { x: -Math.sin(Math.PI / 3) * 4, y: 0, z: -Math.cos(Math.PI / 3) * 4 }, 1, CLEAR, T)).toBe(0);
    expect(sightOf(guard, { x: 0, y: 0, z: 4 }, 1, CLEAR, T)).toBe(0);
    expect(sightOf(guard, { x: 0, y: 0, z: 0.4 }, 1, CLEAR, T)).toBe(1);
  });

  it('does not see through stone, and looks from its eye to the player’s chest', () => {
    expect(sightOf(guard, { x: 0, y: 0, z: -3 }, 1, WALLED, T)).toBe(0);
    const asked: number[] = [];
    sightOf(guard, { x: 0, y: 2, z: -3 }, 1, (from, to) => { asked.push(from.y, to.y); return true; }, T);
    expect(asked).toEqual([0.8, 2.6]);
  });

  it('faces the way the player faces, by the same yaw', () => {
    // From the origin to (−1, 0, −1) is 45° to the left of −z.
    expect(yawTowards({ x: 0, y: 0, z: 0 }, { x: -1, y: 0, z: -1 })).toBeCloseTo(Math.PI / 4, 9);
    expect(turnBetween(3, -3)).toBeCloseTo(2 * Math.PI - 6, 9);
  });
});

describe('a crouched player', () => {
  it('is seen half as far off, and looked at lower down', () => {
    const crouched = crouchedTuning(T);
    // Reach 10 × 0.5 = 5: not at 5; at 2, (1 − 2 / 5) × 1.15 = 0.69.
    expect(sightOf(guard, { x: 0, y: 0, z: -5 }, 1, CLEAR, crouched)).toBe(0);
    expect(sightOf(guard, { x: 0, y: 0, z: -2 }, 1, CLEAR, crouched)).toBeCloseTo(0.69, 6);
    const asked: number[] = [];
    sightOf(guard, { x: 0, y: 0, z: -2 }, 1, (_, to) => { asked.push(to.y); return true; }, crouched);
    expect(asked).toEqual([0.3]);
  });

  it('is heard creeping only within 1', () => {
    expect(hearingOf(guard, { x: 0.5, y: 0, z: 0 }, 'creeping', CLEAR, T)).toBeCloseTo(0.5, 9);
    expect(hearingOf(guard, { x: 1.5, y: 0, z: 0 }, 'creeping', CLEAR, T)).toBe(0);
    // Where walking would be heard.
    expect(hearingOf(guard, { x: 1.5, y: 0, z: 0 }, 'walking', CLEAR, T)).toBeCloseTo(0.25, 9);
  });
});

describe('the light where a guard looks', () => {
  it('is what there is there on the whole: all of it in the light, none in the dark, and some of it at the edge', () => {
    expect(lightBefore(guard, () => 1, CLEAR, T)).toBe(1);
    expect(lightBefore(guard, () => 0, CLEAR, T)).toBe(0);
    // Light from 3 on ahead, along -z: he himself and the nearest three of nine places are nearer than that.
    expect(lightBefore(guard, ({ z }) => (z < -3 ? 1 : 0), CLEAR, T)).toBeCloseTo(0.6, 9);
    // And turned about, he looks into the dark.
    expect(lightBefore({ ...guard, yaw: Math.PI }, ({ z }) => (z < -3 ? 1 : 0), CLEAR, T)).toBe(0);
  });

  it('takes no light from behind a wall', () => {
    expect(lightBefore(guard, ({ z }) => (z < -3 ? 1 : 0), (_, to) => to.z > -3, T)).toBe(0);
  });
});

describe('the light of day', () => {
  it('comes from the sun, or from the sky at large under cloud', () => {
    expect(daylightOf({ direct: { source: 'moon', direction: { x: 0, y: 1, z: 0 }, colour: 0, strength: 0.6 }, ambient: { sky: 0, ground: 0, strength: 0.9 } })).toBe(0);
    expect(daylightOf({ direct: { source: 'sun', direction: { x: 0, y: 1, z: 0 }, colour: 0, strength: 3.2 }, ambient: { sky: 0, ground: 0, strength: 2.3 } })).toBe(1);
    // A dull day: the sun at 0.4, the sky at 1.6: (1.6 − 0.9) / 1.4 = 0.5.
    expect(daylightOf({ direct: { source: 'sun', direction: { x: 0, y: 1, z: 0 }, colour: 0, strength: 0.4 }, ambient: { sky: 0, ground: 0, strength: 1.6 } })).toBeCloseTo(0.5, 9);
  });
});

describe('a guard’s hearing', () => {
  it('hears running some way off, through walls by half, walking only near, and standing still not at all', () => {
    expect(hearingOf(guard, { x: 3, y: 0, z: 0 }, 'running', CLEAR, T)).toBeCloseTo(0.5, 9);
    expect(hearingOf(guard, { x: 3, y: 0, z: 0 }, 'running', WALLED, T)).toBe(0);
    expect(hearingOf(guard, { x: 1.5, y: 0, z: 0 }, 'running', WALLED, T)).toBeCloseTo(0.5, 9);
    expect(hearingOf(guard, { x: 3, y: 0, z: 0 }, 'walking', CLEAR, T)).toBe(0);
    expect(hearingOf(guard, { x: 1, y: 0, z: 0 }, 'walking', CLEAR, T)).toBeCloseTo(0.5, 9);
    expect(hearingOf(guard, { x: 0.1, y: 0, z: 0 }, 'still', CLEAR, T)).toBe(0);
  });
});

describe('a bolt', () => {
  const body = { x: 0, y: 0, z: 0 };
  it('hits a guard’s body where it meets it, and misses over its head or beyond the stone', () => {
    const level = { from: { x: 0, y: 1, z: 5 }, way: { x: 0, y: 0, z: -1 } };
    expect(rayHitsBody(level, body, 0.5, 2, 10)).toBeCloseTo(4.5, 9);
    expect(rayHitsBody(level, body, 0.5, 2, 4)).toBeUndefined();
    expect(rayHitsBody({ ...level, from: { x: 0, y: 3, z: 5 } }, body, 0.5, 2, 10)).toBeUndefined();
    expect(rayHitsBody({ ...level, from: { x: 0.6, y: 1, z: 5 } }, body, 0.5, 2, 10)).toBeUndefined();
    expect(rayHitsBody({ from: { x: 0, y: 5, z: 0 }, way: { x: 0, y: -1, z: 0 } }, body, 0.5, 2, 10)).toBeCloseTo(3, 9);
  });
});

const nothing: Percept = { sight: 0, hearing: 0, player: { x: 1, y: 0, z: 2 }, canTouch: false, struck: false, arrived: false };
/** Thinks for a while in steps of a tenth of a second, with the same percept. */
function thinkFor(mind: Mind, percept: Partial<Percept>, seconds: number) {
  let caught = false;
  for (let k = 0; k < Math.round(seconds * 10); k++) {
    const next = think(mind, { ...nothing, ...percept }, 0.1, T);
    mind = next.mind;
    caught ||= next.caught;
  }
  return { mind, caught };
}

describe('a guard’s mind', () => {
  it('grows unsure, then sure, as it keeps seeing the player', () => {
    // 0.5 a second: 0.2 after 0.4 s, still on patrol; 0.4 after 0.8 s, suspicious.
    let { mind } = thinkFor(CALM, { sight: 0.5 }, 0.4);
    expect(mind.state).toBe('patrolling');
    expect(mind.awareness).toBeCloseTo(0.2, 9);
    ({ mind } = thinkFor(mind, { sight: 0.5 }, 0.4));
    expect(mind.state).toBe('suspicious');
    // From 0.4 at 1 a second: 0.65 after 0.3 s, when it goes to look; 1 after 0.6 s, when it gives chase.
    ({ mind } = thinkFor(mind, { sight: 1 }, 0.3));
    expect(mind.state).toBe('searching');
    ({ mind } = thinkFor(mind, { sight: 1 }, 0.3));
    expect(mind.state).toBe('chasing');
    expect(mind.lastKnown).toEqual(nothing.player);
  });

  it('forgets what it barely saw, and goes back to its round', () => {
    let { mind } = thinkFor(CALM, { sight: 0.4 }, 1);
    expect(mind.state).toBe('suspicious');
    // 0.4 forgotten at 0.5 a second: gone after 0.8 s.
    ({ mind } = thinkFor(mind, {}, 0.7));
    expect(mind.state).toBe('suspicious');
    ({ mind } = thinkFor(mind, {}, 0.2));
    expect(mind.state).toBe('returning');
    ({ mind } = thinkFor(mind, { arrived: true }, 0.1));
    expect(mind).toEqual(CALM);
  });

  it('catches a player it can lay its hands on while chasing, and only then', () => {
    const chasing: Mind = { state: 'chasing', awareness: 1, timer: 2, lastKnown: undefined };
    expect(think(chasing, { ...nothing, sight: 1, canTouch: true }, 0.1, T).caught).toBe(true);
    expect(think(chasing, { ...nothing, sight: 1 }, 0.1, T).caught).toBe(false);
    expect(think({ ...CALM, awareness: 0.5 }, { ...nothing, sight: 1, canTouch: true }, 0.1, T).caught).toBe(false);
  });

  it('loses the player after 2 s out of sight, searches where it last saw them for 3 s once there, and gives up', () => {
    let { mind } = thinkFor({ state: 'chasing', awareness: 1, timer: 2, lastKnown: undefined }, { sight: 1, player: { x: 5, y: 0, z: 5 } }, 0.5);
    ({ mind } = thinkFor(mind, { player: { x: 9, y: 0, z: 9 } }, 1.9));
    expect(mind.state).toBe('chasing');
    ({ mind } = thinkFor(mind, {}, 0.2));
    expect(mind.state).toBe('searching');
    expect(mind.lastKnown).toEqual({ x: 5, y: 0, z: 5 });
    // On the way there the search's time does not run.
    ({ mind } = thinkFor(mind, {}, 10));
    expect(mind.state).toBe('searching');
    ({ mind } = thinkFor(mind, { arrived: true }, 2.9));
    expect(mind.state).toBe('searching');
    ({ mind } = thinkFor(mind, { arrived: true }, 0.1));
    expect(mind.state).toBe('returning');
  });

  it('looks into a noise, but gives chase only on what it sees', () => {
    const { mind } = thinkFor(CALM, { hearing: 1 }, 5);
    expect(mind.state).toBe('searching');
    expect(mind.awareness).toBeCloseTo(0.95, 9);
  });

  it('goes down for 4 s when a bolt hits it, then gets up searching where the shot came from', () => {
    const chasing: Mind = { state: 'chasing', awareness: 1, timer: 2, lastKnown: undefined };
    let { mind } = think(chasing, { ...nothing, struck: true, player: { x: 7, y: 0, z: 1 } }, 0.1, T);
    expect(mind.state).toBe('stunned');
    // Seeing the player while down changes nothing, and catches no one.
    let caught: boolean;
    ({ mind, caught } = thinkFor(mind, { sight: 1, canTouch: true }, 3.9));
    expect([mind.state, caught]).toEqual(['stunned', false]);
    ({ mind } = thinkFor(mind, {}, 0.2));
    expect(mind.state).toBe('searching');
    expect(mind.lastKnown).toEqual({ x: 7, y: 0, z: 1 });
  });
});
