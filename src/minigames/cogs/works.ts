// The clockwork as plain data: a wheel that drives, one or two that are to turn a given way, pegs, and loose cogs to put
// on them. What turns, and which way, comes from which touch. No drawing, no browser.
import { createRng, type Rng } from '../../rng';
import type { Round } from '../frame';
import { BOARD, CLASH, COGS, SIZES, TEETH, TOUCH, TRAY } from './measures';

export interface Peg { readonly x: number; readonly y: number }
export interface Wheel extends Peg { readonly size: number }
/** Against the clock or with it, as one sees it; 0 is still. */
export type Way = 1 | -1 | 0;

export interface Works {
  readonly round: Round;
  readonly seed: number;
  /** Turns against the clock, by itself. */
  readonly drive: Wheel;
  readonly goals: readonly (Wheel & { readonly way: 1 | -1 })[];
  readonly pegs: readonly Peg[];
  /** The sizes of the loose cogs. */
  readonly cogs: readonly number[];
  /** The peg for each cog in the way it was made, which is one that works; none for a spare one. */
  readonly answer: Placed;
}
/** Which peg each cog is on, if it is on one. */
export type Placed = readonly (number | undefined)[];

const apart = (a: Peg, b: Peg) => Math.hypot(a.x - b.x, a.y - b.y);
export const meshes = (a: Wheel, b: Wheel): boolean => Math.abs(apart(a, b) - a.size - b.size) < TOUCH;
const clashes = (a: Wheel, b: Wheel) => apart(a, b) < a.size + b.size - CLASH;
const isOnBoard = ({ x, y, size }: Wheel) => x - size > BOARD.edge && x + size < BOARD.wide - BOARD.edge && y - size > BOARD.edge && y + size < BOARD.high - BOARD.edge;

/** Every wheel there is on the board: the one that drives, those that are to turn, and each cog on its peg. */
export function wheelsOf({ drive, goals, pegs, cogs }: Works, placed: Placed): (Wheel & { readonly cog?: number })[] {
  return [drive, ...goals, ...placed.flatMap((peg, cog) => (peg === undefined ? [] : [{ ...pegs[peg], size: cogs[cog], cog }]))];
}

export interface Turning {
  /** Which way each of `wheelsOf` turns, and from which other it is turned. */
  readonly ways: readonly Way[];
  readonly from: readonly (number | undefined)[];
  /** Those that turn, each after the one it is turned by. */
  readonly order: readonly number[];
  /** Whether two that touch would have to turn the same way: then nothing turns. */
  readonly isJammed: boolean;
}

export function turningOf(works: Works, placed: Placed): Turning {
  const wheels = wheelsOf(works, placed);
  const ways: Way[] = wheels.map(() => 0);
  const from = wheels.map((): number | undefined => undefined);
  ways[0] = 1;
  const queue = [0];
  let isJammed = false;
  for (const one of queue) wheels.forEach((other, k) => {
    if (k === one || !meshes(wheels[one], other)) return;
    if (ways[k] === 0) {
      ways[k] = -ways[one] as Way;
      from[k] = one;
      queue.push(k);
    } else if (ways[k] === ways[one]) isJammed = true;
  });
  return { ways: isJammed ? ways.map(() => 0) : ways, from, order: queue, isJammed };
}

/** How far round each wheel is, in radians, with the driving one at `angle`: so that every tooth goes in a gap. Those that are still stay as they are in `were`. */
export function anglesOf(wheels: readonly Wheel[], { from, order, isJammed }: Turning, angle: number, were: readonly number[]): number[] {
  const angles = wheels.map((_, k) => were[k] ?? 0);
  if (isJammed) return angles;
  for (const k of order) {
    const by = from[k];
    if (by === undefined) {
      angles[k] = angle;
      continue;
    }
    const [a, b] = [wheels[by], wheels[k]];
    const [teethA, teethB] = [a.size * TEETH, b.size * TEETH];
    const towards = Math.atan2(b.y - a.y, b.x - a.x);
    // How far through a tooth and its gap the one before is where they meet; this one is half of that on, the other way round.
    const through = ((towards - angles[by]) * teethA) / (2 * Math.PI);
    angles[k] = towards + Math.PI - ((0.5 - through) * 2 * Math.PI) / teethB;
  }
  return angles;
}

export const isRight = (works: Works, { ways }: Turning): boolean => works.goals.every(({ way }, k) => ways[k + 1] === way);

/** Every wheel on the board that is in the way of a cog on a peg, on it or beside it. */
export function inTheWay(works: Works, placed: Placed, cog: number, peg: number): Wheel[] {
  const own = { ...works.pegs[peg], size: works.cogs[cog] };
  return wheelsOf(works, placed.map((other, k) => (k === cog ? undefined : other))).filter((other) => clashes(own, other));
}
/** Whether a cog can go on a peg: it would be on the board, with nothing in its way. */
export const hasRoom = (works: Works, placed: Placed, cog: number, peg: number): boolean => isOnBoard({ ...works.pegs[peg], size: works.cogs[cog] }) && inTheWay(works, placed, cog, peg).length === 0;

/** Finds a way to have every wheel turn as it should from an empty board, by trying what touches what turns already; the fewest cogs first. */
export function solve(works: Works): Placed | undefined {
  const seen = new Set<string>();
  const queue: Placed[] = [works.cogs.map(() => undefined)];
  for (const placed of queue) {
    const turning = turningOf(works, placed);
    if (turning.isJammed) continue;
    if (isRight(works, turning)) return placed;
    const wheels = wheelsOf(works, placed);
    works.cogs.forEach((size, cog) => {
      // Two of one size are the same.
      if (placed[cog] !== undefined || works.cogs.some((other, k) => k < cog && other === size && placed[k] === undefined)) return;
      works.pegs.forEach((at, peg) => {
        if (!wheels.some((other, k) => turning.ways[k] !== 0 && meshes({ ...at, size }, other)) || !hasRoom(works, placed, cog, peg)) return;
        const next = placed.map((other, k) => (k === cog ? peg : other));
        const key = works.pegs.map((_, k) => { const own = next.indexOf(k); return own < 0 ? '-' : works.cogs[own]; }).join();
        if (seen.has(key)) return;
        seen.add(key);
        queue.push(next);
      });
    });
  }
  return undefined;
}

/** Where loose cogs of these sizes lie beside the board, in two columns, the larger first; nothing if there is no room for them all. */
export function looseAt(sizes: readonly number[]): Peg[] | undefined {
  const columns: { cogs: number[]; long: number }[] = [{ cogs: [], long: 0 }, { cogs: [], long: 0 }];
  for (const cog of [...sizes.keys()].sort((a, b) => sizes[b] - sizes[a] || a - b)) {
    const shorter = columns[1].long < columns[0].long ? columns[1] : columns[0];
    shorter.cogs.push(cog);
    shorter.long += sizes[cog] * 2;
  }
  const found: Peg[] = [];
  for (const [c, { cogs, long }] of columns.entries()) {
    const gap = (BOARD.high - long) / (cogs.length + 1);
    if (gap < TRAY.gap) return undefined;
    let y = BOARD.high;
    for (const cog of cogs) {
      y -= gap + sizes[cog];
      found[cog] = { x: TRAY.from + ((TRAY.to - TRAY.from) * (c + 0.5)) / 2, y };
      y -= sizes[cog];
    }
  }
  return found;
}

const pick = <T>(rng: Rng, from: readonly T[]): T => from[Math.floor(rng() * from.length)];

/** Cogs one after another from a wheel to the right, clear of all but the one before; the last is `lastSize` large. */
function chainFrom(rng: Rng, first: Wheel, sizes: readonly number[], others: readonly Wheel[], spread: number): Wheel[] | undefined {
  const found: Wheel[] = [];
  for (const size of sizes) {
    const before = found.at(-1) ?? first;
    let next: Wheel | undefined;
    for (let tries = 0; tries < 14 && !next; tries++) {
      const angle = (rng() - 0.5) * 2 * spread;
      const own = { x: before.x + Math.cos(angle) * (before.size + size), y: before.y + Math.sin(angle) * (before.size + size), size };
      if (isOnBoard(own) && [...others, first, ...found].every((other) => other === before || apart(own, other) > own.size + other.size + TOUCH * 3)) next = own;
    }
    if (!next) return undefined;
    found.push(next);
  }
  return found;
}

/** Where a wheel of a size touches two others, if it can: one of the two places. */
function between(a: Wheel, b: Wheel, size: number, side: 1 | -1): Wheel | undefined {
  const [p, q, d] = [a.size + size, b.size + size, apart(a, b)];
  const along = (p * p - q * q + d * d) / (2 * d);
  const aside = p * p - along * along;
  if (aside < 0.01) return undefined;
  const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
  return { x: a.x + ux * along - uy * Math.sqrt(aside) * side, y: a.y + uy * along + ux * Math.sqrt(aside) * side, size };
}

/** Other pegs that lead from the drive to the goal with one cog more or less, so that it turns the wrong way, with cogs that there are. */
function wrongWay(rng: Rng, drive: Wheel, goal: Wheel, sizes: readonly number[], pegs: readonly Peg[]): Peg[] | undefined {
  const own = [...sizes].map((size) => ({ size, by: rng() })).sort((a, b) => a.by - b.by).map(({ size }) => size).slice(0, sizes.length - 1);
  const chain = chainFrom(rng, drive, own.slice(0, -1), [goal], 1.25);
  if (!chain) return undefined;
  const last = between(chain.at(-1) ?? drive, goal, own.at(-1)!, rng() < 0.5 ? 1 : -1);
  if (!last || !isOnBoard(last) || [drive, ...chain.slice(0, -1)].some((other) => apart(last, other) < last.size + other.size + TOUCH * 3)) return undefined;
  const found = [...chain, last].filter((peg) => !pegs.some((other) => apart(peg, other) < 0.02));
  // Not so near one another that a finger could not choose.
  return found.length >= 2 && found.every((peg) => pegs.every((other) => apart(peg, other) > 0.6)) ? found : undefined;
}

/** The works for a round and a seed. */
export function layWorks(round: Round, seed: number): Works {
  const { chain, branch, hasWrongWay, spare, idle } = COGS[round];
  const rng = createRng((seed * 4657 + round * 131) ^ 0x2c9);
  for (;;) {
    const drive: Wheel = { x: 1.25, y: 1.2 + rng() * (BOARD.high - 2.4), size: 0.9 };
    const sizes = Array.from({ length: chain }, () => pick(rng, SIZES));
    if (new Set(sizes).size < Math.min(chain, 3)) continue;
    const main = chainFrom(rng, drive, [...sizes, 0.9], [], 1.15);
    if (!main || main.at(-1)!.x < BOARD.wide * (round === 1 ? 0.5 : 0.62)) continue;
    const cogs = main.slice(0, -1);
    const goals = [{ ...main.at(-1)!, way: (chain % 2 ? 1 : -1) as 1 | -1 }];
    if (branch) {
      const at = Math.floor(rng() * (chain - 1));
      const more = Array.from({ length: branch }, () => pick(rng, SIZES));
      // Up or down from one of the chain.
      const off = chainFrom(rng, cogs[at], [...more, 0.75], [drive, ...main.filter((_, k) => k !== at)], Math.PI);
      if (!off) continue;
      cogs.push(...off.slice(0, -1));
      goals.push({ ...off.at(-1)!, way: ((at + branch) % 2 ? -1 : 1) as 1 | -1 });
    }
    const all = [...cogs.map(({ size }) => size), ...Array.from({ length: spare }, () => pick(rng, SIZES))];
    if (!looseAt(all)) continue;
    const pegs: Peg[] = cogs.map(({ x, y }) => ({ x, y }));
    if (pegs.some((peg, k) => pegs.some((other, j) => j < k && apart(peg, other) < 0.6))) continue;
    const fixed = [drive, ...goals];
    if (hasWrongWay) {
      let other: Peg[] | undefined;
      for (let tries = 0; tries < 40 && !other; tries++) other = wrongWay(rng, drive, goals[0], cogs.slice(0, chain).map(({ size }) => size), pegs);
      if (!other || other.some((peg) => fixed.some((wheel) => apart(peg, wheel) < wheel.size + 0.5))) continue;
      pegs.push(...other.map(({ x, y }) => ({ x, y })));
    }
    for (let left = idle, tries = 0; left > 0 && tries < 60; tries++) {
      const peg = { x: 0.8 + rng() * (BOARD.wide - 1.6), y: 0.8 + rng() * (BOARD.high - 1.6) };
      if (pegs.some((other) => apart(peg, other) < 0.75) || fixed.some((wheel) => apart(peg, wheel) < wheel.size + 0.6)) continue;
      pegs.push(peg);
      left--;
    }
    // Neither the pegs nor the cogs lie in the order they go in.
    const order = [...pegs.keys()].map((k) => ({ k, by: rng() })).sort((a, b) => a.by - b.by).map(({ k }) => k);
    const loose = [...all.keys()].map((k) => ({ k, by: rng() })).sort((a, b) => a.by - b.by).map(({ k }) => k);
    const works: Works = { round, seed, drive, goals, pegs: order.map((k) => pegs[k]), cogs: loose.map((k) => all[k]), answer: loose.map((k) => (k < cogs.length ? order.indexOf(k) : undefined)) };
    if (!isRight(works, turningOf(works, works.answer))) continue;
    // One that a cog or two would do is too easy for its round.
    if (solve(works)!.filter((peg) => peg !== undefined).length < cogs.length) continue;
    return works;
  }
}
