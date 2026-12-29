// What lies on the plan on the tavern's table as a scene is told (telling.ts): the treasure still to be had, what one has made
// so for another and is not used yet, whoever is behind bars; and for each phrase the strokes, the page of a floor, the tokens
// and the ring that go with it. Plain data, for the drawing (../scenes/planView.ts).
import type { Pages } from '../../castle/pages';
import type { CrewName } from '../ask';
import { crewAfter, type Plan } from '../plan';
import type { SignColour } from '../signColours';
import type { NamedRoom } from '../places';
import type { ThingKind } from '../../play/carry';
import { fromTheSide, heightOfFloor, onSheet, onThePage, type OnSheet, type SideStroke } from './strokes';
import { tellingOf, type Shown, type SoFar, type Spot, type Telling, type Token, type ToldPlan, type Ways } from './telling';

/** Where something is, on the sheet and on which floor. */
export interface OnBoard { readonly at: OnSheet; readonly floor: number }
/** A token as it lies there. `id` is one for as long as it does. */
export interface Lying extends OnBoard { readonly token: Token; readonly id: string; readonly state: 'there' | 'set up' | 'used'; /** For a treasure, which it is, and whether it is the great one. */ readonly kind?: ThingKind; readonly isPrize?: boolean }

/** One phrase, as it is drawn. */
export interface Step {
  readonly words: string;
  readonly who: CrewName;
  /** The page that is turned to: a floor, or the roofs from above; and the room there that they are on their way to, with the shield by its door. */
  readonly page?: { readonly floor: number | 'roofs'; readonly room?: string; readonly name?: string; readonly shield?: { readonly at: OnSheet; readonly colour: SignColour } };
  readonly side: readonly SideStroke[];
  /** On the page, where the line is of it; `isWhole`, that it begins where they are, and not off a stair. */
  readonly line: readonly OnSheet[];
  readonly isWhole: boolean;
  readonly isAir?: boolean;
  /** Rooms that they go through, as they are named: where, and what each is called. */
  readonly rooms?: readonly (OnBoard & { readonly room: string; readonly name: string })[];
  readonly tokens: readonly Lying[];
  readonly ring?: OnBoard;
}

/** A scene of this round that is done: its strokes on the side view, and where it ended. */
export interface Past { readonly who: CrewName; readonly side: readonly SideStroke[]; readonly end: OnBoard }

export interface Board {
  readonly pages: Pages;
  /** In their order, the one just played last. */
  readonly past: readonly Past[];
  /** Before this scene: what there is to take, and what has been set up and is still to be used. */
  readonly lies: readonly Lying[];
  /** Whoever is locked up, behind their bars. */
  readonly friend?: OnBoard & { readonly who: CrewName };
  readonly steps: readonly Step[];
}

/** Which floor something so high over the ground is on. */
export const floorAt = (y: number): number => Math.floor(y / 2 + 0.2) + 1;
const placed = ({ x, y, z }: Spot): OnBoard => ({ at: onSheet(x, -z), floor: floorAt(y) });
const isGreat = (id: string, plan: Pick<Plan, 'beats'>) => `thing ${plan.beats.at(-1)?.item?.kind}` === id;
/** By its token's name: a thing, or a piece of the set. */
const kindOf = (id: string, set: Plan['set']): ThingKind | undefined => (id.startsWith('piece ') ? set?.kind : (id.slice('thing '.length) as ThingKind));

/** Out of the sky, from so far to the side and over the highest roof, in grid units. */
const [ASIDE, OVER] = [9, 3];

export function stepsOf({ phrases }: Pick<Telling, 'phrases'>, plan: ToldPlan & Partial<Pick<Plan, 'signs'>>, names: ReadonlyMap<string, NamedRoom>, graph: Ways, pages: Pages): Step[] {
  const steps = phrases.map(({ words, beat, shown }): Step => {
    const { who } = plan.beats[beat];
    const page = shown.find((one): one is Extract<Shown, { is: 'page' }> => one.is === 'page');
    const air = shown.find((one): one is Extract<Shown, { is: 'air' }> => one.is === 'air');
    const lines = shown.filter((one): one is Extract<Shown, { is: 'line' }> => one.is === 'line');
    const ring = shown.find((one): one is Extract<Shown, { is: 'ring' }> => one.is === 'ring');
    // One way, of a walk in two parts as well.
    const path = lines.flatMap(({ beat: k, from, to }, i) => plan.beats[k].route.path.slice(i ? from + 1 : from, to + 1));
    const { line, isWhole } = page && page.floor !== 'roofs' && path.length ? onThePage(path, graph, page.floor) : { line: [], isWhole: false };
    let side = fromTheSide(path, graph);
    let flight: readonly OnSheet[] = [];
    if (air) {
      const { at: [u, v], floor } = placed(air.to);
      const { left, right } = pages.extent;
      const from = u < (left + right) / 2 ? left - ASIDE / 3 : right + ASIDE / 3;
      side = [{ from: [from, heightOfFloor(pages.side.highest) + OVER], to: [u, heightOfFloor(floor) + 0.7], isDotted: true }, ...side];
      flight = [[from, v + ASIDE], [u, v]];
    }
    const rooms = shown.flatMap((one) => { const at = one.is === 'room' ? pages.rooms.get(one.room) : undefined; return one.is === 'room' && at ? [{ room: one.room, name: names.get(one.room)!.short, at: at.middle as OnSheet, floor: at.floor }] : []; });
    // The last shield by a way out into the room, on their way: they walk in by it.
    const room = page?.room;
    const sign = room === undefined ? undefined : plan.signs?.filter((one) => one.to === room && path.some((node) => Math.hypot(graph.x[node] - one.door.x, graph.y[node] - one.door.y) < 0.6)).at(-1);
    // Or, of a room with no name, what one will see there first.
    const own = room === undefined ? undefined : names.get(room);
    const sight = own?.sights?.find(({ isCommon }) => !isCommon)?.words;
    const name = own?.isNotable ? own.short : sight;
    return {
      words, who, side, line: page?.floor === 'roofs' ? flight : line, isWhole, ...(air && { isAir: true }),
      ...(page && { page: { floor: page.floor, ...(room !== undefined && { room }), ...(name && { name }), ...(sign && { shield: { at: onSheet(sign.door.x, sign.door.y), colour: sign.colour } }) } }),
      tokens: shown.flatMap((one): Lying[] => (one.is === 'token' ? [{ token: one.token, id: one.id, state: one.state, ...placed(one.at), ...(one.token === 'treasure' && { isPrize: isGreat(one.id, plan), kind: kindOf(one.id, plan.set) }) }] : [])),
      ...(ring && { ring: placed(ring.at) }),
      ...(rooms.length && { rooms }),
    };
  });
  // The line on the page goes through the rooms as they are named.
  return steps.map((step, i) => (steps[i + 1]?.rooms && step.line.length && !step.isAir ? { ...step, line: [] } : step.rooms && !step.isAir ? { ...step, line: steps[i - 1]?.line ?? [], isWhole: steps[i - 1]?.isWhole ?? false } : step));
}

/** What is set up for later, and so lies there until it is used; what is only met is gone with its scene. */
const KEPT: ReadonlySet<Token> = new Set(['key', 'rope', 'window', 'door', 'wall', 'dark', 'lift', 'dinner', 'water', 'draught', 'vault']);

/** What is there before beat `done`, with everything before it done. */
export function liesOf(plan: Plan, done: number, names: ReadonlyMap<string, NamedRoom>, graph: Ways, soFar: SoFar = {}): Lying[] {
  const left = new Map<string, Lying>();
  for (const { kind, item } of plan.beats) if (kind !== 'out' && item && !soFar.isTaken?.(item.at)) left.set(`thing ${item.kind}`, { token: 'treasure', id: `thing ${item.kind}`, state: 'there', ...placed(item.at), kind: item.kind, isPrize: isGreat(`thing ${item.kind}`, plan) });
  // In the order that they were done: set up, and gone again once it is used.
  for (let i = 0; i < done;) {
    const { beats, phrases, later } = tellingOf(plan, i, names, graph, soFar);
    for (const { beat, shown } of [...phrases, ...later]) if (beat < done && !soFar.undone?.has(beat)) for (const one of shown) {
      if (one.is !== 'token') continue;
      if (one.state === 'set up' && KEPT.has(one.token)) left.set(one.id, { token: one.token, id: one.id, state: one.state, ...placed(one.at) });
      if (one.state === 'used') left.delete(one.id);
    }
    i = beats.at(-1)! + 1;
  }
  return [...left.values()];
}

/** The scenes of the round that beat `done` - 1 was in, as they were told. */
function pastOf(plan: Plan, done: number, graph: Ways): Past[] {
  const round = plan.beats[done - 1]?.round;
  return plan.beats.slice(0, done).flatMap(({ who, round: own, route: { path }, item, kind }): Past[] => {
    if (own !== round || kind === 'lock' || kind === 'haul') return [];
    const last = path.at(-1)!;
    return [{ who, side: fromTheSide(path, graph), end: item ? placed(item.at) : { at: onSheet(graph.x[last], graph.y[last]), floor: graph.floor[last] } }];
  });
}

export function boardOf(plan: Plan, done: number, telling: Telling | undefined, names: ReadonlyMap<string, NamedRoom>, graph: Ways, pages: Pages, soFar: SoFar = {}): Board {
  const locked = plan.friend !== undefined && !crewAfter(plan, done).includes(plan.friend) ? plan.beats.find((beat) => beat.friend?.who === plan.friend)?.friend : undefined;
  return {
    pages, past: pastOf(plan, done, graph), lies: liesOf(plan, done, names, graph, soFar), steps: telling ? stepsOf(telling, plan, names, graph, pages) : [],
    ...(locked && { friend: { who: locked.who, at: onSheet(graph.x[locked.node], graph.y[locked.node]), floor: graph.floor[locked.node] } }),
  };
}

/** With something said before the rest, for which nothing is drawn. */
export const withWords = (board: Board, words: string): Board => ({ ...board, steps: board.steps.length ? [{ words, who: board.steps[0].who, side: [], line: [], isWhole: false, tokens: [] }, ...board.steps] : [] });
