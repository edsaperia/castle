// What the next scene is for, in one short sentence over the plan (Ed, 2026-12-27: "we should get the high level goal of the
// next scene": "First, Fox scales the wall", "Next, Bat glides onto the roof"). A joining word that is true to the plan, who,
// and what they do, made from the beat, so that it never promises what the scene does not have. Plain data.
import { createRng } from '../../rng';
import type { CrewName } from '../ask';
import { thingName } from '../beats/pickUp';
import { called, type NamedRoom } from '../places';
import type { Beat, Plan } from '../plan';

export interface Goal { readonly joins: string; readonly who: CrewName; readonly does: string; readonly words: string }

/** They go by these names over the plan. */
export const NAMES: Readonly<Record<CrewName, string>> = { fox: 'Fox', mouse: 'Mouse', bat: 'Bat', dachshund: 'Dog' };

/** What each does with a thing, and to get somewhere, in their own way. `*` is the thing or the place. */
const TAKES: Readonly<Record<CrewName, readonly string[]>> = {
  fox: ['swipes *', 'makes free with *', 'lifts *', 'relieves them of *'],
  mouse: ['pockets *', 'makes off with *', 'borrows *', 'pinches *'],
  bat: ['snatches *', 'swoops on *', 'plucks *', 'makes off with *'],
  dachshund: ['swipes *', 'sniffs out *', 'walks off with *', 'fetches *'],
};
const GOES: Readonly<Record<CrewName, readonly string[]>> = {
  fox: ['slips into *', 'saunters into *', 'steals into *'],
  mouse: ['scurries to *', 'tiptoes to *', 'creeps into *'],
  bat: ['flits to *', 'steals into *', 'slips into *'],
  dachshund: ['pads to *', 'noses into *', 'plods to *'],
};
/** Its first scene, which begins with a flight in at a window. */
const BY_AIR: readonly string[] = ['glides down to a window', 'drops in at a window', 'comes in by the sky'];
const WITH_A_SHOT: readonly string[] = ['has a shot to make', 'needs a steady paw', 'takes aim'];
const FOR_THE_CROWN: readonly string[] = ['takes the crown', 'swipes the crown', 'lifts the crown'];

/** Whether a beat begins no later than the one before it, by the plan's own hours. Its targets would not do: a minigame on the way makes one longer, and nothing begins sooner for that. */
export const isMeanwhile = (plan: Pick<Plan, 'beats'>, i: number): boolean => i > 0 && plan.beats[i].hour <= plan.beats[i - 1].hour;

function joining(plan: Pick<Plan, 'beats' | 'seed'>, i: number): string {
  const { beats, seed } = plan;
  if (i === 0) return 'First,';
  if (beats[i].item?.kind === 'Crown') return 'Last of all,';
  if (isMeanwhile(plan, i)) return 'Meanwhile,';
  // In turn, from one that the seed chooses, so that no two on end are the same.
  return ['Next,', 'Then', 'Here'][(seed + i) % 3];
}

export function goalOf(plan: Pick<Plan, 'beats' | 'seed'>, i: number, names: ReadonlyMap<string, NamedRoom>): Goal {
  const beat: Beat = plan.beats[i];
  const { who, item, where } = beat;
  const rng = createRng(plan.seed * 31 + i * 7 + 5);
  rng();
  const any = (all: readonly string[]) => all[Math.floor(rng() * all.length)];
  const place = names.get(where.room);
  // Its floor is for the directions, which come later: "a great hall on the ground floor" is only "a great hall" here.
  const there = place ? called(place).replace(/ (on|under) the .*$/, '') : 'the next room';
  const does = beat.kind === 'out' ? 'gets out'
    : beat.comesIn?.name === 'glide' ? any(BY_AIR)
    : item?.kind === 'Crown' ? any(FOR_THE_CROWN)
    : item ? any(TAKES[who]).replace('*', `the ${thingName(item.kind)}`)
    : beat.game?.name === 'shot' ? any(WITH_A_SHOT)
    : any(GOES[who]).replace('*', there);
  const joins = joining(plan, i);
  return { joins, who, does, words: `${joins} ${NAMES[who]} ${does}.` };
}

/** What Ed has the opening say, in the air, before the fox is on the wall; only where there is a wall to climb. */
export const OPENING_GOAL: Goal = { joins: 'First,', who: 'fox', does: 'scales the wall', words: 'First, Fox scales the wall.' };
