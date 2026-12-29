// The telling, in a heist that is played: worked out for the plan as it stands when it is told, with what was missed on the way
// and what is gone already; over the plan between two scenes where there is something to tell, and else as they walk.
import type { HeistNow } from '../play/now';
import { pagesOf } from '../../castle/pages';
import type { Plan } from '../plan';
import { boardOf, type Board } from './board';
import { tellingOf, type SoFar, type Telling } from './telling';

export interface Told {
  /** What is told before a beat, from now on told. */
  before(beat: number): Telling | undefined;
  /** Whether there is more to tell of it than who, where to and what for, so that it is told over the plan though the same one goes on. */
  wantsThePlan(beat: number): boolean;
  /** What lies on the plan with so many beats done, and what of that telling is drawn on it; `plan`, where it is another than the heist's. */
  board(done: number, telling?: Telling, plan?: Plan): Board;
  /** Whether this heist has been told of at all. */
  readonly hasBegun: boolean;
  /** What is still to be told to whoever has begun a beat with no plan before it, once. */
  asTheyWalk(): readonly string[];
}

/** `missed`: the beats whose minigame was never met, or was left. */
export function createTold(heist: HeistNow, missed: ReadonlySet<number>): Told {
  /** The last beat that has been told of, in this go at it. */
  let heard: { attempt: number; beat: number; later: Telling['later'] } = { attempt: heist.attempt, beat: -1, later: [] };
  const heardTill = () => (heard.attempt === heist.attempt ? heard.beat : -1);
  const soFar: SoFar = { undone: missed, isTaken: (at) => heist.things.some((one) => one.at === at && one.isTaken) };
  const of = (beat: number): Telling | undefined => {
    const { plan, names, graph } = heist;
    if (!plan?.beats[beat] || !names || !graph) return undefined;
    return tellingOf(plan, beat, names, graph, soFar);
  };
  return {
    before(beat) {
      const telling = of(beat);
      if (telling) heard = { attempt: heist.attempt, beat: Math.max(heardTill(), ...telling.beats), later: telling.later };
      return telling;
    },
    wantsThePlan(beat) {
      if (beat <= heardTill() || heist.leaving) return false;
      return of(beat)?.phrases.slice(1).some(({ shown }) => shown.some((one) => one.is === 'token' && one.token !== 'treasure')) ?? false;
    },
    board: (done, telling, plan = heist.plan!) => boardOf(plan, done, telling, heist.names!, heist.graph!, pagesOf(heist.castle!.dressed), soFar),
    get hasBegun() { return heardTill() >= 0; },
    asTheyWalk() {
      const { plan, clock, playing, leaving } = heist;
      if (!plan || leaving || heist.changing || heist.cut || clock.state === 'done' || plan.beats[clock.beat]?.who !== playing) return [];
      if (clock.beat <= heardTill()) {
        // The rest of a long walk, as they come to its second part.
        const now = heard.later.filter(({ beat }) => beat === clock.beat);
        if (now.length) heard = { ...heard, later: heard.later.filter(({ beat }) => beat !== clock.beat) };
        return now.map(({ words }) => words);
      }
      return this.before(clock.beat)?.phrases.map(({ words }) => words) ?? [];
    },
  };
}
