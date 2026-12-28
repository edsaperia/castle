import * as THREE from 'three';
import { beforeAll } from 'vitest';
import { castleSolids, planFor, type Planned } from '../../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import type { FloorPlan } from '../../src/floorplan/floorPlan';
import { buildNavGraph, clearJoins, type NavGraph } from '../../src/guards/navigation';
import { planFromAnswer } from '../../src/heist/fromAnswer';
import { placeRough } from '../../src/heist/games';
import type { HeistGame } from '../../src/heist/games/game';
import { nameRooms, type NamedRoom } from '../../src/heist/places';
import type { Plan } from '../../src/heist/plan';
import type { Level } from '../../src/player/level';
import { createMeshLevel } from '../../src/player/meshLevel';
import { piecesOf, withLeaves, withPieces } from '../../src/castle/pieceLevel';
import { firstCastleInStepHooks, type Asked, type Sought } from './firstCastle';

export interface HeistCastle { dressed: DressedCastle; level: Level; graph: NavGraph; names: Map<string, NamedRoom>; plan: Plan }

/** A heist as it is told from its castle, with no stone round it: for what is known of its rooms and beats, and not of its walks. */
export interface ToldCastle { made: FloorPlan; dressed: DressedCastle; graph: NavGraph; plan: Plan }

/** It, if the plan has what is looked for. A place that the castle gave is left out of the plan where a beat goes round it (`fromAnswer.ts`). */
export function toldIn({ plan: made, dressed: own }: Planned, isIn: (plan: Plan) => boolean): ToldCastle | undefined {
  const dressed = own ?? dressCastle(made);
  const graph = buildNavGraph(dressed.storeys);
  const { plan } = planFromAnswer(dressed, graph, { nearest: () => undefined, cast: () => undefined, surfaceBelow: () => undefined } as unknown as Level)!;
  return isIn(plan) ? { made, dressed, graph, plan } : undefined;
}

/** A castle planned for its heist, built a step at a time, yielding between its steps: dressed, made solid, its ways found, and its heist told. */
function* heistSteps({ plan: made, dressed: own }: Planned): Generator<unknown, HeistCastle> {
  yield;
  const dressed = own ?? dressCastle(made);
  yield;
  const level = withPieces(withLeaves(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed, false)]), dressed), piecesOf(dressed));
  yield;
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  yield;
  return { dressed, level, graph, names: nameRooms(dressed), plan: planFromAnswer(dressed, graph, level)!.plan };
}
/** How many steps `heistSteps` takes, and the look after it. */
const HEIST_STEPS = 5;

/**
 * The first castle whose heist has something, a step in each hook: on GitHub's slow machines a castle planned, dressed and
 * told its heist in one hook took over a third of its time. `mayHave` looks at the floor plan alone, which is much quicker,
 * and spares building those that can't.
 */
export const firstHeistInHooks = <T>({ has, mayHave = () => true, ...sought }: Omit<Sought<T>, 'has'> & Asked & { has: (castle: HeistCastle, seed: number) => T | undefined; mayHave?: (plan: FloorPlan) => boolean }, done: (found: T, seed: number, all: readonly T[]) => void) =>
  firstCastleInStepHooks({ ...sought, steps: HEIST_STEPS, has: function* (planned, seed) {
    if (!mayHave(planned.plan)) return undefined;
    const castle = yield* heistSteps(planned);
    yield;
    return has(castle, seed);
  } }, done);

/** The first few of the page's own castles, built round their heists, for what is asked of each: `these()[0]` is the first, once the hooks have run. */
export function heistsInHooks(count: number): () => readonly HeistCastle[] {
  let castles: readonly HeistCastle[];
  firstHeistInHooks({ what: 'a heist', least: count, has: (castle) => castle }, (_, __, all) => { castles = all; });
  return () => castles;
}

/** A heist's castle, with its plan once one of the rough minigames is placed in it. */
export interface PlayedCastle { castle: HeistCastle; plan: Plan }

/** The first few of the page's own heists that have a place for a minigame, by its name. */
export function heistsWithInHooks(count: number, game: HeistGame): () => readonly PlayedCastle[] {
  let found: readonly PlayedCastle[];
  firstHeistInHooks({ what: `a place for ${game.name}`, least: count, has: (castle): PlayedCastle | undefined => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [game], graph: castle.graph });
    let step = search.next();
    while (!step.done) step = search.next();
    return step.value.beats.some((beat) => beat.game?.name === game.name) ? { castle, plan: step.value } : undefined;
  } }, (_, __, all) => { found = all; });
  return () => found;
}

/** The page's own castle of a seed, built round its heist, on flat ground, with the plan it is told: made in hooks, a step in each. */
export function heistInHooks(seed: number, done: (castle: HeistCastle) => void, wish: Parameters<typeof settle>[0] = {}) {
  let [dressed, level, graph] = [] as unknown as [DressedCastle, Level, NavGraph];
  let built: ReturnType<typeof planFor> | undefined;
  beforeAll(() => { built = planFor(settle(wish, seed), seed, true); }, 60_000);
  beforeAll(() => { dressed = dressCastle(built!.plan); }, 60_000);
  // With what the movement knows of its pieces, as the page has it: what one hops onto, and the doors that stand open.
  beforeAll(() => { level = withPieces(withLeaves(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed, false)]), dressed), piecesOf(dressed)); }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    done({ dressed, level, graph, names: nameRooms(dressed), plan: planFromAnswer(dressed, graph, level)!.plan });
  }, 60_000);
}
