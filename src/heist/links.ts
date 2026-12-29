// The plan's parts, linked (Ed, 2026-12-27: "The plan feels a bit disjoint and unclear how each of their parts connect"; the
// six links, "Yes!", on #94). A link is something one of the crew makes so in their scene that another's later scene
// really needs: here, a door barred on one side, which one of the crew opens from that side, so that another can come
// through it from the other. It is true in both scenes: the door is shut and solid until it is opened, and the one who
// needs it comes to it from the side it cannot be opened from. And a key, taken from its nail by one of the crew and
// brought on to another, whose door is locked until they come to it with it; and a room whose lamps one shoots out, dark
// for another who crosses it later. Plain data: play.ts opens the doors, hands the keys on and puts out the room
// (src/castle/snuffed.ts); the castle's `linkDoors` feature draws them, and its level keeps the doors solid.
import type { NavGraph } from '../guards/navigation';
import type { FloorPlan } from '../floorplan/floorPlan';
import { isWalledUp } from '../floorplan/walledUp';
import type { Doors } from '../castle/doors';
import type { Lamp } from '../castle/lamps';
import { HALF_WALL, wayThrough } from '../castle/measures';
import { metres } from '../scale';
import { mouseDoorAside, ownLeavesAt } from '../castle/ownLeaves';
import type { DressedCastle } from '../castle/dressCastle';
import type { Level } from '../player/level';
import { doer, doing, doneTo, everyForm, our, spokenOf } from './crewNames';
import { CREW_NAMES } from './ask';
import { everyUsedLine } from './usedWords';
import { BREAK, breakWords, everyBreakLine, findBreak, gameOf, parOf, type Break } from './dogBreaks';
import { kindOf } from './beats';
import { everyShiftLine, mayHaveDogsWork } from './dogsPlace';
import { freshWay, oldBefore } from './freshWay';
import { everySide, linesAlong, type Guide } from './guide';
import { HEIST, ROUNDS } from './measures';
import { called, type NamedRoom } from './places';
import type { Beat, LinkDark, LinkDoor, LinkKey, LinkWindow, Plan, PlanLink, PlanRoute } from './plan';
import type { WayInWindow } from './wayInWindow';
import { beginsWhereNew, isGathered } from './goingOn';
import { relinked, renumbered } from './renumber';
import { comeTo, routeTo } from './route';
import { wordsFor } from './words';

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
export interface Crossing { way: number; from: string; to: string; opening: FloorPlan['openings'][number] }

/** A floor plan's doorways that can be gone through, by where they are on the graph (`keyOf`). */
export const doorwaysOf = (floorPlan: Pick<FloorPlan, 'openings' | 'walledUp'>): Map<string, FloorPlan['openings'][number]> => new Map(floorPlan.openings.filter((opening) => opening.kind === 'doorway' && !isWalledUp(floorPlan, opening)).map((opening) => {
  const [[ax, ay], [bx, by]] = opening.edge;
  return [keyOf(opening.floor, (ax + bx) / 2, (ay + by) / 2), opening] as const;
}));

/** The doorways a way goes through, between two rooms that are not stairs, in order. */
export function crossings(graph: NavGraph, doorways: ReadonlyMap<string, FloorPlan['openings'][number]>, path: readonly number[]): Crossing[] {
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
export function findDoorLink(plan: Plan, graph: NavGraph, floorPlan: Pick<FloorPlan, 'openings' | 'walledUp'>): LinkDoor | undefined {
  const doorways = doorwaysOf(floorPlan);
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
export function withoutBarred(doorways: Map<string, unknown>, { doors = [] }: Plan): void {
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

// What each of these does is told with the crew marked in it, for `spokenOf` to say how each is spoken of (crewNames.ts).
/** What the one who unbars it does, for a goal: "unbars a door, so that our dog can come through". The plan shows where. */
export const doorDoes = (forWho: Beat['who']): string => `unbars a door, so that ${doer(forWho)} can come through`;
/** What the one who takes a key does: "takes a key, so that our dog can open a door"; or another door, where they have just had a sleeper's keys "for the door ahead" (#408). */
export const keyDoes = (forWho: Beat['who'], isAnother = false): string => `takes a key, so that ${doer(forWho)} can open ${isAnother ? 'another' : 'a'} door`;
/** What the one who brings it does: "brings our dog the key", "brings me the key". */
export const passDoes = (forWho: Beat['who']): string => `brings ${doneTo(forWho)} the key`;
/** What the one who shoots out a room's lamps does: "shoots out the lamps, so that our bat can cross unseen". */
export const darkDoes = (forWho: Beat['who']): string => `shoots out the lamps, so that ${doer(forWho)} can cross unseen`;
/** What the one who opens a window from inside does: "opens a window, so that our bat can come in". `told` on the window chooses, so that it is not the same in every heist. */
const WINDOW_TELLINGS: readonly ((forWho: Beat['who']) => string)[] = [
  (forWho) => `opens a window, so that ${doer(forWho)} can come in`, (forWho) => `lets ${doneTo(forWho)} in at a window`, (forWho) => `opens a window for ${doneTo(forWho)}`,
];
export const windowDoes = (forWho: Beat['who'], told = 0): string => WINDOW_TELLINGS[told % WINDOW_TELLINGS.length](forWho);

/** Every telling of it: only Bat flies in at one. */
export const everyWindowDoes = (): string[] => WINDOW_TELLINGS.map((_, told) => windowDoes('bat', told));

/** What one of the crew does, as a sentence, spoken of as at this turn: "The mouse unbars a door, so that I can come through."; for Fox, "I unbar ...". */
const sentence = (by: Beat['who'], does: string, turn: number): string => spokenOf(`${doing(by, does)}.`, turn);

/** The link in one short sentence: "I unbar a door, so that the dog can come through.", "Our mouse unbars a door, so that I can come through." */
export const doorWords = (by: Beat['who'], forWho: Beat['who'], turn = 0): string => sentence(by, doorDoes(forWho), turn);
/** "The mouse takes a key, so that our dog can open a door." */
export const keyWords = (by: Beat['who'], forWho: Beat['who'], turn = 0): string => sentence(by, keyDoes(forWho), turn);
/** "The bat brings our dog the key.", "I bring the dog the key." */
export const passWords = (by: Beat['who'], forWho: Beat['who'], turn = 0): string => sentence(by, passDoes(forWho), turn);
/** "I shoot out the lamps, so that the bat can cross unseen." */
export const darkWords = (by: Beat['who'], forWho: Beat['who'], turn = 0): string => sentence(by, darkDoes(forWho), turn);
/** "The dog opens a window, so that our bat can come in.", "I open a window, so that the bat can come in." */
export const windowWords = (by: Beat['who'], forWho: Beat['who'], told = 0, turn = 0): string => sentence(by, windowDoes(forWho, told), turn);

/** What is said near the door, in place of the way's own line. Once it is open, the change says the link's own words (scenes/words.ts). */
export const DOOR_LINES = { near: 'We unbar the door.', mouses: 'In at the tiny door in the big one.' } as const;
/**
 * Which door, by the room it opens into, so that it is told from the others in the room (#366: "Unbar the door": which?):
 * "We unbar the door to the great hall." Without a name, the plain line.
 */
export const doorLine = (beyond: NamedRoom | undefined): string => (beyond ? `We unbar the door to ${called(beyond).replace(/ (on|under) the .*$/, '')}.` : DOOR_LINES.near);
/**
 * And near a key, near whoever it goes to with it, and near its door with it: told, as Fox tells the plan, and ordering
 * nobody (#335): "We take the key.", "So the key goes over to our dog, just here.", "We unlock the door."
 */
/** And by the window to open, in its room, told as the door's is. */
export const WINDOW_LINES = { near: 'We open the window.' } as const;
export const KEY_LINES = { near: 'We take the key.', /** Before it is seen, in its room. */ hangs: (side: string) => `The key hangs on the wall, ${side}.`, give: (to: Beat['who']) => (to === 'fox' ? 'So the key comes over to me, just here.' : `So the key goes over to ${our(to)}, just here.`), open: 'We unlock the door.' } as const;

/** Every line that the links can say, for whoever records them (the narrator's builder, #171). */
export function everyLinkLine(): string[] {
  const crew = CREW_NAMES;
  const each = (does: (other: Beat['who']) => string) => crew.flatMap((by) => crew.filter((other) => other !== by).flatMap((other) => everyForm(`${doing(by, does(other))}.`)));
  return [...each(doorDoes), ...each((other) => keyDoes(other)), ...each(passDoes), ...each(darkDoes), ...everyWindowDoes().flatMap((does) => crew.filter((by) => by !== 'bat').flatMap((by) => everyForm(`${doing(by, does)}.`))), DOOR_LINES.near, DOOR_LINES.mouses, KEY_LINES.near, ...crew.map(KEY_LINES.give), KEY_LINES.open, WINDOW_LINES.near, ...everySide().map(KEY_LINES.hangs), ...everyUsedLine(), ...everyShiftLine(), ...everyBreakLine()];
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
export function findUnbarLink(plan: Plan, graph: NavGraph, floorPlan: Pick<FloorPlan, 'openings' | 'walledUp'>, doors?: OwnDoors, holes?: Guide['holes'], crew: Plan['crew'] = plan.crew): { door: LinkDoor; route: PlanRoute; who: Beat['who']; at: number; to: number } | undefined {
  const doorways = doorwaysOf(floorPlan);
  withoutBarred(doorways, plan);
  const passes = plan.beats.map((beat) => crossings(graph, doorways, beat.route.path));
  // The castle's own leaf there is the door (`leavesFor`): those that it fits best come first.
  for (const [isMouses, worst] of [[true, 0], [true, 1], [false, 0], [false, 1]] as const) for (let need = 1; need < plan.beats.length; need++) {
    const other = plan.beats[need];
    // Nor before the first beat of a round, which goes on from where the last one ended.
    if (!canComeBefore(plan, need)) continue;
    let best: { door: LinkDoor; route: PlanRoute; who: Beat['who']; to: number } | undefined;
    for (const who of crew.filter((one) => (one === 'mouse') === isMouses)) {
      // Nobody is sent before they have come in.
      if (who === other.who || !isIn(plan, who, need)) continue;
      const last = plan.beats.slice(0, need).filter((beat) => beat.who === who).at(-1);
      const from = last ? last.route.path.at(-1) : plan.starts?.find((start) => start.who === who)?.node;
      if (from === undefined) continue;
      for (const crossing of passes[need]) {
        // Not where a mousehole would be taken for her door: strangers tried one for a minute and a half.
        if (isMouses && holes?.has(crossing.from)) continue;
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

/**
 * Whether a link's scene can be put in just before beat `need`: not before the first, nor a way out, nor the first beat of
 * a round after the first, which goes on from where the last one ended (goingOn.ts `isGathered`), so that a scene put
 * between would leave it starting somewhere else.
 */
export function canComeBefore(plan: Pick<Plan, 'beats'>, need: number): boolean {
  return need > 0 && plan.beats[need] !== undefined && plan.beats[need].kind !== 'out' && !isGathered(plan, need);
}

/** Whether one of the crew is in the castle before beat `at`: not one whose first scene, later, begins with their way in (Bat's flight). */
export function isIn(plan: Pick<Plan, 'beats'>, who: Beat['who'], at: number): boolean {
  const first = plan.beats.findIndex((beat) => beat.who === who);
  return first < 0 || first < at || !plan.beats[first].comesIn;
}

/** The rooms a path passes, without the first and the last. */
export function throughOf(graph: NavGraph, path: readonly number[]): string[] {
  const rooms: string[] = [];
  for (const id of path) if (graph.room[id] && rooms.at(-1) !== graph.room[id]) rooms.push(graph.room[id]);
  return rooms.slice(1, -1);
}

const pathLength = (graph: NavGraph, path: readonly number[]) => path.slice(1).reduce((sum, id, k) => sum + Math.hypot(graph.x[id] - graph.x[path[k]], graph.y[id] - graph.y[path[k]], (graph.floor[id] - graph.floor[path[k]]) * 2), 0);

/** What Dog's ram is laid in. */
interface RamCastle { readonly dressed: DressedCastle; readonly level: Level; /** The ways that she is not to be sent to: the other would come to them late. */ readonly not?: ReadonlySet<number> }
type Sent = NonNullable<ReturnType<typeof findUnbarLink>>;
/** How the first link's door is opened: from its barred side, by whoever is `sent` or goes through it anyway; or broken open by Dog. */
type Opener = { readonly by: 'passing'; readonly door: LinkDoor } | { readonly by: 'sent'; readonly sent: Sent } | { readonly by: 'ram'; readonly breaks: Break };

/**
 * Who opens a door for another, of all who could: Mouse by her own door in it, Dog by breaking a way open, one who goes
 * through one from its barred side anyway, or anybody else who can be sent round to that side. Whoever has had least to do
 * in the plan does it, so that it is not the same one in every heist; and of those who have had as little, the first here.
 * In a castle whose heist asks for ways of their own (`ownWays`), as Goosemere's does, those are hers to break first.
 * Where she has sacks to shift for another (dogsPlace.ts), Dog opens a way already, and breaks one only where nobody else can.
 * Those are laid later, and may yet not be: then somebody else has a door to open, and she has not.
 */
function openerOf(plan: Plan, { graph, storeys, holes }: Guide, doors?: OwnDoors, castle?: RamCastle): Opener | undefined {
  const others = plan.crew.filter((who) => who !== 'mouse');
  const mouse = plan.crew.includes('mouse') ? findUnbarLink(plan, graph, storeys.plan, doors, holes, ['mouse']) : undefined;
  const shared = findDoorLink(plan, graph, storeys.plan);
  const isShifting = (mouse || shared) && mayHaveDogsWork(plan, storeys);
  const breaks = castle && !isShifting ? breakIn(plan, graph, castle) : undefined;
  if (breaks && storeys.plan.recipe.ownWays > 0) return { by: 'ram', breaks };
  const all: { readonly who: Beat['who']; readonly has: () => Opener | undefined }[] = [
    ...(breaks ? [{ who: 'dachshund' as const, has: (): Opener => ({ by: 'ram', breaks }) }] : []),
    ...(mouse ? [{ who: 'mouse' as const, has: (): Opener => ({ by: 'sent', sent: mouse }) }] : []),
    ...(shared ? [{ who: plan.beats[shared.by].who, has: (): Opener => { const { leaves } = leavesFor(shared, doors); return { by: 'passing', door: { ...shared, ...(leaves && { leaves }) } }; } }] : []),
  ];
  // Somebody sent the long way round only where there is none of those.
  if (!all.length) {
    const sent = findUnbarLink(plan, graph, storeys.plan, doors, holes, others);
    return sent && { by: 'sent', sent };
  }
  const does = (who: Beat['who']) => plan.beats.filter((beat) => beat.who === who && beat.kind !== 'out').length;
  return all.reduce((least, one) => (does(one.who) < does(least.who) ? one : least)).has();
}

function breakIn(plan: Plan, graph: NavGraph, { dressed, level, not }: RamCastle): Break | undefined {
  const search = findBreak(plan, graph, dressed, level, not);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}

/** The plan with Dog's scene in it, just before that of whoever comes after her, and what it leaves for them. */
function withBreak(plan: Plan, guide: Guide, found: Break): Plan {
  const { names } = guide;
  const { need, from, to, route, laid } = found;
  const place = names.get(to);
  const own = linkBeat(guide, 'break', 'dachshund', to, route, justBefore(plan, need, route), 'we break through', `On to ${laid.shut === 'stones' ? 'the walled-up doorway' : 'the jammed door'} into ${place ? called(place) : 'the next room'}: break through.`);
  const linked = walkOn(insertBeats(plan, need, [{ ...own, target: own.target + parOf(found), game: gameOf(found) }]), guide, need, new Set());
  return withBroken(linked, guide, { by: need, need: need + 1, way: route.path.at(-2)!, from, to, laid });
}

/** The plan with what it leaves for beat `need` that Dog breaks a way open in beat `by`, sent there or on a way of her own (walledUp.ts): what is said of it, and to whoever comes to it. `from` is the room they come from. */
export function withBroken(linked: Plan, { graph, storeys }: Pick<Guide, 'graph' | 'storeys'>, { by, need, way, from, to, laid }: { by: number; need: number; way: number; from: string; to: string; laid: Break['laid'] }): Plan {
  const { at: { x, z }, wide } = laid.place;
  const opening = storeys.plan.openings.filter(({ floor }) => floor === graph.floor[way]).find(({ edge: [[ax, ay], [bx, by]] }) => Math.hypot((ax + bx) / 2 - x, (ay + by) / 2 + z) < 0.05)!;
  const door: LinkDoor = { ...doorOf(graph, { way, from, to, opening }, by, need), half: wide / 2, high: laid.place.arch.top, lock: 'ram' };
  const fact = doorFact(door);
  const forWho = linked.beats[need].who;
  const link: PlanLink = { words: breakWords(forWho, laid.shut, linked.seed + need), for: forWho, kind: 'door', beat: need, at: { x: door.at[0], y: door.at[2], z: -door.at[1] } };
  const beats = linked.beats.map((beat, i): Beat => {
    if (i === by) return { ...beat, links: [...(beat.links ?? []), link], leaves: [...beat.leaves, fact] };
    if (i === need) return { ...beat, needs: [...beat.needs, fact], slower: { ...beat.slower, [fact]: BREAK.slower } };
    return beat;
  });
  return { ...linked, beats, doors: [...(linked.doors ?? []), door] };
}

/**
 * The plan with its first link: a door to open, on the beat that opens it, and the fact it leaves for the beat that needs
 * it. Where the crew's ways share no door from its two sides, a beat to unbar one is put in (`findUnbarLink`), and the next
 * beat of whoever unbars it walks on from the door.
 */
/** Where the friend is freed first, the first round is only the jail: no link is done in it, nor needed (#161, X241; games.ts `isKeptClear`). */
const isKeptClearOf = ({ storeys }: Pick<Guide, 'storeys'>, ...beats: (Pick<Beat, 'round'> | undefined)[]): boolean => storeys.plan.recipe.freesFirst > 0 && beats.some((beat) => beat?.round === 1);

function withDoorLink(plan: Plan, guide: Guide, doors?: OwnDoors, castle?: RamCastle): Plan {
  const { names } = guide;
  const opener = openerOf(plan, guide, doors, castle);
  if (!opener) return plan;
  if (opener.by === 'ram') return withBreak(plan, guide, opener.breaks);
  let linked = plan;
  let door: LinkDoor;
  if (opener.by === 'passing') ({ door } = opener);
  else {
    const { sent } = opener;
    const place = names.get(sent.door.room);
    const into = place ? called(place) : 'the next room';
    const unbar = linkBeat(guide, 'unbar', sent.who, sent.door.room, sent.route, justBefore(plan, sent.at, sent.route), 'we unbar the door', sent.door.isMouses ? `On to the door into ${into}: in at the mouse door, and unbar it.` : `On to the door into ${into}: unbar it.`);
    linked = walkOn(insertBeats(plan, sent.at, [unbar]), guide, sent.at, new Set());
    door = sent.door;
  }
  if (isTooFar(linked, plan, guide) || isKeptClearOf(guide, linked.beats[door.by], linked.beats[door.for])) return plan;
  const fact = doorFact(door);
  const link: PlanLink = { words: doorWords(linked.beats[door.by].who, linked.beats[door.for].who, plan.seed + door.for), for: linked.beats[door.for].who, kind: 'door', beat: door.for, at: { x: door.at[0], y: door.at[2], z: -door.at[1] } };
  const beats = linked.beats.map((beat, i): Beat => {
    if (i === door!.by) return { ...beat, links: [...(beat.links ?? []), link], leaves: [...beat.leaves, fact] };
    if (i === door!.for) return { ...beat, needs: [...beat.needs, fact], slower: { ...beat.slower, [fact]: LINK_DOOR.slower } };
    return beat;
  });
  return { ...linked, beats, doors: [...(linked.doors ?? []), door] };
}

/** Where one of the crew is before beat `at`: where their last beat left them, or where they came in. */
function placeOf(plan: Plan, who: Beat['who'], at: number): number | undefined {
  const last = plan.beats.slice(0, at).filter((beat) => beat.who === who).at(-1);
  return last ? last.route.path.at(-1) : plan.starts?.find((start) => start.who === who)?.node;
}

/**
 * The way back to where a beat was to begin, and that beat's own, as one, without walking out and back: where a place comes
 * twice, all between is left out (the gate's builder, on #295: Dog out to a door and back the same way, for nothing). Not
 * for a beat of a link, whose going into a room and out again is what it is for, nor one with passages, whose stretches
 * count by the places of its way.
 */
function onceThrough(own: Beat, path: readonly number[]): number[] {
  if (own.route.stretches || own.hand !== undefined || ['unbar', 'key', 'pass', 'unlatch', 'mend'].includes(own.kind)) return [...path];
  const kept: number[] = [];
  const at = new Map<number, number>();
  for (const id of path) {
    const seen = at.get(id);
    if (seen !== undefined) {
      for (const gone of kept.splice(seen + 1)) at.delete(gone);
      continue;
    }
    at.set(id, kept.length);
    kept.push(id);
  }
  return kept;
}

/** A beat's words told again for a way that no longer passes all it did: what it names is only what is still on it. */
function toldAgain({ graph, names, storeys }: Guide, own: Beat, route: PlanRoute): Pick<Beat, 'words' | 'named'> {
  const through = new Set(route.through);
  const isShorter = own.route.through.some((room) => !through.has(room));
  const place = names.get(own.where.room);
  if (!isShorter || !place || own.comesIn) return { words: own.words, named: { ...own.named, rooms: own.named.rooms.filter((room) => room === own.where.room || through.has(room)) } };
  const { words, named } = wordsFor(graph, route, place, kindOf(own.kind).act(place, own.item, own.friend), names, storeys.plan.passages);
  return { words, named: { ...own.named, rooms: named } };
}

/** The same, of a whole route: as it was where nothing is left out. */
function onceThroughRoute(graph: NavGraph, own: Beat, route: PlanRoute): PlanRoute {
  const path = onceThrough(own, route.path);
  return path.length === route.path.length ? route : { path, length: pathLength(graph, path), through: throughOf(graph, path) };
}

/** A route from its paths joined end to end, as one. */
export function joined(graph: NavGraph, ...paths: (readonly number[])[]): PlanRoute {
  const path = paths.reduce<number[]>((all, own) => (all.length ? [...all, ...own.slice(1)] : [...own]), []);
  return { path, length: pathLength(graph, path), through: throughOf(graph, path) };
}

/**
 * Beats put in at `at`, with whatever names a beat by its place moved on to match (renumber.ts).
 */
function insertBeats(plan: Plan, at: number, added: readonly Beat[]): Plan {
  const moved = (i: number) => (i >= at ? i + added.length : i);
  const beats = [...plan.beats.slice(0, at), ...added, ...plan.beats.slice(at)].map((beat) => (beat.links ? { ...beat, links: relinked(beat.links, moved) } : beat));
  return { ...plan, beats, ...renumbered(plan, moved) };
}

/**
 * The way straight on to the end of beat `i` from somewhere else than it was to begin, if nothing on its own way is needed
 * and that is well shorter: not by way of where it was to begin. Never instead of the wall that Dog has broken. By rooms that nobody has walked, if it can be.
 */
function straightOn(plan: Plan, graph: NavGraph, i: number, from: number, avoid: ReadonlySet<number>, round: PlanRoute): PlanRoute | undefined {
  const { route, hand, onStairs, game, dinner, water, comesIn, kind } = plan.beats[i];
  const isNeeded = [...(plan.windows ?? []), ...(plan.darks ?? []), ...(plan.rope ? [plan.rope] : [])].some((one) => one.for === i || one.by === i) || plan.places?.some(({ by }) => by.some(({ beat }) => beat === i));
  if (route.stretches || hand !== undefined || onStairs || game || dinner || water || comesIn || isNeeded || LINK_KINDS.has(kind) || route.path.includes(graph.walled ?? -1)) return undefined;
  const doors = plan.doors ?? [];
  // Nor through a door that is not open yet, nor the room of the great prize.
  const prize = plan.beats.at(-1)!.where.room;
  const shut = new Set([...avoid, ...doorWays(graph, doors.filter((door) => door.for > i)), ...(plan.beats[i].where.room === prize ? [] : graph.room.flatMap((room, id) => (room === prize ? [id] : [])))]);
  const end = [route.path.at(-1)!];
  const straight = freshWay(graph, from, end, shut, oldBefore(graph, plan.beats, i), routeTo(graph, from, end, shut, true), true);
  if (!straight || straight.path.length < 2 || straight.length > pathLength(graph, round.path) - STRAIGHTER) return undefined;
  // By the doors that it opens or that are opened for it, still.
  if (doors.some((door) => (door.by === i || door.for === i) && ![...doorWays(graph, [door])].some((way) => straight.path.includes(way)))) return undefined;
  // Its last steps to its thing are as they were.
  return { ...straight, length: straight.length + route.length - pathLength(graph, route.path) };
}
/**
 * A way that beat `i` of a later round was to go on by, without what of the way back to where it was to begin the player has
 * walked already as somebody else: it begins shortly before that comes to anywhere new, or else where it was to (goingOn.ts).
 */
function fromWhereNew({ beats }: Plan, graph: NavGraph, i: number, route: PlanRoute): PlanRoute {
  const { who, round = 1, hand, kind, route: own } = beats[i];
  if (round < 2 || beats[i - 1].who === who || route.stretches || hand !== undefined || LINK_KINDS.has(kind)) return route;
  const first = route.path.findIndex((id) => own.path.includes(id));
  const from = beginsWhereNew(graph, route.path, new Set(beats.slice(0, i).flatMap((beat) => beat.route.path)));
  const begin = Math.min(from === undefined ? 0 : route.path.indexOf(from), first);
  // Never on a stair, nor in a doorway.
  if (begin < 1 || graph.kind[route.path[begin]] !== 'cell' || !graph.room[route.path[begin]] || Number.isNaN(graph.height[route.path[begin]])) return route;
  const path = route.path.slice(begin);
  return { path, length: route.length - pathLength(graph, route.path.slice(0, begin + 1)), through: throughOf(graph, path) };
}

/** So much shorter that is, 10 m. */
const STRAIGHTER = metres(10);

/**
 * Whoever a put-in beat leaves somewhere new walks on from there: the way back is put before their next beat's own, and
 * their ways out after the rounds in which that beat is their last begin there.
 */
export function walkOn(plan: Plan, guide: Guide, i: number, avoid: ReadonlySet<number>): Plan {
  const { graph, names } = guide;
  const { who, route: { path } } = plan.beats[i];
  const at = path.at(-1)!;
  const beats = [...plan.beats];
  const next = beats.findIndex((beat, k) => k > i && beat.who === who);
  if (next >= 0 && beats[next].route.path[0] !== at) {
    const own = beats[next];
    const back = routeTo(graph, at, [own.route.path[0]], avoid);
    if (back) {
      const round = onceThroughRoute(graph, own, comeTo(graph, back.path, own.route));
      const straight = straightOn(plan, graph, next, at, avoid, round);
      const route = fromWhereNew(plan, graph, next, straight ?? round);
      const ownPlace = names.get(own.where.room);
      const act = ownPlace ? kindOf(own.kind).act(ownPlace, own.item) : 'go on';
      beats[next] = { ...own, ...toldAgain(guide, own, route), route, target: own.target + Math.round(Math.max(0, route.length - own.route.length) / HEIST.pace), stages: linesAlong(guide, route, act).map(({ room, words }) => ({ room, words })) };
    }
  }
  const waysOut = plan.waysOut?.map((way) => {
    if (way.who !== who) return way;
    const last = beats.filter((beat) => beat.who === who && (beat.round ?? 1) <= way.round).at(-1);
    if (last !== beats[i]) return way;
    const route = routeTo(graph, at, [way.route.path.at(-1)!], avoid);
    return route ? { ...way, route, target: Math.round(route.length / HEIST.pace) } : way;
  });
  return { ...plan, beats, ...(waysOut ? { waysOut } : {}) };
}

/** The round of the beat that a link's scene is put in before, and the hour of the one before that: it is set while that goes on. */
const justBefore = ({ beats }: Plan, at: number, { path }: PlanRoute): Pick<Beat, 'round' | 'hour'> => {
  const [last, own] = [beats[at - 1], beats[at]];
  // A round's first scene goes on from where the crew gathered (goingOn.ts `isGathered`). Put before Bat's, which may be the
  // first for his way in, the scene of one who goes from where they are is the last of the round before (#525).
  const isElsewhere = (own.round ?? 1) > (last.round ?? 1) && path[0] !== last.route.path.at(-1);
  const round = isElsewhere ? last.round : own.round;
  return { ...(round !== undefined && { round }), hour: last.hour };
};

/** The target of a put-in beat: its walk, and its kind's allowance for its round. */
const targetOf = (kind: string, route: PlanRoute, round: number | undefined) => Math.round(route.length / HEIST.pace + HEIST.allowance[kind] * (round ? ROUNDS[round - 1].allowance : 1));

/** A beat that a link puts in, in a room, by a route, with its words. */
function linkBeat(guide: Guide, kind: string, who: Beat['who'], room: string, route: PlanRoute, before: Pick<Beat, 'round' | 'hour'>, act: string, words: string): Beat {
  const place: NamedRoom | undefined = guide.names.get(room);
  return {
    kind, who, round: before.round, where: { room, floor: guide.graph.floor[route.path.at(-1)!] }, hour: before.hour, route, target: targetOf(kind, route, before.round),
    needs: [], leaves: [], slower: {}, words,
    stages: linesAlong(guide, route, act).map(({ room: own, words: told }) => ({ room: own, words: told })), named: { rooms: route.through, landmark: place?.landmark as string },
  };
}

/** The rooms a key can hang in, by their names without floors. */
const KEY_ROOMS: ReadonlySet<string> = new Set(['guard room', 'kitchen']);
/** How far a key hangs up its wall, how much longer the way is reckoned without it (forcing the lock), how far one of the crew is sent for it, how near it is taken from, and how long a walk a scene that takes it or brings it on may be: about an ordinary scene's (grid units). */
export const LINK_KEY = { high: metres(1.2), slower: 30, farthest: 45, reach: 1.0, longest: 135 } as const;

/** The places of the graph where a link's door stands. */
function doorWays(graph: NavGraph, doors: readonly LinkDoor[]): Set<number> {
  const ways = new Set<number>();
  for (let id = 0; id < graph.kind.length; id++) {
    if (graph.kind[id] === 'way' && doors.some(({ at: [x, y, z] }) => Math.hypot(graph.x[id] - x, graph.y[id] - y) < 1e-3 && Math.abs(graph.height[id] - z) < 0.5)) ways.add(id);
  }
  return ways;
}

/** How far from its door, at most, in grid units, a key may hang on another wall of its room. */
const KEY_FROM_DOOR = 4;

/** Whether a place by a wall, in plan x and y at a floor's height, is clear for a key to hang over it, on the wall 0.2 behind it that faces `facing` (places.ts `clearOf`). */
export type IsClear = (x: number, y: number, height: number, isUnderWindow?: boolean, facing?: readonly [number, number]) => boolean;

/**
 * Where a key hangs by a doorway, inside the room of `inside`: on the wall beside the door, at hand height, on the first
 * stretch to either side that nothing stands in front of, or else on the nearest bare wall of the room that has such a
 * stretch, within `KEY_FROM_DOOR` of the door: clear of low windows too if it can be. Undefined if there is none. Without `isClear`, halfway to the corner beside the door.
 */
export function keyBy(graph: NavGraph, storeys: Guide['storeys'], opening: FloorPlan['openings'][number], way: number, inside: number, isClear?: IsClear): Pick<LinkKey, 'at' | 'facing'> | undefined {
  // Clear of windows too where it can be, else under one, which hides less of it than anything else would.
  return keyIn(graph, storeys, opening, way, inside, isClear) ?? (isClear && keyIn(graph, storeys, opening, way, inside, (x, y, height, _, facing) => isClear(x, y, height, true, facing)));
}

function keyIn(graph: NavGraph, storeys: Guide['storeys'], opening: FloorPlan['openings'][number], way: number, inside: number, isClear?: IsClear): Pick<LinkKey, 'at' | 'facing'> | undefined {
  const [[ax, ay], [bx, by]] = opening.edge;
  const long = Math.hypot(bx - ax, by - ay);
  const along = [(bx - ax) / long, (by - ay) / long];
  const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
  let facing: [number, number] = [-along[1], along[0]];
  if ((graph.x[inside] - x) * facing[0] + (graph.y[inside] - y) * facing[1] < 0) facing = [-facing[0], -facing[1]];
  const { width } = wayThrough('doorway', long);
  const off = HALF_WALL + 0.03;
  const floor = graph.height[way];
  const [near, far] = [width / 2 + 0.12, long / 2 - 0.06];
  const tries = isClear ? [1, -1].flatMap((side) => [0.5, 0.8, 0.2, 1].map((share) => side * (near + (far - near) * share))) : [(width / 2 + long / 2) / 2];
  for (const aside of tries) {
    const [px, py] = [x + along[0] * aside + facing[0] * off, y + along[1] * aside + facing[1] * off];
    if (isClear && (far < near || !isClear(px + facing[0] * 0.2, py + facing[1] * 0.2, floor, false, facing))) continue;
    return { at: { x: px, y: floor + LINK_KEY.high, z: -py }, facing };
  }
  if (!isClear) return undefined;
  // Else on another bare wall of the room, the nearest the door first, and not far from it.
  const room = graph.room[inside];
  const cells = [...new Set(graph.cell.filter((_, k) => graph.kind[k] === 'cell' && graph.room[k] === room && graph.floor[k] === graph.floor[inside]))];
  const walls = cells.flatMap((id) => {
    const cell = storeys.cells.get(id);
    if (!cell) return [];
    const isBare = (side: (typeof cell.sides)[number]) => { const stand = storeys.standing(graph.floor[inside], id, side); return stand.kind === 'wall' && !stand.opening; };
    return cell.sides.filter((side) => side.length > 0.6 && isBare(side)).map((side) => ({ side, centre: cell.centre, far: Math.hypot((side.from[0] + side.to[0]) / 2 - x, (side.from[1] + side.to[1]) / 2 - y) }));
  }).filter(({ far: away }) => away <= KEY_FROM_DOOR).sort((a, b) => a.far - b.far);
  for (const { side: { from, to, length }, centre: [cx, cy] } of walls) {
    let inward: [number, number] = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
    if ((cx - from[0]) * inward[0] + (cy - from[1]) * inward[1] < 0) inward = [-inward[0], -inward[1]];
    for (const share of [0.5, 0.3, 0.7]) {
      const [px, py] = [from[0] + (to[0] - from[0]) * share + inward[0] * off, from[1] + (to[1] - from[1]) * share + inward[1] * off];
      if (isClear(px + inward[0] * 0.2, py + inward[1] * 0.2, floor, false, inward)) return { at: { x: px, y: floor + LINK_KEY.high, z: -py }, facing: inward };
    }
  }
  return undefined;
}

/**
 * The second link, a key (Ed, 2026-12-27): a door on a later beat's way, nobody through it before, is locked; one of the
 * others takes its key from a nail by the door of a guard room or a kitchen, and it is brought to whoever needs it, by
 * Bat wherever Bat is one of the crew and is neither of them, else by whoever took it. A beat that already goes into such
 * a room takes the key there; otherwise the nearest of the others is sent for it. The one it is for opens the door with it.
 */
function withKeyLink(plan: Plan, guide: Guide, isClear?: IsClear, doors?: OwnDoors): Plan {
  const { graph, storeys, names } = guide;
  const doorways = new Map(storeys.plan.openings.filter((opening) => opening.kind === 'doorway' && !isWalledUp(storeys.plan, opening)).map((opening) => {
    const [[ax, ay], [bx, by]] = opening.edge;
    return [keyOf(opening.floor, (ax + bx) / 2, (ay + by) / 2), opening] as const;
  }));
  const shut = doorWays(graph, plan.doors ?? []);
  const passes = plan.beats.map((beat) => crossings(graph, doorways, beat.route.path));
  const keyRooms = new Set([...names.values()].filter(({ short }) => KEY_ROOMS.has(short)).map(({ room }) => room));
  if (!keyRooms.size) return plan;
  // Each doorway into a key room with somewhere clear beside it for the key: its way, the place inside, the opening, and the key.
  const into: { way: number; inside: number; room: string; opening: FloorPlan['openings'][number]; key: Pick<LinkKey, 'at' | 'facing'>; near: number }[] = [];
  for (const [key, opening] of doorways) {
    for (let way = 0; way < graph.kind.length; way++) {
      if (graph.kind[way] !== 'way' || keyOf(graph.floor[way], graph.x[way], graph.y[way]) !== key) continue;
      const inside = graph.next[way].find((id) => graph.kind[id] === 'cell' && keyRooms.has(graph.room[id]));
      const outside = graph.next[way].find((id) => graph.kind[id] === 'cell' && graph.room[id] !== graph.room[inside ?? -1] && !STAIRS.has(graph.roomKind[id]));
      const hung = inside !== undefined && outside !== undefined ? keyBy(graph, storeys, opening, way, inside, isClear) : undefined;
      if (!hung) continue;
      // The place of the room nearest the key, to walk to for it.
      const room = graph.room[inside!];
      const near = graph.room.reduce((best, own, id) => (own === room && graph.kind[id] === 'cell' && graph.floor[id] === graph.floor[inside!] && Math.hypot(graph.x[id] - hung.at.x, graph.y[id] + hung.at.z) < Math.hypot(graph.x[best] - hung.at.x, graph.y[best] + hung.at.z) ? id : best), inside!);
      into.push({ way, inside: inside!, room, opening, key: hung, near });
    }
  }
  const isNotLink = new Set(['out', 'unbar', 'break', 'key', 'pass', 'unlatch']);
  // A beat that no other link is for first, so that each links a scene of its own; then any.
  const already = new Set((plan.doors ?? []).map((door) => door.for));
  const order = [...plan.beats.keys()].slice(1);
  for (const need of [...order.filter((i) => !already.has(i)), ...order.filter((i) => already.has(i))]) {
    const other = plan.beats[need];
    // Nor for one who comes in at the start of it (Bat's flight): there is nobody there yet to give the key to.
    if (isNotLink.has(other.kind) || !canComeBefore(plan, need) || other.comesIn) continue;
    // The door into the room it goes to first, then the others on its way, the nearest first.
    const ways = [...passes[need]].reverse().sort((a, b) => Number(b.to === other.where.room) - Number(a.to === other.where.room))
      .filter(({ way }) => !shut.has(way) && !passes.slice(0, need).some((own) => own.some((crossing) => crossing.way === way)));
    for (const crossing of ways) {
      const avoid = new Set([...shut, crossing.way]);
      // A beat of another that already goes into a key room before it takes the key there, by the door it goes in by.
      let taken: { at: number; who: Beat['who']; where: (typeof into)[number] } | undefined;
      for (let b = need - 1; b >= 0 && !taken; b--) {
        const beat = plan.beats[b];
        if (beat.who === other.who || isNotLink.has(beat.kind) || !keyRooms.has(beat.where.room) || beat.where.room === crossing.from || beat.where.room === crossing.to) continue;
        const enters = passes[b].filter(({ to }) => to === beat.where.room).at(-1);
        const where = enters && into.find(({ way, room }) => way === enters.way && room === beat.where.room);
        if (where) taken = { at: b, who: beat.who, where };
      }
      // Else the nearest of the others is sent for it.
      let sent: { who: Beat['who']; where: (typeof into)[number]; route: PlanRoute } | undefined;
      if (!taken) {
        for (const who of plan.crew) {
          const from = who === other.who || !isIn(plan, who, need) ? undefined : placeOf(plan, who, need);
          if (from === undefined) continue;
          for (const where of into) {
            if (where.room === crossing.from || where.room === crossing.to) continue;
            // By the doorway the key hangs beside, and a step in.
            // By the doorway, and on to the place nearest the key.
            const to = routeTo(graph, from, [where.way], avoid, true);
            const on = to && routeTo(graph, where.way, [where.near], new Set([...avoid].filter((id) => id !== where.way)));
            const route = to && on && joined(graph, to.path, on.path);
            if (!route || route.path.length < 2 || route.length > LINK_KEY.farthest || (sent && sent.route.length <= route.length)) continue;
            sent = { who, where, route };
          }
        }
      }
      if (!taken && !sent) continue;
      const taker = (taken ?? sent)!.who;
      const where = (taken ?? sent)!.where;
      const meets = other.route.path[0];
      // Where the one it is for stands, to be met there.
      const meetsIn = graph.room[meets] || other.where.room;
      const keyPlace = names.get(where.room);
      const keyRoom = keyPlace ? called(keyPlace) : 'the next room';
      /**
       * The scenes that take it and bring it on, with Bat to carry it between or without, or undefined if one of them would
       * be a longer walk than `LINK_KEY.longest`. Bat's is a walk until his drop carries it through the air (#199, #249).
       */
      const make = (courier: 'bat' | undefined): Beat[] | undefined => {
        // Not back through rooms that have been walked, if there is another way about as good.
        const newer = (from: number, to: readonly number[]) => freshWay(graph, from, to, avoid, oldBefore(graph, plan.beats, need), routeTo(graph, from, to, avoid, true), true);
        const added: Beat[] = [];
        // Taken by a beat of its own, and brought on in the same one where there is nobody to carry it between.
        if (sent) {
          const on = courier ? undefined : newer(where.near, [meets]);
          if (!courier && !on) return undefined;
          const route = on ? joined(graph, sent.route.path, on.path) : sent.route;
          if (route.length > LINK_KEY.longest) return undefined;
          added.push(linkBeat(guide, 'key', taker, on ? meetsIn : where.room, route, other, on ? `take the key to ${our(other.who)}` : 'take the key',
            on ? `On to ${keyRoom} for the key, and with it to ${our(other.who)}.` : `On to ${keyRoom}: take the key by its door.`));
          added[0].hand = on ? 2 : 1;
        }
        // Brought on by a beat of its own: Bat's, or the taker's after a beat that took it on the way.
        const bringer = courier ?? (taken ? taker : undefined);
        if (bringer) {
          const from = placeOf(plan, bringer, need)!;
          const holder = sent ? where.near : placeOf(plan, taker, need)!;
          // Never through the door it is for, nor another link's: none of them is open yet.
          const first = bringer === taker ? undefined : newer(from, [holder]);
          const then = newer(bringer === taker ? from : holder, [meets]);
          if ((bringer !== taker && !first) || !then) return undefined;
          const route = first ? joined(graph, first.path, then.path) : then;
          if (route.path.length < 2 || route.length > LINK_KEY.longest) return undefined;
          const pass = linkBeat(guide, 'pass', bringer, meetsIn, route, other, `bring ${our(other.who)} the key`,
            bringer === taker ? `On to ${our(other.who)} with the key.` : `On to ${our(taker)} for the key, and with it to ${our(other.who)}.`);
          pass.hand = courier ? 3 : 2;
          added.push(pass);
        }
        return added;
      };
      // Through Bat where Bat can carry it without a long walk; else brought by whoever took it.
      const isBat = plan.crew.includes('bat') && taker !== 'bat' && other.who !== 'bat' && isIn(plan, 'bat', need);
      const viaBat = isBat ? make('bat') : undefined;
      const courier = viaBat ? 'bat' as const : undefined;
      const added = viaBat ?? make(undefined);
      if (!added) continue;
      const bringer = courier ?? (taken ? taker : undefined);
      // Put in just before the beat that needs it; the key's hands, in turn.
      let linked = insertBeats(plan, need, added);
      const needAt = need + added.length;
      const hands: LinkKey['hands'] = [
        { who: taker, beat: taken ? taken.at : need },
        ...(courier ? [{ who: courier, beat: needAt - 1 }] : []),
        { who: other.who, beat: needAt - 1 },
      ];
      if (taken) linked.beats[taken.at] = { ...linked.beats[taken.at], hand: 1 };
      for (let k = 0; k < added.length; k++) linked = walkOn(linked, guide, need + k, avoid);
      if (isTooFar(linked, plan, guide) || isKeptClearOf(guide, ...hands.map(({ beat }) => linked.beats[beat]), linked.beats[needAt])) continue;
      // The door, locked, opened from the side the one it is for comes from, towards them.
      const bare: LinkDoor = { ...doorOf(graph, { ...crossing, from: crossing.to, to: crossing.from }, needAt, needAt), lock: 'key' };
      // The castle's own leaf there is the door, as for a barred one (`leavesFor`).
      const { leaves } = leavesFor(bare, doors);
      const door: LinkDoor = { ...bare, ...(leaves && { leaves }) };
      const key: LinkKey = { ...where.key, room: where.room, hands, door: (linked.doors ?? []).length };
      const fact = `key ${doorFact(door)}`;
      const at = { x: door.at[0], y: door.at[2], z: -door.at[1] };
      const takeLink: PlanLink = { words: keyWords(taker, other.who, plan.seed + needAt), for: other.who, kind: 'key', beat: needAt, at };
      const passLink: PlanLink | undefined = bringer ? { words: passWords(bringer, other.who, plan.seed + needAt + 1), for: other.who, kind: 'key', beat: needAt, at } : undefined;
      const beats = linked.beats.map((beat, i): Beat => {
        if (i === hands[0].beat && i !== needAt - 1) return { ...beat, links: [...(beat.links ?? []), takeLink] };
        if (i === needAt - 1) return { ...beat, links: [...(beat.links ?? []), ...(i === hands[0].beat ? [takeLink] : []), ...(passLink ? [passLink] : [])], leaves: [...beat.leaves, fact] };
        if (i === needAt) return { ...beat, needs: [...beat.needs, fact], slower: { ...beat.slower, [fact]: LINK_KEY.slower } };
        return beat;
      });
      return { ...linked, beats, doors: [...(linked.doors ?? []), door], keys: [...(linked.keys ?? []), key] };
    }
  }
  return plan;
}

/** The scenes that only a link puts in. */
export const LINK_KINDS: ReadonlySet<string> = new Set(['unbar', 'break', 'key', 'pass', 'unlatch', 'mend', 'lock', 'haul']);

/** With its walks to be short (docs/heist/short-walks.md), no link may make a scene a longer walk than this, 150 m, that was not one before. */
const SHORT = { longest: metres(150) } as const;
function isTooFar(linked: Plan, plan: Plan, { storeys }: Guide): boolean {
  const before = new Set(plan.beats.map(({ route }) => route));
  return storeys.plan.recipe.shortWalks > 0 && linked.beats.some(({ route }) => !before.has(route) && route.length > SHORT.longest);
}

/**
 * The places that two of them come to, once links have sent somebody elsewhere first: one that they only pass on their way
 * may be passed in that scene now, and no longer in the one it was asked of.
 */
function stillPassed(plan: Plan, graph: NavGraph): Plan {
  if (!plan.places) return plan;
  const passes = (i: number, who: Beat['who'], room: string) => plan.beats[i]?.who === who && plan.beats[i].route.path.some((id) => graph.room[id] === room);
  return { ...plan, places: plan.places.map((place) => ({ ...place, by: place.by.map((one) => {
    if (one.endsThere || passes(one.beat, one.who, place.room)) return one;
    const beat = plan.beats.findIndex((_, i) => passes(i, one.who, place.room));
    return beat < 0 ? one : { ...one, beat };
  }) })) };
}

/**
 * The plan with its links: a door to unbar, and a key to take and bring to a locked door, each on the beat that makes it,
 * with the fact it leaves for the beat that needs it. Beats are put in where the plan has none that does it already.
 * `doors` are the castle's own, whose leaves a link's doors are; `isClear` says where by a wall the key can hang and be seen;
 * and Dog can be sent to break a way open only where `castle` is given, for her ram to be laid in.
 */
export function withLinks(plan: Plan, guide: Guide, doors?: OwnDoors, isClear?: IsClear, window?: WayInWindow, castle?: RamCastle): Plan {
  const linkedWith = (own: RamCastle | undefined) => stillPassed(withWindowLink(withKeyLink(withDoorLink(plan, guide, doors, own), guide, isClear, doors), guide, window), guide.graph);
  // A link put in after hers may send whoever it is for elsewhere first. If they come to it late now, she is sent to another; and if there is none that they come to soon, somebody else opens a door.
  const not = new Set<number>();
  for (let tries = 0; castle && tries < BREAK.tries; tries++) {
    const linked = linkedWith({ ...castle, not });
    const late = brokenLate(linked, guide.graph);
    if (late === undefined) return linked;
    not.add(late);
  }
  return linkedWith(undefined);
}

/** The way that Dog breaks open, if it is come to later in the other's scene than it may be. */
function brokenLate({ doors, beats }: Plan, graph: NavGraph): number | undefined {
  const door = doors?.find(({ lock }) => lock === 'ram');
  if (!door) return undefined;
  const { path } = beats[door.for].route;
  const k = path.findIndex((id) => graph.kind[id] === 'way' && Math.hypot(graph.x[id] - door.at[0], graph.y[id] - door.at[1]) < 0.01 && Math.abs((graph.floor[id] - 1) * 2 - door.at[2]) < 1);
  return pathLength(graph, path.slice(0, k + 1)) > BREAK.soon ? path[k] : undefined;
}

/** The place of a room nearest a spot, on its floor: where one stands to reach it. */
function placeIn(graph: NavGraph, room: string, { x, y, z }: { x: number; y: number; z: number }): number | undefined {
  let found: number | undefined;
  for (let id = 0; id < graph.kind.length; id++) {
    if (graph.room[id] !== room || graph.kind[id] !== 'cell' || Math.abs((Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id]) - y) > 1) continue;
    if (found === undefined || Math.hypot(graph.x[id] - x, graph.y[id] + z) < Math.hypot(graph.x[found] - x, graph.y[found] + z)) found = id;
  }
  return found;
}

/** How much longer Bat's way in is reckoned with the window shut (prising it), how far one of the crew is sent to it, and how near it they come to open it (grid units). */
export const LINK_WINDOW = { slower: 20, farthest: 100, reach: 0.9 } as const;

/** The fact a window leaves once open, for the beat that comes in by it. */
export const windowFact = (window: Pick<LinkWindow, 'room'>): string => `window open ${window.room}`;

/**
 * The fourth link, the window (Ed: "one character opens/unlocks a window so another character can get into it later"):
 * the window Bat glides in at is shut, and whoever of the others is in the castle by then and nearest it is sent to open
 * it from inside, in a scene of their own just before Bat's, no further than `LINK_WINDOW.farthest`, by a way that goes
 * through no door still shut. Without it, Bat prises it open: his way in is reckoned `LINK_WINDOW.slower` longer.
 */
function withWindowLink(plan: Plan, guide: Guide, window: WayInWindow | undefined): Plan {
  if (!window) return plan;
  const { graph, names } = guide;
  // Bat's scene that begins with his way in at a window: down out of the sky, or over the roofs with his rope.
  const need = plan.beats.findIndex((beat) => beat.comesIn?.name === 'glide' || beat.comesIn?.name === 'over');
  const flier = plan.beats[need];
  if (!flier || !canComeBefore(plan, need)) return plan;
  // The place of the window's own room nearest where one stands inside it: wherever the plan starts the flier, for a long
  // walk from the window is cut, and the picture goes to where the plan has them.
  const inside = placeIn(graph, window.room, window.inside);
  if (inside === undefined) return plan;
  const avoid = doorWays(graph, plan.doors ?? []);
  // Of those in reach, whoever has done fewest of the links' scenes so far, and the nearest of them; or, by the castle's
  // seed, the next of them, so that it is not always the same one who opens it.
  const done = (who: Beat['who']) => plan.beats.filter((beat) => beat.who === who && (beat.links?.length ?? 0) > 0).length;
  const reached = plan.crew.flatMap((who) => {
    if (who === flier.who || !isIn(plan, who, need)) return [];
    const from = placeOf(plan, who, need);
    const route = from === undefined ? undefined : routeTo(graph, from, [inside], avoid, true);
    return route && route.path.length >= 2 && route.length <= LINK_WINDOW.farthest ? [{ who, route }] : [];
  }).sort((a, b) => done(a.who) - done(b.who) || a.route.length - b.route.length);
  const best = reached[(plan.seed + need) % Math.min(2, reached.length || 1)];
  if (!best) return plan;
  const place = names.get(window.room);
  const there = place ? called(place) : 'the next room';
  // Bat's scene may be a round's first, which he alone may begin from his way in. Put before it in his round, the opener's
  // would be that round's first, which goes on from where the crew gathered (goingOn.ts `isGathered`), not from where they
  // are (#498: Dog went from where she began); so it is the last of the round before.
  const round = (flier.round ?? 1) > (plan.beats[need - 1].round ?? 1) ? plan.beats[need - 1].round : flier.round;
  const opener = linkBeat(guide, 'unlatch', best.who, window.room, best.route, { round, hour: flier.hour }, 'open the window', `On to ${there}: open the window for ${our(flier.who)}.`);
  let linked = insertBeats(plan, need, [opener]);
  linked = walkOn(linked, guide, need, avoid);
  if (isKeptClearOf(guide, linked.beats[need], linked.beats[need + 1])) return plan;
  const own: LinkWindow = { at: { ...window.at }, out: window.out, width: window.width, foot: window.foot, top: window.top, room: window.room, inside: { x: window.inside.x, y: window.inside.y, z: window.inside.z }, by: need, for: need + 1, told: (plan.seed + need + plan.beats.length) % WINDOW_TELLINGS.length };
  const fact = windowFact(own);
  const link: PlanLink = { words: windowWords(best.who, flier.who, own.told, plan.seed + need), for: flier.who, kind: 'window', beat: need + 1, at: own.at };
  const beats = linked.beats.map((beat, i): Beat => {
    if (i === need) return { ...beat, links: [...(beat.links ?? []), link], leaves: [...beat.leaves, fact] };
    if (i === need + 1) return { ...beat, needs: [...beat.needs, fact], slower: { ...beat.slower, [fact]: LINK_WINDOW.slower } };
    return beat;
  });
  return { ...linked, beats, windows: [...(linked.windows ?? []), own] };
}

/** How much longer a way through a room is reckoned with its lamps lit: creeping. */
export const LINK_DARK = { slower: 20 } as const;

/**
 * The third link, the lamps out (Ed, 2026-12-27): a shot in a room that a later beat of another of the crew goes
 * through, and lamps for a bolt to put out. Once the beat with the shot is done, the room's lamps are out, and stay out,
 * so that the other crosses it unseen. For a plan whose minigames are placed (games.ts puts a shot, where it can, in such a room). The first such shot.
 */
export function withDarkLink(plan: Plan, graph: NavGraph, lamps: readonly Pick<Lamp, 'room' | 'kind'>[]): Plan {
  // Only a room with lamps that a bolt can put out: not its fire.
  const lit = new Set(lamps.flatMap(({ room, kind }) => (room !== null && kind !== 'Fireplace' ? [room] : [])));
  for (const [by, beat] of plan.beats.entries()) {
    const shot = beat.game;
    if (shot?.name !== 'shot' || shot.watch || !lit.has(shot.room)) continue;
    const { room } = shot;
    const need = plan.beats.findIndex((other, i) => i > by && other.who !== beat.who && other.kind !== 'out' && (other.route.through.includes(room) || other.where.room === room));
    if (need < 0) continue;
    const cells = graph.room.flatMap((own, id) => (own === room && graph.kind[id] === 'cell' ? [id] : []));
    const mean = (of: (id: number) => number) => cells.reduce((sum, id) => sum + of(id), 0) / Math.max(1, cells.length);
    const at = { x: mean((id) => graph.x[id]), y: mean((id) => (Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id])), z: -mean((id) => graph.y[id]) };
    const fact = `dark ${room}`;
    const link: PlanLink = { words: darkWords(beat.who, plan.beats[need].who, plan.seed + need), for: plan.beats[need].who, kind: 'dark', beat: need, at };
    const dark: LinkDark = { room, by, for: need };
    const beats = plan.beats.map((own, i): Beat => {
      if (i === by) return { ...own, links: [...(own.links ?? []), link], leaves: [...own.leaves, fact] };
      if (i === need) return { ...own, needs: [...own.needs, fact], slower: { ...own.slower, [fact]: LINK_DARK.slower } };
      return own;
    });
    return { ...plan, beats, darks: [...(plan.darks ?? []), dark] };
  }
  return plan;
}

/** The links of a plan that are made so far: those whose beat is done. A link whose beat was never done is left off. */
export function madeLinks(plan: Plan, done: number): Plan {
  return { ...plan, beats: plan.beats.map((beat, i) => (i < done || !beat.links ? beat : { ...beat, links: undefined })) };
}
