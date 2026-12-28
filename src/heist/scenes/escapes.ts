// How each of the crew gets away at the end of a heist, as shots found in the castle as it is (Ed, 2026-12-27: "The final
// scene with a shot of each character should be each of them escaping"): the fox down the outside wall it came up, the bat
// off the highest roof into the sky, the mouse in its chest on a cart down the road from the gate, and the dachshund up
// out of the ground, away from the walls, among the trees where there are any. Plain numbers: where the body, what it
// carries, the cart and the camera are, at a time. Places are the drawing's: y up.
import type { Approach } from '../../castle/approach';
import type { SecretPassage } from '../../castle/secretPassage';
import type { Doing } from '../../crew/acts';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { CrewName } from '../ask';
import { ease, type Spot } from './shots';

/** What there is to get away from, and by. */
export interface Outside {
  readonly level: Level;
  /** Where the fox came up the wall: its feet at the foot of the climb, and the way out from the wall. */
  readonly wall?: { readonly foot: Spot; readonly out: { readonly x: number; readonly z: number } };
  /** The middle of the gate, and the road from there, if there is one. */
  readonly gate: { readonly x: number; readonly z: number };
  readonly road?: Pick<Approach, 'path'> | null;
  /** The feet of the trees near by, and how far across the castle is. */
  readonly trees: readonly { readonly x: number; readonly z: number }[];
  readonly extent: { readonly left: number; readonly right: number; readonly low: number; readonly top: number };
  /** The castle's own passage out under its walls, where it has one: its line from the cellar, and its floor along that. */
  readonly passage?: Pick<SecretPassage, 'from' | 'out' | 'treads' | 'end' | 'mouth'> | null;
  /** Places under water, to be kept away from. */
  readonly isWet: (x: number, z: number) => boolean;
}

export interface At extends Spot { readonly yaw: number }
/** Everything there is to draw of an escape at one time. */
export interface Acted {
  readonly body: At & { readonly standing: boolean; /** Carried along: its own feet are still. */ readonly rides?: boolean; readonly crouching?: boolean; /** Below 0 it falls. */ readonly vy: number };
  readonly doing: Doing;
  /** Where the best of what they carry is, or in whose paws, on whose head. */
  readonly load: At | 'paws';
  readonly prop?: At & { readonly pitch: number; /** How many of the stones there are. */ readonly count?: number };
}
export interface Escape {
  readonly who: CrewName;
  readonly seconds: number;
  readonly prop?: 'cart' | 'earth' | 'holds';
  at(time: number): Acted;
  camera(time: number): View;
}
export type Escapes = Partial<Record<CrewName, Escape>>;

/** The stones on the wall that the fox comes down by are never more than this; and how far up the lowest is, and each over the last. */
export const MOST_HOLDS = 13;
export const HOLDS = { first: metres(0.6), apart: metres(0.42) } as const;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const share = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));
/** The yaw to face from one place to another. */
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(from.x - to.x, from.z - to.z);
const ahead = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
/** A camera at a place, turned to look at another. */
export function lookAt(from: Spot, to: Spot): View {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  return { ...from, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
/** Whether nothing stands between two places. */
export function isClear(level: Level, a: Spot, b: Spot): boolean {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const long = Math.hypot(dx, dy, dz);
  return long < 1e-6 || !level.cast?.(a.x, a.y, a.z, dx / long, dy / long, dz / long, long);
}
/** Whether a camera has air about it. */
const isAiry = (level: Level, { x, y, z }: Spot, air = metres(0.3)) => !level.nearest(x, z, y - air, y + air, air);
const groundAt = (level: Level, x: number, z: number, near: number, up = 3, down = 6) => level.surfaceBelow(x, z, near + up, near - down);

/** The fox: down the last of the wall, a drop, and off into the dark with its back to the castle. */
export function foxAway({ level, wall }: Outside): Escape | undefined {
  if (!wall) return undefined;
  const { foot, out } = wall;
  const ground = groundAt(level, foot.x, foot.z, foot.y, 0.2, 40);
  if (ground === undefined) return undefined;
  const inwards = Math.atan2(out.x, out.z);
  // As high as the wall is bare over it.
  const reach = metres(1.5);
  const isWall = (y: number) => {
    const hit = level.cast?.(foot.x + out.x * reach, y, foot.z + out.z * reach, -out.x, 0, -out.z, reach + metres(0.7));
    return hit !== undefined && Math.abs(hit.distance - reach - metres(0.3)) < metres(0.3);
  };
  let high = metres(1.2);
  while (high < metres(3.6) && isWall(ground + high + metres(1.5))) high += metres(0.2);
  const drops = metres(0.85);
  // The way it came was by stones in the wall, and it goes down by them: a stranger saw it come down a bare one (#569).
  // They go up as far as the wall is bare: to a window's sill, where there is one.
  const wallAt = (y: number) => (level.cast?.(foot.x + out.x * reach, y, foot.z + out.z * reach, -out.x, 0, -out.z, reach + metres(0.7))?.distance ?? Infinity) - reach;
  const face = wallAt(ground + metres(0.9));
  // At its own height there is no wall, as before an arch: no stones then.
  let count = Number.isFinite(face) ? 1 : 0;
  while (count > 0 && count < MOST_HOLDS && HOLDS.first + count * HOLDS.apart < high + metres(1.5) && Math.abs(wallAt(ground + HOLDS.first + count * HOLDS.apart) - face) < metres(0.05)) count++;
  const holds = { x: foot.x - out.x * face, y: ground, z: foot.z - out.z * face, yaw: inwards, pitch: 0, count };
  // It runs to whichever side has the clearer ground, a little out from the wall.
  const runs = (turn: number) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const way = { x: out.x * c - out.z * s, z: out.x * s + out.z * c };
    const path: Spot[] = [{ x: foot.x, y: ground, z: foot.z }];
    for (let far = 0.25; far <= metres(6); far += 0.25) {
      const [x, z] = [foot.x + way.x * far, foot.z + way.z * far];
      const last = path.at(-1)!;
      const y = groundAt(level, x, z, last.y, 0.5, 1.2);
      if (y === undefined || Math.abs(y - last.y) > 0.3 || level.nearest(x, z, y + 0.25, y + 0.8, 0.16)) break;
      path.push({ x, y, z });
    }
    return path;
  };
  const chest = (y: number): Spot => ({ x: foot.x, y: y + metres(1), z: foot.z });
  let best: { path: Spot[]; camera: Spot; worth: number } | undefined;
  for (const turn of [1.0, -1.0, 0.6, -0.6, 1.35, -1.35, 0.2]) {
    const path = runs(turn);
    for (const side of [Math.sign(turn) * 0.45 || 0.5, -Math.sign(turn) * 0.5 || -0.5, 0.1]) {
      for (const far of [metres(4.6), metres(3.4), metres(2.4)]) {
        const [c, s] = [Math.cos(side), Math.sin(side)];
        const [x, z] = [foot.x + (out.x * c - out.z * s) * far, foot.z + (out.x * s + out.z * c) * far];
        const under = groundAt(level, x, z, ground, 1, 4) ?? ground - metres(1);
        const camera = { x, y: Math.max(under + metres(0.9), ground + metres(0.5)), z };
        if (!isAiry(level, camera) || !isClear(level, camera, chest(ground)) || !isClear(level, camera, chest(ground + high))) continue;
        // It runs by the camera, not into it.
        if (path.some((one) => Math.hypot(one.x - x, one.z - z) < metres(1.7))) continue;
        const worth = path.length * 0.3 + far - Math.abs(Math.abs(side) - 0.45);
        if (!best || worth > best.worth) best = { path, camera, worth };
      }
    }
  }
  if (!best) return undefined;
  const { path, camera } = best;
  const long = (path.length - 1) * 0.25;
  const [letsGo, lands, off, seconds] = [1.75, 2.0, 2.45, 3.7];
  const speed = Math.min(metres(4.2), long / (seconds - off));
  const at = (time: number): Acted => {
    const load = (body: Spot & { yaw: number }, up: number): At => {
      const way = ahead(body.yaw);
      return { x: body.x - way.x * metres(0.24), y: body.y + up, z: body.z - way.z * metres(0.24), yaw: body.yaw };
    };
    if (time < lands) {
      const y = time < letsGo ? mix(ground + high, ground + drops, time / letsGo) : ground + drops * (1 - share(letsGo, lands, time) ** 2);
      const body = { x: foot.x, y, z: foot.z, yaw: inwards };
      return { body: { ...body, standing: false, vy: time < letsGo ? 0 : -2 }, doing: time < letsGo ? { hold: { on: 'wall', out: [out.x, out.z] }, feels: 'sly' } : { feels: 'alert' }, load: load(body, metres(0.95)), ...(count && { prop: holds }) };
    }
    // Down: a look up at what it has got away from, and it is off.
    const gone = Math.max(0, time - off) * speed;
    const i = Math.min(path.length - 1, Math.floor(gone / 0.25));
    const [a, b] = [path[i], path[Math.min(path.length - 1, i + 1)]];
    const k = share(0, 0.25, gone - i * 0.25);
    const spot = { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) };
    const running = path.length > 1 ? facing(path[0], path.at(-1)!) : inwards + Math.PI;
    const yaw = inwards + Math.atan2(Math.sin(running - inwards), Math.cos(running - inwards)) * ease(share(lands + 0.15, off + 0.15, time));
    return { body: { ...spot, yaw, standing: true, vy: 0 }, doing: { feels: 'delighted' }, load: load({ ...spot, yaw }, metres(0.95)), ...(count && { prop: holds }) };
  };
  return {
    who: 'fox', seconds, ...(count && { prop: 'holds' as const }), at,
    // From the ground, where it will be: it comes down into the picture and runs out of it.
    camera(time) {
      const { body } = at(Math.max(0, time - 0.12));
      return lookAt({ ...camera, y: camera.y + 0.04 * time }, { x: body.x, y: body.y + metres(1.05), z: body.z });
    },
  };
}

/** The bat: on the highest roof with air before it, then off, over one's head and away. */
export function* batAway({ level, extent }: Outside): Generator<void, Escape | undefined> {
  const [left, right] = [extent.left - 1, extent.right + 1];
  const found: Spot[] = [];
  for (let u = left; u <= right; u += 0.5) {
    for (let v = extent.low - 1; v <= extent.top + 1; v += 0.5) {
      const [x, z] = [(u + v) * Math.SQRT1_2, -(v - u) * Math.SQRT1_2];
      const y = level.surfaceBelow(x, z, 80, 2);
      if (y !== undefined) found.push({ x, y, z });
    }
    yield;
  }
  // The highest first, but one of each roof, for a tower's top is many places.
  found.sort((a, b) => b.y - a.y);
  const roofs: Spot[] = [];
  for (const one of found) {
    if (roofs.length >= 14) break;
    if (roofs.every(({ x, z }) => Math.hypot(x - one.x, z - one.z) > 1.6)) roofs.push(one);
  }
  const [leaps, seconds, speed] = [0.85, 3.9, metres(6.6)];
  /** How far it has gone, and how high it is over its roof. */
  const gone = (time: number) => { const t = Math.max(0, time - leaps); return speed * (t - 0.35 * (1 - Math.exp(-t / 0.35))); };
  const over = (time: number) => {
    const t = Math.max(0, time - leaps);
    return 0.34 * Math.sin(Math.PI * share(0, 0.5, t)) - metres(1.7) * ease(share(0.3, 1.5, t)) + metres(3.4) * ease(share(1.2, 3.2, t));
  };
  for (const roof of roofs) {
    yield;
    // Not balanced on a spire's point, but near the top of whatever there is to stand on.
    const isFree = (x: number, y: number, z: number, wide = metres(0.7)) => !level.nearest(x, z, y - metres(0.5), y + metres(0.8), wide);
    for (let i = 0; i < 16; i++) {
      const yaw = (i / 16) * 2 * Math.PI;
      const way = ahead(yaw);
      const by = (time: number): Spot => ({ x: roof.x + way.x * gone(time), y: roof.y + over(time), z: roof.z + way.z * gone(time) });
      let isOpen = true;
      for (let time = leaps + 0.45; time <= seconds && isOpen; time += 0.15) {
        const { x, y, z } = by(time);
        isOpen = isFree(x, y + metres(0.5), z);
      }
      if (!isOpen) continue;
      for (const side of [1, -1]) {
        // Out in the air by its way, under it, so that it is seen against the sky with its roof below it.
        const far = metres(5);
        const camera = { x: roof.x + way.x * far - way.z * side * metres(2.1), y: roof.y - metres(0.7), z: roof.z + way.z * far + way.x * side * metres(2.1) };
        if (!isAiry(level, camera, metres(0.6)) || ![-0.45, 0, 0.45].every((aside) => [0.25, 0.95].every((up) => isClear(level, camera, { x: roof.x - way.z * metres(aside), y: roof.y + metres(up), z: roof.z + way.x * metres(aside) })))) continue;
        const at = (time: number): Acted => {
          const flies = time > leaps;
          const spot = by(time);
          const rises = over(time + 0.05) > over(time);
          return {
            body: { ...spot, yaw, standing: !flies, vy: flies ? (rises ? 1 : -1) : 0 },
            doing: flies ? { play: rises || time < leaps + 0.6 ? 'fly' : 'glide', feels: 'delighted' } : { play: 'look', feels: 'sly' },
            // In its feet once it is off, and before that on the roof beside them.
            load: { x: spot.x + way.x * metres(0.24), y: spot.y - (flies ? metres(0.16) * share(leaps, leaps + 0.3, time) : 0), z: spot.z + way.z * metres(0.24), yaw },
          };
        };
        return {
          who: 'bat', seconds, at,
          camera(time) {
            const { x, y, z } = by(Math.max(0, time - 0.05));
            return lookAt({ ...camera, y: camera.y + 0.1 * time }, { x, y: y + metres(0.6), z });
          },
        };
      }
    }
  }
  return undefined;
}

/** The mouse: up to its eyes in the chest on its cart, which goes off down the road by itself. */
export function mouseAway({ level, gate, road }: Outside): Escape | undefined {
  // The road's middle line from the gate; without one, straight out.
  const long = Math.hypot(gate.x, gate.z) || 1;
  const line = road && road.path.length > 12 ? road.path.map(({ at: [x, y] }) => ({ x, z: -y })) : Array.from({ length: 30 }, (_, i) => ({ x: gate.x * (1 + (0.45 * i) / long), z: gate.z * (1 + (0.45 * i) / long) }));
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const place = (far: number) => {
    const i = Math.max(1, Math.min(line.length - 1, lengths.findIndex((one) => one >= far)));
    const k = share(lengths[i - 1], lengths[i], far);
    return { x: mix(line[i - 1].x, line[i].x, k), z: mix(line[i - 1].z, line[i].z, k) };
  };
  const [seconds, goes] = [4, metres(7.5)];
  const wheel = metres(0.6);
  for (const start of [metres(5), metres(8), metres(11), metres(3)]) {
    if (start + goes + metres(6) > lengths.at(-1)!) continue;
    let near = groundAt(level, place(start).x, place(start).z, 0, 6, 30);
    if (near === undefined) continue;
    // The ground under each turn of the wheels.
    const grounds: number[] = [];
    let isGood = true;
    for (let far = start - wheel; far <= start + goes + wheel + 0.2 && isGood; far += 0.1) {
      const { x, z } = place(far);
      const y: number | undefined = groundAt(level, x, z, near, 0.9, 1.5);
      if (y === undefined || Math.abs(y - near) > 0.35) isGood = false;
      else grounds.push(near = y);
    }
    if (!isGood) continue;
    const under = (far: number) => {
      const at = Math.max(0, Math.min(grounds.length - 1.001, (far - start + wheel) / 0.1));
      return mix(grounds[Math.floor(at)], grounds[Math.floor(at) + 1], at % 1);
    };
    // Slowly, and then not.
    const far = (time: number) => start + goes * (0.25 * (time / seconds) + 0.75 * (time / seconds) ** 2.2);
    const at = (time: number): Acted => {
      const now = far(time);
      const [front, back] = [under(now + wheel), under(now - wheel)];
      const [here, on] = [place(now), place(now + 0.4)];
      const yaw = facing(here, on);
      // A road with steps shakes a cart.
      const y = (front + back) / 2 + metres(0.015) * Math.sin(time * 31) * Math.min(1, time);
      const cart = { x: here.x, y, z: here.z, yaw, pitch: Math.atan2(front - back, 2 * wheel) };
      const way = ahead(yaw);
      // It looks out, and ducks, and looks out again.
      const ducks = metres(0.2) * (ease(share(0.9, 1.1, time)) - ease(share(1.75, 2.05, time)));
      // The chest is behind the axle, for the cart goes shafts first, with its lid thrown back behind the mouse.
      // So far back that no foot comes through its front.
      const body = { x: here.x - way.x * metres(0.36), y: y + metres(0.6) - ducks, z: here.z - way.z * metres(0.36), yaw, standing: true, crouching: true, rides: true, vy: 0 };
      return {
        body, prop: { ...cart, yaw: yaw + Math.PI, pitch: -cart.pitch }, doing: { feels: time < 1.9 ? 'afraid' : 'delighted' },
        load: { x: here.x - way.x * metres(0.05) + way.z * metres(0.27), y: y + metres(1.0), z: here.z - way.z * metres(0.05) - way.x * metres(0.27), yaw: yaw + 0.5 },
      };
    };
    // By the roadside ahead of it, low, with the gate behind it; it comes by.
    const stand = place(start + goes + metres(1));
    const way = ahead(facing(stand, place(start + goes + metres(1.6))));
    for (const [side, up] of [[1.5, 1.35], [-1.5, 1.35], [1.1, 1.7], [-1.1, 1.7], [2, 2.2], [-2, 2.2], [0, 2.4]]) {
      const [x, z] = [stand.x - way.z * metres(side), stand.z + way.x * metres(side)];
      const ground = under(start + goes);
      const camera = { x, y: Math.max(groundAt(level, x, z, ground, 1.5, 3) ?? ground, ground) + metres(up), z };
      if (!isAiry(level, camera) || ![0, 0.3, 0.6, 0.85].every((k) => { const { body } = at(seconds * k); return isClear(level, camera, { x: body.x, y: body.y + metres(0.95), z: body.z }); })) continue;
      return {
        who: 'mouse', seconds, prop: 'cart', at,
        camera(time) {
          const { prop } = at(Math.max(0, time - 0.1));
          return lookAt(camera, { x: prop!.x, y: prop!.y + metres(1.15), z: prop!.z });
        },
      };
    }
  }
  return undefined;
}

/** No tree's foot is nearer than this to the hole: 5 m, for a tree's branches go out 2 m. */
const CLEARING = metres(5);

/** The dachshund, where the castle has a secret passage: up its steps and out at its mouth, with what it has held before it. */
export function dachshundByPassage({ level, passage, trees }: Outside): Escape | undefined {
  // One that has fallen in lets nobody out.
  if (!passage || passage.mouth === 'fallen') return undefined;
  const { from, out, treads, end } = passage;
  const way = { x: out[0], z: -out[1] };
  const place = (along: number) => ({ x: from[0] + out[0] * along, z: -(from[1] + out[1] * along) });
  const [seconds, up] = [4.2, 2.6];
  const [start, on] = [Math.max(0.2, end - metres(4)), metres(1.7)];
  /** Its feet, so far along: on the treads, and then on the ground. */
  const feet = (along: number): Spot => {
    const { x, z } = place(along);
    const y = along <= end ? (treads.find(({ to }) => along < to - 1e-9) ?? treads.at(-1)!).height : groundAt(level, x, z, treads.at(-1)!.height, 0.6, 0.8) ?? treads.at(-1)!.height;
    return { x, y, z };
  };
  const yaw = Math.atan2(-way.x, -way.z);
  const along = (time: number) => (time < up ? mix(start, end, time / up) : end + on * ease(share(up, seconds - 0.3, time)));
  const at = (time: number): Acted => {
    // From tread to tread smoothly.
    const [a, b] = [feet(along(Math.max(0, time - 0.1))), feet(along(time + 0.1))];
    const body = { x: feet(along(time)).x, y: (a.y + b.y) / 2, z: feet(along(time)).z, yaw, standing: true, vy: 0 };
    return { body, doing: { isCarrying: true, feels: time < up ? 'alert' : 'delighted' }, load: 'paws' };
  };
  const mouth = feet(end);
  let best: { camera: Spot; worth: number } | undefined;
  for (const far of [4.4, 3.8, 3.2, 2.7]) {
    for (const aside of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2, 3, -3]) {
      const x = mouth.x + way.x * metres(far) - way.z * metres(aside);
      const z = mouth.z + way.z * metres(far) + way.x * metres(aside);
      const ground = groundAt(level, x, z, mouth.y, 2, 3);
      if (ground === undefined) continue;
      const camera = { x, y: Math.max(ground + metres(1), mouth.y + metres(1.1)), z };
      // It is seen from its head's coming over the edge to the end.
      if (!isAiry(level, camera) || ![0.8, 1, 1.2, seconds / up].every((k) => { const { body } = at(Math.min(seconds, up * k)); return isClear(level, camera, { x: body.x, y: body.y + metres(1), z: body.z }); })) continue;
      // Trees are not in the level, and this is in a wood: the further they are from the camera and from what it sees, the better.
      const open = Math.min(CLEARING, ...trees.flatMap((tree) => [0, 0.35, 0.7].map((k) => Math.hypot(tree.x - mix(x, mouth.x, k), tree.z - mix(z, mouth.z, k)) + k * metres(1))));
      const worth = open - Math.abs(far - 3.5) * 0.06;
      if (!best || worth > best.worth) best = { camera, worth };
    }
  }
  if (!best) return undefined;
  const { camera } = best;
  return {
    who: 'dachshund', seconds, at,
    camera(time) {
      const { body } = at(time);
      return lookAt({ ...camera, y: camera.y + 0.03 * time }, { x: mix(mouth.x, body.x, 0.6), y: Math.max(mouth.y + metres(0.45), body.y + metres(0.85)), z: mix(mouth.z, body.z, 0.6) });
    },
  };
}

/** The dachshund: up out of the ground well away from the walls, what it has held up before it, a shake, and off. */
export function* dachshundAway({ level, trees, extent, isWet }: Outside): Generator<void, Escape | undefined> {
  const [u, v] = [(extent.left + extent.right) / 2, (extent.low + extent.top) / 2];
  const middle = { x: (u + v) * Math.SQRT1_2, z: -(v - u) * Math.SQRT1_2 };
  const half = Math.max(extent.right - extent.left, extent.top - extent.low) / 2;
  /** So far from the castle's middle: out of its walls, and near enough for them to stand over it. */
  const [least, most] = [half + metres(14), half + metres(60)];
  const near = trees.map(({ x, z }) => ({ x, z, far: Math.hypot(x - middle.x, z - middle.z) })).filter(({ far }) => far > least && far < most).sort((a, b) => a.far - b.far);
  // A step out from a tree, on the castle's side of it; and where no tree is, anywhere round about.
  const tried = [
    ...near.filter((_, i) => i % Math.max(1, Math.floor(near.length / 60)) === 0).map(({ x, z, far }) => ({ x: x + ((middle.x - x) / far) * CLEARING, z: z + ((middle.z - z) / far) * CLEARING })),
    ...Array.from({ length: 48 }, (_, i) => { const far = least + metres(6) * (1 + (i % 3)); const round = (i / 48) * 2 * Math.PI; return { x: middle.x + Math.sin(round) * far, z: middle.z + Math.cos(round) * far }; }),
  ];
  const isOpenTo = (x: number, z: number, wide: number) => near.every((tree) => Math.hypot(tree.x - x, tree.z - z) > wide);
  for (const { x, z } of tried) {
    yield;
    const y = level.surfaceBelow(x, z, 60, -60);
    if (y === undefined || isWet(x, z) || !isOpenTo(x, z, CLEARING * 0.95)) continue;
    // Level ground, and nothing built.
    const round = Array.from({ length: 8 }, (_, i) => groundAt(level, x + Math.sin((i * Math.PI) / 4) * metres(1.2), z + Math.cos((i * Math.PI) / 4) * metres(1.2), y, 2, 2));
    if (round.some((one) => one === undefined || Math.abs(one - y) > metres(0.45)) || level.nearest(x, z, y + 0.3, y + 1, 0.9)) continue;
    const from = facing({ x, z }, middle);
    // With the castle over its shoulder.
    for (const aside of [0.35, -0.35, 0.8, -0.8]) {
      const back = ahead(from + Math.PI + aside);
      const at = { x: x + back.x * metres(3.7), z: z + back.z * metres(3.7) };
      const ground = groundAt(level, at.x, at.z, y, 3, 3);
      if (ground === undefined || isWet(at.x, at.z) || !isOpenTo(at.x, at.z, CLEARING * 0.75) || !isOpenTo((x + at.x) / 2, (z + at.z) / 2, CLEARING * 0.75)) continue;
      const camera = { ...at, y: Math.max(ground + metres(0.75), y + metres(0.45)) };
      if (!isAiry(level, camera) || !isClear(level, camera, { x, y: y + metres(0.8), z })) continue;
      // It faces the camera, more or less, and goes off by it.
      const yaw = facing({ x, z }, at);
      const off = yaw + (aside > 0 ? -1 : 1) * 1.15;
      const way = ahead(off);
      // Its own movement brings it out, to stand beside the hole, with a shake at the end of it.
      const [up, goes, seconds] = [2.9, 3.1, 4.3];
      const forward = ahead(yaw);
      const hole = { x: x - forward.x * metres(0.6), y, z: z - forward.z * metres(0.6), yaw, pitch: 0 };
      // What it has comes out before it does, and lies on the grass until it is up.
      const beside = { x: x + forward.z * metres(0.5), z: z - forward.x * metres(0.5) };
      return {
        who: 'dachshund', seconds, prop: 'earth',
        at(time) {
          const gone = metres(1.35) * Math.max(0, time - goes);
          const [bx, bz] = [x + way.x * gone, z + way.z * gone];
          const on = time > goes ? groundAt(level, bx, bz, y, 1, 1.5) ?? y : y;
          const turn = Math.atan2(Math.sin(off - yaw), Math.cos(off - yaw)) * ease(share(goes - 0.3, goes + 0.4, time));
          return {
            body: { x: bx, y: on, z: bz, yaw: yaw + turn, standing: true, vy: 0 },
            doing: time < up ? { play: 'out of the hole', feels: time < 1.9 ? 'straining' : 'delighted' } : { isCarrying: true, feels: 'delighted' },
            load: time > up ? 'paws' : { x: mix(hole.x, beside.x, share(0.05, 0.6, time)), y: y + metres(0.7) * Math.sin(Math.PI * share(0.05, 0.6, time)) - metres(0.35) * (1 - share(0.05, 0.3, time)), z: mix(hole.z, beside.z, share(0.05, 0.6, time)), yaw: yaw + 4 * share(0.05, 0.6, time) },
            prop: hole,
          };
        },
        camera: (time) => lookAt({ ...camera, y: camera.y + 0.03 * time }, { x: x + way.x * metres(0.35) * ease(share(goes, seconds, time)), y: y + mix(metres(0.75), metres(0.95), share(0, up, time)), z: z + way.z * metres(0.35) * ease(share(goes, seconds, time)) }),
      };
    }
  }
  return undefined;
}

/** All of them, a little at a time, for a page that has pictures to draw meanwhile. Whoever has no way in this castle is left out. */
export function* findEscapes(outside: Outside): Generator<void, Escapes> {
  const fox = foxAway(outside);
  yield;
  const mouse = mouseAway(outside);
  yield;
  const bat = yield* batAway(outside);
  const dachshund = dachshundByPassage(outside) ?? (yield* dachshundAway(outside));
  return { ...(fox && { fox }), ...(mouse && { mouse }), ...(bat && { bat }), ...(dachshund && { dachshund }) };
}
