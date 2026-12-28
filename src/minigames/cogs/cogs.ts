// The rules of the clockwork, tick by tick: a finger takes a loose cog and puts it on a peg, where it turns at
// once if what it touches turns. With every wheel turning the way it should, it runs by itself. Plain data, with no
// drawing and no browser.
import { isHelpDue } from '../again';
import { judge, type Asked, type Happening, type MinigameResult, type Touch } from '../frame';
import { COGS, FINGER, GOES, HELP, KEYS, LIFTS, PACE, RUNS } from './measures';
import { anglesOf, hasRoom, inTheWay, isRight, looseAt, turningOf, wheelsOf, type Peg, type Turning, type Wheel, type Works } from './works';

export type CogsKind = 'taken' | 'placed' | 'turns' | 'no room' | 'jams' | 'wrong way' | 'back' | 'helped' | 'runs' | 'strikes' | 'lifts' | 'up' | 'goes';
export interface CogsHappening extends Happening<CogsKind> { readonly cog?: number }

export interface CogsRun {
  readonly works: Works;
  /** Which peg each cog is on, where each is now, and how far round. */
  readonly placed: readonly (number | undefined)[];
  readonly at: readonly Peg[];
  readonly angles: readonly number[];
  /** The same for the driving wheel and those that are to turn. */
  readonly fixed: readonly number[];
  readonly turning: Turning;
  /** The cog in the fingers, and the peg it would go on, with whether there is room there. */
  readonly held: number | undefined;
  readonly aim: { readonly peg: number; readonly hasRoom: boolean } | undefined;
  /** What is in the way of the cog in the fingers, or of the one just refused. */
  readonly blocks: readonly Wheel[];
  /** Where the keys are, once they are used. */
  readonly cursor: Peg | undefined;
  readonly time: number;
  readonly took: number;
  readonly par: number;
  /** Seconds since every wheel turned as it should, if they do. */
  readonly since: number | undefined;
  readonly happenings: readonly CogsHappening[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** What they do once they run: strike a bell of their own, lift a grille, or drive the castle's clock. */
export type Drives = 'bell' | 'grille' | 'clock';

/** `onWorks` is the place on the works under one on the picture. */
export function startCogs(works: Works, onWorks: (place: { x: number; y: number }) => Peg | undefined, drives: Drives = 'bell'): CogsRun {
  const { cogs, pegs, goals, round, answer } = works;
  const homes = looseAt(cogs)!;
  const at = homes.map((own) => ({ ...own }));
  const placed: (number | undefined)[] = cogs.map(() => undefined);
  const angles = cogs.map(() => 0);
  let fixed = [0, ...goals.map(() => 0)];
  let turning = turningOf(works, placed);
  const happenings: CogsHappening[] = [];
  let [time, angle, quietSince, helps, backs, moves] = [0, 0, 0, 0, 0, 0];
  /** The finger that has it, and how far the cog's middle was from it. */
  let held: { cog: number; finger?: { id: number; off: Peg; at: Peg }; since: number } | undefined;
  let refused: { by: readonly Wheel[]; at: number } | undefined;
  let cursor: Peg | undefined;
  let runsAt: number | undefined;
  let result: MinigameResult | undefined;
  const tell = (kind: CogsKind, cog?: number) => happenings.push({ kind, number: happenings.length + 1, at: time, ...(cog !== undefined && { cog }) });
  const apart = (a: Peg, b: Peg) => Math.hypot(a.x - b.x, a.y - b.y);

  /** After anything was put on or taken off: what turns now, and what is to be said of it. */
  function settle(cog?: number) {
    const before = turning;
    turning = turningOf(works, placed);
    if (cog === undefined || placed[cog] === undefined) return;
    if (turning.isJammed) tell('jams', cog);
    else if (goals.some(({ way }, k) => turning.ways[k + 1] === -way && before.ways[k + 1] !== -way)) tell('wrong way', cog);
    else if (turning.ways[wheelsOf(works, placed).findIndex((wheel) => wheel.cog === cog)] !== 0) tell('turns', cog);
  }

  const aimOf = (cog: number) => {
    const [peg] = [...pegs.keys()].sort((a, b) => apart(pegs[a], at[cog]) - apart(pegs[b], at[cog]));
    return apart(pegs[peg], at[cog]) <= FINGER.peg ? { peg, hasRoom: hasRoom(works, placed, cog, peg) } : undefined;
  };

  function take(cog: number, finger?: { id: number; off: Peg; at: Peg }) {
    held = { cog, finger, since: time };
    quietSince = time;
    if (placed[cog] !== undefined) {
      placed[cog] = undefined;
      backs++;
      settle();
    }
    tell('taken', cog);
  }

  function letGo() {
    if (!held) return;
    const { cog } = held;
    const aim = aimOf(cog);
    held = undefined;
    quietSince = time;
    if (aim && !aim.hasRoom) {
      refused = { by: inTheWay(works, placed, cog, aim.peg), at: time };
      backs++;
    }
    if (!aim?.hasRoom) {
      tell(aim ? 'no room' : 'back', cog);
      return;
    }
    placed[cog] = aim.peg;
    tell('placed', cog);
    settle(cog);
  }

  function heed({ kind, id, x, y }: Touch) {
    const place = onWorks({ x, y });
    if (kind === 'down') {
      // One finger at a time, the newest.
      letGo();
      if (!place) return;
      cursor = undefined;
      const off = (k: number) => apart(at[k], place) - cogs[k];
      const [nearest] = [...cogs.keys()].sort((a, b) => off(a) - off(b));
      if (off(nearest) <= FINGER.near) take(nearest, { id, off: { x: at[nearest].x - place.x, y: at[nearest].y - place.y }, at: place });
      return;
    }
    if (held?.finger?.id !== id) return;
    if (place && kind !== 'lost') {
      held.finger.at = place;
      follow(1);
    }
    if (kind !== 'move') letGo();
  }

  /** The held cog to where the finger has it, a little beyond so that its middle is seen. */
  function follow(share: number) {
    if (!held?.finger) return;
    const { cog, finger: { off, at: finger }, since } = held;
    const over = FINGER.over * Math.min(1, (time - since) / 0.12);
    const to = { x: finger.x + off.x, y: finger.y + off.y + over };
    at[cog] = { x: at[cog].x + (to.x - at[cog].x) * share, y: at[cog].y + (to.y - at[cog].y) * share };
  }

  function byKeys(seconds: number, { right, up, press, turn }: Asked) {
    moves = Math.max(0, moves - seconds);
    if (!right && !up) moves = 0;
    if (held?.finger) return;
    if (turn && held) {
      at[held.cog] = { ...homes[held.cog] };
      letGo();
    }
    if (press && cursor) {
      const spot = cursor;
      if (held) letGo();
      else {
        const cog = [...cogs.keys()].find((k) => apart(at[k], spot) < 0.05);
        if (cog !== undefined) take(cog);
      }
    } else if (press) cursor = at[0];
    if ((!right && !up) || moves > 0) return;
    moves = KEYS.each;
    const isAcross = Math.abs(right) >= Math.abs(up);
    const [dx, dy] = isAcross ? [Math.sign(right), 0] : [0, Math.sign(up)];
    const from = cursor ?? at[0];
    // With a cog in the paws, the pegs; without, the cogs.
    const spots = cursor ? (held ? pegs : at) : [at[0]];
    let [best, worth]: [Peg | undefined, number] = [cursor ? undefined : at[0], Infinity];
    for (const spot of cursor ? spots : []) {
      const [ahead, aside] = [(spot.x - from.x) * dx + (spot.y - from.y) * dy, Math.abs((spot.x - from.x) * dy) + Math.abs((spot.y - from.y) * dx)];
      if (ahead > 0.1 && ahead + aside * 1.5 < worth) [best, worth] = [spot, ahead + aside * 1.5];
    }
    if (!best) return;
    cursor = { x: best.x, y: best.y };
    if (held) at[held.cog] = { ...cursor };
  }

  /** One cog goes to its own peg by itself, and whatever is in its way goes back. */
  function help() {
    if (held || !isHelpDue(time, COGS[round].par, quietSince, HELP)) return;
    const isDone = (cog: number) => { const own = placed.indexOf(answer[cog]); return answer[cog] === undefined || (own >= 0 && cogs[own] === cogs[cog]); };
    const cog = [...cogs.keys()].find((k) => !isDone(k));
    const home = cog === undefined ? undefined : answer[cog];
    if (cog === undefined || home === undefined) return;
    // One of its size that is not at home itself will do as well as it.
    const own = [cog, ...cogs.keys()].find((k) => cogs[k] === cogs[cog] && (placed[k] === undefined || !answer.some((peg, j) => peg === placed[k] && cogs[j] === cogs[k])))!;
    placed[own] = undefined;
    for (const other of cogs.keys()) if (placed[other] !== undefined && !hasRoom(works, placed.map((peg, k) => (k === other ? peg : undefined)), own, home)) placed[other] = undefined;
    placed[own] = home;
    helps++;
    quietSince = time;
    tell('helped', own);
    settle(own);
  }

  return {
    works, placed, at, angles, happenings,
    par: COGS[round].par,
    get fixed() { return fixed; },
    get turning() { return turning; },
    get held() { return held?.cog; },
    get aim() { return held && aimOf(held.cog); },
    get blocks() {
      const aim = held && aimOf(held.cog);
      if (held && aim && !aim.hasRoom) return inTheWay(works, placed, held.cog, aim.peg);
      return refused && time - refused.at < 0.7 ? refused.by : [];
    },
    get cursor() { return cursor; },
    get time() { return time; },
    get took() { return runsAt ?? time; },
    get since() { return runsAt === undefined ? undefined : time - runsAt; },
    get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      const since = runsAt === undefined ? 0 : time - runsAt;
      if (!turning.isJammed) angle += seconds * PACE.drives * (1 + 3 * Math.min(1, Math.max(0, since - RUNS.faster) / 0.8));
      if (runsAt === undefined) {
        for (const touch of asked.touches ?? []) heed(touch);
        byKeys(seconds, asked);
        if (held?.finger) follow(1);
        help();
      }
      at.forEach((from, k) => {
        if (k === held?.cog) return;
        const to = placed[k] === undefined ? homes[k] : pegs[placed[k]];
        const far = apart(from, to);
        const step = Math.min(1, (PACE.home * seconds) / Math.max(far, 1e-6));
        at[k] = { x: from.x + (to.x - from.x) * step, y: from.y + (to.y - from.y) * step };
      });
      const wheels = wheelsOf(works, placed);
      const all = anglesOf(wheels, turning, angle, wheels.map(({ cog }, k) => (cog === undefined ? fixed[k] : angles[cog])));
      fixed = all.slice(0, goals.length + 1);
      wheels.forEach(({ cog }, k) => { if (cog !== undefined) angles[cog] = all[k]; });
      if (runsAt === undefined) {
        if (!held && isRight(works, turning)) {
          runsAt = time;
          tell('runs');
        }
        return;
      }
      if (drives === 'clock' && since >= GOES.from && !happenings.some(({ kind }) => kind === 'goes')) tell('goes');
      const struck = happenings.filter(({ kind }) => kind === 'strikes').length;
      if (drives !== 'clock' && struck < RUNS.times && since >= RUNS.strikes + RUNS.each * struck) tell('strikes');
      if (drives === 'grille') for (const [kind, from] of [['lifts', LIFTS.from], ['up', LIFTS.from + LIFTS.takes]] as const) if (since >= from && !happenings.some((one) => one.kind === kind)) tell(kind);
      if (since >= { bell: RUNS, grille: LIFTS, clock: GOES }[drives].over) result = judge({ seconds: runsAt, par: COGS[round].par, noises: 0, mistakes: helps, clean: backs === 0 && helps === 0 ? 1 : 0 });
    },
  };
}
