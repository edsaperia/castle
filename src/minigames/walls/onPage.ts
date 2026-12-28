// The way through the walls as the page plays it: Mouse goes in at the hole, and from there on it is seen with her own eyes,
// a hand's breadth over the floor, until she comes out of the other.
import type { OpenCastle } from '../../castle/createCastle';
import { EYE_HEIGHT } from '../../player/measures';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { bowSeat } from '../bowSeat';
import { ease } from '../crane';
import type { Body, Minigame, Playing, Seen, Spot } from '../minigame';
import { findMaze, type Beside, type Maze } from './maze';
import type { Point } from '../../grid/grid';
import { ducksAt, guardAt, placeOf, whoIsOutside, type Boots } from './inside';
import { BANG, BEAM, BORE, GLIMPSE, HEARS, TAKES, WALLS } from './measures';
import { createWallsEars } from './sounds';
import { createWallsView, type WallsView } from './view';
import { startWalls, type WallsRun } from './walls';
import { INTRO, resultWords, saysNow, TASK, wayIn } from './words';

/** She is through the hole after this share of the time that going in takes. */
const GONE = 0.85;
/** `turns` is how fast she looks round, and `most` how fast at most, in radians a second: a mouse whips round, and people are sick. */
const EYE = { turns: 6, most: 2.4, down: -0.06, bobs: metres(0.012) } as const;
const LOOK = { most: 1.3, back: 2.5 } as const;
/** Keeping still she looks after whoever goes by, from so far behind the crack: so far round at most, so much up, and how quickly. */
const AFTER_HIM = { back: metres(0.1), most: 0.6, up: 0.2, turns: 6 } as const;
/** Whether a place on the wall is beside where somebody walks. */
const isBesideHim = ({ from, to }: Boots, [x, y]: Point) => { const [dx, dy] = [to[0] - from[0], to[1] - from[1]]; const share = ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy); return share >= 0 && share <= 1; };
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function throughWalls(maze: Maze, level: OpenCastle['level']): Playing & { run: WallsRun } {
  const { boots, nose } = whoIsOutside(maze, level, WALLS[maze.round].passers);
  const run = startWalls(maze, WALLS[maze.round].isKept, boots, nose);
  const { nodes, way, base, begins, ends } = maze;
  const [inAt, outAt] = [nodes[way[0]].at, nodes[way[way.length - 1]].at];
  const outYaw = Math.atan2(-(ends.x - outAt[0]), -(ends.z + outAt[1]));
  let view: WallsView | undefined;
  let yaw = begins.yaw;
  let [left, up] = [0, 0];
  /** How far round she looks after him, and how much of a look it is. */
  let [after, looks] = [0, 0];
  let peep: { x: number; z: number; yaw: number } | undefined;
  /** The same, by the crack that something gold is seen by: how much of a look it is. */
  let gold = 0;
  let [goingIn, comingOut]: (Seen | undefined)[] = [];
  const isIn = () => run.doing !== 'goes in' && run.doing !== 'comes out';

  const outside = () => run.passers.map((one) => guardAt(one.boots, base, one.outside, one.hasSetOut));

  /** From in the room, on her and the hole. */
  function seat(spot: Spot): Seen {
    const [sin, cos] = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
    // Going in she faces the hole, and coming out she has it behind her: seen from the room either way.
    const side = spot === begins ? 1 : -1;
    const from = bowSeat(level, spot, { x: spot.x + sin * side * metres(2.6), y: spot.y, z: spot.z + cos * side * metres(2.6) });
    const [dx, dy, dz] = [spot.x - from.x, spot.y + metres(0.4) - from.y, spot.z - from.z];
    return { x: from.x, y: from.y, z: from.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  /** The rooms that are seen into from here: each side of this stretch of wall. */
  function sees(): Pick<View, 'sightFrom' | 'alsoFrom'> {
    const { from, to, at: [x, y] } = run;
    // One place in each of them: beside where she is, or beside the middle of the next walls.
    const spots = new Map<string, { x: number; y: number; z: number }>();
    const isHere = (one: Beside) => (one.from === from && one.to === to) || (one.from === to && one.to === from);
    const near = maze.beside.filter((one) => [one.from, one.to].some((node) => node === from || node === to)).sort((a, b) => Number(isHere(b)) - Number(isHere(a)));
    for (const one of near) for (const { room, out } of one.rooms) {
      const [a, b] = [nodes[one.from].at, nodes[one.to].at];
      const [u, v] = isHere(one) ? [x, y] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (!spots.has(room)) spots.set(room, { x: u + out[0] * metres(0.8), y: base + EYE_HEIGHT, z: -(v + out[1] * metres(0.8)) });
    }
    const door = [from, to].includes(way[0]) ? begins : [from, to].includes(way[way.length - 1]) ? ends : undefined;
    const [first, ...others] = door ? [{ x: door.x, y: door.y + EYE_HEIGHT, z: door.z }, ...spots.values()] : [...spots.values()];
    return first ? { sightFrom: first, alsoFrom: others } : {};
  }

  return {
    round: maze.round,
    who: 'mouse',
    tick(seconds, asked) {
      left = Math.max(-LOOK.most, Math.min(LOOK.most, left + (asked.turnLeft ?? 0)));
      up = Math.max(-0.6, Math.min(0.6, up + (asked.turnUp ?? 0)));
      if (run.pace > 0) [left, up] = [left * Math.exp(-LOOK.back * seconds), up * Math.exp(-LOOK.back * seconds)];
      run.tick(seconds, asked);
    },
    get body(): Body {
      if (run.doing === 'goes in' || run.doing === 'comes out') {
        const k = run.doing === 'goes in' ? ease((run.since / TAKES.in) / GONE) : 1 - ease(run.since / TAKES.out / 0.7);
        const [spot, hole] = run.doing === 'goes in' ? [begins, inAt] : [ends, outAt];
        // Out of the hole, and then round to the way she goes on.
        const faces = run.doing === 'comes out' ? outYaw + turnBy(outYaw, ends.yaw) * ease((run.since / TAKES.out - 0.7) / 0.3) : spot.yaw;
        const isUp = run.doing === 'comes out' && k < 0.05;
        const crouches = { vx: 0, vz: 0, pitch: 0, crouching: !isUp };
        return { x: spot.x + (hole[0] - spot.x) * k, y: spot.y, z: spot.z + (-hole[1] - spot.z) * k, yaw: faces, standing: true, vy: 0, doing: { feels: run.doing === 'goes in' ? 'sly' : 'delighted' }, walks: crouches, faces };
      }
      const { at: [x, y] } = run;
      return { x, y: base, z: -y, yaw, standing: true, vy: 0, doing: { feels: 'alert' } };
    },
    camera(seconds): Seen {
      // In the thick of the wall only her ears would be seen.
      if (run.doing === 'goes in') return { ...(goingIn ??= seat(begins)), body: 1 - ease((run.since / TAKES.in - 0.5) / 0.2) };
      if (run.doing === 'comes out') return { ...(comingOut ??= seat({ ...ends, yaw: outYaw })), body: ease((run.since / TAKES.out - 0.12) / 0.15) };
      const { at: [x, y], heading: [hx, hy], time, pace } = run;
      const round = turnBy(yaw, Math.atan2(-hx, hy)) * (1 - Math.exp(-EYE.turns * seconds));
      const most = (run.doing === 'turns' ? 3 : 1) * EYE.most * seconds;
      yaw += Math.max(-most, Math.min(most, round));
      const him = run.beside;
      const eases = 1 - Math.exp(-AFTER_HIM.turns * seconds);
      const { sinceBang } = run;
      // He may well be behind her by then, and there is nothing to look at: she keeps low till he goes on.
      const hides = him?.isBanging ?? false;
      looks += ((him && run.pace < HEARS.pace && !hides ? 1 : 0) - looks) * eases;
      const eye = { x, y: base + BORE.eye - BEAM.low * ease(ducksAt(maze, run.from, run.to, run.s)) + Math.sin(time * 15) * EYE.bobs * Math.min(1, pace), z: -y, yaw: yaw + left, pitch: EYE.down + up };
      if (sinceBang < HEARS.listens + 0.4) {
        // The wall jumps, and she with it, and she keeps low.
        const jumps = BANG.throws * Math.exp(-BANG.dies * sinceBang) * Math.cos(sinceBang * BANG.shakes * 2 * Math.PI);
        eye.y += jumps - BANG.low * ease(Math.min(1, sinceBang / 0.12)) * (1 - ease((sinceBang - HEARS.listens) / 0.4));
        eye.pitch += jumps * 1.6;
      }
      // Keeping still, she puts her eye to the nearest crack, and looks after him from there.
      if (him && looks < 0.5) {
        // One that he goes by: beside the rest of his wall there may be a cupboard.
        const cracks = view?.cracksOn(him.boots) ?? [];
        const his = cracks.filter(({ at }) => isBesideHim(him.boots, at));
        const [crack] = [...(his.length ? his : cracks)].sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) - Math.hypot(b.at[0] - x, b.at[1] - y));
        if (crack) peep = { x: crack.at[0] + crack.into[0] * AFTER_HIM.back, z: -(crack.at[1] + crack.into[1] * AFTER_HIM.back), yaw: Math.atan2(crack.into[0], -crack.into[1]) };
      }
      if (him && peep) {
        const [hx, hy] = placeOf(him.boots, him.outside.share);
        after += (Math.max(-AFTER_HIM.most, Math.min(AFTER_HIM.most, turnBy(peep.yaw, Math.atan2(-(hx - peep.x), hy + peep.z)))) - after) * eases;
      }
      // Stood still by the light of something gold, she puts her eye to that, and sees nothing else.
      const { glimpse } = maze;
      gold += ((run.isLooking ? 1 : 0) - gold) * (1 - Math.exp(-(run.isLooking ? 3.5 : 7) * seconds));
      if (glimpse && looks < 0.05 && gold > 0.001) {
        const { at: [cx, cy], into: [ix, iy], thing: { at } } = glimpse;
        const [px, pz] = [cx + ix * GLIMPSE.back, -(cy + iy * GLIMPSE.back)];
        const [dx, dy, dz] = [at.x - px, at.y + metres(0.1) - eye.y, at.z - pz];
        const far = Math.hypot(dx, dz);
        const k = ease(gold);
        return {
          x: eye.x + (px - eye.x) * k, y: eye.y, z: eye.z + (pz - eye.z) * k, yaw: eye.yaw + turnBy(eye.yaw, Math.atan2(-dx, -dz)) * k, pitch: eye.pitch + (Math.atan2(dy, far) - eye.pitch) * k,
          zoom: 1 + (Math.max(1, Math.min(GLIMPSE.most, far / GLIMPSE.as)) - 1) * k, distance: 0, ...sees(),
        };
      }
      if (peep && looks > 0.001) {
        const k = ease(looks);
        return { x: eye.x + (peep.x - eye.x) * k, y: eye.y, z: eye.z + (peep.z - eye.z) * k, yaw: eye.yaw + turnBy(eye.yaw, peep.yaw + after) * k, pitch: eye.pitch + AFTER_HIM.up * k, distance: 0, ...sees() };
      }
      return { ...eye, distance: 0, ...sees() };
    },
    get says() {
      const now = saysNow(run);
      const { length } = run.turns;
      return { task: TASK, left: length === 0 ? 'no more forks' : length === 1 ? 'one fork to go' : `${length} forks to go`, ...(now && { now }) };
    },
    // Read with the way, which Fox says once.
    intro: `In at the hole. ${wayIn(run.forks)}`,
    told: INTRO,
    button: '',
    isSteered: true,
    get actions() { return WALLS[maze.round].isKept ? [] : [{ name: 'ask', label: 'Ask again', key: 'KeyR', isOff: run.isTold || !isIn() }]; },
    act(name) { if (name === 'ask') run.ask(); },
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another wall',
    counts: { clean: ['fork remembered', 'forks remembered'], mistakes: ['one slip', 'slips'], noises: ['heard once by a guard', 'times heard by a guard'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    ends,
    // Dog, up against the wall outside.
    ...(nose && { friends: [{ who: 'dachshund', at: { x: nose.stands[0], y: base, z: -nose.stands[1], yaw: Math.atan2(-nose.into[0], nose.into[1]) }, doing: { play: 'crouch', feels: 'alert' } }] }),
    // Somebody goes by outside: from in here, a pair of boots.
    get others() { return outside(); },
    // A light on whoever she is keeping still for: his boots are black.
    get shines() {
      const him = run.beside;
      if (maze.glimpse && gold > 0.1 && !him) {
        const { thing: { at }, at: [cx, cy] } = maze.glimpse;
        const far = Math.hypot(cx - at.x, cy + at.z);
        // Before it, on her side, and over it.
        return { x: at.x + ((cx - at.x) / far) * metres(0.7), y: at.y + metres(0.7), z: at.z + ((-cy - at.z) / far) * metres(0.7), strength: 0.5 * gold };
      }
      if (!him || looks < 0.2) return undefined;
      const [x, y] = placeOf(him.boots, him.outside.share);
      const [ix, iy] = him.boots.into;
      return { x: x + ix * metres(0.35), y: base + metres(0.55), z: -(y + iy * metres(0.35)), strength: 0.22 };
    },
    heard: createWallsEars(run, () => { const him = run.beside ?? run.passers.find(({ hasSetOut, outside: { share } }) => hasSetOut && share < 1); return him && guardAt(him.boots, base, him.outside, true); }),
    draw(stage, seconds) { (view ??= createWallsView(stage, maze, run.lost, boots, nose)).draw(run, seconds, isIn(), outside()); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

/** The first way that a castle has, from any room or from the one that is named. */
export function wallsIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, round: Maze['round'], seed: number, room?: string): Maze | undefined {
  const all = castle.dressed.mouseholes.holes.map((one) => one.room);
  const turned = all.map((_, i) => all[(i + seed * 7) % all.length]);
  const search = findMaze(castle, room === undefined ? turned.slice(0, 40) : [room], turned, round, seed);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}

export const walls: Minigame = {
  name: 'walls',
  label: 'Inside the walls',
  begin(castle, round, seed, room) {
    const maze = wallsIn(castle, round, seed, room);
    return maze && throughWalls({ ...maze, hasDog: true }, castle.level);
  },
  beginLaid: (castle, laid) => throughWalls(laid as Maze, castle.level),
};
