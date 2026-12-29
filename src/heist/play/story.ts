// What a heist came to, once it is over, in play: which end it was and how each of the crew got out, for the escapes, and
// what is told of it at home.
import { crewDeeds, endingHeadline, endOf, roundOf, type HeistEnd } from '../rounds';
import { NOTHING_LOST } from '../scenes/wentWrong';
import type { HeistPlay } from './heistPlay';
import type { HeistNow } from './now';
import type { Prize } from './prize';
import type { Leaving } from './leaving';
import type { Jail } from './jail';

/** What this needs of the rest of the heist's play, besides the heist itself. */
export type StoryTools = Pick<Prize, 'held'> & Pick<Leaving, 'ending' | 'ranOut'> & Pick<Jail, 'sprung'>;

export function createStory(heist: HeistNow, { held, ending, sprung, ranOut }: StoryTools) {
  function endNow(): HeistEnd | undefined {
    if (!heist.plan || heist.clock.state !== 'done') return undefined;
    const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
    const kind = !heist.leaving ? 'prize' : heist.leaving.isBlown ? 'blown' : 'left early';
    return endOf(heist.plan, heist.clock.took.length, held(), kind, heist.leaving?.round ?? rounds, heist.leaving?.blownOn);
  }

  function storyNow(): HeistPlay['story'] {
    const words = ending();
    if (!heist.plan || words === undefined) return undefined;
    const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
    const headline = endingHeadline(held(), heist.leaving?.isBlown ?? false, heist.leaving?.round ?? rounds, rounds, sprung());
    return { ending: words, headline, ...(heist.plan.friend ? { freed: sprung() !== undefined } : {}), ...(heist.leaving?.isBlown && { isBlown: true }), carried: held(), deeds: heist.leaving?.isBlown ? [ranOut(), NOTHING_LOST] : [...crewDeeds(heist.plan, heist.clock.took.length, held(), heist.leaving?.blownOn), ...heist.toldToo()], left: heist.countdown.left };
  }

  return { endNow, storyNow };
}

export type Story = ReturnType<typeof createStory>;
