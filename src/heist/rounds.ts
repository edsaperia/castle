// The heist in rounds (Ed, 2026-12-27, issue #94): "Encounters get faster and harder. Leave early with smaller loot or
// keep going for bigger loot but more risk." After each round but the last, the offer, to the crew as a whole: leave now
// with what is held, or go deeper for what is further in. Leaving is a last short round, each of the crew walking out by
// their own way, with quick cuts between them; blown, the same, as a scramble. What is carried out is what counts. Plain
// data: play.ts plays it.
import type { NavGraph } from '../guards/navigation';
import type { ThingKind } from '../play/carry';
import type { CrewName } from './ask';
import { our, ourFirst, WHOSE, wonWords } from './crewNames';
import { thingName } from './beats/pickUp';
import { everySide, linesAlong, type Guide } from './guide';
import { prizeAmong } from './loot';
import { HEIST } from './measures';
import { routeTo } from './route';
import { WHY_NOT } from './scenes/wentWrong';
import { crewAfter, type Beat, type Plan, type WayOut } from './plan';


/** The round a beat is in; a plan with no rounds is all one. */
export const roundOf = (beat: Beat): number => beat.round ?? 1;

/** Whether beat `i` is the last of its round, with another round after it: where the offer is made. */
export function isRoundEnd(plan: Plan, i: number): boolean {
  const [beat, next] = [plan.beats[i], plan.beats[i + 1]];
  return beat !== undefined && next !== undefined && beat.kind !== 'out' && next.kind !== 'out' && roundOf(next) > roundOf(beat);
}

/** "the goblet and the candlestick", "the book"; several of a kind (a set's pieces) counted: "the book and four gold candlesticks". */
export function listed(things: readonly ThingKind[]): string {
  const kinds = [...new Set(things)];
  const many = ['', '', 'two', 'three', 'four', 'five', 'six'];
  const named = kinds.map((kind) => {
    const count = things.filter((one) => one === kind).length;
    return count > 1 ? `${many[count] ?? count} ${thingName(kind)}s` : `the ${thingName(kind)}`;
  });
  return named.length <= 1 ? named.join('') : `${named.slice(0, -1).join(', ')} and ${named.at(-1)}`;
}

/** The things still to be had after beat `i`, in the rounds further in. */
export const furtherIn = (plan: Plan, i: number): ThingKind[] => [
  ...plan.beats.slice(i + 1).filter(({ kind }) => kind !== 'out').flatMap(({ item }) => (item ? [item.kind] : [])),
  // And a set's pieces, where its round is still to come.
  ...(plan.set && plan.beats.slice(i + 1).some((beat) => beat.kind !== 'out' && roundOf(beat) === plan.set!.round) ? plan.set.pieces.map(() => plan.set!.kind) : []),
];

/** The beat that goes into the castle's vault, where it is in the round after beat `i`: then the offer is to try that. */
export function vaultNext({ beats, doors }: Pick<Plan, 'beats' | 'doors'>, i: number): Beat | undefined {
  const goesIn = beats[doors?.find(({ lock }) => lock === 'strongroom')?.for ?? -1];
  return goesIn && beats[i + 1] && goesIn.kind !== 'out' && roundOf(goesIn) === roundOf(beats[i + 1]) ? goesIn : undefined;
}
/** The two ways that going on is called: on its button, on the plan, and over the way there. */
export const DEEPER = 'Go deeper';
export const TO_THE_VAULT = 'Try the vault';

/** The things the next round asks for. */
export function nextRoundThings(plan: Plan, i: number): ThingKind[] {
  const round = roundOf(plan.beats[i + 1]);
  const set = plan.set?.round === round ? plan.set.pieces.map(() => plan.set!.kind) : [];
  return [...plan.beats.slice(i + 1).filter((beat) => roundOf(beat) === round && beat.kind !== 'out').flatMap(({ item }) => (item ? [item.kind] : [])), ...set];
}

/**
 * The offer, in words (Ed: "The voice says what is held, what is next and how much time is in hand"): "We leave now with the
 * goblet, or we go deeper for the book and the chess king. 40 seconds, and more with each scene." Where the next round is the vault's, that is what it
 * is for, with `vault` what lies in it: "or we try the vault for the sun and planets."
 */
export function offerWords(held: readonly ThingKind[], next: readonly ThingKind[], inHand: number, friend?: CrewName, vault?: readonly ThingKind[]): string {
  const leave = `We leave now with ${friend ? `${our(friend)}${held.length ? ', and ' : ''}` : held.length ? '' : 'nothing'}${listed(held)}`;
  const deeper = vault ? `, or we try the vault${vault.length ? ` for ${listed(vault)}` : ''}` : next.length ? `, or we go deeper for ${listed(next)}` : ', or we go deeper';
  return `${leave}${deeper}. ${inHandWords(inHand)}, ${MORE_TIME}.`;
}

/**
 * What of the clock goes on with them, "1½ minutes": to the half minute under five, and "40 seconds" under one. Never more
 * than there is. It is not all that they will have, nor what the clock showed (`hardness.ts`, `kept`): so *in hand* and
 * *left on the clock* are not said. Three strangers of three took the second for all the time there would be.
 */
export function inHandWords(inHand: number): string {
  const seconds = Math.max(0, Math.floor(inHand));
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const halves = seconds < 300 ? Math.floor(seconds / 30) : Math.floor(seconds / 60) * 2;
  return `${Math.floor(halves / 2)}${halves % 2 ? '½' : ''} minute${halves === 2 ? '' : 's'}`;
}
/** And this goes with it, for each scene has its own time besides. */
export const MORE_TIME = 'and more with each scene';

const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
/** So many pieces of a set, and of how many: "one of six amber necklaces", "all six amber necklaces". Two strangers in two made nothing of *One of four* (#506). */
export const piecesOf = (had: number, { kind, all }: { readonly kind: ThingKind; readonly all: number }): string =>
  `${had === all ? 'all' : `${NUMBERS[had] ?? had} of`} ${NUMBERS[all] ?? all} ${thingName(kind)}s`;

/**
 * For the offer on the screen, so that a stranger knows it at a glance (#94): what is ours by leaving, "We keep our mouse, the
 * silver fish and one of six amber necklaces". The three sentences are the ones that three strangers of three put first.
 */
export function offerHeld(held: readonly ThingKind[], friend?: CrewName, set?: { readonly kind: ThingKind; readonly all: number }): string {
  const pieces = held.filter((kind) => kind === set?.kind).length;
  const own = [...(friend ? [our(friend)] : []), ...[...new Set(held)].map((kind) => (set && kind === set.kind ? piecesOf(pieces, set) : listed(held.filter((one) => one === kind))))];
  return own.length ? `We keep ${own.length === 1 ? own[0] : `${own.slice(0, -1).join(', ')} and ${own.at(-1)}`}` : 'We have nothing yet';
}

/** What there is further in, "There’s still the music box". */
export const offerNext = (next: readonly ThingKind[]): string => (next.length ? `There’s still ${listed(next)}` : 'There’s more further in');

/** And what going on puts at stake: a plan that is blown brings nothing home, not even what was held (`verdict.ts`). */
export const OFFER_RISK = 'If time runs out, we lose everything';

/** Where the player is on one of an offer's two ways, by its guide, and whether they are at the very end of it. */
export interface OnWay { readonly at: number; readonly segments: readonly unknown[]; readonly still: number; readonly isAtEnd: boolean; /** Out of the castle altogether, by whatever door. */ readonly isOutside?: boolean }
/** Standing so long at the end of one of the two ways, in seconds, is taking it. */
const SETTLED = 0.5;

/**
 * Which of an offer's two ways is taken, if either is yet: by the first room that is on one of them and not the other. Where
 * all of one is the beginning of the other there is no such room. Then it is by stopping at its end, for whoever is on the
 * other way only passes it: the way deeper can go by the very window that is the way out. And whoever stands on the grass has left.
 */
export function offerTaken(out: OnWay, deeper: OnWay): 'out' | 'deeper' | undefined {
  const isSettled = ({ at, segments, isAtEnd, still }: OnWay) => at === segments.length - 1 && isAtEnd && still >= SETTLED;
  if (out.isOutside || (out.at > 0 && deeper.at === 0) || isSettled(out)) return 'out';
  if ((deeper.at > 0 && out.at === 0) || (deeper.at > 0 && isSettled(deeper))) return 'deeper';
  return undefined;
}

/** How a way out is told: by what it is, or for one who goes out as they came in, by that. Only Dog comes in by the passage under the wall. */
export const outByWords = ({ by, who }: Pick<WayOut, 'by' | 'who'>): string =>
  by === 'gate' ? 'by the gate' : by === 'over the wall' ? 'over the wall' : by === 'underneath' && who !== 'dachshund' ? 'under the wall' : 'the way we came';

/** Of the room that the way out is in, where `side` is how it lies from the player: "the gate is on the left, and there we’re away". */
export function outAct(outBy: string, side: string, isAtEnd: boolean): string {
  const what = { 'by the gate': 'the gate is', 'over the wall': 'our way over the wall is', 'under the wall': 'the passage under the wall is' }[outBy] ?? 'the way we came is';
  return isAtEnd ? 'and here we’re away' : `${what} ${side}, and there we’re away`;
}

/** Each of those there is, for whoever records them. */
export const everyOutAct = (): string[] => ['by the gate', 'over the wall', 'under the wall', 'the way we came'].flatMap((outBy) => everySide().flatMap((side) => [true, false].map((isAtEnd) => outAct(outBy, side, isAtEnd))));

/**
 * The way to each, from the guide's two lines. When both begin through the same door, that door is said once: "Just here on
 * the left: the door, into a room. Then: out by the gate; or deeper, to the chapel."
 */
export function offerWay(out: { words: string; segments: readonly { room: string }[]; at: number } | undefined, deeper: typeof out, outBy: string, deeperTo: string): string[] {
  if (!out || !deeper) return [];
  const [outNext, deeperNext] = [out.segments[out.at + 1]?.room, deeper.segments[deeper.at + 1]?.room];
  if (outNext !== undefined && outNext === deeperNext) {
    const first = deeper.words.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? deeper.words;
    return [`${first} Then: out ${outBy}; or deeper, to ${deeperTo}.`];
  }
  return [`Out ${outBy}: ${out.words}`, `Deeper, to ${deeperTo}: ${deeper.words}`];
}

/**
 * The beats of leaving after `round`: each of the crew walking out by their own way, the one played now first, then the
 * rest in the plan's order. Each by their way out after the round, from where they stand (`from`, places of the graph) or
 * else from where the round leaves them; one who stands at it already is out with no beat. The walk, and a little to find it, is the target: getting out is not to be lingered over.
 */
export function leavingBeats(plan: Plan, round: number, first: CrewName | undefined, guide: Guide, hour: number, from?: ReadonlyMap<CrewName, number>): Beat[] {
  const order = [...new Set([...(first ? [first] : []), ...plan.crew])];
  return order.flatMap((who) => {
    const given = (plan.waysOut ?? []).filter((one) => one.who === who && one.round <= round).at(-1);
    if (!given) return [];
    const end = given.route.path.at(-1)!;
    // Each goes from where they stand, which an offer taken or a plan blown may have left off the way given: blown part
    // way through a round, some have not yet gone where the round would have taken them.
    const at = from?.get(who);
    const again = at !== undefined ? routeTo(guide.graph, at, [end]) : undefined;
    const way = again ? { ...given, route: again } : given;
    // One who is at their way out already, never having left it, is simply gone: no cut to them for nothing.
    if (way.route.length < 1) return [];
    const room = guide.graph.room[end] || roomBefore(guide.graph, way.route.path);
    if (!room) return [];
    const by = way.by === 'gate' ? 'the gate' : way.by === 'over the wall' ? 'the wall' : outByWords(way) === 'under the wall' ? 'the passage under the wall' : 'the way they came';
    const words = `Out by ${by}.`;
    const stages = linesAlong(guide, way.route, `out by ${by}`).map(({ room: own, words: line }) => ({ room: own, words: line }));
    const beat: Beat = {
      kind: 'out', who, where: { room, floor: guide.graph.floor[end] }, hour, route: way.route, target: Math.round(way.route.length / HEIST.pace + HEIST.allowance.out),
      needs: [], leaves: [], slower: {}, words, stages, named: { rooms: [], landmark: '' }, round: round + 1,
    };
    return [beat];
  });
}

/** The last room a way passes through, for one that ends in a doorway. */
function roomBefore(graph: NavGraph, path: readonly number[]): string | undefined {
  for (let k = path.length - 1; k >= 0; k--) if (graph.room[path[k]]) return graph.room[path[k]];
  return undefined;
}

/** Of the great prize, once it is out with them. */
export const won = (out: readonly ThingKind[]): string => wonWords(thingName(prizeAmong(out) ?? 'Crown'));

/** The end in a few words, for the head of home, where what was carried out is listed: "Out after round 1 of 3." */
export function endingHeadline(out: readonly ThingKind[], isBlown: boolean, roundsDone: number, rounds: number, friend?: CrewName): string {
  if (isBlown) return WHY_NOT;
  if (friend && roundsDone < rounds) return `Out after round ${roundsDone} of ${rounds}, with ${our(friend)}.`;
  if (roundsDone >= rounds) return won(out);
  return out.length ? `Out after round ${roundsDone} of ${rounds}.` : `Out after round ${roundsDone} of ${rounds}, with nothing.`;
}

/** What was got away with, and what was left: for the end of a heist. */
export function endingWords(out: readonly ThingKind[], left: readonly ThingKind[], isBlown: boolean, roundsDone: number, rounds: number, friend?: CrewName): string {
  if (isBlown) return WHY_NOT;
  const things = listed(out);
  const away = `away with ${friend ? `${our(friend)}${things && `, and ${things}`}` : things || 'nothing'}`;
  const how = roundsDone >= rounds ? `${won(out)} ${away[0].toUpperCase()}${away.slice(1)}` : `Out after round ${roundsDone} of ${rounds}, ${away}`;
  const behind = left.length ? ` Left further in: ${listed(left)}.` : '';
  return `${how}.${behind}`;
}

/**
 * What each of the crew did, for home: a line each, in the plan's order. `done` is how many of the plan's beats were done;
 * `taken`, the things that were picked up; `blownOn`, the beat the plan was blown on, if it was. "Old fox took the silver dog bowl, and got out by the gate."
 */
export function crewDeeds(plan: Plan, done: number, taken: readonly ThingKind[], blownOn?: number): string[] {
  /** Where whoever was locked up was: the dungeon, or a room of their own. */
  const roomOf = plan.beats.find(({ friend }) => friend)?.friend?.roomOf;
  const jailOf = (who: CrewName) => (roomOf === undefined ? 'the dungeon' : `${roomOf === who ? WHOSE[who] : `${our(roomOf)}’s`} room`);
  const locked = plan.friend && !crewAfter(plan, done, blownOn).includes(plan.friend) ? [`${ourFirst(plan.friend)} is still in ${jailOf(plan.friend)}.`] : [];
  return [...crewAfter(plan, done, blownOn).map((who) => {
    // The beat a plan was blown on was not done, however long it went on.
    const own = plan.beats.slice(0, done).filter((beat, i) => beat.who === who && i !== blownOn);
    const took = own.flatMap(({ kind, item }) => (kind !== 'out' && item && taken.includes(item.kind) ? [item.kind] : []));
    const sprung = own.flatMap(({ friend }) => (friend ? [friend.who] : []));
    const walks = own.some(({ kind, item }) => kind !== 'out' && kind !== 'spring' && !(item && taken.includes(item.kind)));
    const out = own.find(({ kind }) => kind === 'out');
    const deeds = [
      ...(who === plan.friend ? [`came out of ${jailOf(who)}`] : []),
      ...sprung.map((friend) => `let ${our(friend)} out of ${jailOf(friend)}`),
      ...(took.length ? [`took ${listed(took)}`] : []),
      // Said only of one who did nothing else: nobody who has just played it wonders about the rest.
      ...(walks && !took.length && !sprung.length ? ['went on ahead'] : []),
      ...(out ? [`got ${out.words[0].toLowerCase()}${out.words.slice(1, -1)}`] : []),
    ];
    if (!deeds.length) return `${ourFirst(who)} never had to stir.`;
    const said = deeds.length === 1 ? deeds[0] : `${deeds.slice(0, -1).join(', ')}, and ${deeds.at(-1)}`;
    return `${ourFirst(who)} ${said}.`;
  }), ...locked];
}

/** Who lets the plan's friend out. */
export const springerOf = ({ beats, friend: own }: Pick<Plan, 'beats' | 'friend'>): CrewName | undefined => beats.find(({ friend }) => friend && friend.who === own)?.who;

/** Which end a heist came to: the great prize taken, left early at an offer, or blown and scrambled out of. */
export type EndKind = 'prize' | 'left early' | 'blown';

/** How one of the crew got out, for the escapes (src/heist/scenes/): by which way, from which room, with what. */
export interface Escape {
  readonly who: CrewName;
  /** Their way out: the gate, or the way they came in. */
  readonly by: WayOut['by'];
  /** The room they got out from: where their way out ends, or where they stood if they never left it. */
  readonly room: string;
  /** The things they themselves picked up and carried out. */
  readonly carrying: readonly ThingKind[];
}

export interface HeistEnd { readonly kind: EndKind; readonly escapes: readonly Escape[] }

/**
 * The end, as data: which end it was, and each of the crew's escape. `done` is how many beats were done, `taken` what was
 * picked up, `round` the last round played (the plan's last, for the great prize), `blownOn` the beat it was blown on.
 */
export function endOf(plan: Plan, done: number, taken: readonly ThingKind[], kind: EndKind, round: number, blownOn?: number): HeistEnd {
  const escapes = crewAfter(plan, done, blownOn).flatMap((who): Escape[] => {
    // Whoever was sprung has no way of their own that they came in by: they go with the one who let them out.
    const way = (plan.waysOut ?? []).filter((one) => one.who === (who === plan.friend ? springerOf(plan) : who) && one.round <= round).at(-1);
    if (!way) return [];
    const own = plan.beats.slice(0, done).filter((beat, i) => beat.who === who && i !== blownOn);
    const out = own.find((beat) => beat.kind === 'out');
    const last = out ?? own.at(-1);
    const room = last?.where.room ?? plan.starts?.find((start) => start.who === who)?.where.room ?? way.route.through[0] ?? '';
    const carrying = own.flatMap(({ kind: beatKind, item }) => (beatKind !== 'out' && item && taken.includes(item.kind) ? [item.kind] : []));
    return [{ who, by: way.by, room, carrying }];
  });
  return { kind, escapes };
}
