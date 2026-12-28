// The guard who looks after the fountain of a cloister (docs/HEIST.md, *The plan's parts, linked*): he goes to and fro about
// it, and whoever comes for what is on the cloister's desk is to get past him. Once Mouse has turned the water away from it
// (`src/minigames/pipes/`) he stands at its basin and wonders, with his back to them. The dinner's story, over again. Plain data.
import type { DressedCastle } from '../castle/dressCastle';
import { pipesIn } from '../castle/machines/pipeWall';
import { howLitIn } from '../guards/howLit';
import type { NavGraph } from '../guards/navigation';
import { turnBetween, yawTowards } from '../guards/senses';
import type { Part } from '../machines/machine';
import { parOf } from '../minigames/evade/evade';
import { WATCHING } from '../minigames/evade/measures';
import { findWatch, offLine, type Watch } from '../minigames/evade/place';
import type { GuardRound, Post, Spot } from '../minigames/evade/round';
import type { Round } from '../minigames/frame';
import { COURSES } from '../minigames/pipes/measures';
import { findPipesPlace, type PipesPlace } from '../minigames/pipes/place';
import type { LaidPipes } from '../minigames/pipes/onPage';
import { TASK } from '../minigames/pipes/words';
import { fits } from '../play/body';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { doing, spokenOf } from './crewNames';
import { waterDoes } from './fountainWords';
import { sightFrom } from '../minigames/tug/place';
import { withGame } from './games';
import { heistGameNamed } from './games/list';
import { HEIST } from './measures';
import { called, type NamedRoom } from './places';
import type { Beat, Plan } from './plan';
import { thingName } from './beats/pickUp';

/** Seconds he stands and wonders: longer than anybody takes. */
const WONDERS = 1800;
/** He stands so far out from the basin's rim, and goes so far off from it. */
const BESIDE = metres(0.45);
const GOES = [3.4, 5, 6.6].map(metres);
/** The easiest of the scenes past a guard, and the next: in the second round and the third. */
const ROUNDS: readonly Round[] = [1, 1, 2];
/** Whoever wonders has them this far out of the corner of his eye, in radians, or stone between. */
const ASIDE = 0.35;

/** The opening look is so far from him and from what is to be taken, and turns no further from the one to the other. */
const LOOKS = { near: metres(3), far: metres(14), turns: 1.7 } as const;
const LEVEL = metres(0.1);
/** So many rounds are tried, at most. */
const TRIED = 90;

const ringOf = (count: number) => Array.from({ length: count }, (_, k) => (k * 2 * Math.PI) / count);
/** Where he can stand round the basin, looking at it. */
function besideIt(fountain: Part, level: Level, floor: number): (Spot & { yaw: number })[] {
  const { at, size } = fountain;
  return ringOf(12).flatMap((turn) => {
    const own = { x: at.x + Math.cos(turn) * (size / 2 + BESIDE), z: at.z + Math.sin(turn) * (size / 2 + BESIDE) };
    const y = level.surfaceBelow(own.x, own.z, floor + metres(0.5), floor - metres(0.7));
    return y !== undefined && fits(level, { ...own, y }) ? [{ ...own, y, yaw: yawTowards({ ...own, y }, at) }] : [];
  });
}

/** The rounds he may have: from the basin, where he looks at it, to anywhere about the garden or its walk and back, those first that go nearest to `by`. It stops now and then as it looks. */
export function* fountainRounds(fountain: Part, level: Level, floor: number, round: Round, by: Spot): Generator<void, GuardRound[]> {
  const { pace, stands: [least, most] } = WATCHING[round];
  const rounds: { far: number; way: GuardRound }[] = [];
  for (const near of besideIt(fountain, level, floor)) {
    yield;
    rounds.push(...GOES.flatMap((far) => ringOf(16).flatMap((way) => {
    const [x, z] = [near.x + Math.cos(way) * far, near.z + Math.sin(way) * far];
    const y = level.surfaceBelow(x, z, near.y + metres(0.3), near.y - metres(0.3));
    const other = { x, y: y ?? near.y, z };
    // All but level: a garden's paths lie a little over its grass. And not through his own fountain.
    if (y === undefined || Math.abs(y - near.y) > LEVEL || !fits(level, other) || offLine(fountain.at, near, other) < fountain.size / 2) return [];
    return [0, Math.PI / 2, -Math.PI / 2].map((side) => ({ far: Math.hypot(x - by.x, z - by.z), way: { posts: [{ ...near, stands: most }, { ...other, yaw: yawTowards(near, other) + side, stands: least }], pace } as GuardRound }));
    })));
  }
  return rounds.sort((a, b) => a.far - b.far).slice(0, TRIED).map(({ way }) => way);
}

/** The opening look at him where he stands now, and from him to what is to be taken: from a place that sees both, and has the least to turn; or only at that, if there is none. */
function glanceAt({ places, straight, glance: { x, y, z }, prize }: Watch, him: Spot, level: Level): Watch['glance'] {
  const thing = { x: prize!.x, y: prize!.y + metres(0.5), z: prize!.z };
  const eyes = [...straight, ...places].flatMap((spot) => {
    const eye = { x: spot.x, y: spot.y + metres(1.9), z: spot.z };
    const [toIt, toHim] = [thing, him].map((at) => Math.hypot(at.x - eye.x, at.z - eye.z));
    const turn = turnBetween(yawTowards(eye, thing), yawTowards(eye, him));
    return toIt > LOOKS.near && toIt < LOOKS.far && toHim > LOOKS.near && toHim < LOOKS.far && Math.abs(turn) < LOOKS.turns ? [{ eye, turn, worth: Math.abs(turn) + (toIt + toHim) / LOOKS.far }] : [];
  }).sort((a, b) => a.worth - b.worth);
  const best = eyes.find(({ eye }) => { const sees = sightFrom(level, eye); return sees(thing) && [1.1, 1.5].every((up) => sees({ x: him.x, y: him.y + metres(up), z: him.z })); });
  if (!best) return { x, y, z, yaw: yawTowards({ x, y, z }, thing) };
  const yaw = yawTowards(best.eye, thing);
  return { ...best.eye, yaw, from: yaw + best.turn, hasGuard: true };
}

/** The same scene with the fountain dry: he stands at the basin where his back is best turned to whoever walks by, and there he stays. Nothing where he would have them in sight from any side of it. */
export function dryWatch(watch: Watch, fountain: Part, level: Level, sees: number): Watch | undefined {
  const floor = watch.start.y;
  const turned = besideIt(fountain, level, floor).map((spot) => ({ spot, aside: Math.min(...watch.straight.map((at) => (Math.hypot(at.x - spot.x, at.z - spot.z) > sees ? Math.PI : Math.abs(turnBetween(spot.yaw, yawTowards(spot, at)))))) })).sort((a, b) => b.aside - a.aside)[0];
  if (!turned || turned.aside < ASIDE + Math.PI / 6) return undefined;
  const at: Post = { ...turned.spot, stands: WONDERS };
  const glance = glanceAt(watch, at, level);
  // A round has two ends: he never comes to leave the first for the other, which is hardly a step away.
  return { ...watch, guards: [{ posts: [at, { ...at, x: at.x + 0.01 }], pace: watch.guards[0].pace }], begins: 0, takes: watch.walk, glance, fountain: 'dry' };
}

/** Somewhere to stand by a thing, as near as can be, and the doorway that the beat's way comes into its room by. */
function wayTo({ route: { path }, item }: Beat, graph: NavGraph, level: Level, room: string): { from: [number, number]; to: [number, number] } | undefined {
  let first = path.length;
  while (first > 0 && (graph.room[path[first - 1]] === room || !graph.room[path[first - 1]])) first--;
  const door = path.slice(first).find((id) => !graph.room[id]);
  if (first === 0 || door === undefined || !item) return undefined;
  const floor = (graph.floor[path.at(-1)!] - 1) * 2;
  const by = [0.7, 0.9, 1.1, 1.3].map(metres).flatMap((far) => ringOf(16).map((turn) => ({ x: item.at.x + Math.cos(turn) * far, z: item.at.z + Math.sin(turn) * far, far })))
    .flatMap(({ x, z, far }) => { const y = level.surfaceBelow(x, z, floor + metres(0.35), floor - metres(0.35)); return y !== undefined && fits(level, { x, y, z }) ? [{ x, z, worth: far + Math.hypot(x - graph.x[path.at(-1)!], z + graph.y[path.at(-1)!]) * 0.1 }] : []; })
    .sort((a, b) => a.worth - b.worth)[0];
  if (!by) return undefined;
  return { from: [graph.x[door], graph.y[door]], to: [by.x, -by.z] };
}

/**
 * Gives a heist its pipes and its guard: Mouse has a scene in the cloister, and after her somebody comes there for something.
 * Where there is no way past him while the fountain runs he is not there, for nobody has to have turned it off.
 */
export function* placeFountain(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph): Generator<void, Plan> {
  const part = pipesIn(dressed.machines);
  const fountain = dressed.machines.flatMap(({ parts }) => parts).find(({ what }) => what === 'fountain');
  if (!part?.room || !fountain) return plan;
  const { room } = part;
  const by = plan.beats.findIndex(({ who, where, game, comesIn, round }) => who === 'mouse' && round !== undefined && where.room === room && !game && !comesIn);
  if (by < 0) return plan;
  const place: PipesPlace | undefined = yield* findPipesPlace({ dressed, level });
  if (!place) return plan;
  const beats = [...plan.beats];
  const laid: LaidPipes = { place };
  const round = part.works!.round;
  beats[by] = withGame(beats[by], heistGameNamed('pipes')!, room, round, part.works!.seed, { par: COURSES[round].par, task: TASK, laid }, names.get(room), true, beats);
  for (const [i, beat] of beats.entries()) {
    if (i <= by || beat.where.room !== room || !beat.item || beat.game || beat.comesIn) continue;
    const way = wayTo(beat, graph, level, room);
    if (!way) continue;
    const own = ROUNDS[Math.min(beat.round ?? 1, ROUNDS.length) - 1];
    const seed = plan.seed * 43 + i;
    const { at, kind } = beat.item;
    const floor = (graph.floor[beat.route.path.at(-1)!] - 1) * 2;
    const rounds = yield* fountainRounds(fountain, level, floor, own, { x: (way.from[0] + way.to[0]) / 2, y: floor, z: -(way.from[1] + way.to[1]) / 2 });
    const watch = yield* findWatch(dressed.storeys, level, own, seed, { room, ...way, prize: { x: at.x, y: at.y, z: at.z, words: thingName(kind), reach: HEIST.reach } }, howLitIn({ dressed }), rounds);
    const dry = watch && dryWatch(watch, fountain, level, WATCHING[own].reach);
    if (!watch || !dry) continue;
    const words = waterDoes(beat.who);
    beats[by] = { ...beats[by], water: { for: beat.who }, ...(beat.who !== 'mouse' && { links: [...(beats[by].links ?? []), { words: spokenOf(`${doing('mouse', words)}.`, plan.seed + i), for: beat.who, kind: 'water', beat: i, at: { ...fountain.at } }] }) };
    const cloister = names.get(room);
    beats[i] = {
      ...beat, game: { name: 'evade', round: own, seed, room, watch: { ...watch, fountain: 'running' }, fed: dry }, target: beat.target + Math.max(0, parOf(watch) - watch.walk),
      words: `${beat.words} In ${cloister ? called(cloister) : 'the cloister'}: past the guard who looks after the fountain, unseen.`,
    };
    break;
  }
  return { ...plan, beats };
}
