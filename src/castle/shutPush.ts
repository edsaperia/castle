// Whoever pushes at something shut (shutWays.ts) is told so (#462: sixteen turns were spent pushing at an iron gate that
// gave no sign of being shut): it gives a little, with a puff of dust and a rattle, and a word says what it wants. One rule
// for every shut thing. Plain numbers, in the drawing's coordinates.
import type { ShutWants, ShutWay } from './shutWays';

/** Near enough to be pushing at it, how squarely facing it, for how long before it gives, and how soon after that it gives again. */
export const PUSH = { reach: 0.6, facing: 0.6, holds: 0.35, again: 3 } as const;

/** Where whoever stands is against a shut way, if they are, facing it: the way, and the spot on its face before them. */
export interface Pushed { readonly way: ShutWay; readonly at: { readonly x: number; readonly y: number; readonly z: number } }

/** The shut way that `player` stands against, facing into it, if any. */
export function pushedAgainst(ways: Iterable<ShutWay>, player: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }): Pushed | undefined {
  // Plan coordinates, and the way they face in plan.
  const [px, py] = [player.x, -player.z];
  const [fx, fy] = [-Math.sin(player.yaw), Math.cos(player.yaw)];
  let best: (Pushed & { far: number }) | undefined;
  for (const way of ways) {
    if (way.isOnlyThere) continue;
    const { at: [x, y, z], out: [ox, oy], half, high, thick } = way;
    if (player.y < z - 0.4 || player.y > z + Math.max(high, 1)) continue;
    const [dx, dy] = [px - x, py - y];
    const across = dx * ox + dy * oy;
    const along = dx * -oy + dy * ox;
    const far = Math.abs(across) - thick / 2;
    if (Math.abs(along) > half + 0.15 || far > PUSH.reach || far < -0.05) continue;
    // Facing in through it: against the side they stand on.
    const side = Math.sign(across) || 1;
    if (-(fx * ox + fy * oy) * side < PUSH.facing) continue;
    if (best && best.far <= far) continue;
    const [cx, cy] = [x - oy * along + ox * side * thick / 2, y + ox * along + oy * side * thick / 2];
    best = { way, at: { x: cx, y: player.y + 0.45, z: -cy }, far };
  }
  return best && { way: best.way, at: best.at };
}

/** What is said: what it wants, or that it is not on the way at all, or only that it is shut. */
export type Told = ShutWants | 'theirs' | 'not ours' | 'shut';

/** What happens at a push: nothing yet, or it gives (the dust, the rattle and the line), with how long since it was first pushed. */
export interface Pushing { readonly gives?: Pushed; readonly way?: ShutWay; readonly since: number }

/** Whether it has given and they are pushing at it still: for as long as that, what it wants stays said. */
export const hasGiven = ({ since }: Pushing): boolean => since + 1e-6 >= PUSH.holds;

/**
 * One tick of pushing: whoever has stood against the same shut way, facing it and trying to go on, for `PUSH.holds`, makes it
 * give once; held there, it gives again after `PUSH.again`. `isTrying` is that they are asking to move.
 */
export function pushTick(was: Pushing, against: Pushed | undefined, isTrying: boolean, seconds: number): Pushing {
  if (!against || !isTrying) return { since: 0 };
  const since = against.way === was.way ? was.since + seconds : seconds;
  // Counted in pushes from the first give, with a hair's leeway, so that ticks summed up do not slip one past its mark.
  const gave = (at: number) => (at + 1e-6 < PUSH.holds ? -1 : Math.floor((at + 1e-6 - PUSH.holds) / PUSH.again));
  const gives = gave(since) > gave(since - seconds);
  return { way: against.way, since, ...(gives && { gives: against }) };
}

/**
 * What a shut way wants: its own word, or for a heist's link door (`lock` on it, plan.ts) what its lock asks: a key, our
 * mouse at its mouse door, whoever is on its barred side (`out` faces into that), our dog's ram or the strongroom's works.
 */
export function wantsOf(way: ShutWay & { readonly lock?: string; readonly isMouses?: true }, from?: { readonly x: number; readonly z: number }): ShutWants | undefined {
  if (way.wants) return way.wants;
  if (way.lock === 'key') return 'key';
  if (way.lock === 'ram') return 'dog';
  if (way.lock === 'strongroom') return 'works';
  if (!('by' in way)) return undefined;
  if (way.isMouses) return 'mouse';
  // Barred: from its own barred side it is lifted there, and nothing is wanted from anybody else.
  const isBarredSide = from && (from.x - way.at[0]) * way.out[0] + (-from.z - way.at[1]) * way.out[1] > 0;
  return isBarredSide ? undefined : 'other side';
}

/**
 * What is said of it: what it wants, unless it is not on the way at all; or only that it is shut. What one of the crew is
 * wanted for is not said to that one: our dog pushing at the dog's own doorway is told it is hers, in its turn (#462: one stood
 * with Dog at a doorway of loose stones where nothing happened).
 */
export function toldOf(wants: ShutWants | undefined, isOnTheWay: boolean, who?: string): Told {
  if (!isOnTheWay) return 'not ours';
  if ((wants === 'dog' && who === 'dachshund') || (wants === 'mouse' && who === 'mouse')) return 'theirs';
  return wants ?? 'shut';
}

/** The sound it makes as it gives, by what it is made of: a door's boards, iron's rattle or loose stones. */
export const GIVES = { wood: { name: 'board creaks', loud: 0.7, pitch: 1.15 }, iron: { name: 'armour clinks', loud: 0.55, pitch: 0.7 }, stone: { name: 'stone lands', loud: 0.35, pitch: 1.4 } } as const;
