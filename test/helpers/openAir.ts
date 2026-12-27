import type { Course, OpenWindow, Place } from '../../src/minigames/glide/course';
import { SPACING } from '../../src/minigames/glide/course';
import type { Glide, Hoop } from '../../src/minigames/glide/hoops';
import type { Round } from '../../src/minigames/frame';

/** A window at the origin in a wall that looks along +z, with a floor behind it, for ways drawn by hand. */
export const WINDOW: OpenWindow = { x: 0, y: 7, z: 0, room: 'chamber', cell: 'cell', out: [0, 1], width: 0.84, foot: 6.5, top: 7.5, inside: { x: 0, y: 6, z: -1.3, yaw: 0 } };

/** A way straight in along -z, so long, going down by `slope` for each unit of the ground, or bent by `bend` radians a unit to the left; with `air` all round it. */
export function openWay({ length = 60, slope = 0.19, bend = 0, air = 3.2, round = 1 as Round, seed = 1 } = {}): Course {
  const back: Place[] = [{ x: WINDOW.x, y: WINDOW.y, z: WINDOW.z }];
  const flat = SPACING / Math.hypot(1, slope);
  let yaw = 0;
  for (let i = 0; i < length / SPACING; i++) {
    const last = back.at(-1)!;
    // Backwards: from the window out, turning the other way.
    yaw -= bend * SPACING;
    back.push({ x: last.x + Math.sin(yaw) * flat, y: last.y + slope * flat, z: last.z + Math.cos(yaw) * flat });
  }
  return { window: WINDOW, round, seed, length, points: back.reverse(), air: back.map(() => air) };
}

export const still = (s: number, more: Partial<Hoop> = {}): Hoop => ({ s, right: 0, up: 0, radius: 1.2, moves: 0, takes: 5, phase: 0, ...more });
export const glideOf = (course: Course, hoops: readonly Hoop[], room = 2.8): Glide => ({ course, hoops, beams: [], tube: course.air.map(() => room) });
