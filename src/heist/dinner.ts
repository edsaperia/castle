// The guard who waits for his dinner in a hall that a dumb waiter comes up to (docs/heist/links.md): he
// goes to and fro between the hatch and the room, and is to be got past. Once somebody in the kitchen has set the machine
// going, dinner comes up, and he stands with his back to their way and eats. Plain data.
import type { DressedCastle } from '../castle/dressCastle';
import { turnBetween, yawTowards } from '../guards/senses';
import { metres } from '../scale';
import type { Machine, Part } from '../machines/machine';
import type { GuardRound, Post, Spot } from '../minigames/evade/round';
import { EVADE, WATCHING } from '../minigames/evade/measures';
import { isClearIn } from '../minigames/evade/sight';
import type { Watch } from '../minigames/evade/place';
import type { Round } from '../minigames/frame';
import { parOf } from '../minigames/evade/evade';
import { findWatch, type Through } from '../minigames/evade/place';
import { howLitIn } from '../guards/howLit';
import type { NavGraph } from '../guards/navigation';
import type { MachineRun } from '../machines/run';
import type { Level } from '../player/level';
import { SPIT } from '../spitMeasures';
import { doing, spokenOf } from './crewNames';
import type { Clock } from './clock';
import { dinnerDoes, ridesDoes } from './dinnerWords';
import { LEVER_PAR } from './leverScene';
import { WAITER_PAR } from './waiterScene';
import { called, type NamedRoom } from './places';
import type { Beat, Plan } from './plan';

/** Where the waiter comes up: its machine, and the part of it in the hall. */
export interface Hatch { readonly machine: Machine; readonly part: Part }
export function hatchOf({ machines }: Pick<DressedCastle, 'machines'>): Hatch | undefined {
  return machines.flatMap((machine) => machine.parts.filter(({ what, room }) => what === 'hall waiter' && room !== null).map((part) => ({ machine, part })))[0];
}

/** So far up its way, as a share of it, the waiter is still below. */
const NEARLY_DOWN = 0.03;
/** Seconds he eats for: longer than anybody takes to go by. */
const EATS = 1800;
/** What standing still for his one look round takes them (evade's `halfTurn`), in seconds. */
const WAITS = 5;
/** How far out from the wall he stands at the hatch, in metres. */
const AT_HATCH = 1.55;
/** And as he eats, right up at it, with room to go by behind him. */
const EATS_AT = 1.22;
/** Seen from so near and so far, in metres. */
const LOOKS_FROM = [2.2, 6] as const;
/** So far to one side of it he turns, in radians, as far as he can be; and so much is kept between what he sees and the way by. */
const ASIDE = [1.5, -1.5, 1.2, -1.2, 0.9, -0.9, 0.6, -0.6] as const;
const SPARE = 0.15;
/** From there he goes so far into the room, in metres, and so many radians to a side. */
const [FAR, TURNS] = [[3, 2.2, 4.2], [0, 0.5, -0.5, 1, -1]] as const;

/** A place before the hatch: metres along its wall and out from it. */
const before = ({ part: { at, yaw } }: Hatch, along: number, out: number): Spot => {
  const from = out - SPIT.waiter.out;
  return { x: at.x + metres(Math.cos(yaw) * along + Math.sin(yaw) * from), y: at.y, z: at.z + metres(-Math.sin(yaw) * along + Math.cos(yaw) * from) };
};

/** Shares of the way through the hall, from door to door, that he may go to and fro to: about its middle first. */
const ACROSS = [0.5, 0.35, 0.65, 0.2, 0.8] as const;
/** No further than this from the hatch, in metres, nor nearer. */
const [NEAREST, FURTHEST] = [1.2, 11] as const;

/**
 * The rounds he may have, the best first: at the hatch he looks at it, and at the other end about the room. Out to where
 * the way goes through, if there is floor for it, or he is no trouble to anybody; or else a few steps out from the hatch.
 */
export function hungryRounds(hatch: Hatch, round: Round, { from, to }: Pick<Through, 'from' | 'to'>): GuardRound[] {
  const { pace, stands: [least, most] } = WATCHING[round];
  const { yaw, at } = hatch.part;
  const nears = [0, 0.7, -0.7].map((along): Post => { const near = before(hatch, along, AT_HATCH); return { ...near, yaw: yawTowards(near, at), stands: most }; });
  const onWay = ACROSS.flatMap((share): GuardRound[] => {
    const other: Spot = { x: from[0] + (to[0] - from[0]) * share, y: at.y, z: -(from[1] + (to[1] - from[1]) * share) };
    return nears.flatMap((looking) => {
      const far = Math.hypot(other.x - looking.x, other.z - looking.z);
      if (far < metres(NEAREST) || far > metres(FURTHEST)) return [];
      // He looks to where they come from, or the way he has come, or along to where they go.
      const [back, on] = [yawTowards(other, { x: from[0], y: at.y, z: -from[1] }), yawTowards(other, { x: to[0], y: at.y, z: -to[1] })];
      return [back, yawTowards(looking, other), on].map((yaw): GuardRound => ({ posts: [looking, { ...other, yaw, stands: least }], pace }));
    });
  });
  return [...onWay, ...FAR.flatMap((far) => TURNS.flatMap((turn) => [0, 0.7, -0.7].flatMap((along) => {
    const near = before(hatch, along, AT_HATCH);
    const other = before(hatch, along + Math.sin(turn) * far, AT_HATCH + Math.cos(turn) * far);
    const looking: Post = { ...near, yaw: yawTowards(near, at), stands: most };
    return [0, Math.PI / 2, -Math.PI / 2].map((side): GuardRound => ({ posts: [looking, { ...other, yaw: yaw + Math.PI + turn + side, stands: least }], pace }));
  })))];
}

/** The look that it opens with: first at him, who is not where he was on his round, and then at the way out; or only that, where there is no place to see both from. */
export function lookAtHim({ glance, exit, places }: Watch, him: Post, level: Level): Watch['glance'] {
  const isClear = isClearIn(level);
  const up = (at: Spot, high: number): Spot => ({ x: at.x, y: at.y + metres(high), z: at.z });
  const [door, far] = [up(exit, 1.3), (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z) / metres(1)];
  const eyes = [glance, ...places.map((at) => up(at, 1.9)).filter((at) => far(at, him) > LOOKS_FROM[0] && far(at, him) < LOOKS_FROM[1] && far(at, door) > 2.5)].filter((eye) => far(eye, him) < 11 && isClear(eye, up(him, 0.5)) && isClear(eye, up(him, 1.2)) && isClear(eye, door));
  // From where what he has at his mouth shows, as near as may be.
  const shows = (eye: Spot) => Math.abs(turnBetween(him.yaw, yawTowards(him, eye)));
  const worth = (eye: Spot) => -Math.abs(shows(eye) - 0.9) - Math.abs(far(eye, him) - 3.5) * 0.15 - 0.2 * Math.abs(turnBetween(yawTowards(eye, him), yawTowards(eye, door)));
  const best = eyes.reduce<Spot | undefined>((a, b) => (a && worth(a) >= worth(b) ? a : b), undefined);
  const { x, y, z } = best ?? glance;
  return { x, y, z, yaw: yawTowards({ x, y, z }, door), ...(best && { from: yawTowards(best, him), hasGuard: true }) };
}

/** The same scene once dinner is up: he stands at the hatch, his back to their way through, and hears nothing but himself. Once, as they go by, he half turns with his mouth full (evade.ts). */
export function fedWatch(watch: Watch, hatch: Hatch, level: Level): Watch {
  // A round has two ends: he never comes to leave the first for the other, which is hardly a step away.
  const own = before(hatch, 0, EATS_AT);
  const facing = yawTowards(own, hatch.part.at);
  // Turned to one side, so that it is seen that he eats, and what; but never so that he could see whoever goes by, however he turns his head.
  const sees = WATCHING[watch.round].halfAngle + EVADE.headTurn + SPARE;
  const isBlind = (yaw: number) => watch.straight.every((spot) => Math.hypot(spot.x - own.x, spot.z - own.z) > WATCHING[watch.round].reach + metres(1) || Math.abs(turnBetween(yaw, yawTowards(own, spot))) > sees);
  const yaw = facing + (ASIDE.find((turn) => isBlind(facing + turn)) ?? 0);
  const at: Post = { ...own, y: watch.guards[0].posts[0].y, yaw, stands: EATS };
  const beside: Post = { ...at, x: at.x + 0.01 };
  return { ...watch, guards: [{ posts: [at, beside], pace: watch.guards[0].pace }], begins: 0, takes: watch.walk + WAITS, dinner: 'fed', glance: lookAtHim(watch, at, level) };
}

/** Keeps the waiter below once it is there, for whoever is to get in: in both its storeys it is one tray. */
export function keepDown(run: MachineRun, { machine, part }: Hatch): void {
  const own = [part, ...machine.parts.filter(({ what }) => what === 'dumb waiter')];
  if (own.every(({ id }) => run.movedOf(id) < NEARLY_DOWN)) for (const { id } of own) run.put(id, 0);
}

/** Whether what brings the dinner up is going: then whoever waits for it has it. */
export const isDinnerUp = (runs: readonly MachineRun[]): boolean =>
  runs.some((run) => run.machine.parts.some(({ id, what }) => what === 'hall waiter' && run.stateOf(id) === 'going'));

/** The beat in the kitchen that whoever is played is at. */
export function cooksNow({ beats }: Pick<Plan, 'beats'>, { state, beat }: Pick<Clock, 'state' | 'beat'>): Beat | undefined {
  return state === 'running' && beats[beat]?.dinner ? beats[beat] : undefined;
}

/** The lever that sends the dinner up, while it is still to be thrown: until then the kitchen's scene is not over. None where throwing it would come to nothing, for nobody is to be kept there by a machine that is broken. */
export const leverToThrow = (runs: readonly MachineRun[]): Part | undefined =>
  runs.filter(({ machine }) => machine.parts.some(({ what }) => what === 'hall waiter')).flatMap((run) => run.machine.parts.filter(({ id, kind, by = [] }) => kind === 'lever' && !run.faultOf(id) && by.some((what) => run.faultOf(what) === 'shut')))[0];

/** The easiest of the scenes past a guard: he is the first that anybody meets. */
const ROUND: Round = 1;

/**
 * Puts him in the hall of a heist that has a story for him: somebody has a scene in the kitchen, and after it in that same
 * round somebody goes through the hall. Not in the first round, in which the hall is empty. Where there is no way past him
 * while he is hungry he is not there, for nobody has to have pulled the lever.
 */
export function* placeDinner(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, throughs: (beat: Pick<Beat, 'route'>, graph: NavGraph) => Through[]): Generator<void, Plan> {
  const hatch = hatchOf(dressed);
  const hall = hatch?.part.room;
  const kitchen = hatch?.machine.parts.find(({ kind }) => kind === 'lever')?.room;
  if (!hatch || !hall || !kitchen ) return plan;
  for (const [i, beat] of plan.beats.entries()) {
    if ((beat.round ?? 1) < 2 || beat.game || beat.comesIn || plan.beats.some(({ round, game }) => round === beat.round && game?.room === hall)) continue;
    const by = plan.beats.findIndex((one, k) => k < i && one.round === beat.round && one.where.room === kitchen);
    const through = by < 0 ? undefined : throughs(beat, graph).find(({ room }) => room === hall);
    if (!through) continue;
    const seed = plan.seed * 41 + i;
    const watch = yield* findWatch(dressed.storeys, level, ROUND, seed, through, howLitIn({ dressed }), hungryRounds(hatch, ROUND, through));
    if (!watch) continue;
    const { x, y, z } = hatch.part.at;
    const place = names.get(hall);
    const cook = plan.beats[by];
    // Mouse is small enough to go up with it; and not for herself, who would be there already.
    const rides = cook.who === 'mouse' && beat.who !== 'mouse';
    const words = rides ? ridesDoes(beat.who) : dinnerDoes(cook.who, beat.who);
    return { ...plan, beats: plan.beats.map((one, k): Beat => {
      if (k === by) return { ...one, dinner: { for: beat.who, ...(rides && { rides: true as const }) }, target: one.target + LEVER_PAR + (rides ? WAITER_PAR : 0), ...(one.who !== beat.who && { links: [...(one.links ?? []), { words: spokenOf(`${doing(cook.who, words)}.`, plan.seed + i), for: beat.who, kind: 'dinner', beat: i, at: { x, y, z } }] }) };
      if (k !== i) return one;
      return {
        ...one, game: { name: 'evade', round: ROUND, seed, room: hall, watch: { ...watch, dinner: 'hungry' }, fed: fedWatch(watch, hatch, level) }, target: one.target + Math.max(0, parOf(watch) - watch.walk),
        words: `${one.words} In ${place ? called(place) : 'a room on the way'}: past a guard who waits for his dinner, unseen.`,
      };
    }) };
  }
  return plan;
}
