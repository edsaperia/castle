// A run through the walls: Mouse goes along them on all fours, by the stick, and chooses at the corners that have more than
// one way on. She was told the way once. Plain data, in plan coordinates; the turns come round here and not in the drawing.
import type { Point } from '../../grid/grid';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { isBehind, nameOf, onward, parFor, pathTo, turnAt, turnsFrom, type Maze, type Turn } from './maze';
import { forksFrom, lengthOf, lostAt, placeOf, type Boots, type Fork, type Lost, type Outside } from './inside';
import { BOOTS, HEARS, HELP, PACE, STICK, STOPS, TAKES } from './measures';

export type WallsKind = 'in' | 'pads' | 'corner' | 'chooses' | 'chosen' | 'blocked' | 'turns' | 'asked' | 'shows' | 'boots' | 'steps' | 'heard' | 'past' | 'out';
export interface WallsHappening extends Happening<WallsKind> { /** The node it was at. */ readonly node?: number }

export interface WallsRun {
  readonly maze: Maze;
  /** Going in at the hole, on her way, stood where she has to choose, before rubble, turning about, or coming out. */
  readonly doing: 'goes in' | 'goes' | 'chooses' | 'blocked' | 'turns' | 'comes out';
  /** Seconds since she began to do that. */
  readonly since: number;
  readonly time: number;
  /** Between which nodes she is, and how far from the first. */
  readonly from: number;
  readonly to: number;
  readonly s: number;
  readonly pace: number;
  /** Where she is, and the way she goes, level. */
  readonly at: Point;
  readonly heading: Point;
  /** The ways on, where she has to choose: each with its word, and its node. */
  readonly options: readonly { readonly node: number; readonly turn: number; readonly name: Turn }[];
  /** The turns still to be made from here. */
  readonly turns: readonly Turn[];
  /** The same, each with what lies there; and what lies at every fork. */
  readonly forks: readonly Fork[];
  readonly lost: ReadonlyMap<number, Lost>;
  /** The other hole is behind her: she has to turn about before any of those. */
  readonly isBehind: boolean;
  /** Whether the way is to be read just now. */
  readonly isTold: boolean;
  /** Somebody goes by outside: where he is, whether he has set out, and whether she has to keep still for him now. */
  readonly outside: Outside | undefined;
  readonly hasSetOut: boolean;
  readonly isToBeStill: boolean;
  /** At a fork with the stick still held from the way there: it has to be let go. */
  readonly isHeldOn: boolean;
  /** The right way on, once it is shown to somebody who is long about it. */
  readonly shown: number | undefined;
  readonly happenings: readonly WallsHappening[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  ask(): void;
  tick(seconds: number, asked: Asked): void;
}

const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const far = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Corners are cut by so much, in grid units. */
const CUTS = 0.17;
/** How long the way stays written up once it is asked for again. */
const TOLD_FOR = 4;

export function startWalls(maze: Maze, isKept: boolean, boots?: Boots): WallsRun {
  const { nodes, way } = maze;
  const par = parFor(maze);
  const lost = lostAt(maze);
  const last = way[way.length - 1];
  const happenings: WallsHappening[] = [];
  let doing: WallsRun['doing'] = 'goes in';
  let [since, time, s, pace, padded, quiet, asked, toldAt] = [0, 0, 0, 0, 0, 0, 0, -Infinity];
  let [from, to] = way;
  let next: number | undefined;
  let hasChosen = false;
  let isRested = false;
  let isPushed = false;
  /** The stick has been let go since she last turned about: held back, it turns her once. */
  let mayTurn = true;
  let shown: number | undefined;
  let result: MinigameResult | undefined;
  const wrong = new Set<number>();
  /** Seconds since he set out, how far he has come, his steps, how long he still listens, how long she has moved near him, and how often he has heard her. */
  let [setOut, share, steps, listens, stirs, noises] = [-1, 0, 0, 0, 0, 0];
  const say = (kind: WallsKind, node?: number) => happenings.push({ kind, number: happenings.length + 1, at: time, ...(node !== undefined && { node }) });
  const begin = (what: WallsRun['doing']) => { doing = what; since = 0; };
  const long = () => far(nodes[from].at, nodes[to].at);
  const optionsHere = () => onward(maze, from, to).map((node) => { const turn = turnAt(nodes[from].at, nodes[to].at, nodes[node].at); return { node, turn, name: nameOf(turn) }; });
  /** The one she comes to next, if she need not choose it. */
  const following = () => { const on = onward(maze, from, to); return next ?? (on.length === 1 ? on[0] : undefined); };

  function place(by = s): Point {
    const [a, b] = [nodes[from].at, nodes[to].at];
    const l = long();
    const beyond = following();
    if (beyond !== undefined && l - by < CUTS) return round(a, b, nodes[beyond].at, (by - l + CUTS) / (2 * CUTS));
    if (by < CUTS && came !== undefined) return round(nodes[came].at, a, b, 0.5 + by / (2 * CUTS));
    return mix(a, b, by / l);
  }
  /** Round a corner, from so far before it to so far after, `k` from 0 to 1. */
  function round(before: Point, corner: Point, after: Point, k: number): Point {
    const [p, q] = [mix(corner, before, Math.min(0.5, CUTS / far(corner, before))), mix(corner, after, Math.min(0.5, CUTS / far(corner, after)))];
    return mix(mix(p, corner, k), mix(corner, q, k), k);
  }
  let came: number | undefined;

  function turnAbout() {
    say('turns', to);
    s = long() - s;
    // Just round a corner, she goes back round it: from where she came.
    [from, to, next, came, pace] = [to, from, undefined, undefined, 0];
    if (doing === 'blocked') toldAt = Infinity;
    begin('turns');
    mayTurn = false;
  }
  function choose(right: number, up: number): boolean {
    const angle = Math.atan2(-right, up);
    const [best] = optionsHere().map((one) => ({ ...one, off: Math.abs(Math.atan2(Math.sin(one.turn - angle), Math.cos(one.turn - angle))) })).sort((a, b) => a.off - b.off);
    if (!best || best.off > 0.95) return false;
    next = best.node;
    hasChosen = true;
    toldAt = -Infinity;
    shown = undefined;
    if (isBehind(maze, from, to) || pathTo(maze, from, to).indexOf(best.node) < 0) wrong.add(to);
    say('chosen', to);
    begin('goes');
    return true;
  }

  /** Whether he is within so much of her along the wall, and has not gone by. */
  function isWithin(near: number): boolean {
    if (!boots || setOut < 0 || share >= 1) return false;
    const [[x, y], [hx, hy]] = [place(), placeOf(boots, share)];
    const [dx, dy] = [(boots.to[0] - boots.from[0]) / lengthOf(boots), (boots.to[1] - boots.from[1]) / lengthOf(boots)];
    return Math.abs((x - hx) * dx + (y - hy) * dy) < near && far([x, y], [hx, hy]) < near + BOOTS.outs[BOOTS.outs.length - 1];
  }
  /** He sets out as she comes to where he goes, and hears her if she stirs as he passes. */
  function passes(seconds: number) {
    if (!boots) return;
    if (setOut < 0) {
      if (doing !== 'goes' || from !== boots.between[0] || to !== boots.between[1]) return;
      setOut = 0;
      say('boots');
    }
    if (share >= 1) return;
    setOut += seconds;
    stirs = isWithin(HEARS.near) && setOut > HEARS.grace && pace > HEARS.pace ? stirs + seconds : 0;
    if (stirs > HEARS.after) {
      if (listens <= 0) { noises++; say('heard'); }
      [listens, stirs] = [HEARS.listens, 0];
    }
    if (listens > 0) { listens -= seconds; return; }
    share = Math.min(1, share + (BOOTS.pace * seconds) / lengthOf(boots));
    const now = Math.floor((share * lengthOf(boots) * 2) / BOOTS.stride);
    if (now > steps) { steps = now; say('steps'); }
    if (share === 1) say('past');
  }

  function goes(seconds: number, up: number) {
    const beyondHere = following();
    const bends = (before: number | undefined, corner: number, after: number | undefined) => before !== undefined && after !== undefined && nameOf(turnAt(nodes[before].at, nodes[corner].at, nodes[after].at)) !== 'straight on';
    const isBending = (long() - s < PACE.near && bends(from, to, beyondHere)) || (s < PACE.near && bends(came, from, to));
    const target = up > STICK.counts ? PACE.goes * (isBending ? PACE.bends : 1) : 0;
    pace += (target - pace) * (1 - Math.exp(-PACE.quickens * seconds));
    if (target === 0 && pace < 0.02) pace = 0;
    let left = pace * seconds;
    padded += left;
    if (padded >= PACE.each) { padded -= PACE.each; say('pads'); }
    while (left > 0) {
      const node = nodes[to];
      const beyond = following();
      const stops = node.kind === 'blocked' ? STOPS.blocked : beyond === undefined && node.kind === 'corner' ? STOPS.choice : 0;
      const until = Math.max(0, long() - stops - s);
      if (left < until) { s += left; return; }
      s += until;
      left -= until;
      if (node.kind === 'door') {
        // Out by the second; at the first she only turns about, for that is not the way.
        if (to === last) { say('out', to); begin('comes out'); } else turnAbout();
        return;
      }
      if (node.kind === 'blocked') { say('blocked', to); pace = 0; begin('blocked'); return; }
      if (beyond === undefined) { say('chooses', to); pace = 0; isRested = false; begin('chooses'); return; }
      say('corner', to);
      [came, from, to, next, s] = [from, to, beyond, undefined, 0];
    }
  }

  return {
    maze, par, happenings, lost,
    get doing() { return doing; }, get since() { return since; }, get time() { return time; }, get from() { return from; }, get to() { return to; },
    get s() { return s; }, get pace() { return pace; }, get shown() { return shown; }, get result() { return result; },
    get at() { return place(); },
    get heading(): Point {
      const [a, b] = [place(Math.max(0, s - 0.03)), place(Math.min(long(), s + 0.03))];
      const l = far(a, b);
      return l > 1e-6 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [(nodes[to].at[0] - nodes[from].at[0]) / long(), (nodes[to].at[1] - nodes[from].at[1]) / long()];
    },
    get options() { return doing === 'chooses' ? optionsHere() : []; },
    get turns() { return turnsFrom(maze, from, to); },
    get forks() { return forksFrom(maze, lost, from, to); },
    get isBehind() { return isBehind(maze, from, to); },
    get outside() { return boots && { share, isListening: listens > 0 }; },
    get hasSetOut() { return setOut >= 0; },
    get isToBeStill() { return listens > 0 || isWithin(HEARS.warns); },
    get isHeldOn() { return doing === 'chooses' && !isRested && isPushed; },
    // Back from rubble she faces another way, and it is told anew.
    get isTold() { return isKept || !hasChosen || time - toldAt < TOLD_FOR; },
    ask() {
      if (result || doing === 'goes in' || doing === 'comes out') return;
      if (isKept || !hasChosen) return;
      toldAt = time;
      asked++;
      say('asked');
    },
    tick(seconds, { right, up }) {
      if (result) return;
      time += seconds;
      since += seconds;
      const pushed = Math.hypot(right, up);
      isPushed = pushed > STICK.counts;
      passes(seconds);
      if (doing === 'goes in') { if (since >= TAKES.in) { say('in'); begin('goes'); } return; }
      if (doing === 'comes out') {
        if (since >= TAKES.out) result = judge({ seconds: time, par, noises, mistakes: wrong.size + asked, clean: Math.max(0, turnsFrom(maze, way[0], way[1]).length - wrong.size) });
        return;
      }
      if (up > -STICK.rests) mayTurn = true;
      quiet = pushed > STICK.counts ? 0 : quiet + seconds;
      if (doing === 'turns') { if (since >= TAKES.turn) begin('goes'); return; }
      if (mayTurn && up < -STICK.counts && Math.abs(right) < -up) { turnAbout(); return; }
      if (doing === 'blocked') return;
      if (doing === 'chooses') {
        if (shown === undefined && !isBehind(maze, from, to) && time > par * HELP.after && quiet > HELP.quiet) {
          const path = pathTo(maze, from, to);
          shown = path[path.indexOf(to) + 1];
          say('shows', to);
        }
        // Held on from the way here, straight on is not yet a choice.
        if (pushed < STICK.rests) isRested = true;
        if (pushed > STICK.counts && (isRested || Math.abs(right) > STICK.counts || since > STICK.held) && choose(right, up)) goes(seconds, 1);
        return;
      }
      // Pushed any way but back, she goes on: the stick may still be to the side that she chose.
      goes(seconds, up > -STICK.counts ? pushed : 0);
    },
  };
}
