// Why a castle is mostly empty, and until when (#429; Ed, 2026-12-28: "makes a lot of sense to heist during the day if the
// inhabitants are nocturnal!"). It is the countdown's reason too: they wake, or they come home. Fox says it as the last of
// the briefing, with the time that it gives; and as the time runs out it is what is seen and heard.
import type { EffectName } from '../sounds/effects';

export interface AtHome {
  /** Where they are, and what ends it, as Fox says it. */
  readonly why: string;
  /** The word over the picture as it does. */
  readonly word: string;
  /** What is heard then, again and again, at so much of its own pitch and so often: at every so many strokes of the scramble (src/heist/blown.ts). Before that it is heard far off, at half a minute left and at ten seconds. */
  readonly heard: { readonly name: EffectName; readonly pitch: number; readonly every: number };
}

const BELL = { name: 'bell rings', pitch: 0.62, every: 1 } as const;

/** By the castle's id in the campaign (castles.ts). The hour it is told of is that castle's own. */
export const AT_HOME: Readonly<Record<string, AtHome>> = {
  mousehold: { why: 'They’re all in bed, until the kitchen gets up to bake.', word: 'They’re up!', heard: { name: 'lid rings', pitch: 0.9, every: 1 } },
  'belfry-crag': { why: 'They’re all asleep, until the bell at dusk.', word: 'The bell!', heard: BELL },
  houndsmoor: { why: 'They’re all out hunting, until the horns come home.', word: 'The horns!', heard: { name: 'horn calls', pitch: 1, every: 2 } },
  goosemere: { why: 'They’re all out on the lake, until breakfast.', word: 'They’re back!', heard: { name: 'honk honks', pitch: 1, every: 1 } },
  bearbridge: { why: 'They’re all asleep until spring, or until one of them turns over.', word: 'They’re awake!', heard: { name: 'guard shouts', pitch: 0.62, every: 1 } },
  owlscar: { why: 'They’re all asleep, until the sun goes down.', word: 'Sundown!', heard: { name: 'owl calls', pitch: 0.85, every: 1 } },
  foxhall: { why: 'They’re all at the ball, until midnight.', word: 'Midnight!', heard: BELL },
};

/** How loud it is, far off, with so many seconds left. */
export const FAR_OFF: Readonly<Record<30 | 10, number>> = { 30: 0.25, 10: 0.5 };
