// Why a castle is mostly empty, and until when (#429; Ed, 2026-12-28: "makes a lot of sense to heist during the day if the
// inhabitants are nocturnal!"). It is the countdown's reason too: they wake, or they come home. Fox says it as the last of
// the briefing; and as the time runs out it is what is seen and heard.
import type { Season, TimeOfDay } from '../sky/settings';
import type { EffectName } from '../sounds/effects';

export interface AtHome {
  /** When it is so: at another hour, or in another season, nothing is said of it, and the bell of any blown plan ends the time. */
  readonly at: { readonly times: readonly TimeOfDay[]; readonly season?: Season };
  /** Where they are, and what ends it, as Fox says it. */
  readonly why: string;
  /** What Fox says of them with half a minute left, as whoever is asleep in the castle stirs: that it is about to end. */
  readonly soon?: string;
  /** The word over the picture as it does. */
  readonly word: string;
  /** What is heard then, again and again, at so much of its own pitch and so often: at every so many strokes of the scramble (src/heist/blown.ts). Before that it is heard far off, and nearer each time (`FAR_OFF`). */
  readonly heard: { readonly name: EffectName; readonly pitch: number; readonly every: number };
}

const DAY = ['morning', 'noon', 'afternoon'] as const;
const BELL = { name: 'bell rings', pitch: 0.62, every: 1 } as const;

/** By the castle's id in the campaign (castles.ts). */
export const AT_HOME: Readonly<Record<string, AtHome>> = {
  mousehold: { at: { times: ['night'] }, why: 'They’re all in bed, until the kitchen gets up to bake.', word: 'They’re up!', heard: { name: 'lid rings', pitch: 0.9, every: 1 } },
  'belfry-crag': { at: { times: DAY }, why: 'They’re all asleep, until the bell at dusk.', word: 'The bell!', heard: BELL },
  houndsmoor: { at: { times: DAY }, why: 'They’re all out hunting, until the horns come home.', soon: 'That’s their horn.', word: 'The horns!', heard: { name: 'horn calls', pitch: 1, every: 2 } },
  goosemere: { at: { times: ['dawn'] }, why: 'The geese are all out on the lake, until breakfast.', soon: 'They’re starting to look hungry.', word: 'They’re back!', heard: { name: 'honk honks', pitch: 1, every: 1 } },
  bearbridge: { at: { times: ['night', 'dusk'], season: 'winter' }, why: 'They’re all asleep until spring, or until one of them turns over.', soon: 'One of them is turning over.', word: 'They’re awake!', heard: { name: 'guard shouts', pitch: 0.62, every: 1 } },
  owlscar: { at: { times: DAY }, why: 'They’re all asleep, until the sun goes down.', word: 'Sundown!', heard: { name: 'owl calls', pitch: 0.85, every: 1 } },
  foxhall: { at: { times: ['night'] }, why: 'They’re all at the ball, until midnight.', word: 'Midnight!', heard: BELL },
};

/** Why this castle is empty just now, under the sky that it has. */
export function atHomeIn(id: string | undefined, { time, season }: { readonly time?: TimeOfDay; readonly season?: Season }): AtHome | undefined {
  const own = id === undefined ? undefined : AT_HOME[id];
  return own && time && own.at.times.includes(time) && (!own.at.season || own.at.season === season) ? own : undefined;
}

/** How loud it is, far off, with half and a quarter of the scene's time left, and then with so many seconds: nearer each time. */
export const FAR_OFF: Readonly<Record<'half' | 'quarter' | 30 | 10, number>> = { half: 0.1, quarter: 0.17, 30: 0.25, 10: 0.5 };
