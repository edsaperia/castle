// What Fox tells of a scene before it is played (Ed, 2026-12-29, #614: "Definitely fox should explain what happens in the next
// scene on the map before it happens"; "I think the biggest change will be players knowing what's coming up before they play
// it; make sure this is right"): a few short phrases, each with what is shown on the plan as it is said. In this order, as far
// as the scene has them: who, and to where; what is in the way; what they do about it; and what it is for, above all where it
// lets another do something later. Worked out from the plan as it stands, so that all of it comes true. Plain data.
import type { CrewName } from '../ask';
import { doneTo, doer, marked, plain, spokenOf } from '../crewNames';
import type { NamedRoom } from '../places';
import type { Beat, LinkDoor, LinkKey, Plan, PlanLink } from '../plan';
import type { NavGraph } from '../../guards/navigation';
import { isPrizes, type Table } from '../../minigames/paw/place';
import { isGreatPrize } from '../../play/carry';
import { atGame } from './games';
import { andOn, capital, isLastOfAll, quietly, throughRooms, hasDone, HER, inPlace, moves, onAgain, isOnTheWay, LAST_OF_ALL, setsOff, SHE, She, she, soThat, springs, thePieces, thePrize, theThing, toPlace, verb, type Joining } from './words';

/** What is put on the plan for a thing: what there is to take, a guard and how he is, what stands in the way, and what one makes so for another. */
export type Token = 'treasure' | 'friend' | 'guard' | 'asleep' | 'window' | 'rope' | 'key' | 'door' | 'dark' | 'lift' | 'dinner' | 'water' | 'draught' | 'wall' | 'grille' | 'lever' | 'vault' | 'box' | 'lamp' | 'mill' | 'bridge';
/** A place in the castle, in the drawing's coordinates. */
export interface Spot { readonly x: number; readonly y: number; readonly z: number }

/**
 * What is shown as a phrase is said. A token's `id` is the same for as long as it lies there, so that what was set up in one
 * telling lights in another, when it is used. A line goes along the way of a beat, from one of its path's places to another.
 */
export type Shown =
  | { readonly is: 'pawn'; readonly who: CrewName; readonly at: Spot }
  | { readonly is: 'line'; readonly who: CrewName; readonly beat: number; readonly from: number; readonly to: number }
  /** Through the air, to where they come in; and from above, over the roofs. */
  | { readonly is: 'air'; readonly who: CrewName; readonly to: Spot }
  | { readonly is: 'page'; readonly floor: number | 'roofs'; /** The room that they are on their way to. */ readonly room?: string }
  | { readonly is: 'token'; readonly token: Token; readonly id: string; readonly at: Spot; readonly room?: string; readonly state: 'there' | 'set up' | 'used' }
  /** A room that they go through on the way, which they will know again. */
  | { readonly is: 'room'; readonly room: string; readonly floor: number }
  | { readonly is: 'ring'; readonly at: Spot };

/** `beat` is the one it is told of: the telling's own, or one that it covers. */
export interface TellingPhrase { readonly words: string; readonly beat: number; readonly shown: readonly Shown[] }

export interface Telling {
  /** The beats it tells of: a walk in two parts is one, and with them what opens before our eyes, one after another. */
  readonly beats: readonly number[];
  readonly who: CrewName;
  readonly phrases: readonly TellingPhrase[];
  /** What is met in the second part of a long walk, where all of it would be too much at once: said as they come to that part. */
  readonly later: readonly TellingPhrase[];
  /** All of it, as it is said. */
  readonly words: string;
}

/** What has come of the plan so far: the beats whose minigame was never met, or was left, so that what they were to make so is not so; and what is gone from its place. */
export interface SoFar { readonly undone?: ReadonlySet<number>; isTaken?(at: Spot): boolean }

/** As much of a plan as it is told from. */
export type ToldPlan = Pick<Plan, 'beats' | 'seed'> & Partial<Pick<Plan, 'crew' | 'windows' | 'doors' | 'keys' | 'darks' | 'set' | 'starts' | 'dozers'>>;
export type Ways = Pick<NavGraph, 'x' | 'y' | 'height' | 'floor' | 'room'>;

/**
 * Whether the scene after a beat opens before our eyes, where that one ends: the lock of the family's vault and then its
 * door, and a window, as Bat comes in at it. Then nothing is told between, and the telling before covers both.
 */
export function opensTheNext(plan: Pick<Plan, 'beats'> & Partial<Pick<Plan, 'windows'>>, i: number): boolean {
  const [beat, next] = [plan.beats[i], plan.beats[i + 1]];
  if (!beat || !next || next.who === beat.who || next.kind === 'out') return false;
  return next.kind === 'lock' || next.kind === 'haul' || beat.kind === 'lock' || beat.kind === 'haul'
    || (beat.round === next.round && next.comesIn !== undefined && plan.windows?.some((window) => window.by === i && window.for === i + 1) === true);
}

/** The scenes that are told of at the beginning of beat `i`, each with its beats: one, or a walk in two parts. */
export function scenesFrom(plan: Pick<Plan, 'beats'> & Partial<Pick<Plan, 'windows'>>, i: number): number[][] {
  const scenes: number[][] = [];
  for (let at = i; ; at++) {
    // Between the two parts of a walk of theirs another may have a scene: then each is told by itself.
    const parts = [at];
    while (plan.beats[at].isHalfway && plan.beats[at + 1]?.who === plan.beats[i + scenes.flat().length].who && plan.beats[at + 1].round === plan.beats[at].round) parts.push(++at);
    scenes.push(parts);
    if (!opensTheNext(plan, at)) return scenes;
  }
}

/** By the plan's own hours, whether a beat begins no later than the one before it. At one door, one after another, is not that. */
export const isMeanwhile = ({ beats }: Pick<Plan, 'beats'>, i: number): boolean => i > 0 && beats[i].hour <= beats[i - 1].hour && beats[i].kind !== 'lock' && beats[i].kind !== 'haul';

const isPrize = ({ item }: Beat) => item !== undefined && isGreatPrize(item.kind);
/** About so many words of one scene can be told in nine seconds. With more, what has a shorter way is told by that, and what may go goes. */
const WORDS = 28;
/** And of a walk in two parts no more than so many before it: what is met in the second is then told as they come to that. */
const AT_ONCE = 36;
/** And never more than this. */
const MOST = 48;
const LITTLE = 16;

/** So many rooms of a way are told at the most: each is another thing to remember. */
const ROOMS = 2;
/** How surely one knows it for that one: the castle's only library, before one of four guard rooms. */
const rare = ({ isOnly, isOnlyShort }: NamedRoom) => (isOnly ? 2 : isOnlyShort ? 1 : 0);

interface Draft extends TellingPhrase { /** It is met on the way. */ readonly isMet?: true; /** It is shortened with the one before it. */ readonly isPaired?: true; /** By which rooms: where there is too much even so, it goes. */ readonly isWay?: true; /** In fewer words; empty, if it may be left out. */ readonly short?: string; /** In the fewest, only where all of it is more than anybody would hear out. */ readonly least?: string }
const wordsIn = (all: readonly { readonly words: string }[]) => all.reduce((sum, { words }) => sum + words.split(' ').filter(Boolean).length, 0);
/** As much as there is time for: the last of what may be shorter is shortened first. */
function fitted(all: readonly Draft[]): Draft[] {
  const left = [...all];
  const shorten = (i: number) => { if (left[i].short !== undefined) left[i] = { ...left[i], words: left[i].short!, shown: left[i].isWay ? left[i].shown.slice(0, 1) : left[i].shown }; };
  for (let i = left.length - 1; i >= 0 && wordsIn(left) > WORDS; i--) {
    shorten(i);
    if (left[i].isPaired) shorten(--i);
  }
  const isTooMuch = wordsIn(left) > MOST;
  return left.map((one) => (isTooMuch && one.least ? { ...one, words: one.least } : one)).filter(({ words, isWay }) => words && !(isWay && wordsIn(left) > AT_ONCE + 4));
}

export function tellingOf(plan: ToldPlan, i: number, names: ReadonlyMap<string, NamedRoom>, graph: Ways, { undone, isTaken }: SoFar = {}): Telling {
  const { beats, seed, doors = [], keys = [], darks = [], windows = [], dozers = [], set } = plan;
  const scenes = scenesFrom(plan, i);
  const either = (some: readonly string[], turn = 0): string => some[(seed + i + turn) % some.length];
  const spot = (node: number): Spot => ({ x: graph.x[node], y: Number.isNaN(graph.height[node]) ? (graph.floor[node] - 1) * 2 : graph.height[node], z: -graph.y[node] });
  const nodeIn = ({ route: { path } }: Beat, room: string) => { const at = path.findIndex((node) => graph.room[node] === room); return at < 0 ? path.length - 1 : at; };
  /** The place of a way that is nearest to something. */
  const nodeNear = ({ route: { path } }: Beat, { x, y, z }: Spot) => {
    const far = path.map((node) => { const at = spot(node); return Math.hypot(at.x - x, at.z - z) + Math.abs(at.y - y) * 4; });
    return far.indexOf(Math.min(...far));
  };
  const doorAt = ({ at: [x, y, z] }: LinkDoor): Spot => ({ x, y: z, z: -y });
  const isThrough = ({ route: { path }, where }: Beat, room: string) => where.room === room || path.some((node) => graph.room[node] === room);
  /** Whether what a beat was to make so is so by the time that beat `k` needs it; and whether one of them has made something of a kind so for it. */
  const isSo = (by: number, k: number) => by < k && !undone?.has(by);
  const isMade = (kind: PlanLink['kind'], k: number) => beats.some(({ links }, by) => isSo(by, k) && links?.some((link) => link.kind === kind && link.beat === k));
  /** The same of a guard who is seen to, where it is for themselves: by the last who did so. */
  const isSeenTo = (kind: 'water' | 'draught' | 'dinner', k: number) => { const by = beats.reduce((last, beat, at) => (at < k && beat[kind] ? at : last), -1); return by >= 0 && isSo(by, k) && beats[by][kind]!.for === beats[k].who; };
  const token = (one: Token, id: string, at: Spot, state: 'there' | 'set up' | 'used', room?: string): Shown => ({ is: 'token', token: one, id, at, state, ...(room !== undefined && { room }) });
  const doorToken = (door: LinkDoor, state: 'set up' | 'used') => token(door.lock === 'key' ? 'key' : door.lock === 'ram' ? 'wall' : door.lock === 'strongroom' ? 'vault' : 'door', door.lock === 'key' ? `key ${doors.indexOf(door)}` : door.lock === 'strongroom' ? 'vault' : `door ${doors.indexOf(door)}`, doorAt(door), state, door.room);

  /** What is said of one scene. `isOn`: it opens where the one before it ended. */
  function scene(parts: readonly number[], isOn: boolean): Draft[] {
    const end = parts.at(-1)!;
    const [first, last] = [beats[parts[0]], beats[end]];
    const { who } = last;
    const links = parts.flatMap((k) => beats[k].links ?? []);
    const link = (kind: PlanLink['kind']) => links.find((one) => one.kind === kind);
    const from = first.route.path[0];
    const at = spot(last.route.path.at(-1)!);
    const lineTo = (k: number, to: number): Shown[] => [{ is: 'line', who, beat: k, from: 0, to }];
    const joins = joiningOf(plan, i);
    /** Off a sleeper's hook, each time in the heist in other words. */
    const softly = quietly(seed + beats.filter(({ game, friend }, k) => k < end && (game?.name === 'paw' || friend?.by === 'paw')).length);

    if (last.kind === 'out') return [{ beat: end, words: `${setsOff(joins, who, 'gets out')}.`, shown: lineTo(end, last.route.path.length - 1) }];
    // At the family's vault, one after another at the one door.
    if (last.kind === 'lock' || last.kind === 'haul') {
      const does = last.kind === 'lock' ? 'picks the lock' : 'hauls the door open';
      return [{ beat: end, words: `${isOn ? `${doer(who)} ${verb(who, does)}` : setsOff(joins, who, does)}.`, shown: [token('vault', 'vault', at, last.kind === 'haul' ? 'used' : 'there', last.where.room)] }];
    }

    // A key that a link hands on: who takes it from its nail, and whoever has it from another.
    const takes = keys.find(({ hands: [one] }) => one?.who === who && parts.includes(one.beat));
    const goesTo = ({ hands }: LinkKey) => hands[hands.findIndex((one) => one.who === who) + 1];
    const brings = keys.find((key) => { const next = goesTo(key); return key.hands.some((one) => one.who === who) && next !== undefined && next.who !== who && parts.includes(next.beat); });

    /* Who, and to where. For a key it is where that hangs, unless they are there already. */
    const hasIt = takes !== undefined && graph.room[from] === takes.room;
    const room = takes && !hasIt && last.kind === 'key' ? takes.room : last.where.room;
    const place = names.get(room);
    const floor = room === last.where.room ? last.where.floor : place?.floor ?? last.where.floor;
    const up = floor - graph.floor[from];
    const isAlong = up === 0 && !place?.isNotable;
    const isAtVault = beats[end + 1]?.kind === 'lock' || beats[end + 1]?.kind === 'haul';
    const to = isAtVault ? 'to the door of the vault' : toPlace(place, floor);
    const before = beats[parts[0] - 1];
    const opened = doors.find((one) => parts.includes(one.for) && one.by !== one.for && one.lock !== 'key' && one.lock !== 'strongroom' && isSo(one.by, one.for));
    const window = windows.find((one) => parts.includes(one.for) && isSo(one.by, one.for));
    const rope = link('rope');
    const withRope = rope ? `, leaving a rope for ${doneTo(rope.for)}` : '';
    const sets = isOn && !first.comesIn ? `And in ${who === 'fox' ? 'I go' : `goes ${marked(who)}`}`
      : isOn ? `And in comes ${marked(who)}${withRope}, ${andOn(up)} ${to}`
      : first.comesIn ? `${setsOff(joins, who, first.comesIn.name === 'over' ? 'goes over the roofs' : window ? 'comes in at the open window' : 'glides in at a window')}${withRope}`
      : last.kind === 'mend' ? setsOff(joins, who, 'goes up to the star clock')
      : hasIt ? `${setsOff(joins, who, 'takes a key')}, and ${plain(either(moves(up)))} ${to}`
      : parts[0] === 0 && who === 'fox' && plan.starts?.some((one) => one.who === who && one.by === 'by a window') ? `In by the window, ${andOn(up)} ${to}`
      : graph.room[from] === room && up === 0 ? setsOff(joins, who, `stays ${inPlace(place, !place?.isNotable)}`)
      : before?.who === who && before.round === first.round ? `${isLastOfAll(joins) ? joins : 'Then'} ${onAgain(up)} ${to}`
      : setsOff(joins, who, isAlong ? `goes along ${to.slice(3)}` : `${either(moves(up))} ${to}`);
    const lineEnd = room === last.where.room ? last.route.path.length - 1 : nodeIn(last, room);
    const byIt = opened && `by the ${opened.lock === 'ram' ? 'way' : 'door'} that ${hasDone(beats[opened.by].who, 'opened')}`;
    const lines = parts.flatMap((k) => lineTo(k, k === end ? lineEnd : beats[k].route.path.length - 1));
    const page: Shown = { is: 'page', floor, room };
    const air: Shown = { is: 'air', who, to: window?.at ?? spot(from) };
    // Through the air first, seen from over the roofs, and then on through the castle.
    const isFlown = first.comesIn !== undefined && !isOn;
    const said: Draft[] = [{
      beat: end, words: `${sets}${byIt && !first.comesIn ? `, ${byIt}` : ''}.`,
      shown: [{ is: 'pawn', who, at: spot(from) }, ...(isFlown ? [air, { is: 'page', floor: 'roofs' } as const] : [...(isOn && first.comesIn ? [air] : []), ...lines, page]),
        ...(opened && !first.comesIn ? [doorToken(opened, 'used')] : []), ...(window ? [token('window', `window ${window.for}`, window.at, 'used', window.room)] : []), ...(rope ? [token('rope', `rope ${rope.beat}`, rope.at, 'set up')] : []), ...(hasIt ? [token('key', `key ${takes.door}`, takes.at, 'set up', takes.room)] : [])],
    }];

    if (isFlown) said.push({ beat: end, words: `${capital(andOn(up))} ${to}.`, shown: [...lines, page] });
    if (opened && byIt && first.comesIn) said.push({ beat: end, words: `${capital(byIt)}.`, shown: [doorToken(opened, 'used')] });

    /* By which rooms, of those that they will know as they come through them (Ed, 2026-12-29: "It's nice to hear what rooms you're going through before you get to them"). */
    const isToldOf = new Set([room, graph.room[from], window?.room, ...parts.flatMap((k) => [beats[k].game?.room, beats[k].onStairs?.room])]);
    const way = [...new Set(parts.flatMap((k) => beats[k].route.path.slice(0, k === end ? lineEnd + 1 : undefined)).map((node) => graph.room[node]))]
      .flatMap((id) => { const one = isToldOf.has(id) ? undefined : names.get(id); return one && isOnTheWay(one) ? [one] : []; }).filter((one, k, all) => all.findIndex(({ short }) => short === one.short) === k && one.short !== place?.short);
    // The two that there are fewest of, in their order.
    const known = way.filter((one) => way.filter((other) => rare(other) > rare(one) || (rare(other) === rare(one) && way.indexOf(other) > way.indexOf(one))).length < ROOMS);
    if (known.length) said.push({ beat: end, isWay: true, words: `${capital(throughRooms(known))}.`, short: `${capital(throughRooms(known.slice(0, 1)))}.`, shown: known.map(({ room: id, floor: own }) => ({ is: 'room', room: id, floor: own })) });

    /* What is in the way, and what they do about it, in the order that they come to it. */
    const met: (Draft & { readonly node: number })[] = [];
    const meets = (k: number, node: number, words: string, shown: readonly Shown[], short?: string, isPaired?: true) => { met.push({ beat: k, node: k * 1e4 + node, words, shown, isMet: true, ...(short !== undefined && { short }), ...(isPaired && { isPaired }) }); };
    for (const k of parts) {
      const beat = beats[k];
      const { game, onStairs } = beat;
      if (isMade('lift', k)) meets(k, 0, `${She(who, 'rides up in the lift')}${onStairs ? ', past the guard on the stairs' : ''}.`, [token('lift', `lift ${k}`, spot(from), 'used')]);
      else if (onStairs) meets(k, 0, `There’s a guard on the stairs, and ${she(who, 'goes up behind his back')}.`, [token('guard', `guard ${onStairs.room}`, onStairs.watch.guards[0].posts[0], 'there', onStairs.room)], `${She(who, 'slips by a guard')} on the stairs.`);
      const dark = darks.find((one) => one.for === k && isSo(one.by, k));
      if (dark) { const node = nodeIn(beat, dark.room); meets(k, node, `The lamps are out ${inPlace(names.get(dark.room), dark.room === room)}, and nobody sees ${HER[who]} cross.`, [token('dark', `dark ${dark.room}`, spot(beat.route.path[node]), 'used', dark.room)]); }
      for (const door of doors) {
        if (door.for === k && door.lock === 'key') meets(k, nodeNear(beat, doorAt(door)), `With the key, ${she(who, 'opens the locked door')}.`, [doorToken(door, 'used')]);
        if (door.by === k && door.for !== k && (door.lock ?? 'bar') === 'bar' && beat.kind !== 'unbar') meets(k, nodeNear(beat, doorAt(door)), `${She(who, 'unbars a door on the way')}, ${beats[door.for].who === who ? 'for later' : soThat(who, beats[door.for].who, 'come through')}.`, [doorToken(door, 'set up')], `${She(who, 'unbars a door on the way')}, for ${beats[door.for].who === who ? 'later' : doneTo(beats[door.for].who)}.`);
      }
      if (takes && !hasIt && takes.hands[0].beat === k) {
        const keyToken = token('key', `key ${takes.door}`, takes.at, 'set up', takes.room);
        // Fetched from one room and brought to another: that they are to go on with it, or back, is told too, on the page of where they come to.
        if (brings === takes && room === takes.room && last.where.room !== takes.room && k === end) {
          meets(k, nodeNear(beat, takes.at), `${She(who, 'takes a key')} in there.`, [keyToken]);
          const [here, high] = [nodeIn(last, takes.room), last.where.floor - floor];
          const isBack = graph.room[from] === last.where.room;
          meets(k, 9999, `And ${isBack ? `back${high > 0 ? ' up' : high < 0 ? ' down' : ''}` : onAgain(high)} with it, to ${doneTo(goesTo(takes).who)}, for a locked door.`, [{ is: 'line', who, beat: end, from: here, to: last.route.path.length - 1 }, { is: 'page', floor: last.where.floor, room: last.where.room }]);
        } else meets(k, nodeNear(beat, takes.at), brings === takes ? `${She(who, 'brings')} ${doneTo(goesTo(takes).who)} the key from ${takes.room === room ? 'there' : 'the wall'}, for a locked door.` : `${She(who, 'takes a key')} ${inPlace(names.get(takes.room), takes.room === room)}, for ${doneTo(goesTo(takes)?.who ?? who)}.`, [keyToken]);
      }
      if (game) {
        const node = nodeIn(beat, game.room);
        const has = (kind: PlanLink['kind']) => beat.links?.find((one) => one.kind === kind)?.for;
        const isUsed = (kind: 'dinner' | 'water' | 'draught') => game.fed !== undefined && (isMade(kind, k) || isSeenTo(kind, k));
        // What is broken or shifted for another is a way through by then, and lies there as that.
        const through = game.name === 'ram' || game.name === 'push' ? doors.find((door) => door.by === k && door.for !== k) : undefined;
        const all = atGame({ game, beat, who, softly, place: names.get(game.room), isThere: game.room === room, either: (some) => either(some, k), isUsed, forWhom: (kind) => (kind === 'water' || kind === 'draught' ? beat[kind]?.for : has(kind)) });
        for (const [nth, { words, short, isPaired, token: one, state = 'there' }] of all.entries()) {
          meets(k, node + nth / 10, words, through ? [token('wall', `door ${doors.indexOf(through)}`, doorAt(through), 'set up', through.room)] : one ? [token(one, one === 'dinner' || one === 'water' || one === 'draught' ? one : one === 'rope' ? `rope ${k}` : `${one} ${game.room}`, game.watch?.guards[0].posts[0] ?? spot(beat.route.path[node]), state, game.room)] : [], short, isPaired);
        }
      }
    }
    const inOrder = met.sort((a, b) => a.node - b.node).map(({ node: _, ...one }) => one);
    // What hangs over a sleeper is what they are there for: ringed as it comes off its hook.
    const hung = last.item && isPrizes(last.game?.laid as Table | undefined) ? inOrder.map(({ words }) => /hook/.test(words) || /Off it comes/.test(words)).lastIndexOf(true) : -1;
    if (hung >= 0) inOrder[hung] = { ...inOrder[hung], shown: [...inOrder[hung].shown, token('treasure', `thing ${last.item!.kind}`, last.item!.at, 'there', last.where.room), { is: 'ring', at: last.item!.at }] };
    said.push(...inOrder);

    /* What it is for. */
    const add = (words: string, shown: readonly Shown[], short?: string, least?: string) => { said.push({ beat: end, words, shown, ...(short !== undefined && { short }), ...(least !== undefined && { least }) }); };
    if (brings && brings !== takes) add(`${She(who, 'brings')} ${doneTo(goesTo(brings).who)} the key.`, [token('key', `key ${brings.door}`, at, 'set up')]);
    if (last.kind === 'unbar') for (const door of doors) if (door.by === end) add(`${She(who, 'takes the bar off a door')}, ${soThat(who, beats[door.for].who, 'come through')}.`, [doorToken(door, 'set up')]);
    const opens = windows.find((one) => parts.includes(one.by));
    if (opens) add(`${She(who, 'opens a window')}${opensTheNext(plan, end) ? '' : `, ${soThat(who, beats[opens.for].who, 'come in')}`}.`, [token('window', `window ${opens.for}`, opens.at, 'set up', opens.room)]);
    if (last.kind === 'mend') {
      const lift = link('lift');
      add(`${She(who, 'sets it going')}${lift ? `, ${soThat(who, lift.for, 'ride up in the lift')}` : ''}.`, lift ? [token('lift', `lift ${lift.beat}`, lift.at, 'set up')] : []);
      const vault = doors.find((one) => one.lock === 'strongroom' && one.opener === 'clock' && one.by === end);
      if (vault) add('And when it strikes, it opens the vault.', [doorToken(vault, 'set up')]);
    }
    const vault = doors.find((one) => one.for === end && one.lock === 'strongroom' && one.opener !== 'family' && isSo(one.by, end));
    if (vault) add(vault.opener === 'clock' ? 'The clock strikes, and the vault opens.' : 'The river has run off by then, and the vault’s open.', [doorToken(vault, 'used')]);
    const isForSomething = last.item || last.friend || last.dinner || links.length > 0 || takes || brings || ['unlatch', 'mend'].includes(last.kind);
    const pieces = set && set.round === last.round ? set.pieces.filter((one) => !isTaken?.(one.at) && parts.some((k) => isThrough(beats[k], one.room))) : [];
    /** Pieces by the way: after all else, but before the great prize. */
    const byTheWay = () => { if (pieces.length) add(thePieces(set!.kind, pieces.length), pieces.map((one) => token('treasure', `piece ${set!.pieces.indexOf(one)}`, one.at, 'there', one.room)), isForSomething || inOrder.length > 1 ? '' : undefined); };
    if (isPrize(last)) byTheWay();
    if (last.item && !isTaken?.(last.item.at) && !isPrizes(last.game?.laid as Table | undefined)) {
      const { kind, on, at: lies } = last.item;
      const words = either(theThing(who, kind), end);
      const shown: Shown[] = [token('treasure', `thing ${kind}`, lies, 'there', last.where.room), { is: 'ring', at: lies }];
      if (isPrize(last)) add(thePrize(kind), shown);
      else add(`${words}, ${/^There/.test(words) ? 'on' : 'from'} ${on}.`, shown, `${words}.`);
    }
    if (last.dinner) {
      const lever = `${She(who, 'pulls the lever by the spit')}${last.dinner.rides ? ', and goes up with the guard’s dinner' : ', and up goes the guard’s dinner'}`;
      add(`${lever}, ${soThat(who, last.dinner.for, 'slip by behind him')}.`, [token('dinner', 'dinner', link('dinner')?.at ?? at, 'set up', room)], undefined, `${lever}, for ${doneTo(last.dinner.for)}.`);
    }
    if (last.friend) {
      const { who: friend, by, node, roomOf } = last.friend;
      const [asleep, out] = springs(who, friend, by, softly, roomOf);
      add(asleep, [token('asleep', 'gaoler', spot(node), 'there', room)]);
      add(out, [token('friend', `friend ${friend}`, spot(node), 'there', room), { is: 'ring', at: spot(node) }]);
    }
    if (!isPrize(last)) byTheWay();
    // One who only goes there is where the plan wants them next.
    const next = beats.findIndex((beat, k) => k > end && beat.who === who);
    if (!isForSomething && !pieces.length && next >= 0 && graph.room[beats[next].route.path[0]] === last.where.room) add(`And there ${she(who, 'waits')}, till ${who === 'fox' ? 'I’m' : `${SHE[who]}’s`} needed.`, []);
    // Where there is little else to tell, whoever has nodded off by the way.
    const dozer = wordsIn(said) <= LITTLE ? dozers.find((one) => one.round <= (last.round ?? 1) && parts.some((k) => isThrough(beats[k], one.room))) : undefined;
    if (dozer) said.splice(1, 0, { beat: end, words: `There’s a guard asleep ${inPlace(names.get(dozer.room), dozer.room === room)}. Softly, past him.`, shown: [token('asleep', `dozer ${dozer.room}`, dozer.at, 'there', dozer.room)] });
    return fitted(said);
  }

  // By the seed and the beat, so that no two on end speak of the crew alike.
  const told = scenes.map((parts, nth) => ({ parts, all: scene(parts, nth > 0) }));
  const isLater = ({ parts, all }: (typeof told)[number], { beat, isMet }: Draft) => isMet === true && parts.length > 1 && beat !== parts[0] && wordsIn(all) > AT_ONCE;
  const spoken = ({ words, beat, shown }: Draft): TellingPhrase => ({ words: spokenOf(words, seed + i), beat, shown });
  // Where one opens the next, both may go by the same bridge: once is enough.
  const phrases = told.flatMap((one) => one.all.filter((draft) => !isLater(one, draft))).filter(({ words, isWay }, nth, all) => !isWay || all.findIndex((other) => other.words === words) === nth).map(spoken);
  const later = told.flatMap((one) => one.all.filter((draft) => isLater(one, draft)).map(spoken));
  return { beats: scenes.flat(), who: beats[i].who, phrases, later, words: phrases.map(({ words }) => words).join(' ') };
}

/** The joining word: true to the plan's own hours, and to what is last of all. */
export function joiningOf(plan: Pick<Plan, 'beats'> & Partial<Pick<Plan, 'windows'>> & Pick<Plan, 'seed'>, i: number): Joining {
  if (isPrize(plan.beats[scenesFrom(plan, i).at(-1)!.at(-1)!])) return LAST_OF_ALL[plan.seed % LAST_OF_ALL.length];
  if (i === 0) return 'First,';
  if (isMeanwhile(plan, i)) return 'Meanwhile,';
  return i % 2 ? 'Then' : 'Next,';
}
