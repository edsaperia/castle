// When each part of a change between two scenes is: what the scene was for, seen to be done; the plan on the tavern's
// table, where the way just walked is inked in and the pen goes on to who is next; down into the drawing, on to the real
// castle; and whoever it is, from a wide shot in to behind their shoulder. Plain numbers, in seconds.
export type Part = 'closing' | 'plan' | 'down' | 'above' | 'opening';
export const PARTS: readonly Part[] = ['closing', 'plan', 'down', 'above', 'opening'];

/** How long each part is. With a thing taken there is more to see than where a walk only ends. */
const SECONDS: Readonly<Record<Part, number>> = { closing: 2.9, plan: 3.1, down: 0.9, above: 0.55, opening: 2.4 };
const WALKED = 1.8;
/** With the plan running late: quicker, but still a breath. */
const HURRIED = 0.72;

export interface Timeline { readonly seconds: Readonly<Record<Part, number>>; readonly total: number; at(time: number): { readonly part: Part; readonly share: number } | undefined; startOf(part: Part): number }

export function timelineOf({ hasThing, isLate, plan = 0 }: { hasThing: boolean; isLate: boolean; /** The least the plan is shown for, for a line that takes so long to say. */ plan?: number }): Timeline {
  const pace = isLate ? HURRIED : 1;
  const seconds = Object.fromEntries(PARTS.map((part) => [part, (part === 'closing' && !hasThing ? WALKED : SECONDS[part]) * pace])) as Record<Part, number>;
  seconds.plan = Math.max(seconds.plan, plan);
  const starts = PARTS.map((_, i) => PARTS.slice(0, i).reduce((sum, part) => sum + seconds[part], 0));
  const total = PARTS.reduce((sum, part) => sum + seconds[part], 0);
  return {
    seconds, total,
    at(time) {
      if (time >= total) return undefined;
      const i = Math.max(0, starts.filter((start) => time >= start).length - 1);
      return { part: PARTS[i], share: Math.max(0, time - starts[i]) / seconds[PARTS[i]] };
    },
    startOf: (part) => starts[PARTS.indexOf(part)],
  };
}
