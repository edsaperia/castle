// A scene that came to nothing (docs/HEIST.md, *Short walks*): a walk to a room with nothing to take, nobody to spring, no
// link, and no place for a minigame, which is known only once they have all been placed. It is left out of the plan, and
// whoever's it was goes straight on to where their next scene is, by its minigame. Plain data.
import { begunFrom, isGathered } from './goingOn';
import { linesAlong, type Guide } from './guide';
import { kindOf } from './beats';
import { HEIST } from './measures';
import type { Beat, Plan } from './plan';
import { relinked, renumbered } from './renumber';
import { routeTo } from './route';
import { isEmptyScene } from './sets';

/** Whether beat `i` can go: one with nothing in it that nothing else tells of, neither the first of the heist or of a round nor the last of one, and that nobody else goes on from. */
function canGo(plan: Plan, i: number): boolean {
  const { beats } = plan;
  const beat = beats[i];
  if (i === 0 || i === beats.length - 1 || !isEmptyScene(beat) || beat.isHalfway || beat.game || beat.water || beat.needs.length || beat.leaves.length) return false;
  if (isGathered(plan, i) || beats[i + 1].round !== beat.round || plan.set?.pieces.some(({ room }) => room === beat.where.room)) return false;
  // The first half of a walk ends in the second, which has to be there.
  if (beats.some((one, k) => k < i && one.isHalfway && one.who === beat.who && !beats.slice(k + 1, i).some(({ who }) => who === beat.who))) return false;
  const isTold = [...(plan.doors ?? []), ...(plan.windows ?? []), ...(plan.darks ?? []), ...(plan.rope ? [plan.rope] : [])].some((one) => one.by === i || one.for === i)
    || plan.keys?.some(({ hands }) => hands.some((one) => one.beat === i)) || plan.places?.some(({ by, overlooked }) => overlooked?.beat === i || by.some((one) => one.beat === i)) || beats.some(({ links }) => links?.some((one) => one.beat === i));
  const end = beat.route.path.at(-1);
  const next = beats.findIndex(({ who }, k) => k > i && who === beat.who);
  return !isTold && !beats.some(({ route }, k) => k > i && k !== next && route.path[0] === end);
}

function without(plan: Plan, i: number, guide: Guide): Plan {
  const { graph, names } = guide;
  const gone = plan.beats[i];
  const [from, end] = [gone.route.path[0], gone.route.path.at(-1)!];
  const moved = (k: number) => (k > i ? k - 1 : k);
  const beats = plan.beats.filter((_, k) => k !== i).map((beat): Beat => (beat.links ? { ...beat, links: relinked(beat.links, moved) } : beat));
  const next = beats.findIndex(({ who }, k) => k >= i && who === gone.who);
  if (next >= 0 && beats[next].route.path[0] === end) {
    const beat = begunFrom(graph, beats[next], from);
    const place = names.get(beat.where.room);
    beats[next] = place ? { ...beat, stages: linesAlong(guide, beat.route, kindOf(beat.kind).act(place, beat.item, beat.friend)).map(({ room, words }) => ({ room, words })) } : beat;
  }
  const waysOut = plan.waysOut?.map((way) => {
    if (way.who !== gone.who || way.route.path[0] !== end) return way;
    const route = routeTo(graph, from, [way.route.path.at(-1)!]);
    return route ? { ...way, route, target: Math.round(route.length / HEIST.pace) } : way;
  });
  return { ...plan, beats, ...renumbered(plan, moved), ...(waysOut && { waysOut }) };
}

/** The plan without them. The same plan, if it has none. */
export function withoutEmpty(plan: Plan, guide: Guide): Plan {
  for (let i = plan.beats.length - 1; i > 0; i--) if (i < plan.beats.length && canGo(plan, i)) plan = without(plan, i, guide);
  return plan;
}
