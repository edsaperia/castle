// Where the low camera is all along Dog's course (docs/TRAY.md), worked out before she sets off. Fresh players lost her behind
// posts and doorways, and could not see the next bend: "keep her in the middle third and never let a wall or post come between
// her and the camera, swinging early to show the next opening". So at every metre many places behind her are tried, for how
// much of her and of the way on is seen from each, and the smoothest line through the best of them is the camera's. Plain data.
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import { at, STEP, type Course } from './course';

export interface Filmed { readonly x: number; readonly y: number; readonly z: number }
/** `from` is how far along the course it was made for hers begins, if she joins it on the way. */
export interface Film { readonly shots: readonly Filmed[]; readonly every: number; readonly from?: number }

/** A place for it so many steps of the course after the last. */
const EVERY = 4;
/** Back along her course, to the side of it, and up from the floor she is on. */
const BACKS = [0.7, 1.3, 2.1, 3].map(metres);
const SIDES = [0, 0.45, -0.45, 0.9, -0.9].map(metres);
const HIGHS = [1.1, 1.7, 2.3, 2.9].map(metres);
/** Of her: her chest, her head, either side of her and the shield before her. */
const HERS = [[0, 0.75, 0], [0, 1.05, 0], [0.32, 0.55, 0], [-0.32, 0.55, 0], [0, 0.2, 0.35]].map(([aside, up, on]) => ({ aside: metres(aside), up: metres(up), on: metres(on) }));
/** Of the way on: so far ahead of her, over the floor there. */
const AHEAD = [0.9, 1.6, 2.4, 3.6].map(metres);
const OVER = metres(0.35);
const ROOM = metres(0.22);
/** Nearer to her than this she fills the picture; and she hides what is behind so much of her. */
const FAR = metres(2.1);
const BODY = { wide: metres(0.3), high: metres(1.15) } as const;
/** A stretch so long either way says whether it is a stair. */
const STAIR = metres(1.2);
/** What each counts for: her, the way on, being far enough back, and moving as she does from one place to the next. */
const WORTH = { her: 10, on: 6, far: 14, back: 1, moves: 5, aside: 0.5, level: 3 } as const;

/** It stops every few milliseconds, for a page with pictures to draw. */
export function* filmAlong(level: Pick<Level, 'cast' | 'nearest'>, course: Course): Generator<void, Film> {
  const isClear = (from: { x: number; y: number; z: number }, x: number, y: number, z: number, short = metres(0.08)) => {
    const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
    const far = Math.hypot(dx, dy, dz);
    return far < short || !level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far - short);
  };
  const stations = Array.from({ length: Math.ceil((course.points.length - 1) / EVERY) + 1 }, (_, i) => Math.min(course.length, i * EVERY * STEP));
  type Try = Filmed & { worth: number; dx: number; dy: number; dz: number };
  const tryAt = (s: number): Try[] => {
    const her = at(course, s, 0);
    // Low where it is level; and on a stair above her, for the steps before and behind her would hide it all.
    const [before, after] = [at(course, Math.max(0, s - STAIR), 0), at(course, Math.min(course.length, s + STAIR), 0)];
    const isLevel = Math.max(0, 1 - (before.y - after.y) / STAIR);
    const hers = HERS.map(({ aside, up, on }) => ({ x: her.x - her.dz * aside + her.dx * on, y: her.y + up, z: her.z + her.dx * aside + her.dz * on }));
    const ons = AHEAD.map((far) => at(course, Math.min(course.length, s + far), 0));
    const found: Try[] = [];
    for (const back of BACKS) for (const side of SIDES) for (const high of HIGHS) {
      // Behind her on the course, or, where it bends, straight behind her: whichever way, off to a side.
      const on = at(course, s - back, 0);
      const [x, y, z] = [on.x - on.dz * side, Math.max(on.y + metres(0.7), her.y + high), on.z + on.dx * side];
      const eye = { x, y, z };
      if (!isClear({ x: her.x, y: her.y + metres(0.75), z: her.z }, x, y, z, 0) || level.nearest(x, z, y - ROOM, y + ROOM, ROOM)) continue;
      const own = hers.filter((p) => isClear(eye, p.x, p.y, p.z)).length / hers.length;
      const isHidden = (p: { x: number; y: number; z: number }) => {
        const [dx, dz] = [p.x - x, p.z - z];
        const k = Math.max(0, Math.min(1, ((her.x - x) * dx + (her.z - z) * dz) / Math.max(1e-6, dx * dx + dz * dz)));
        const up = y + (p.y + OVER - y) * k - her.y;
        return up < BODY.high && Math.hypot(x + dx * k - her.x, z + dz * k - her.z) < BODY.wide;
      };
      const way = ons.filter((p) => !isHidden(p) && isClear(eye, p.x, p.y + OVER, p.z)).length / ons.length;
      const off = Math.min(1, Math.hypot(x - her.x, y - her.y - metres(0.6), z - her.z) / FAR);
      found.push({ x, y, z, dx: x - her.x, dy: y - her.y, dz: z - her.z, worth: own * WORTH.her + way * WORTH.on + off * WORTH.far + (back / metres(3)) * WORTH.back - Math.abs(side) / metres(1) * WORTH.aside - Math.max(0, high - metres(1.4)) / metres(1) * WORTH.level * isLevel });
    }
    // In a place with no room for any, close over her shoulder.
    if (!found.length) {
      const [x, y, z] = [her.x - her.dx * metres(0.7), her.y + metres(1.35), her.z - her.dz * metres(0.7)];
      found.push({ x, y, z, dx: x - her.x, dy: y - her.y, dz: z - her.z, worth: 0 });
    }
    return found;
  };
  const tries: Try[][] = [];
  for (const s of stations) {
    tries.push(tryAt(s));
    yield;
  }
  // The best line through them: what each sees, less how far it goes from one place about her to the next.
  const best = tries.map((all) => all.map(() => ({ worth: -Infinity, from: 0 })));
  tries[0].forEach(({ worth }, k) => { best[0][k].worth = worth; });
  for (let i = 1; i < tries.length; i++) {
    if (i % 8 === 0) yield;
    tries[i].forEach((to, k) => tries[i - 1].forEach((from, j) => {
      const moved = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      // As far as she goes herself is no matter; a swing about her is, the more the further.
      const swings = Math.max(0, moved - EVERY * STEP) + 0.35 * Math.hypot(to.dx - from.dx, to.dy - from.dy, to.dz - from.dz);
      const worth = best[i - 1][j].worth + to.worth - WORTH.moves * swings * (1 + swings);
      if (worth > best[i][k].worth) best[i][k] = { worth, from: j };
    }));
  }
  const shots: Filmed[] = [];
  for (let i = tries.length - 1, k = best[i].reduce((a, one, j, all) => (one.worth > all[a].worth ? j : a), 0); i >= 0; k = best[i].at(k)!.from, i--) shots.unshift(tries[i][k]);
  yield;
  // The line rounded off, and wherever that has taken it behind stone, brought in towards a place over her shoulder until she is in sight.
  const line = course.points.map((_, i) => rounded({ shots, every: EVERY * STEP }, i * STEP));
  const heads = course.points.map(({ x, y, z, dx, dz }) => ({ x: x - dx * PULLS.behind, y: y + PULLS.up, z: z - dz * PULLS.behind }));
  const pulled = (i: number, by: number) => { const [a, b] = [line[i], heads[i]]; return { x: a.x + (b.x - a.x) * by, y: a.y + (b.y - a.y) * by, z: a.z + (b.z - a.z) * by }; };
  const needs: number[] = [];
  for (let i = 0; i < line.length; i++) {
    let by = 0;
    for (; by < PULLS.most; by += PULLS.step) {
      const eye = pulled(i, by);
      const { x, y, z } = course.points[i];
      if (isClear({ x, y: y + metres(0.95), z }, eye.x, eye.y, eye.z, 0) && isClear(eye, x, y + metres(0.5), z) && !level.nearest(eye.x, eye.z, eye.y - PULLS.room, eye.y + PULLS.room, PULLS.room)) break;
    }
    needs.push(by);
    if (i % 8 === 0) yield;
  }
  // As much as any place near it needs, so that it comes in before and goes out after, and evenly.
  const most = needs.map((_, i) => Math.max(...needs.slice(Math.max(0, i - PULLS.near), i + PULLS.near + 1)));
  const even = most.map((_, i) => { const near = most.slice(Math.max(0, i - PULLS.near), i + PULLS.near + 1); return near.reduce((sum, one) => sum + one, 0) / near.length; });
  return { shots: line.map((_, i) => pulled(i, even[i])), every: STEP };
}
/** Brought in by shares of the way there, over her and a little behind her, no further than so much; for so many steps of the course before and after; and with so much room round it. */
const PULLS = { step: 0.08, most: 0.9, up: metres(1.75), behind: metres(0.6), near: 3, room: metres(0.12) } as const;

/** Where it is with her so far along. */
export function shotAt({ shots, every, from = 0 }: Film, s: number): Filmed {
  const t = Math.max(0, Math.min(shots.length - 1, (s + from) / every));
  const [a, b] = [shots[Math.floor(t)], shots[Math.ceil(t)]];
  const k = t - Math.floor(t);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
}

/** A smooth line through its places. */
function rounded({ shots, every }: Film, s: number): Filmed {
  const t = Math.max(0, Math.min(shots.length - 1, s / every));
  const i = Math.min(shots.length - 2, Math.floor(t));
  if (i < 0) return shots[0];
  const k = t - i;
  const [a, b, c, d] = [shots[Math.max(0, i - 1)], shots[i], shots[i + 1], shots[Math.min(shots.length - 1, i + 2)]];
  // A B-spline, which rounds the corners off.
  const [wa, wb, wc, wd] = [(1 - k) ** 3 / 6, (3 * k ** 3 - 6 * k ** 2 + 4) / 6, (-3 * k ** 3 + 3 * k ** 2 + 3 * k + 1) / 6, k ** 3 / 6];
  const of = (key: 'x' | 'y' | 'z') => a[key] * wa + b[key] * wb + c[key] * wc + d[key] * wd;
  return { x: of('x'), y: of('y'), z: of('z') };
}

/** One being worked out: a little at a time before it is needed, and the rest of it at once when it is. */
export interface Filming { work(ms: number): boolean; whole(): Film; /** The same for one who joins the course so far along it. */ joined(from: number): Filming }

export function filming(level: Pick<Level, 'cast' | 'nearest'>, course: Course): Filming {
  const search = filmAlong(level, course);
  let film: Film | undefined;
  const work = (ms: number): boolean => {
    const until = performance.now() + ms;
    while (!film) {
      const { done, value } = search.next();
      if (done) film = value;
      else if (performance.now() >= until) return false;
    }
    return true;
  };
  const whole = () => { work(Infinity); return film!; };
  const joinedAt = (at: number): Filming => ({ work, whole: () => ({ ...whole(), from: at }), joined: (from) => joinedAt(at + from) });
  return joinedAt(0);
}
