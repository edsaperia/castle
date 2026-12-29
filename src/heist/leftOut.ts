// A scene that came to nothing (docs/HEIST.md, *Short walks*): a walk to a room with nothing to take, nobody to spring, no
// link, and no place for a minigame, which is known only once they have all been placed. It is left out of the plan, and
// whoever's it was goes straight on to where their next scene is, by its minigame. Plain data.
import { begunFrom, isGathered } from './goingOn';
import { linesAlong, type Guide } from './guide';
import { kindOf } from './beats';
import { LINK_KINDS } from './links';
import { HEIST } from './measures';
import { endsWith, type Beat, type Plan } from './plan';
import { relinked, renumbered } from './renumber';
import { routeTo } from './route';
import { isEmptyScene } from './sets';
import { wordsFor } from './words';

/** Whether beat `i` can go: one with nothing in it that nothing else tells of, not the first of the heist or of a round, but for the first half of a walk. */
function canGo(plan: Plan, i: number): boolean {
  const { beats } = plan;
  const beat = beats[i];
  if (i === beats.length - 1 || !isEmptyScene(beat) || beat.game || beat.water || beat.needs.length || beat.leaves.length) return false;
  // The first half of a walk in two is one walk again with the second, wherever it is in its round.
  const isHalf = beat.isHalfway && endsWith(plan, i) !== i;
  // A round keeps its first scene, which goes on from where the last one ended, and so one at least.
  if (!isHalf && (i === 0 || beat.isHalfway || isGathered(plan, i))) return false;
  // Nor the only one of whoever has been let out, who would be let out for nothing.
  if (beats.some(({ friend }, k) => k < i && friend?.who === beat.who) && beats.filter(({ who, kind }) => who === beat.who && kind !== 'out').length === 1) return false;
  if (plan.set?.pieces.some(({ room }) => room === beat.where.room)) return false;
  // The first half of a walk ends in the second, which has to be there.
  if (beats.some((one, k) => k < i && one.isHalfway && !isHalf && one.who === beat.who && !beats.slice(k + 1, i).some(({ who }) => who === beat.who))) return false;
  const isTold = [...(plan.doors ?? []), ...(plan.windows ?? []), ...(plan.darks ?? []), ...(plan.rope ? [plan.rope] : [])].some((one) => one.by === i || one.for === i)
    || plan.keys?.some(({ hands }) => hands.some((one) => one.beat === i)) || plan.places?.some(({ by, overlooked }) => overlooked?.beat === i || by.some((one) => one.beat === i)) || beats.some(({ links }) => links?.some((one) => one.beat === i));
  return !isTold;
}

/** A beat that now has another way than it was told with, and what is said of it said of that way. */
export function toldAnew(guide: Guide, was: Beat, beat: Beat): Beat {
  const { graph, names } = guide;
  const place = names.get(beat.where.room);
  if (!place) return beat;
  const act = kindOf(beat.kind).act(place, beat.item, beat.friend);
  // The way in one sentence, said anew for the way it is now, with what follows it; or, for a link's own scene, as it was.
  const [before, now] = [was.route, beat.route].map((route) => wordsFor(graph, route, place, act, names));
  const isOwn = beat.words.startsWith(before.words);
  return {
    ...beat, words: isOwn ? now.words + beat.words.slice(before.words.length) : beat.words, named: { ...beat.named, rooms: isOwn ? now.named : beat.route.through },
    stages: linesAlong(guide, beat.route, act).map(({ room, words }) => ({ room, words })),
  };
}

function without(plan: Plan, i: number, guide: Guide): Plan {
  const { graph } = guide;
  const gone = plan.beats[i];
  const [from, end] = [gone.route.path[0], gone.route.path.at(-1)!];
  const moved = (k: number) => (k > i ? k - 1 : k);
  const beats = plan.beats.filter((_, k) => k !== i).map((beat): Beat => (beat.links ? { ...beat, links: relinked(beat.links, moved) } : beat));
  const next = beats.findIndex(({ who }, k) => k >= i && who === gone.who);
  // Whoever comes next goes on from where the last one is, in a new round and where they keep together: that is the one before now.
  const after = i > 0 ? beats.findIndex(({ kind }, k) => k >= i && !LINK_KINDS.has(kind)) : -1;
  const follows: (readonly [number, number])[] = after >= 0 && after !== next ? [[after, (isGathered({ beats }, after) ? beats[after - 1] : beats.slice(0, i).reverse().find(({ kind }) => !LINK_KINDS.has(kind)) ?? beats[i - 1]).route.path.at(-1)!]] : [];
  const begin = (k: number, start: number) => { beats[k] = toldAnew(guide, beats[k], begunFrom(graph, beats[k], start)); };
  for (const [k, start] of [[next, from] as const, ...follows]) if (k >= 0 && beats[k].route.path[0] === end) begin(k, start);
  // Who begins a later scene further on does so where somebody has walked: if nobody has now, they begin where they are.
  const isWalked = (by: readonly Beat[], start: number) => by.some(({ route }) => route.path.includes(start));
  for (let k = i; k < beats.length; k++) {
    const { who, route: { path: [start] } } = beats[k];
    if (isWalked(beats.slice(0, k), start) || !isWalked(plan.beats.slice(0, k + 1), start)) continue;
    const own = beats.slice(0, k).reverse().find((beat) => beat.who === who)?.route.path.at(-1) ?? plan.starts?.find((one) => one.who === who)?.node;
    if (own !== undefined && own !== start) begin(k, own);
  }
  // Where whoever's it was is without it: that scene may have begun further on (goingOn.ts `beginsWhereNew`).
  const stands = plan.beats.slice(0, i).reverse().find(({ who }) => who === gone.who)?.route.path.at(-1) ?? plan.starts?.find(({ who }) => who === gone.who)?.node ?? from;
  const waysOut = plan.waysOut?.map((way) => {
    if (way.who !== gone.who || way.route.path[0] !== end) return way;
    const route = routeTo(graph, stands, [way.route.path.at(-1)!]);
    return route ? { ...way, route, target: Math.round(route.length / HEIST.pace) } : way;
  });
  return { ...plan, beats, ...renumbered(plan, moved), ...(waysOut && { waysOut }) };
}

/** How many minigames are in rooms that their scenes' ways don't come to: whoever goes on from elsewhere may go a shorter way (goingOn.ts), and one of those would never begin. */
const missed = ({ beats }: Plan, { graph }: Guide): number => beats.filter(({ game, route }) => game && !route.path.some((id) => graph.room[id] === game.room)).length;

/** The plan without them, but for one that somebody would miss their minigame without. The same plan, if it has none. */
export function withoutEmpty(plan: Plan, guide: Guide): Plan {
  for (let i = plan.beats.length - 1; i >= 0; i--) {
    if (!canGo(plan, i)) continue;
    const left = without(plan, i, guide);
    if (missed(left, guide) <= missed(plan, guide)) plan = left;
  }
  return plan;
}
