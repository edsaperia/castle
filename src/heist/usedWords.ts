// Told where a link is used (#94: the links that one player in ten sees): whoever comes to what another has made for them
// is told who saw to it, before the way's own line, as at Dog's broken doors (`BEEN_HERE`). Nobody named (#437).
import { CREW_NAMES } from './ask';
import { everyForm, marked, spokenOf } from './crewNames';
import type { Beat, Plan, PlanLink } from './plan';

type CrewName = Beat['who'];

/** How near what was made one is told of it (grid units), as near as a key's line. */
export const USED_TOLD = 4;

/** What was made, by the kind of its link and of the beat that made it. Dog's ram and her shifted sacks have their own line. */
type Used = 'unbarred' | 'opened' | 'dark' | 'rope' | 'lift' | 'draught';
const USED: Readonly<Record<Used, { by: string; me: string }>> = {
  unbarred: { by: '{who} has unbarred this door.', me: 'I’ve unbarred this door.' },
  opened: { by: '{who} has opened this way.', me: 'I’ve opened this way.' },
  dark: { by: '{who} has put the lamps out.', me: 'I’ve put the lamps out.' },
  rope: { by: '{who} has left the rope here.', me: 'I’ve left the rope here.' },
  lift: { by: '{who} has the lift going.', me: 'I have the lift going.' },
  // Mouse alone brews.
  draught: { by: '{who} has seen to the guard’s cup.', me: '' },
};

function usedOf(link: PlanLink, maker: Beat): Used | undefined {
  if (link.kind === 'dark' || link.kind === 'rope' || link.kind === 'lift' || link.kind === 'draught') return link.kind;
  if (link.kind !== 'door' || maker.kind === 'break' || maker.game?.name === 'push') return undefined;
  return maker.kind === 'unbar' ? 'unbarred' : 'opened';
}

const sayOf = (used: Used, maker: CrewName, turn: number): string => (maker === 'fox' ? USED[used].me : spokenOf(USED[used].by.replace('{who}', marked(maker)), turn));

/** What is said to whoever plays beat `at`, standing at plan (x, y): of the first thing made for that beat within reach. `isMade` says no of one that came to nothing after all. */
export function usedHere(plan: Pick<Plan, 'beats' | 'seed'>, at: number, x: number, y: number, isMade: (link: PlanLink) => boolean = () => true): string | undefined {
  for (const [i, maker] of plan.beats.slice(0, at).entries()) {
    for (const link of maker.links ?? []) {
      const used = link.beat === at && isMade(link) ? usedOf(link, maker) : undefined;
      if (!used) continue;
      const ends = [link.at, ...(link.till ? [link.till] : [])];
      if (ends.some((end) => Math.hypot(end.x - x, -end.z - y) <= USED_TOLD)) return sayOf(used, maker.who, plan.seed + i);
    }
  }
  return undefined;
}

/** Every line of these, for whoever records them. */
export const everyUsedLine = (): string[] => (Object.keys(USED) as Used[]).flatMap((used) => [...(USED[used].me ? [USED[used].me] : []), ...CREW_NAMES.filter((who) => (used === 'draught' ? who === 'mouse' : who !== 'fox')).flatMap((who) => everyForm(USED[used].by.replace('{who}', marked(who))))]);
