// The goose who stayed when the rest went out on the lake (src/castle/stayedBehind.ts): by the fire of the hall where breakfast is
// laid, out of everybody's way, and asleep as anybody else in a castle is.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { buildStone, planFor, type Planned, type Stone } from '../src/castle/createCastle';
import { CUSHION } from '../src/castle/stayedBehind';
import { settle } from '../src/castle/wish';
import { createGaoler, HOW_ASLEEP } from '../src/guards/gaoler';
import { createLightSleeper, GOOSE_SAYS, SLEEPER } from '../src/heist/lightSleeper';
import { BODY_RADIUS, WALK_SPEED } from '../src/player/measures';
import type { Player } from '../src/player/movement';
import { openMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';

const goosemere = castleNamed('goosemere')!.recipe;

describe.each([1, 5, 9, 12, 14, 20])('the goose who stayed in Goosemere, seed %i', (seed) => {
  let planned: Planned;
  let stone: Stone;
  beforeAll(() => { planned = planFor(settle(goosemere, seed), seed, true); });
  beforeAll(() => { stone = buildStone(settle(goosemere, seed), seed, planned); });

  it('is by the fire of the hall where breakfast is laid, facing it', () => {
    const { sleepers: { asleep }, furnishings: { models, pieces }, lamps } = stone.dressed;
    expect(asleep).toHaveLength(1);
    const [{ room, at: [x, y], facing, how }] = asleep;
    expect(how).toBe('curled');
    expect(pieces.find(({ model }) => models[model].breakfasts)!.room).toBe(room);
    const near = lamps.filter(({ kind, room: own }) => kind === 'Fireplace' && own === room).map(({ at }) => ({ far: Math.hypot(at[0] - x, at[1] - y), way: Math.atan2(at[1] - y, at[0] - x) })).sort((a, b) => a.far - b.far)[0];
    expect(near.far).toBeLessThan(1.6);
    expect(Math.abs(near.way - facing)).toBeLessThan(0.01);
  });

  it('has room round her to creep by, on most sides', () => {
    const level = openMeshLevel(stone.level);
    const [{ at: [x, y, z] }] = stone.dressed.sleepers.asleep;
    const floor = z - CUSHION.high * 0.8;
    // Past the corners of what is met of her, which is square.
    const ring = (CUSHION.wide / 2) * Math.SQRT2 + BODY_RADIUS * 1.1;
    const free = Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6).filter((way) => !level.nearest(x + Math.cos(way) * ring, -(y + Math.sin(way) * ring), floor + 0.1, floor + 0.8, BODY_RADIUS));
    expect(free.length).toBeGreaterThanOrEqual(8);
  });
});

describe('how she sleeps', () => {
  const at = { x: 0, y: 0, z: 0, yaw: 0 };
  const by = (speed: number, crouching = false) => ({ x: metres(2.5), y: 0, z: 0, vx: speed, vz: 0, standing: true, crouching }) as Player;
  const past = (player: Player) => {
    const [own, sleeper] = [createGaoler({ at, soundness: SLEEPER.soundness, how: HOW_ASLEEP.curled }), createLightSleeper()];
    const told: string[] = [];
    for (let t = 0; t < 6; t += 1 / 30) { own.tick(1 / 30); const tells = sleeper.tick(1 / 30, own, player, () => true); if (tells) told.push(GOOSE_SAYS[tells]); }
    return told;
  };
  it('never hears one who creeps, and wakes for one who runs', () => {
    expect(past(by(WALK_SPEED * 0.5, true))).toEqual([]);
    expect(past(by(WALK_SPEED * 2))).toEqual([GOOSE_SAYS.stirs, GOOSE_SAYS.wakes, GOOSE_SAYS.sees]);
  });
});
