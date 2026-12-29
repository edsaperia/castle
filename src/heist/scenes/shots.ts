// The camera of a change between two scenes, as plain numbers over the level: round to the face as a scene ends, and from
// a wide shot of the next room in behind the shoulder of whoever is next. It is always on a straight line from whoever is
// looked at, no further out than that line is clear, so that it never goes through stone. Places are the drawing's: y up.
import { freeShare } from '../../player/followCamera';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { CrewName } from '../ask';

export interface Spot { readonly x: number; readonly y: number; readonly z: number }

/** Where a camera is from what it looks at: round it as a yaw (0 is on its -z side), how high, as an angle, and how far. */
export interface Round { readonly about: Spot; readonly round: number; readonly high: number; readonly far: number }

/** A shot: where the camera is at a share of its time, from 0 to 1. */
export type Shot = (share: number) => View;

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** From 0 to 1, still at both ends. */
export const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * k * (k * (k * 6 - 15) + 10); };

/** The way from what is looked at out to the camera, of length 1. */
const outward = (round: number, high: number) => [-Math.sin(round) * Math.cos(high), Math.sin(high), -Math.cos(round) * Math.cos(high)] as const;

/** Free air wanted round a camera, 18 cm: more than the corners of its nearest picture plane. */
export const AIR = metres(0.18);

/**
 * How far out the camera can stand, up to `far`: nothing between it and whoever is looked at, and nothing within its own
 * reach there. What only stands close to them, such as a chair, does not keep it away.
 */
export function clearTo(level: Level, { x, y, z }: Spot, round: number, high: number, far: number): number {
  const [dx, dy, dz] = outward(round, high);
  if (!level.cast) return far * freeShare(level, [x, y, z], [dx * far, dy * far, dz * far]);
  let free = Math.min(far, (level.cast(x, y, z, dx, dy, dz, far + AIR)?.distance ?? far + AIR) - AIR);
  while (free > 0 && level.nearest(x + dx * free, z + dz * free, y + dy * free - AIR, y + dy * free + AIR, AIR)) free -= 0.04;
  return Math.max(0, free);
}

/** The view of a camera that is so far round. */
export function viewOf({ about, round, high, far }: Round): View {
  const [dx, dy, dz] = outward(round, high);
  return { x: about.x + dx * far, y: about.y + dy * far, z: about.z + dz * far, yaw: Math.atan2(dx, dz), pitch: Math.asin(-dy) };
}

/** A view as a place round something: `yaw` and `pitch` need not be straight at it, and what is left over is kept. */
export function roundOf(view: View, about: Spot): Round & { readonly aside: number; readonly under: number } {
  const [dx, dy, dz] = [view.x - about.x, view.y - about.y, view.z - about.z];
  const far = Math.max(1e-4, Math.hypot(dx, dy, dz));
  const [round, high] = [Math.atan2(-dx, -dz), Math.asin(dy / far)];
  return { about, round, high, far, aside: wrap(view.yaw - Math.atan2(dx, dz)), under: view.pitch + Math.asin(dy / far) };
}

/** How near the camera comes to a face on its way round: nearer than this, it does not go round. */
const NEAREST = metres(0.75);
/** The faces' heights over the feet, and so what a close shot looks at. */
export const FACE: Readonly<Record<CrewName, number>> = { fox: metres(1.5), mouse: metres(0.93), bat: metres(1.3), dachshund: metres(1.18) };

/** Whom a shot is of: where the feet are, and the way they face. */
export interface Subject { readonly who: CrewName; readonly at: Spot; readonly facing: number }
const faceOf = ({ who, at }: Subject, share = 1): Spot => ({ x: at.x, y: at.y + FACE[who] * share, z: at.z });

/** How far off a close shot of each is: all of them from the paws' height up, their ears too. */
const CLOSE: Readonly<Record<CrewName, number>> = { fox: metres(2.1), mouse: metres(1.55), bat: metres(1.95), dachshund: metres(1.75) };
/** What is put on the head is in the middle with the face by so much further up, in metres. */
const OVER_HEAD = 0.36;
/** Angles tried for the camera round a face, from straight before it, by which is best: a little to one side. */
const BEFORE = [0.55, -0.55, 0.3, -0.3, 0.85, -0.85, 1.15, -1.15, 1.5, -1.5, 0];

/**
 * From behind the shoulder round to the face and the paws, as they take what they came for: `from` is the camera as it
 * was. It goes round by whichever side is the more open, and drifts on a little at the end, for a still camera is a dead one.
 * `wornAt` is when a thing goes from the paws on to the head, as shares of the shot: it moves back and up with that.
 */
export function closingShot(level: Level, from: View, subject: Subject, thing?: Spot, wornAt?: readonly [from: number, to: number]): Shot {
  const want = CLOSE[subject.who];
  const face = faceOf(subject, 0.88);
  // On the paws as well as the face, where there is something in them to be seen: it is held up before the chin.
  const ahead = metres(0.22);
  const about = thing ? { x: face.x - Math.sin(subject.facing) * ahead, y: face.y - metres(0.12), z: face.z - Math.cos(subject.facing) * ahead } : face;
  const seesIt = (round: number, high: number, far: number) => {
    if (!thing || !level.cast) return true;
    const { x, y, z } = viewOf({ about, round, high, far });
    const [dx, dy, dz] = [thing.x - x, thing.y + metres(0.08) - y, thing.z - z];
    const long = Math.hypot(dx, dy, dz);
    return (level.cast(x, y, z, dx / long, dy / long, dz / long, long)?.distance ?? long) > long - metres(0.12);
  };
  // A pillar beside the camera takes half the picture.
  const isBeside = (round: number, high: number, far: number) => {
    const { x, y, z } = viewOf({ about, round, high, far });
    return level.nearest(x, z, y - metres(0.3), y + metres(0.3), metres(0.75)) !== undefined;
  };
  const start = roundOf(from, about);
  let best = { round: subject.facing + BEFORE[0], high: 0.16 };
  let most = -Infinity;
  for (const high of [0.16, 0.38, 0.6, 0.95]) {
    BEFORE.forEach((off, i) => {
      const round = subject.facing + off;
      // And as far on either way as it drifts at the end.
      const free = Math.min(...[-0.1, 0, 0.1].map((on) => clearTo(level, about, round + on, high, want))) / want;
      // The side the camera is on already is the shorter way round, and level with the face is best.
      const worth = free - i * 0.03 - Math.abs(wrap(round - start.round)) * 0.05 - high * 1.7 - (seesIt(round, high, free * want) ? 0 : 0.3) - (isBeside(round, high, free * want) ? 0.45 : 0) - (free * want < metres(0.6) ? 1.5 : 0);
      if (worth > most) [best, most] = [{ round, high }, worth];
    });
  }
  // By whichever side, and however high over them, is the most open all the way.
  const short = wrap(best.round - start.round);
  let way = { turn: short, over: 0.08, room: -Infinity };
  for (const turn of [short, short - Math.sign(short || 1) * 2 * Math.PI]) {
    for (const over of [0.08, 0.35, 0.7]) {
      const room = Math.min(...[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((k) => clearTo(level, about, start.round + turn * k, mix(start.high, best.high, k) + over * Math.sin(Math.PI * k), want)));
      const worth = room - Math.abs(turn) * 0.05 - over * 0.3;
      if (worth > way.room) way = { turn, over, room: worth };
    }
  }
  // Where there is no room to go round, or it was at the eye already, the picture is there at once, and moves in on them.
  const isTight = way.room < NEAREST - 0.15 || start.far < metres(1);
  /** In on what is held up, once it is in the paws: across the room it is a few dots on a phone (#414: "I never saw it"). */
  const closer = (share: number) => (thing ? 1 - 0.42 * ease((share - 0.38) / 0.26) * (1 - onHead(share)) : 1);
  const onHead = (share: number) => (wornAt ? ease((share - wornAt[0]) / (wornAt[1] - wornAt[0])) : 0);
  /** Up to the top of the head and what is on that. */
  const middle = (share: number): Spot => ({ ...about, y: about.y + metres(OVER_HEAD) * onHead(share) });
  const near = { round: best.round - Math.sign(way.turn || 1) * 0.35, high: best.high + 0.12 };
  return (share) => {
    const on = middle(share);
    if (isTight) {
      const k = 1 - (1 - Math.min(1, share)) ** 2;
      const [round, high] = [mix(near.round, best.round, k) + share * 0.08, mix(near.high, best.high, k)];
      return viewOf({ about: on, round, high, far: clearTo(level, on, round, high, want * (1.12 - 0.16 * k) * closer(share)) });
    }
    const k = ease(share / 0.5);
    const drift = Math.max(0, share - 0.4) * 0.16 * Math.sign(way.turn || 1);
    const [round, high] = [start.round + way.turn * k + drift, mix(start.high, best.high, k) + way.over * Math.sin(Math.PI * k)];
    const nearer = closer(share);
    const out = Math.min(clearTo(level, on, round, high, want), mix(start.far, want, k));
    // Nearer in there may be a chair, which what is further out is clear of.
    const far = nearer < 1 ? clearTo(level, on, round, high, out * nearer) : out;
    const view = viewOf({ about: on, round, high, far });
    return { ...view, yaw: view.yaw + start.aside * (1 - k), pitch: view.pitch + start.under * (1 - k) };
  };
}

/** Two together: how far off, 2.7 m, and no nearer than this if it can be helped. */
const [OF_TWO, TOO_NEAR] = [metres(2.7), metres(1.1)];

/**
 * Two who stand before each other, from wherever both faces are seen best: from the side, one on the left and one on the
 * right, as low and as far off as the room lets it. Somebody else's cell may be at the end of a passage no wider than
 * its door, so it may have to look down on them. `better` is the side of them with nothing in the way that `level` does
 * not know of, as an open door; and `cell`, a place just within the cell that `other` came out of, for whoever looks from
 * in there sees them between bars. It moves in on them a little, and round.
 */
export function shotOfTwo(level: Level, one: Subject, other: Subject, better: readonly [x: number, z: number], cell?: { readonly x: number; readonly z: number }): Shot {
  const [a, b] = [faceOf(one), faceOf(other)];
  const about = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - metres(0.12), z: (a.z + b.z) / 2 };
  const across = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  const sees = (from: Spot, to: Spot) => {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const long = Math.hypot(dx, dy, dz);
    return !level.cast || (level.cast(from.x, from.y, from.z, dx / long, dy / long, dz / long, long)?.distance ?? long) > long - metres(0.1);
  };
  /** How far out from the cell a place is, the way that `other` came. */
  const out = (at: { x: number; z: number }) => (cell ? (at.x - cell.x) * (a.x - b.x) + (at.z - cell.z) * (a.z - b.z) : 1);
  // A little from the shorter one's side: from the other, the taller one hides them as they hug.
  const shorter = Math.sign(FACE[one.who] - FACE[other.who]);
  let best = { round: across + Math.PI / 2, high: 0.2 };
  let most = -Infinity;
  for (const high of [0.12, 0.3, 0.5, 0.75, 1]) {
    for (let i = 0; i < 24; i++) {
      const round = across + ((i + 0.5) / 24) * 2 * Math.PI;
      // As it is at both ends of its way round, and at its middle.
      const views = [-0.12, 0, 0.12].map((on) => { const free = clearTo(level, about, round + on, high, OF_TWO); return { free, at: viewOf({ about, round: round + on, high, far: free }) }; });
      const far = Math.min(...views.map(({ free }) => free));
      const { at } = views[1];
      const isSeen = (face: Spot) => views.every((view) => sees(view.at, face));
      const worth = far / OF_TWO + 1.6 * Math.abs(Math.sin(round - across)) + 0.45 * shorter * Math.cos(round - across) + 0.5 * Math.sign(better[0] * (at.x - about.x) + better[1] * (at.z - about.z)) - 0.7 * high - (isSeen(a) ? 0 : 2) - (isSeen(b) ? 0 : 2) - (far < TOO_NEAR ? 1.5 : 0) - (views.every((view) => out(view.at) > 0) ? 0 : 3);
      if (worth > most) [best, most] = [{ round, high }, worth];
    }
  }
  return (share) => {
    const round = best.round + (share - 0.5) * 0.24;
    return viewOf({ about, round, high: best.high, far: clearTo(level, about, round, best.high, OF_TWO * (1.06 - 0.12 * ease(share))) });
  };
}

/** How each of them is found in a room: how high the camera looks from, how far off, and how long it stays wide, as a share. */
const FOUND: Readonly<Record<CrewName, { readonly high: readonly number[]; readonly far: number; readonly stays: number }>> = {
  // The fox as on a stage; the mouse from far above, small in a large room; the bat from below, up to its ears; the dachshund level and in no hurry.
  fox: { high: [0.32, 0.18, 0.5], far: metres(6.5), stays: 0.2 },
  mouse: { high: [0.75, 0.55, 0.35], far: metres(6), stays: 0.22 },
  bat: { high: [-0.08, 0.08, 0.25], far: metres(5.5), stays: 0.18 },
  dachshund: { high: [0.12, 0.25, 0.4], far: metres(5.5), stays: 0.28 },
};

/**
 * Into the next scene: the room with them in it, from as far off as it lets one stand, their face to be seen; then in and
 * round behind their shoulder, to end exactly at `to`, where the page's own camera takes over. One who first comes out of
 * something beside there, `from` a place, until a share of it, is seen there too, and the picture stays wide until then.
 */
export function openingShot(level: Level, subject: Subject, to: View, comes?: { readonly from: Spot; readonly until: number }): Shot {
  const about = faceOf(subject, 0.9);
  const end = roundOf(to, about);
  const { high: heights, far, stays: usual } = FOUND[subject.who];
  const stays = comes?.until ?? usual;
  /** Whether the place that they come from is seen from there, and is no nearer to the camera than they are to be, but for a little. */
  const seesComing = (round: number, high: number, free: number) => {
    if (!comes) return 0;
    const { x, y, z } = viewOf({ about, round, high, far: free });
    const [dx, dy, dz] = [comes.from.x - x, comes.from.y - y, comes.from.z - z];
    const long = Math.hypot(dx, dy, dz);
    return (level.cast?.(x, y, z, dx / long, dy / long, dz / long, long) ? 0 : 2) + Math.min(0, long - metres(2));
  };
  // The way that their face is while it is wide.
  const front = comes ? Math.atan2(comes.from.x - about.x, comes.from.z - about.z) : subject.facing;
  let best: { round: number; high: number; far: number } | undefined;
  let most = -Infinity;
  for (const high of heights) {
    for (let i = 0; i < 24; i++) {
      const off = ((i - 12) / 12) * Math.PI;
      const free = clearTo(level, about, front + off, high, far);
      // From before them, or from the side: whom it is of is the first thing to be seen.
      const worth = free / far + 0.45 * Math.cos(off * 0.8) - (Math.abs(off) < 0.25 ? 0.15 : 0) - heights.indexOf(high) * 0.08 + seesComing(front + off, high, free);
      if (worth > most) [best, most] = [{ round: front + off, high, far: free }, worth];
    }
  }
  const start = best!;
  // By whichever side, and however high over them, there is the most room all the way.
  const short = wrap(end.round - start.round);
  let way = { turn: short, over: 0, room: -Infinity };
  for (const turn of [short, short - Math.sign(short || 1) * 2 * Math.PI]) {
    for (const over of [0, 0.45, 0.9]) {
      const free = Array.from({ length: 12 }, (_, i) => (i + 0.5) / 12).map((k) => clearTo(level, about, start.round + turn * k, mix(start.high, end.high, k) + over * Math.sin(Math.PI * k), metres(1.6)));
      const room = Math.min(...free) - Math.abs(turn) * 0.05 - over * 0.12;
      if (room > way.room) way = { turn, over, room };
    }
  }
  const { turn, over } = way;
  return (share) => {
    const k = ease((share - stays) / (1 - stays));
    // It is never quite still, even while it is wide.
    const creep = Math.min(share, stays) * (usual / stays) * 0.35 * Math.sign(turn || 1);
    const [round, high] = [start.round + creep * (1 - k) + turn * k, mix(start.high, end.high, k) + over * Math.sin(Math.PI * k)];
    const want = mix(start.far * (1 - 0.1 * Math.min(1, share / stays)), end.far, k);
    const far = k >= 1 ? end.far : Math.min(clearTo(level, about, round, high, Math.max(want, 1e-3)), want);
    const view = viewOf({ about, round, high, far });
    return { ...view, yaw: view.yaw + end.aside * k, pitch: view.pitch + end.under * k };
  };
}
