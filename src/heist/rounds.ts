// The heist in rounds (Ed, 2026-12-27, issue #94): "Encounters get faster and harder. Leave early with smaller loot or
// keep going for bigger loot but more risk." After each round but the last, the offer, to the crew as a whole: leave now
// with what is held, or go deeper for what is further in. Leaving is a last short round, each of the crew walking out by
// their own way, with quick cuts between them; blown, the same, as a scramble. What is carried out is what counts. Plain
// data: play.ts plays it.
import type { NavGraph } from '../guards/navigation';
import type { ThingKind } from '../play/carry';
import type { CrewName } from './ask';
import { thingName } from './beats/pickUp';
import { linesAlong, type Guide } from './guide';
import { LOOT } from './loot';
import { HEIST } from './measures';
import { routeTo } from './route';
import type { Beat, Plan } from './plan';


/** The round a beat is in; a plan with no rounds is all one. */
export const roundOf = (beat: Beat): number => beat.round ?? 1;

/** Whether beat `i` is the last of its round, with another round after it: where the offer is made. */
export function isRoundEnd(plan: Plan, i: number): boolean {
  const [beat, next] = [plan.beats[i], plan.beats[i + 1]];
  return beat !== undefined && next !== undefined && beat.kind !== 'out' && next.kind !== 'out' && roundOf(next) > roundOf(beat);
}

/** What a list of things is worth. */
export const worth = (things: readonly ThingKind[]): number => things.reduce((sum, kind) => sum + (LOOT[kind]?.worth ?? 0), 0);

/** "the goblet and the candlestick", "the book". */
export function listed(things: readonly ThingKind[]): string {
  const named = things.map((kind) => `the ${thingName(kind)}`);
  return named.length <= 1 ? named.join('') : `${named.slice(0, -1).join(', ')} and ${named.at(-1)}`;
}

/** The things still to be had after beat `i`, in the rounds further in. */
export const furtherIn = (plan: Plan, i: number): ThingKind[] => plan.beats.slice(i + 1).filter(({ kind }) => kind !== 'out').flatMap(({ item }) => (item ? [item.kind] : []));

/** The things the next round asks for. */
export function nextRoundThings(plan: Plan, i: number): ThingKind[] {
  const round = roundOf(plan.beats[i + 1]);
  return plan.beats.slice(i + 1).filter((beat) => roundOf(beat) === round && beat.kind !== 'out').flatMap(({ item }) => (item ? [item.kind] : []));
}

/**
 * The offer, in words (Ed: "The voice says what is held, what is next and how much time is in hand"): "Leave now with the
 * goblet, worth 10, or go deeper for the book and the chess king, worth 45 more. 40 s in hand."
 */
export function offerWords(held: readonly ThingKind[], next: readonly ThingKind[], inHand: number): string {
  const leave = held.length ? `Leave now with ${listed(held)}, worth ${worth(held)}` : 'Leave now with nothing';
  const deeper = next.length ? `, or go deeper for ${listed(next)}, worth ${worth(next)} more` : ', or go deeper';
  const time = inHand >= 0 ? `${Math.round(inHand)} s in hand` : `${Math.round(-inHand)} s behind`;
  return `${leave}${deeper}. ${time[0].toUpperCase()}${time.slice(1)}.`;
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
    const by = way.by === 'gate' ? 'the gate' : way.by === 'over the wall' ? 'the wall' : 'the way they came';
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

/** What was got away with, and what was left: for the end of a heist. */
export function endingWords(out: readonly ThingKind[], left: readonly ThingKind[], isBlown: boolean, roundsDone: number, rounds: number): string {
  const away = out.length ? `away with ${listed(out)}, worth ${worth(out)}` : 'away with nothing';
  const how = isBlown ? `Blown in round ${roundsDone}, but ${away}` : roundsDone >= rounds ? `Every round done: ${away}` : `Out after round ${roundsDone} of ${rounds}, ${away}`;
  const behind = left.length ? ` Left further in: ${listed(left)}.` : '';
  return `${how}.${behind}`;
}
