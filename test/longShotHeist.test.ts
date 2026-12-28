// The long shot in a heist (src/heist/games/longShot.ts, src/minigames/longshot/laid.ts): at Bearbridge, Mouse puts it
// together on her last beat before Fox's last, in an earlier round, and Fox shoots it on his last, from the same roof.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { placeGames } from '../src/heist/games';
import { longShotShot, longShotTogether } from '../src/heist/games/longShot';
import type { Beat, Plan } from '../src/heist/plan';
import type { LaidLongShot } from '../src/minigames/longshot/laid';
import { longshot } from '../src/minigames/longshot/onPage';
import type { LongRun } from '../src/minigames/longshot/longshot';
import { rangeOn } from '../src/minigames/longshot/scene';
import { NOTHING_ASKED } from '../src/minigames/frame';
import type { OpenCastle } from '../src/castle/createCastle';
import type { Player } from '../src/player/movement';
import { createRopes } from '../src/ropes/ropes';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';
import { longShooter, TICK } from './helpers/longShooters';

const all = (placing: Generator<void, Plan>): Plan => { for (;;) { const next = placing.next(); if (next.done) return next.value; } };
const partOf = ({ game }: Beat) => (game?.name === 'longshot' ? (game.laid as LaidLongShot).part : undefined);
const lastOf = (beats: readonly Beat[], who: string) => beats.map((beat, i) => (beat.who === who && beat.kind !== 'out' ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
/** Where the beat came to as the part began: no more than the walk's own place. */
const walking = { x: 1, y: 2, z: 3, yaw: 0.5 } as unknown as Player;

describe('the long shot in Bearbridge’s heist, seed 3', () => {
  let castle: HeistCastle;
  let plan: Plan;
  heistInHooks(3, (own) => { castle = own; }, castleNamed('bearbridge')!.recipe);
  beforeAll(() => { plan = all(placeGames(castle.plan, castle.dressed, castle.level, castle.names)); }, 60_000);

  it('has Mouse put it together on her last beat before Fox’s last, in a round before his, and Fox shoot it on his last', () => {
    const { beats } = plan;
    const [together, shot] = [beats.findIndex((beat) => partOf(beat) === 'together'), beats.findIndex((beat) => partOf(beat) === 'shot')];
    // Once each.
    expect(beats.filter((beat) => partOf(beat)).length).toBe(2);
    const fox = lastOf(beats, 'fox');
    expect(shot).toBe(fox);
    expect(beats[together].who).toBe('mouse');
    expect(beats[together].round!).toBeLessThan(beats[fox].round!);
    // Hers is the last of hers that is so.
    expect(beats.some((beat, i) => i > together && i < fox && beat.who === 'mouse' && beat.kind !== 'out' && beat.round! < beats[fox].round!)).toBe(false);
    // In the rooms the beats end in, on the very same roof.
    for (const i of [together, shot]) expect(beats[i].game!.room).toBe(beats[i].where.room);
    expect((beats[shot].game!.laid as LaidLongShot).roof).toBe((beats[together].game!.laid as LaidLongShot).roof);
  });

  it('is at Bearbridge only, before Fox’s last beat in a round before his, and the shot on his last and no other', () => {
    const bare = castle.plan.beats;
    const i = plan.beats.findIndex((beat) => partOf(beat) === 'together');
    const fox = lastOf(bare, 'fox');
    const asked = (beats: readonly Beat[], k: number) => ({ room: beats[k].where.room, round: 2 as const, seed: 1, beat: beats[k], beats });
    const at = { dressed: castle.dressed, level: castle.level };
    expect(all(longShotTogether.place(at, asked(bare, i)) as Generator<void, never>)).toBeDefined();
    // Not in another house's castle.
    const elsewhere = { ...castle.dressed, plan: { ...castle.dressed.plan, recipe: { ...castle.dressed.plan.recipe, house: 'drool' as const } } };
    expect(all(longShotTogether.place({ ...at, dressed: elsewhere }, asked(bare, i)) as Generator<void, never>)).toBeUndefined();
    // Not where Fox's last beat is in the same round as hers, for that round would have only one of them.
    const same = bare.map((beat, k) => (k === fox ? { ...beat, round: bare[i].round } : beat));
    expect(all(longShotTogether.place(at, asked(same, i)) as Generator<void, never>)).toBeUndefined();
    // The shot: on Fox's last beat once hers is put together, and on no beat of his before that last.
    const placed = plan.beats.map((beat, k) => (k === fox ? bare[k] : beat));
    expect(all(longShotShot.place(at, asked(placed, fox)) as Generator<void, never>)).toBeDefined();
    const earlier = [...placed.slice(0, fox + 1), { ...bare[fox], where: { ...bare[fox].where } }];
    expect(all(longShotShot.place(at, asked(earlier, fox)) as Generator<void, never>)).toBeUndefined();
  });

  it('is played on the roof: Fox’s hit leaves the rope, and each part ends where its beat came to', () => {
    const beat = plan.beats.find((one) => partOf(one) === 'shot')!;
    const laid = beat.game!.laid as LaidLongShot;
    const ropes = createRopes();
    const open = { ...castle, ropes } as unknown as OpenCastle;
    // Mouse's: by itself, as nothing is done, the lock's help puts the pieces in and Dog winds.
    const together = longshot.beginLaid!(open, { ...laid, part: 'together' })!;
    together.joins!(walking);
    expect(together.isCutTo).toBe(true);
    for (let i = 0; i < 200 / TICK && !together.result; i++) together.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
    expect(together.result).toBeDefined();
    expect(together.body).toMatchObject({ x: 1, y: 2, z: 3, yaw: 0.5 });
    expect(ropes.all.length).toBe(0);
    // Fox's: from the edge, at the post.
    const shot = longshot.beginLaid!(open, laid)! as typeof together & { run: LongRun };
    shot.joins!(walking);
    expect(Math.hypot(shot.body.x - laid.roof.shoots.x, shot.body.z - laid.roof.shoots.z)).toBeLessThan(0.3);
    const shooter = longShooter('master', rangeOn(laid.roof, laid.round, laid.seed), 1);
    for (let i = 0; i < 120 / TICK && !shot.result; i++) shot.tick(TICK, shooter(shot.run));
    expect(shot.run.flown!.isHit).toBe(true);
    expect(ropes.all.map(({ ends }) => ends)).toEqual([laid.roof.rope.ends]);
    expect(shot.ends).toMatchObject({ x: 1, y: 2, z: 3, yaw: 0.5 });
  });
});
