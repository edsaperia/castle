// A beat's whole way in one sentence, for the timeline page: the place, by name, what is on the way there, and how to
// know it on arrival. Everything named is on the route, or in the room. As the player goes they are told it room by room
// instead, with left and right (guide.ts). Never an arrow, a marker, a distance or a map (Ed, 2026-12-27); left and right
// were once kept out too, but that was our reading of his dislike of maps and markers, not his ruling.
import type { Passage } from '../floorplan/floorPlan';
import type { NavGraph } from '../guards/navigation';
import { HEIST } from './measures';
import type { PlanRoute } from './plan';
import { called, type NamedRoom } from './places';
import { wayThrough } from './route';
import { GONE_ALONG } from './ways';

/** One thing on the way, and how the way goes by it. */
interface OnTheWay { room: string; words: string; weight: number }

const STAIRS: ReadonlySet<NamedRoom['kind']> = new Set(['stairTower', 'straightStair', 'stairwell']);

/** What the way passes that is worth saying, in order, at most `HEIST.mostOnTheWay` of them. */
export function onTheWay(graph: NavGraph, route: PlanRoute, names: ReadonlyMap<string, NamedRoom>, passages: readonly Pick<Passage, 'id' | 'kind' | 'called'>[] = []): OnTheWay[] {
  const said: OnTheWay[] = [];
  /** The passages of the way, each with the room it comes out in: said before that room. */
  const taken = (route.stretches ?? []).flatMap(({ passage, to }) => { const own = passages.find(({ id }) => id === passage); return own ? [{ own, room: graph.room[route.path[to]] }] : []; });
  const sayPassages = (room: string) => { for (const { own } of taken.filter((one) => one.room === room)) said.push({ room: '', words: `${GONE_ALONG[own.kind]} ${own.called}`, weight: 4 }); };
  for (const room of route.through) {
    sayPassages(room);
    const place = names.get(room);
    if (!place?.isNotable) continue;
    if (STAIRS.has(place.kind)) {
      const way = wayThrough(graph, route, room);
      if (way === 'level') continue;
      // Two stairs one after the other, the same way, are one climb.
      const before = said.at(-1);
      if (before && before.weight === 3 && before.words.split(' ')[0] === way) {
        before.words = `${way} the stairs`;
        continue;
      }
      said.push({ room, words: `${way} ${called(place, true)}`, weight: 3 });
      continue;
    }
    const verb = { courtyard: 'across', bridge: 'over', wallWalk: 'along' }[place.kind as string] ?? 'through';
    // Corridors help at a fork, which the stages are for (stages.ts); in one sentence, rooms and climbs say more.
    said.push({ room, words: `${verb} ${called(place, true)}`, weight: place.kind === 'corridor' ? 0.5 : place.isOnlyShort ? 2 : 1 });
  }
  sayPassages(graph.room[route.path.at(-1)!]);
  // The weightiest few, kept in the order they come.
  const kept = new Set([...said].sort((a, b) => b.weight - a.weight).slice(0, HEIST.mostOnTheWay));
  const shown: OnTheWay[] = [];
  for (const one of said.filter((own) => kept.has(own))) {
    const before = shown.at(-1);
    // Climbs that end up side by side, once what was between is left out, are one climb.
    if (before && before.weight === 3 && one.weight === 3 && before.words.split(' ')[0] === one.words.split(' ')[0]) before.words = `${one.words.split(' ')[0]} the stairs`;
    else shown.push({ ...one });
  }
  return shown;
}

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** "Through the great hall and up the spiral stair to the library: the one with the tall bookcases." */
export function wordsFor(graph: NavGraph, route: PlanRoute, place: NamedRoom, act: string, names: ReadonlyMap<string, NamedRoom>, passages: readonly Pick<Passage, 'id' | 'kind' | 'called'>[] = []): { words: string; named: string[] } {
  const way = onTheWay(graph, route, names, passages);
  const lead = way.length ? capital(`${way.map(({ words }) => words).join(' and ')} to ${called(place)}`) : `On to ${called(place)}`;
  return { words: `${lead}: ${act}.`, named: [...way.flatMap(({ room }) => (room ? [room] : [])), place.room] };
}
