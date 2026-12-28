// Dog's work laid in a heist's plan (#94): in a castle whose own cells have room for it, Dog's beat gets the push on the
// castle's own cells as its minigame, and the later beat it is for needs what it makes so, with the longer way round as
// what that costs without it. Any other castle goes without, at no cost.
import { isRoom, type Storeys } from '../castle/storeys';
import type { LaidCells } from '../minigames/push/cellsOnPage';
import type { NavGraph } from '../guards/navigation';
import type { Round } from '../minigames/frame';
import { dogsWorkIn, WORKS_FOR, type DogsWork } from './dogsWork';
import { HEIST } from './measures';
import type { Beat, CrewMember, Plan, PlanLink } from './plan';
import { called, type NamedRoom } from './places';
import { doing, everyForm, marked, our, spokenOf } from './crewNames';

/** The fact Dog's work leaves: the sacks out of the way, and with a plate, the grille up too. */
export const WAY_CLEAR = 'way clear';
export const GRILLE_UP = 'grille up';

/** Only where the castle was laid out for it: a heist that asked for crossings, as the campaign's large castles do. */
const isAskedFor = ({ plan }: Storeys): boolean => plan.recipe.crossings > 0;

/** What she does there for the other, for a goal: "shifts the sacks, so that our mouse can come through". */
export const shiftDoes = (forWho: CrewMember): string => `shifts the sacks, so that ${marked(forWho)} can come through`;
/** The link in one short sentence. */
export const shiftWords = (forWho: CrewMember, turn = 0): string => spokenOf(`${doing('dachshund', shiftDoes(forWho))}.`, turn);
/** Every line of these, for whoever records them. */
export const everyShiftLine = (): string[] => WORKS_FOR.flatMap((who) => everyForm(`${doing('dachshund', shiftDoes(who))}.`));

/** Where the other comes to the board: the first of its cells on their way. */
function whereTheyCome({ board: { cells } }: DogsWork, { route }: Beat, graph: NavGraph): { x: number; y: number; z: number } {
  const near = (id: number) => cells.find(({ x, y, z }) => Math.hypot(graph.x[id] - x, graph.y[id] + z) < 0.1 && Math.abs((graph.floor[id] - 1) * 2 - y) < 1);
  const { x, y, z } = route.path.map(near).find((one) => one !== undefined) ?? cells[0];
  return { x, y, z };
}

/**
 * Whether her work is likely in a plan, as it is so far: it has a crossing that she comes to first, and one she works for
 * after her. Where it goes is a long search (0.7 s in some castles), and what is put in the plan meanwhile may change it.
 */
export const mayHaveDogsWork = ({ places }: Plan, storeys: Storeys): boolean => isAskedFor(storeys)
  && (places ?? []).some(({ is, by }) => is === 'crossing' && by[0]?.who === 'dachshund' && by.slice(1).some(({ who }) => WORKS_FOR.includes(who)));

export function withDogsWork(plan: Plan, storeys: Storeys, graph: NavGraph, names: ReadonlyMap<string, NamedRoom>): Plan {
  if (!isAskedFor(storeys)) return plan;
  const work = dogsWorkIn(plan, storeys, graph);
  if (!work) return plan;
  const beats = [...plan.beats];
  const [dog, other] = [beats[work.dogBeat], beats[work.forBeat]];
  const facts = work.grille ? [WAY_CLEAR, GRILLE_UP] : [WAY_CLEAR];
  const round = Math.min(5, Math.max(1, dog.round ?? 1)) as Round;
  const place = names.get(work.room);
  const forWho = our(work.forWho);
  // The rooms the board is in, from which its things may be seen.
  const rooms = [...new Set(work.board.cells.flatMap(({ id }) => { const room = storeys.at(work.floor, id); return isRoom(room) ? [room.id] : []; }))];
  const link: PlanLink = { words: shiftWords(work.forWho, plan.seed + work.forBeat), for: work.forWho, kind: 'door', beat: work.forBeat, at: whereTheyCome(work, other, graph) };
  beats[work.dogBeat] = {
    ...dog, links: [...(dog.links ?? []), link], game: { name: 'push', round, seed: plan.seed * 41 + work.dogBeat, room: work.room, work, laid: { work, round, forWho, rooms } satisfies LaidCells },
    leaves: [...dog.leaves, ...facts],
    words: `${dog.words} In ${place ? called(place) : 'a room on the way'}: the sacks out of ${forWho}’s way${work.grille ? ', and the crate on the plate that lifts the grille' : ''}.`,
  };
  const slower = work.longer / HEIST.pace;
  beats[work.forBeat] = { ...other, needs: [...other.needs, ...facts], slower: { ...other.slower, ...Object.fromEntries(facts.map((fact) => [fact, slower])) } };
  return { ...plan, beats };
}
