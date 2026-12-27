import { describe, expect, it } from 'vitest';
import { animalNamed, CREW } from '../src/crew/crew';
import { createMotion, type Pose } from '../src/crew/motion';
import { placePlayer, type Player } from '../src/player/movement';

// Paces in grid units (2 m each): a walk is 0.7 a second and the faster pace 1.75. Yaw 0 faces -z and grows to the left.
const still = (yaw = 0): Player => ({ ...placePlayer(0, 0, 0, yaw), standing: true });
const moving = (vx: number, vz: number, yaw = 0): Player => ({ ...still(yaw), vx, vz });

/**
 * Lets a motion run with one state of the player, a picture each 60th of a second, and gives every pose. The player goes
 * at its pace, unless it is `held`, as by a wall.
 */
function run(motion: ReturnType<typeof createMotion>, player: Player, seconds: number, held = false): Pose[] {
  const poses: Pose[] = [];
  let at = player;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    if (!held) at = { ...at, x: at.x + at.vx / 60, z: at.z + at.vz / 60 };
    motion.advance(at, 1 / 60);
    poses.push(motion.pose());
  }
  return poses;
}
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** What is each animal's own, worked out by hand from docs/CREW.md. */
const KNOWN: Record<string, {
  /** Strides of one leg in 4 seconds: walking 5.6 m, going 14 m at the faster pace, and creeping 3.6 m, at most one either way. */
  walking: number; jogging: number; creeping: number;
  /** How far it rolls from side to side as it walks straight, and turns its head about as it stands. */
  waddle: number; looksAbout: number;
  /** Whether its ears twitch: the dachshund's hang. */
  twitches: boolean;
  /** Its elbows bend less than this, walking: the bat always holds its paws before it. */
  elbows: number;
}> = {
  // Strides of 1.3, 2.2 and 0.9 m.
  fox: { walking: 4.3, jogging: 6.4, creeping: 4, waddle: 0, looksAbout: 0, twitches: true, elbows: 0.6 },
  // 0.45 of those: 0.585, 0.99 and 0.405 m.
  mouse: { walking: 9.6, jogging: 14.1, creeping: 8.9, waddle: 0, looksAbout: 0.12, twitches: true, elbows: 0.6 },
  // 0.35 of the fox's: 0.455, 0.77 and 0.315 m.
  bat: { walking: 12.3, jogging: 18.2, creeping: 11.4, waddle: 0.07, looksAbout: 0, twitches: true, elbows: 1.3 },
  dachshund: { walking: 12.3, jogging: 18.2, creeping: 11.4, waddle: 0.085, looksAbout: 0, twitches: false, elbows: 0.6 },
};

describe.each(CREW.map((animal) => [animal.name, animal] as const))('the %s', (name, animal) => {
  describe('which way it faces', () => {
    it('turns to face the way it walks, whichever way the camera looks', () => {
      const motion = createMotion(0, animal.habits);
      // Walking east, +x, with the camera still looking north.
      run(motion, moving(0.7, 0), 1);
      expect(wrap(motion.facing - -Math.PI / 2)).toBeCloseTo(0, 2);
      run(motion, moving(0, 0.7), 1);
      expect(Math.abs(wrap(motion.facing - Math.PI))).toBeCloseTo(0, 2);
    });

    it('turns the short way round, smoothly', () => {
      const motion = createMotion(0, animal.habits);
      run(motion, moving(-0.7, 0), 0.05);
      // West is +π/2: after a few pictures it has started that way, not the long way through -π/2.
      expect(motion.facing).toBeGreaterThan(0.05);
      expect(motion.facing).toBeLessThan(Math.PI / 2 - 0.05);
    });

    it('keeps facing where it was when it stops', () => {
      const motion = createMotion(0, animal.habits);
      run(motion, moving(0.7, 0), 1);
      const facing = motion.facing;
      run(motion, still(2), 2);
      expect(motion.facing).toBeCloseTo(facing, 6);
    });

    it('leans into a turn, and not when going straight but for its own waddle', () => {
      const [motion, straightOn] = [createMotion(0, animal.habits), createMotion(0, animal.habits)];
      const straight = run(motion, moving(0, -1.75), 1).at(-1)!;
      expect(Math.abs(straight.roll)).toBeLessThan(0.01 + KNOWN[name].waddle);
      // Turning left, towards -x, at the faster pace: the body leans left, which is a positive roll, beside one that
      // goes the same way in the same stride without turning.
      run(straightOn, moving(0, -1.75), 1);
      const on = run(straightOn, moving(0, -1.75), 0.08).at(-1)!;
      const turning = run(motion, moving(-1.75, 0), 0.08).at(-1)!;
      expect(turning.roll - on.roll).toBeGreaterThan(0.05);
    });
  });

  describe('the paces', () => {
    it('swings legs and arms opposite each other when walking, and not when still', () => {
      const motion = createMotion(0, animal.habits);
      const walking = run(motion, moving(0, -0.7), 2);
      for (const pose of walking.slice(30)) {
        expect(pose.legs[0].swing).toBeCloseTo(-pose.legs[1].swing, 6);
        // The left arm goes forward with the right leg.
        expect(Math.sign(pose.arms[0].swing - pose.arms[1].swing)).not.toBe(Math.sign(pose.legs[0].swing) || 2);
      }
      expect(spread(walking.map(({ legs }) => legs[0].swing))).toBeGreaterThan(0.6);
      const resting = run(motion, still(), 3).slice(60);
      expect(spread(resting.map(({ legs }) => legs[0].swing))).toBeLessThan(0.01);
    });

    it('takes strides as long as its legs, so the feet do not slide', () => {
      // Count the swings of one leg forward over 4 seconds: a walk goes 5.6 m and the faster pace 14 m.
      const strides = (pace: number) => {
        const swings = run(createMotion(0, animal.habits), moving(0, -pace), 4).map(({ legs }) => legs[0].swing);
        return swings.filter((swing, i) => i > 0 && swings[i - 1] < 0 && swing >= 0).length;
      };
      expect(Math.abs(strides(0.7) - KNOWN[name].walking)).toBeLessThanOrEqual(1);
      expect(Math.abs(strides(1.75) - KNOWN[name].jogging)).toBeLessThanOrEqual(1);
    });

    it('counts a step each time a leg is furthest forward, and none standing still', () => {
      const motion = createMotion(0, animal.habits);
      const [forward, counted]: number[][] = [[], []];
      const swings: (readonly [number, number])[] = [];
      for (let i = 0; i < 240; i++) {
        const before = motion.steps;
        motion.advance({ ...moving(0, -0.7), z: (-0.7 * i) / 60 }, 1 / 60);
        if (motion.steps > before) counted.push(i);
        const { legs } = motion.pose();
        swings.push([legs[0].swing, legs[1].swing]);
      }
      for (let i = 60; i < 239; i++) for (const leg of [0, 1] as const) if (swings[i - 1][leg] < swings[i][leg] && swings[i][leg] >= swings[i + 1][leg]) forward.push(i);
      expect(forward.length).toBeGreaterThan(4);
      for (const own of forward) expect(Math.min(...counted.map((step) => Math.abs(step - own))), `picture ${own}`).toBeLessThanOrEqual(3);
      expect(counted.filter((step) => step >= 60).length - forward.length).toBeLessThanOrEqual(1);
      const before = motion.steps;
      run(motion, { ...moving(0, 0), z: (-0.7 * 239) / 60 }, 2);
      expect(motion.steps).toBe(before);
    });

    it('does not walk on the spot against a wall, though it still turns to face it', () => {
      const motion = createMotion(0, animal.habits);
      const pushing = run(motion, moving(0.7, 0), 2, true).slice(30);
      expect(spread(pushing.map(({ legs }) => legs[0].swing))).toBeLessThan(0.01);
      expect(wrap(motion.facing - -Math.PI / 2)).toBeCloseTo(0, 2);
    });

    it('jogs with bent arms, a longer swing and a forward lean', () => {
      const walk = run(createMotion(0, animal.habits), moving(0, -0.7), 2).slice(30);
      const jog = run(createMotion(0, animal.habits), moving(0, -1.75), 2).slice(30);
      const most = (poses: Pose[], read: (pose: Pose) => number) => Math.max(...poses.map(read));
      expect(most(jog, ({ legs }) => legs[0].swing)).toBeGreaterThan(most(walk, ({ legs }) => legs[0].swing) + 0.15);
      expect(most(jog, ({ arms }) => arms[0].bend)).toBeGreaterThan(1);
      expect(most(walk, ({ arms }) => arms[0].bend)).toBeLessThan(KNOWN[name].elbows);
      expect(jog[0].lean).toBeGreaterThan(walk[0].lean + 0.1);
    });
  });

  describe('standing still', () => {
    it('breathes, sways its tail, and twitches an ear now and then', () => {
      const poses = run(createMotion(0, animal.habits), still(), 12);
      expect(spread(poses.map(({ breath }) => breath))).toBeGreaterThan(0.5);
      expect(spread(poses.map(({ tail }) => tail.sway))).toBeGreaterThan(0.3);
      // A twitch is an ear laid back quickly, for a moment, on one side.
      const twitches = (side: 0 | 1) => poses.filter(({ ears }, i) => i > 0 && ears[side].back > 0.4 && poses[i - 1].ears[side].back <= 0.4).length;
      expect(twitches(0) + twitches(1)).toBeGreaterThanOrEqual(KNOWN[name].twitches ? 2 : 0);
      expect(twitches(0) + twitches(1)).toBeLessThanOrEqual(KNOWN[name].twitches ? 8 : 0);
    });

    it('turns its head towards where the camera looks, as far as a neck goes', () => {
      const motion = createMotion(0, animal.habits);
      run(motion, still(0.5), 2);
      expect(Math.abs(motion.pose().head.yaw - 0.5 * 0.6)).toBeLessThan(0.005 + KNOWN[name].looksAbout);
      // Looking right behind it, the head stops at the neck's limit.
      run(motion, still(Math.PI), 2);
      expect(Math.abs(motion.pose().head.yaw)).toBeLessThanOrEqual(0.7 * 0.6 + KNOWN[name].looksAbout + 1e-9);
    });

    it('is the same for the same inputs', () => {
      expect(run(createMotion(0, animal.habits), still(), 5)).toEqual(run(createMotion(0, animal.habits), still(), 5));
    });
  });

  describe('crouching', () => {
    const crouched = (player: Player): Player => ({ ...player, crouching: true });

    it('lowers the hips about 0.22 m (0.11), bends the knees and leans forward, and stands again', () => {
      const motion = createMotion(0, animal.habits);
      const up = run(motion, still(), 1).at(-1)!;
      const down = run(motion, crouched(still()), 1).at(-1)!;
      expect(up.bob - down.bob).toBeCloseTo(0.11, 2);
      expect(down.legs[0].bend).toBeGreaterThan(up.legs[0].bend + 1);
      expect(down.lean).toBeGreaterThan(up.lean + 0.3);
      expect(Math.abs(run(motion, still(), 1).at(-1)!.bob - up.bob)).toBeLessThan(0.01);
    });

    it('takes short, low strides: about 0.9 m each for the fox', () => {
      // 3.6 m in 4 seconds.
      const swings = run(createMotion(0, animal.habits), crouched(moving(0, -0.45)), 4).map(({ legs }) => legs[0].swing);
      const strides = swings.filter((swing, i) => i > 0 && swings[i - 1] < 0.75 && swing >= 0.75).length;
      expect(Math.abs(strides - KNOWN[name].creeping)).toBeLessThanOrEqual(1);
    });
  });

  describe('falling and landing', () => {
    const falling = (vy: number): Player => ({ ...still(), standing: false, vy });

    it('throws its arms out and its tail up while it falls', () => {
      const motion = createMotion(0, animal.habits);
      run(motion, still(), 1);
      const resting = motion.pose();
      const air = run(motion, falling(-2), 0.5).at(-1)!;
      expect(air.arms[0].spread).toBeGreaterThan(resting.arms[0].spread + 0.5);
      expect(air.tail.lift).toBeGreaterThan(resting.tail.lift + 0.3);
    });

    it('does not flinch at the top of a step: a moment off the ground is not a fall', () => {
      const motion = createMotion(0, animal.habits);
      run(motion, still(), 1);
      const resting = motion.pose();
      const air = run(motion, falling(-0.3), 0.05).at(-1)!;
      expect(air.arms[0].spread).toBeLessThan(resting.arms[0].spread + 0.1);
    });

    it('crouches as it lands, more after a longer fall, and stands again within half a second', () => {
      const land = (vy: number) => {
        const motion = createMotion(0, animal.habits);
        run(motion, still(), 1);
        run(motion, falling(vy), 0.5);
        return run(motion, still(), 0.6);
      };
      const [soft, hard] = [land(-1), land(-4)];
      const deepest = (poses: Pose[]) => Math.min(...poses.map(({ bob }) => bob));
      expect(deepest(hard)).toBeLessThan(-0.05);
      expect(deepest(hard)).toBeLessThan(deepest(soft) - 0.02);
      expect(Math.max(...hard.map(({ legs }) => legs[0].bend))).toBeGreaterThan(0.6);
      expect(Math.abs(hard.at(-1)!.bob)).toBeLessThan(0.01);
    });
  });

  describe('poses set by something else', () => {
    it('take the place of the motion\'s own, joint by joint', () => {
      const motion = createMotion(0, animal.habits);
      run(motion, moving(0, -0.7), 1);
      const own = motion.pose();
      const aiming = motion.pose({ arms: [{ swing: 1.5, spread: 0, bend: 0.3 }, { swing: 1.5, spread: 0, bend: 0 }] });
      expect(aiming.arms[0].swing).toBe(1.5);
      expect(aiming.legs).toEqual(own.legs);
    });
  });
});

describe('each one\'s own ways', () => {
  it('has the mouse sniff now and then, only standing', () => {
    const { habits } = animalNamed('mouse');
    const sniffs = run(createMotion(0, habits), still(), 8).map(({ fidget }) => fidget);
    expect(Math.max(...sniffs)).toBeGreaterThan(0.5);
    // Every 3.7 s for under a second: most of the time it does not.
    expect(sniffs.filter((sniff) => sniff < 0.01).length / sniffs.length).toBeGreaterThan(0.6);
    expect(Math.max(...run(createMotion(0, habits), moving(0, -0.7), 8).slice(60).map(({ fidget }) => fidget))).toBeLessThan(0.05);
  });

  it('has the dachshund wag, quicker than the fox sways, and its ears swing as it goes', () => {
    const turns = (name: string) => {
      const sways = run(createMotion(0, animalNamed(name).habits), still(), 10).map(({ tail }) => tail.sway);
      return sways.filter((sway, i) => i > 0 && Math.sign(sway) !== Math.sign(sways[i - 1])).length;
    };
    // 11 radians a second is 1.75 wags, so 35 turns through the middle in 10 seconds.
    expect(turns('dachshund')).toBeGreaterThan(30);
    expect(turns('fox')).toBeLessThan(12);
    const ears = (player: Player) => spread(run(createMotion(0, animalNamed('dachshund').habits), player, 4).slice(60).map(({ ears: [left] }) => left.back));
    expect(ears(moving(0, -1.75))).toBeGreaterThan(0.6);
    expect(ears(still())).toBeLessThan(0.01);
  });

  it('has the bat beat its wings when it falls, and not when it stands', () => {
    const { habits } = animalNamed('bat');
    const motion = createMotion(0, habits);
    expect(spread(run(motion, still(), 4).map(({ cloak }) => cloak))).toBeLessThan(0.01);
    expect(spread(run(motion, { ...still(), standing: false, vy: -2 }, 2).slice(60).map(({ cloak }) => cloak))).toBeGreaterThan(0.6);
  });

  it('changes with the animal at once, in the middle of a walk', () => {
    let habits = animalNamed('fox').habits;
    const motion = createMotion(0, () => habits);
    run(motion, moving(0, -0.7), 1);
    habits = animalNamed('dachshund').habits;
    const swings = run(motion, moving(0, -0.7), 4).map(({ legs }) => legs[0].swing);
    // 5.6 m at 0.455 m a stride.
    expect(Math.abs(swings.filter((swing, i) => i > 0 && swings[i - 1] < 0 && swing >= 0).length - 12.3)).toBeLessThanOrEqual(1);
  });
});
