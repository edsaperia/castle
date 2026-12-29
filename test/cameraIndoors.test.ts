// The third-person camera on the stairs of a real castle, as playtesters met them: standing at each step's turn of its
// spiral stairs and looking every way, it is seldom at the eye or right behind the head, and never in the stone.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { createFollowCamera, FOLLOW, freeShare } from '../src/player/followCamera';
import type { Level } from '../src/player/level';
import { EYE_HEIGHT } from '../src/player/measures';
import { createMeshLevel } from '../src/player/meshLevel';
import type { View } from '../src/player/walk';
import { piecesOf, withPieces } from '../src/castle/pieceLevel';
import { isInPicture, spiralsOf, walkSpiral } from './helpers/spiralWalk';
import { dressedInHooks } from './helpers/castleInHooks';

describe('the camera on the spiral stairs of castle 102', () => {
  let [dressed, level] = [] as unknown as [DressedCastle, Level];
  const eyes: View[] = [];
  dressedInHooks(settle({}, 102), 102, false, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  beforeAll(() => {
    const { plan, cells } = dressed.storeys;
    for (const { kind, bottom } of plan.stairs.filter((stair) => stair.kind === 'spiral').slice(0, 8)) {
      expect(kind).toBe('spiral');
      const [x, y] = cells.get(bottom.cell)!.centre;
      const base = (bottom.floor - 1) * 2;
      for (let k = 0; k < 8; k++) {
        const [px, pz] = [x + 0.65 * Math.cos((k * Math.PI) / 4), -(y + 0.65 * Math.sin((k * Math.PI) / 4))];
        const step = level.surfaceBelow(px, pz, base + 1.9, base - 0.1);
        if (step === undefined) continue;
        for (let turn = 0; turn < 8; turn++) eyes.push({ x: px, y: step + 0.8, z: pz, yaw: (turn * Math.PI) / 4, pitch: 0 });
      }
    }
  }, 60_000);

  it('has far more pictures with a view than the usual place behind the shoulder would give', () => {
    let [near, usuallyNear, atEye, steep] = [0, 0, 0, 0];
    for (const eye of eyes) {
      const seen = createFollowCamera(level).follow(eye, 0);
      // Nearer than 1.2 m (0.6) the head fills the picture, unless the camera has thinned it out (#201); or it is at the eye.
      if (seen.isFirstPerson || (seen.distance < 0.6 && (seen.body ?? 1) > 0.5)) near++;
      if (seen.isFirstPerson) atEye++;
      if (seen.pitch < -0.4364) steep++;
      if (1.432 * freeShare(level, [eye.x, eye.y - 0.025, eye.z], [Math.sin(eye.yaw) * 1.4 + Math.cos(eye.yaw) * 0.2, 0.225, Math.cos(eye.yaw) * 1.4 - Math.sin(eye.yaw) * 0.2]) < 0.6) usuallyNear++;
      if (!seen.isFirstPerson) expect(level.nearest(seen.x, seen.z, seen.y - 0.05, seen.y + 0.05, 0.05)).toBeUndefined();
    }
    console.log(`${eyes.length} looks about on spiral stairs: at the eye or right behind the head ${near} (at the eye ${atEye}), more than 25° down ${steep}, and by the usual line alone ${usuallyNear}`);
    expect(eyes.length).toBeGreaterThan(300);
    expect(near).toBeLessThan(usuallyNear / 3);
  });

  it('shows the next steps to whoever goes down, and the animal on them: in none of the pictures before', () => {
    const all = spiralsOf(dressed.storeys).slice(0, 8).flatMap((stair) => {
      const own = walkSpiral(level, stair, true, createFollowCamera(level));
      // Never in one bound.
      for (let k = 1; k < own.length; k++) expect(Math.abs(own[k].seen.pitch - own[k - 1].seen.pitch)).toBeLessThan(0.03);
      // The first quarter of a turn is what it learns the slope from.
      return own.slice(Math.ceil(own.length / 4));
    });
    const shown = all.filter(({ shows }) => shows >= 0.25).length / all.length;
    const drawn = all.filter(({ seen }) => (seen.body ?? 1) > 0.25).length / all.length;
    console.log(`${all.length} pictures down spiral stairs: some of the next steps in ${(shown * 100).toFixed(0)}% of them, the animal in ${(drawn * 100).toFixed(0)}%`);
    expect(all.length).toBeGreaterThan(500);
    expect(shown).toBeGreaterThan(0.85);
    expect(drawn).toBeGreaterThan(0.85);
    // Never so far down as to see nothing else.
    for (const { seen } of all) expect(seen.pitch).toBeGreaterThan(-0.63);
  });

  // Strangers saw "mostly a picture of brick, and no telling which way one faces" (#353, #366).
  it.each([['up', false], ['down', true]] as const)('stands across the well as one goes %s, with the whole animal and the steps before it, and swings round no faster than one can follow', (_, isDown) => {
    const known = withPieces(level, piecesOf(dressed));
    let turns = 0;
    const all = spiralsOf(dressed.storeys).slice(0, 8).flatMap((stair) => {
      // On the steps themselves, and not on the floor under the first of them.
      const own = walkSpiral(known, stair, isDown, createFollowCamera(known)).filter(({ eye }) => eye.y - EYE_HEIGHT > stair.base + 0.2 && eye.y - EYE_HEIGHT < stair.base + 1.8).slice(20);
      const round = own.map(({ eye, seen }) => Math.atan2(Math.sin(seen.yaw - eye.yaw), Math.cos(seen.yaw - eye.yaw)));
      for (let k = 1; k < own.length; k++) if (Math.abs(round[k] - round[k - 1]) > FOLLOW.swings.fastest / 60 + 1e-6) turns++;
      return own;
    });
    const share = (is: (one: (typeof all)[number]) => boolean) => all.filter(is).length / all.length;
    expect(all.length).toBeGreaterThan(300);
    expect(turns).toBe(0);
    // Two metres off, drawn whole, with its head and its middle in the picture.
    expect(share(({ seen }) => seen.distance > 0.85 && (seen.body ?? 1) > 0.95)).toBeGreaterThan(0.95);
    expect(share(({ eye, seen }) => [0.1, -0.35].every((over) => isInPicture(seen, [eye.x, eye.y + over, eye.z])))).toBeGreaterThan(0.95);
    expect(share(({ shows }) => shows >= 0.25)).toBeGreaterThan(0.95);
  });

  // A plain brown screen (#161): the newel was right behind them, and the wall all there was to see.
  it('has the animal in the picture of one who turns to the wall with their back to the newel', () => {
    const known = withPieces(level, piecesOf(dressed));
    let [looked, nobody] = [0, 0];
    for (const { base, x, z } of spiralsOf(dressed.storeys).slice(0, 3)) {
      for (let k = 0; k < 16; k++) {
        const angle = (k * Math.PI) / 8;
        const [px, pz] = [x + 0.35 * Math.cos(angle), z + 0.35 * Math.sin(angle)];
        const step = known.surfaceBelow(px, pz, base + 1.8, base + 0.2);
        const out = Math.atan2(-Math.cos(angle), -Math.sin(angle));
        // Not where a doorway is before them.
        if (step === undefined || known.nearest(px, pz, step + 0.25, step + 0.8, 0.12) || !known.cast!(px, step + 0.8, pz, Math.cos(angle), 0, Math.sin(angle), 1)) continue;
        for (const from of [-1, 1]) {
          const camera = createFollowCamera(known);
          const look = (yaw: number) => camera.follow({ x: px, y: step + EYE_HEIGHT, z: pz, yaw, pitch: 0 }, 1 / 20);
          for (let i = 0; i < 10; i++) look(out + (from * Math.PI) / 4);
          for (let i = 1; i <= 7; i++) look(out + (from * Math.PI * (7 - i)) / 28);
          let seen = look(out);
          for (let i = 0; i < 15; i++) seen = look(out);
          looked++;
          if ((seen.body ?? 1) < 0.5) nobody++;
        }
      }
    }
    console.log(`${looked} looks at the wall from by the newel: nobody in the picture in ${nobody}`);
    expect(looked).toBeGreaterThan(20);
    expect(nobody).toBe(0);
  });
});
