// The plan's parts linked (src/heist/links.ts): a door one of the crew opens so that another can come through it. In real
// castles, the door is on both their ways, barred on the opener's side, gone through by nobody before the opener; and,
// walked as the player walks, it lets the opener up to it while it is shut and stops the other until it is open.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstHeistPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withShutWays } from '../src/castle/shutWays';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { doorFact, doorWords, everyLinkLine, findDoorLink, LINK_DOOR, madeLinks, withLinks } from '../src/heist/links';
import type { Guide } from '../src/heist/guide';
import { marksOf, nameRooms } from '../src/heist/places';
import type { LinkDoor, Plan, PlanRoute } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick as step, type Player } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { flatGround } from './helpers/castleChecks';

const CASTLES: [string, RecipeRequest, number][] = [
  ['of the demo', DEMO_RECIPE, 3], ['whose furniture stood in the fox’s way', DEMO_RECIPE, 9],
  ['with a symmetric outline', { ...DEMO_RECIPE, symmetry: 'quarterTurn', magic: 2 }, 12],
  ['where two ways pass an open stairwell', { ...DEMO_RECIPE, pathsToTopRoom: 5 }, 18],
];

/** Where a crossing of the door's way is on a beat's path: the place before it and after it. */
function crossingOf(graph: NavGraph, path: readonly number[], door: LinkDoor): { from: string; to: string } | undefined {
  for (let k = 1; k < path.length - 1; k++) {
    const way = path[k];
    if (graph.kind[way] === 'way' && Math.hypot(graph.x[way] - door.at[0], graph.y[way] - door.at[1]) < 1e-3) return { from: graph.room[path[k - 1]], to: graph.room[path[k + 1]] };
  }
  return undefined;
}

/**
 * Walks a beat's path as the player walks, place by place, as far as it gets: to the place past the door if it goes
 * through it, or else on to the door from the end of the path. How near it came to the door, and whether it got through.
 */
function walk(level: Level, graph: NavGraph, { path: whole, stretches = [] }: PlanRoute, door: LinkDoor): { nearest: number; isThrough: boolean } {
  // A passage is gone along by its own minigame, and is before the door: on foot from where it comes out.
  const path = whole.slice(stretches.filter(({ passage }) => passage !== undefined).at(-1)?.to ?? 0);
  const at = (id: number) => ({ x: graph.x[id], z: -graph.y[id] });
  const height = (id: number) => (Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id]);
  let player: Player = placePlayer(graph.x[path[0]], height(path[0]) + 0.02, -graph.y[path[0]], 0);
  let nearest = Infinity;
  const k = path.findIndex((id) => graph.kind[id] === 'way' && Math.hypot(graph.x[id] - door.at[0], graph.y[id] - door.at[1]) < 1e-3);
  const goals = k >= 0 ? path.slice(1, k + 2).map(at) : [...path.slice(1).map(at), { x: door.at[0], z: -door.at[1] }];
  for (const [n, to] of goals.entries()) {
    let ticks = 0;
    const isLast = k < 0 && n === goals.length - 1;
    while (Math.hypot(to.x - player.x, to.z - player.z) > 0.12) {
      if (++ticks > 60 * 20) return { nearest, isThrough: isLast };
      player = step(level, { ...player, yaw: Math.atan2(player.x - to.x, player.z - to.z) }, { right: 0, forward: 1, fast: false });
      nearest = Math.min(nearest, Math.hypot(player.x - door.at[0], -player.z - door.at[1]));
      if (isLast && nearest <= 0.3) break;
    }
  }
  return { nearest, isThrough: true };
}

const found: string[] = [];

// Mouse is sent wherever she can be, to her own door. With her left out of it, the others open doors as they did.
describe.each(CASTLES.flatMap(([name, recipe, seed]) => [true, false].map((hasMouse) => [`${name}, ${hasMouse ? 'with Mouse to send' : 'without her'}`, recipe, seed, hasMouse] as const)))('a link in a castle %s', (name, recipe, seed, hasMouse) => {
  let [dressed, graph, level, plan, linked, guide] = [] as unknown as [DressedCastle, NavGraph, Level, Plan, Plan, Guide];
  let door: LinkDoor | undefined;
  let isShared = false;
  beforeAll(() => {
    dressed = dressCastle(firstHeistPlan(recipe, seed));
    level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    plan = planFromAnswer(dressed, graph, level)!.plan;
    guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) };
    if (!hasMouse) plan = { ...plan, crew: plan.crew.filter((who) => who !== 'mouse') };
    linked = withLinks(plan, guide);
    // The link's own is the last of them: one that Fox's ledge goes round is in the plan already (test/ledgeWay.test.ts).
    door = linked.doors?.at(-1);
    isShared = !door?.isMouses && findDoorLink(plan, graph, dressed.storeys.plan) !== undefined;
    if (door) found.push(`${name} (${isShared ? 'a door both go through' : `${linked.beats[door.by].who} sent to unbar it`})`);
  }, 60_000);

  it('is a door that another goes through later, from the side the opener does not: the opener comes to it from its barred side', () => {
    if (!door) return;
    const [opener, other] = [linked.beats[door.by], linked.beats[door.for]];
    expect(door.by).toBeLessThan(door.for);
    expect(opener.who).not.toBe(other.who);
    if (isShared) expect(crossingOf(graph, opener.route.path, door)).toEqual({ from: door.room, to: door.other });
    else {
      // Sent to it: a beat of its own, ending in the barred side's place next to it, by a way that does not go through it;
      // or, Mouse's, through her own door in it, from the side that the other comes to.
      expect(opener.kind).toBe('unbar');
      expect(door.isMouses === true).toBe(opener.who === 'mouse');
      expect(crossingOf(graph, opener.route.path, door)).toEqual(door.isMouses ? { from: door.other, to: door.room } : undefined);
      expect(graph.room[opener.route.path.at(-1)!]).toBe(door.room);
      // From where their last beat left them, or where they came in.
      const last = linked.beats.slice(0, door.by).filter((beat) => beat.who === opener.who).at(-1);
      expect(opener.route.path[0]).toBe(last ? last.route.path.at(-1) : linked.starts!.find((start) => start.who === opener.who)!.node);
      expect(opener.route.length).toBeLessThanOrEqual(LINK_DOOR.farthest);
      // Their next beat walks on from the door.
      const next = linked.beats.slice(door.by + 1).find((beat) => beat.who === opener.who);
      if (next) expect(next.route.path[0]).toBe(opener.route.path.at(-1));
    }
    expect(crossingOf(graph, other.route.path, door)).toEqual({ from: door.other, to: door.room });
    // Nobody goes through it before it is opened.
    for (const beat of linked.beats.slice(0, door.by)) expect(crossingOf(graph, beat.route.path, door)).toBeUndefined();
    // It faces into the barred side.
    const inside = graph.x.findIndex((_, id) => graph.kind[id] === 'cell' && graph.room[id] === door!.room && Math.hypot(graph.x[id] - door!.at[0], graph.y[id] - door!.at[1]) < 1.5);
    expect((graph.x[inside] - door.at[0]) * door.out[0] + (graph.y[inside] - door.at[1]) * door.out[1]).toBeGreaterThan(0);
  });

  it('lets the opener up to it while shut, and stops the other until it is open', () => {
    if (!door) return;
    const shut = withShutWays(level, [door]);
    // The opener comes within reach of it (0.6, as play.ts opens it) before it stops them.
    // Mouse goes in at her own from 0.85, and gets no further by walking.
    const opener = walk(shut, graph, linked.beats[door.by].route, door);
    expect(opener.nearest).toBeLessThanOrEqual(door.isMouses ? 0.85 : 0.6);
    if (door.isMouses) expect(opener.isThrough).toBe(false);
    // The other is stopped by it while it is shut, and goes through once it is open.
    expect(walk(shut, graph, linked.beats[door.for].route, door).isThrough).toBe(false);
    expect(walk(level, graph, linked.beats[door.for].route, door).isThrough).toBe(true);
  }, 30_000);

  it('goes on the plan as a link and a fact, which the plan’s check finds in order', () => {
    if (!door) return;
    const fact = doorFact(door);
    expect(linked.beats[door.by].leaves).toContain(fact);
    expect(linked.beats[door.for].needs).toContain(fact);
    expect(linked.beats[door.for].slower[fact]).toBe(LINK_DOOR.slower);
    const [link] = linked.beats[door.by].links!;
    expect(link).toMatchObject({ kind: 'door', for: linked.beats[door.for].who, beat: door.for });
    expect(link.words).toBe(doorWords(linked.beats[door.by].who, linked.beats[door.for].who));
    expect(checkPlan(linked, dressed, graph, level)).toEqual([]);
    // Until its beat is done, the link is not on the plan handed on.
    expect(madeLinks(linked, door.by).beats[door.by].links).toBeUndefined();
    expect(madeLinks(linked, door.by + 1).beats[door.by].links).toEqual([link]);
  });
});

describe('links over the castles', () => {
  it('find a door to link in every one of them', () => {
    // Said, so that how often is known; the castles that have none are left as they were.
    console.log(`a door to link in ${found.length} of ${CASTLES.length * 2}: ${found.join('; ')}`);
    expect(found.length).toBe(CASTLES.length * 2);
    expect(found.filter((one) => one.includes('mouse sent')).length).toBeGreaterThan(0);
  });
});

describe('the words of a link', () => {
  it('are short, for they are said aloud, and Fox, who tells it, is "I"', () => {
    expect(doorWords('dachshund', 'mouse')).toBe('Dog unbars a door, so that Mouse can come through.');
    expect(doorWords('fox', 'dachshund')).toBe('I unbar a door, so that Dog can come through.');
    expect(doorWords('bat', 'fox')).toBe('Bat unbars a door, so that I can come through.');
  });

  it('are all listed for whoever records them: each of the crew for each other, and the line at the door', () => {
    const lines = everyLinkLine();
    expect(lines).toHaveLength(4 * 3 + 2);
    expect(lines).toContain('Mouse unbars a door, so that Bat can come through.');
    expect(lines.slice(-2)).toEqual(['We unbar the door.', 'In at the mouse door.']);
  });
});
