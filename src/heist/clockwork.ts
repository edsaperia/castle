// Mouse's clockwork on the castle's own clock, in a heist (docs/MACHINES.md, *The clock*): she mends its train in the bell
// tower before anybody goes past the guards, for it is the clock's striking that hides them. The castle is built with a stop
// of hers there in the first round (`writeAsk.ts`). It is there or nowhere: a castle with a clock has no bench of cogs besides.
import { trainIn, trainOf, trainPlace } from '../castle/machines/clockTrain';
import type { DressedCastle } from '../castle/dressCastle';
import { COGS } from '../minigames/cogs/measures';
import type { LaidCogs } from '../minigames/cogs/onPage';
import { taskOf } from '../minigames/cogs/words';
import type { Level } from '../player/level';
import { withGame } from './games';
import { heistGameNamed } from './games/list';
import type { NamedRoom } from './places';
import type { Plan } from './plan';

/** A scene past the guards is never in the first beat: so nobody has gone past any before the one after this. */
const LATEST = 1;

export function withClockwork(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>): Plan {
  // The tower's, that is: the small clock that drives a lift has a scene of its own (`liftLink.ts`).
  const part = trainIn(dressed.machines.filter(({ name }) => name === 'clock'));
  // Where nobody goes past guards there is nothing for it to hide.
  if (!part || !(dressed.storeys.plan.recipe.watches > 0)) return plan;
  const i = plan.beats.findIndex(({ who, where, round, game }) => who === 'mouse' && round !== undefined && !game && where.room === part.room);
  const place = i >= 0 && i <= LATEST ? trainPlace(level, part) : undefined;
  if (!place) return plan;
  const { works } = trainOf(part);
  const laid: LaidCogs = { place, works, part };
  const beats = [...plan.beats];
  beats[i] = withGame(beats[i], heistGameNamed('cogs')!, place.room, works.round, works.seed, { par: COGS[works.round].par, task: taskOf(works), laid }, names.get(place.room), true, beats);
  return { ...plan, beats };
}
