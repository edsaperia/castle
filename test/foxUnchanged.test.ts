// The fox is drawn and moves exactly as it did before it shared its skeleton with the rest of the crew. The record in
// test/fixtures/foxBefore.json was made from `main` at a362e15, before any of that, by this same file with RECORD_FOX=1;
// it is only made again when the fox itself is meant to change.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Doing } from '../src/crew/acts';
import { createFigure, figureGeometry } from '../src/crew/figure';
import { FOX } from '../src/crew/fox';
import { createMotion, type Pose } from '../src/crew/motion';
import { placePlayer, type Player } from '../src/player/movement';
import { blocks, drawnPlaces, shapeRecord } from './helpers/foxRecord';

const file = new URL('./fixtures/foxBefore.json', import.meta.url);
const recording = process.env.RECORD_FOX === '1';

const at = (more: Partial<Player> = {}): Player => ({ ...placePlayer(0, 0, 0, 0), standing: true, ...more });
/** Each act for a second, one after another in one motion, so that the blends between them are in it too. */
const ACTS: Record<string, (i: number) => { player: Player; doing?: Doing }> = {
  standing: () => ({ player: at() }),
  walking: (i) => ({ player: at({ vz: -0.7, z: -0.7 * i / 60 }) }),
  jogging: (i) => ({ player: at({ vz: -1.75, z: -1.75 * i / 60 }) }),
  crouching: () => ({ player: at({ crouching: true }) }),
  jumping: (i) => ({ player: at({ standing: false, y: 1, vy: 1.5 - i / 12 }) }),
  landing: () => ({ player: at() }),
  climbing: (i) => ({ player: at({ standing: false, y: i * 0.006 }), doing: { hold: { on: 'wall', out: [0, 1] } } }),
  hanging: (i) => ({ player: at({ standing: false, y: 1, z: -i * 0.005 }), doing: { hold: { on: 'ceiling' } } }),
  roping: (i) => ({ player: at({ standing: false, y: 1 + i * 0.01 }), doing: { hold: { on: 'rope', up: [0.2, 0.95, -0.24], isPulled: i > 30 } } }),
  carrying: () => ({ player: at(), doing: { isCarrying: true } }),
  throwing: (i) => ({ player: at(), doing: { threw: i === 0 } }),
  aiming: (i) => ({ player: at(), doing: { aim: { yaw: 0.4, pitch: 0.2 }, shot: i === 50 } }),
};
const numbers = ({ arms, legs, ears, head, tail, ...pose }: Pose) => [
  pose.bob, pose.lean, pose.roll, pose.twist, pose.breath, pose.cloak, pose.bow, pose.bowPitch, head.pitch, head.yaw, head.roll,
  ...[...arms, ...legs].flatMap(({ swing, spread, bend }) => [swing, spread, bend]), ...ears.flatMap(({ back, turn }) => [back, turn]), tail.sway, tail.lift, tail.curl,
].map((value) => Number(value.toFixed(4)));

function record() {
  const fox = createFigure(FOX);
  const motion = createMotion(0);
  const acts = Object.fromEntries(Object.entries(ACTS).map(([name, act]) => {
    const poses: number[][] = [];
    for (let i = 0; i < 60; i++) {
      const { player, doing } = act(i);
      motion.advance(player, 1 / 60, undefined, doing);
      if (i % 12 === 5) poses.push(numbers(motion.pose()));
    }
    fox.place(1, 0.5, 2, motion.facing);
    fox.apply(motion.pose());
    return [name, { poses, drawn: blocks(drawnPlaces(fox.object), 300) }];
  }));
  return { shape: shapeRecord(figureGeometry(FOX)), acts };
}
if (recording) writeFileSync(file, `${JSON.stringify(record())}\n`);

/** Alike to within a rounding of the fourth place. */
const alike = (now: number[], before: number[]) => {
  expect(now.length).toBe(before.length);
  const worst = Math.max(...now.map((value, i) => Math.abs(value - before[i])));
  expect(worst).toBeLessThan(0.0003);
};

describe('the fox, beside what it was before the crew', () => {
  const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as ReturnType<typeof record> : undefined;
  const now = record();

  it('has the same corners, in the same colours, on the same bones', () => {
    expect(before).toBeDefined();
    expect(now.shape.corners).toBe(before!.shape.corners);
    for (const part of ['places', 'colours', 'bones'] as const) alike(now.shape[part], before!.shape[part]);
  });

  it.each(Object.keys(ACTS))('takes the same poses, and is drawn in the same place, %s', (name) => {
    alike(now.acts[name].poses.flat(), before!.acts[name].poses.flat());
    alike(now.acts[name].drawn, before!.acts[name].drawn);
  });
});
