// The plan's parts, linked (Ed, 2026-12-27: "The plan feels a bit disjoint and unclear how each of their parts connect"; the
// six links, "Yes!", on #94). A link is something one of the crew makes so in their scene that another's later scene
// really needs: here, a door barred on one side, which one of the crew opens from that side, so that another can come
// through it from the other. It is true in both scenes: the door is shut and solid until it is opened, and the one who
// needs it comes to it from the side it cannot be opened from. Plain data: play.ts opens the doors, the castle's
// `linkDoors` feature draws them and its level keeps them solid.
import type { NavGraph } from '../guards/navigation';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Doors } from '../castle/doors';
import { wayThrough } from '../castle/measures';
import { mouseDoorAside, ownLeavesAt } from '../castle/ownLeaves';
import { NAMES } from './crewNames';
import { kindOf } from './beats';
import { linesAlong, type Guide } from './guide';
import { HEIST, ROUNDS } from './measures';
import { called } from './places';
import type { Beat, LinkDoor, Plan, PlanLink, PlanRoute } from './plan';
import { isGathered } from './goingOn';
import { routeTo } from './route';

/** The castle's own doors, to know which of them stand at a doorway. */
type OwnDoors = Pick<Doors, 'models' | 'pieces'>;

/**
 * The castle's own leaves that a barred door is: those in the room that it is barred from, or else those in the other. How
 * they fit: 0 well, or there are none in the way; 1 where they open towards whoever waits.
 */
function leavesFor(door: LinkDoor, doors: OwnDoors | undefined): { leaves?: LinkDoor['leaves']; fits: 0 | 1 } {
  const found = doors ? ownLeavesAt(doors, door) : [];
  const [inside, before] = [door.room, door.other].map((room) => found.filter((leaf) => leaf.room === room));
  return inside.length ? { leaves: inside, fits: 0 } : before.length ? { leaves: before, fits: 1 } : { fits: 0 };
}

/** Rooms that are walked only on their steps: no door of theirs is kept shut. */
const STAIRS: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell']);
/** How thick a link's door is, and how much longer the way is reckoned without it, in seconds: going round. */
export const LINK_DOOR = { thick: 0.12, slower: 30, farthest: 45 } as const;

/** Where a way of the graph is, by its floor and the middle of its edge. */
export const keyOf = (floor: number, x: number, y: number) => `${floor} ${x.toFixed(3)} ${y.toFixed(3)}`;

/** One crossing of a doorway on a beat's way: the way's place, and the rooms before and after it. */
interface Crossing { way: number; from: string; to: string; opening: FloorPlan['openings'][number] }

/** The doorways a way goes through, between two rooms that are not stairs, in order. */
function crossings(graph: NavGraph, doorways: ReadonlyMap<string, FloorPlan['openings'][number]>, path: readonly number[]): Crossing[] {
  const found: Crossing[] = [];
  for (let k = 1; k < path.length - 1; k++) {
    const way = path[k];
    if (graph.kind[way] !== 'way') continue;
    const [from, to] = [graph.room[path[k - 1]], graph.room[path[k + 1]]];
    if (!from || !to || from === to || STAIRS.has(graph.roomKind[path[k - 1]]) || STAIRS.has(graph.roomKind[path[k + 1]])) continue;
    const opening = doorways.get(keyOf(graph.floor[way], graph.x[way], graph.y[way]));
    if (opening) found.push({ way, from, to, opening });
  }
  return found;
}

/**
 * The first link of the door kind that a plan can have: a doorway that beat `by` of one of the crew goes through from
 * room X, and a later beat of another goes through from the other side, into X, with no beat before `by` going through
 * it at all. The nearest such pair is taken, so that one scene leads straight to the other. Undefined if there is none.
 */
export function findDoorLink(plan: Plan, graph: NavGraph, floorPlan: Pick<FloorPlan, 'openings'>): LinkDoor | undefined {
  const doorways = new Map(floorPlan.openings.filter(({ kind }) => kind === 'doorway').map((opening) => {
    const [[ax, ay], [bx, by]] = opening.edge;
    return [keyOf(opening.floor, (ax + bx) / 2, (ay + by) / 2), opening] as const;
  }));
  withoutBarred(doorways, plan);
  const passes = plan.beats.map((beat) => crossings(graph, doorways, beat.route.path));
  for (let need = 1; need < plan.beats.length; need++) {
    for (const crossing of passes[need]) {
      for (let by = need - 1; by >= 0; by--) {
        if (plan.beats[by].who === plan.beats[need].who) continue;
        // The one who opens it comes from the side the other goes into: there it is barred.
        const opener = passes[by].find(({ way, from }) => way === crossing.way && from === crossing.to);
        if (!opener) continue;
        if (passes.slice(0, by).some((own) => own.some(({ way }) => way === crossing.way))) continue;
        return doorOf(graph, crossing, by, need);
      }
    }
  }
  return undefined;
}

/** Those that a ledge goes round are barred already (`fromAnswer.ts`). */
function withoutBarred(doorways: Map<string, unknown>, { doors = [] }: Plan): void {
  for (const { at: [x, y, z] } of doors) doorways.delete(keyOf(Math.round(z / 2) + 1, x, y));
}

/** The door at a crossing, barred on the side it is gone into. */
export function doorOf(graph: NavGraph, { way, from, to, opening }: Omit<Crossing, 'opening'> & { opening: Pick<Crossing['opening'], 'edge'> }, by: number, need: number): LinkDoor {
  const [[ax, ay], [bx, by_]] = opening.edge;
  const [x, y] = [(ax + bx) / 2, (ay + by_) / 2];
  const long = Math.hypot(bx - ax, by_ - ay);
  let out: [number, number] = [-(by_ - ay) / long, (bx - ax) / long];
  // Facing into the barred side: towards a place of that room that is next to the way.
  const inside = graph.next[way].find((id) => graph.room[id] === to)!;
  if ((graph.x[inside] - x) * out[0] + (graph.y[inside] - y) * out[1] < 0) out = [-out[0], -out[1]];
  const { width, top } = wayThrough('doorway', long);
  return { at: [x, y, graph.height[way]], out, half: width / 2, high: top, thick: LINK_DOOR.thick, room: to, other: from, by, for: need };
}

/** Who is named, in the words that are said aloud: Fox tells it, so Fox is "I" (Ed, 2026-12-27). */
const named = (who: Beat['who']) => (who === 'fox' ? 'I' : NAMES[who]);

/** What the one who unbars it does, for a goal: "unbars a door, so that Dog can come through". The plan shows where. */
export const doorDoes = (forWho: Beat['who']): string => `unbars a door, so that ${named(forWho)} can come through`;

/** The link in one short sentence: "I unbar a door, so that Dog can come through.", "Mouse unbars a door, so that I can come through." */
export function doorWords(by: Beat['who'], forWho: Beat['who']): string {
  return by === 'fox' ? `I unbar a door, so that ${named(forWho)} can come through.` : `${NAMES[by]} ${doorDoes(forWho)}.`;
}

/** What is said near the door, in place of the way's own line. Once it is open, the change says the link's own words (scenes/words.ts). */
export const DOOR_LINES = { near: 'We unbar the door.', mouses: 'In at the mouse door.' } as const;

/** Every line that the links can say, for whoever records them (the narrator's builder, #171). */
export function everyLinkLine(): string[] {
  const crew = Object.keys(NAMES) as Beat['who'][];
  return [...crew.flatMap((by) => crew.filter((other) => other !== by).map((other) => doorWords(by, other))), DOOR_LINES.near, DOOR_LINES.mouses];
}

/** The fact a door leaves once open, for the beat that needs it. */
export const doorFact = (door: LinkDoor): string => `door open ${door.at[0].toFixed(2)} ${door.at[1].toFixed(2)} ${door.at[2]}`;

/**
 * Where no two of the crew go through one door from its two sides, one of them is sent to it: a scene of their own, just
 * before the beat of another that goes through a door, to unbar it from the side that other goes into. Whoever of the
 * others is nearest a door on that beat's way is sent, from where their last beat left them or where they came in, by a
 * way that does not itself go through it, and no further than `LINK_DOOR.farthest`; only a door that nobody has gone
 * through before. Their next beat then walks on from the door.
 *
 * Mouse is sent before anybody else, and to the side that the other comes from: every such door has a mouse door at its
 * foot, and she goes in by it to the bar. So the castle needs no second way round for her.
 */
export function findUnbarLink(plan: Plan, graph: NavGraph, floorPlan: Pick<FloorPlan, 'openings'>, doors?: OwnDoors): { door: LinkDoor; route: PlanRoute; who: Beat['who']; at: number; to: number } | undefined {
  const doorways = new Map(floorPlan.openings.filter(({ kind }) => kind === 'doorway').map((opening) => {
    const [[ax, ay], [bx, by]] = opening.edge;
    return [keyOf(opening.floor, (ax + bx) / 2, (ay + by) / 2), opening] as const;
  }));
  withoutBarred(doorways, plan);
  const passes = plan.beats.map((beat) => crossings(graph, doorways, beat.route.path));
  // The castle's own leaf there is the door (`leavesFor`): those that it fits best come first.
  for (const [isMouses, worst] of [[true, 0], [true, 1], [false, 0], [false, 1]] as const) for (let need = 1; need < plan.beats.length; need++) {
    const other = plan.beats[need];
    // Nor before the first beat of a round, which goes on from where the last one ended.
    if (other.kind === 'out' || isGathered(plan, need)) continue;
    let best: { door: LinkDoor; route: PlanRoute; who: Beat['who']; to: number } | undefined;
    for (const who of plan.crew.filter((one) => (one === 'mouse') === isMouses)) {
      // Nobody is sent before they have come in.
      if (who === other.who || !isIn(plan, who, need)) continue;
      const last = plan.beats.slice(0, need).filter((beat) => beat.who === who).at(-1);
      const from = last ? last.route.path.at(-1) : plan.starts?.find((start) => start.who === who)?.node;
      if (from === undefined) continue;
      for (const crossing of passes[need]) {
        if (passes.slice(0, need).some((own) => own.some(({ way }) => way === crossing.way))) continue;
        const to = graph.next[crossing.way].find((id) => graph.kind[id] === 'cell' && graph.room[id] === crossing.to);
        if (to === undefined) continue;
        const near = isMouses ? graph.next[crossing.way].find((id) => graph.kind[id] === 'cell' && graph.room[id] === crossing.from) : undefined;
        const upTo = near !== undefined ? routeTo(graph, from, [near], new Set([crossing.way]), true) : undefined;
        const route = !isMouses ? routeTo(graph, from, [to], new Set([crossing.way]), true) : upTo && throughIt(graph, upTo, crossing.way, to);
        // Somebody already at the door is not sent: there would be no way to walk, and no scene.
        if (!route || route.path.length < 2 || route.length > LINK_DOOR.farthest || (best && best.route.length <= route.length)) continue;
        const door = doorOf(graph, crossing, need, need + 1);
        const { leaves, fits } = leavesFor(door, doors);
        if (fits > worst || (isMouses && !mouseDoorAside({ ...door, leaves }))) continue;
        best = { door: { ...door, ...(isMouses && { isMouses }), ...(leaves && { leaves }) }, route, who, to };
      }
    }
    if (best) return { ...best, at: need };
  }
  return undefined;
}

/** A way up to a door, and on through it. */
function throughIt(graph: NavGraph, { path }: PlanRoute, way: number, to: number): PlanRoute {
  const whole = [...path, way, to];
  return { path: whole, length: pathLength(graph, whole), through: throughOf(graph, whole) };
}

/** Whether one of the crew is in the castle before beat `at`: not one whose first scene, later, begins with their way in (Bat's flight). */
function isIn(plan: Plan, who: Beat['who'], at: number): boolean {
  const first = plan.beats.findIndex((beat) => beat.who === who);
  return first < 0 || first < at || !plan.beats[first].comesIn;
}

/** The rooms a path passes, without the first and the last. */
function throughOf(graph: NavGraph, path: readonly number[]): string[] {
  const rooms: string[] = [];
  for (const id of path) if (graph.room[id] && rooms.at(-1) !== graph.room[id]) rooms.push(graph.room[id]);
  return rooms.slice(1, -1);
}

const pathLength = (graph: NavGraph, path: readonly number[]) => path.slice(1).reduce((sum, id, k) => sum + Math.hypot(graph.x[id] - graph.x[path[k]], graph.y[id] - graph.y[path[k]], (graph.floor[id] - graph.floor[path[k]]) * 2), 0);

/**
 * The plan with its links: a door to open, on the beat that opens it, and the fact it leaves for the beat that needs it.
 * Where the crew's ways share no door from its two sides, a beat to unbar one is put in (`findUnbarLink`), and the next
 * beat of whoever unbars it walks on from the door.
 */
export function withLinks(plan: Plan, guide: Guide, doors?: OwnDoors): Plan {
  const { graph, storeys, names } = guide;
  const sent = findUnbarLink(plan, graph, storeys.plan, doors);
  let linked = plan;
  // Mouse sent to one with a mouse door is what the others come to see her for; else one that two of them share is best.
  let door = sent?.door.isMouses ? undefined : findDoorLink(plan, graph, storeys.plan);
  const { leaves } = door ? leavesFor(door, doors) : {};
  if (door && leaves) door = { ...door, leaves };
  if (!door) {
    if (!sent) return plan;
    const before = plan.beats[sent.at - 1];
    const round = plan.beats[sent.at].round;
    const place = names.get(sent.door.room);
    const into = place ? called(place) : 'the next room';
    const unbar: Beat = {
      kind: 'unbar', who: sent.who, round, where: { room: sent.door.room, floor: graph.floor[sent.to] }, hour: before.hour, route: sent.route,
      target: Math.round(sent.route.length / HEIST.pace + HEIST.allowance.unbar * (round ? ROUNDS[round - 1].allowance : 1)),
      needs: [], leaves: [], slower: {}, words: sent.door.isMouses ? `On to the door into ${into}: in at the mouse door, and unbar it.` : `On to the door into ${into}: unbar it.`,
      stages: linesAlong(guide, sent.route, 'we unbar the door').map(({ room, words }) => ({ room, words })), named: { rooms: sent.route.through, landmark: place?.landmark as string },
    };
    const beats = [...plan.beats.slice(0, sent.at), unbar, ...plan.beats.slice(sent.at)];
    // Whoever unbarred it walks on from the door to where their next beat goes: the way back is put before that beat's own.
    const next = beats.findIndex((beat, i) => i > sent.at && beat.who === sent.who);
    if (next >= 0) {
      const own = beats[next];
      const back = routeTo(graph, sent.to, [own.route.path[0]]);
      if (back) {
        const path = [...back.path, ...own.route.path.slice(1)];
        const route: PlanRoute = { path, length: pathLength(graph, path), through: throughOf(graph, path) };
        const ownPlace = names.get(own.where.room);
        const act = ownPlace ? kindOf(own.kind).act(ownPlace, own.item) : 'go on';
        beats[next] = { ...own, route, target: own.target + Math.round(back.length / HEIST.pace), stages: linesAlong(guide, route, act).map(({ room, words }) => ({ room, words })) };
      }
    }
    // Their ways out after the rounds in which the door is where they are left now begin there.
    const waysOut = plan.waysOut?.map((way) => {
      if (way.who !== sent.who) return way;
      const last = beats.filter((beat) => beat.who === sent.who && (beat.round ?? 1) <= way.round).at(-1);
      if (last !== unbar) return way;
      const route = routeTo(graph, sent.to, [way.route.path.at(-1)!]);
      return route ? { ...way, route, target: Math.round(route.length / HEIST.pace) } : way;
    });
    // The beats after it are one later than they were, and so are the doors they open.
    const later = (i: number) => (i >= sent.at ? i + 1 : i);
    const doors = plan.doors?.map((own) => ({ ...own, by: later(own.by), for: later(own.for) }));
    linked = { ...plan, ...(doors && { doors }), beats, ...(waysOut ? { waysOut } : {}) };
    door = sent.door;
  }
  const fact = doorFact(door);
  const link: PlanLink = { words: doorWords(linked.beats[door.by].who, linked.beats[door.for].who), for: linked.beats[door.for].who, kind: 'door', beat: door.for, at: { x: door.at[0], y: door.at[2], z: -door.at[1] } };
  const beats = linked.beats.map((beat, i): Beat => {
    if (i === door!.by) return { ...beat, links: [...(beat.links ?? []), link], leaves: [...beat.leaves, fact] };
    if (i === door!.for) return { ...beat, needs: [...beat.needs, fact], slower: { ...beat.slower, [fact]: LINK_DOOR.slower } };
    return beat;
  });
  return { ...linked, beats, doors: [...(linked.doors ?? []), door] };
}

/** The links of a plan that are made so far: those whose beat is done. A link whose beat was never done is left off. */
export function madeLinks(plan: Plan, done: number): Plan {
  return { ...plan, beats: plan.beats.map((beat, i) => (i < done || !beat.links ? beat : { ...beat, links: undefined })) };
}
