// When each part of a change between two scenes is: what the scene was for, seen to be done; the plan on the tavern's
// table, where the way just walked is inked in and the pen goes on to who is next; down into the drawing, on to the real
// castle; and whoever it is, from a wide shot in to behind their shoulder. And at the end of a heist, how each of the crew
// gets away, and the plan as far as they got. Plain numbers, in seconds.
export type Part = 'closing' | 'escape' | 'plan' | 'down' | 'above' | 'opening';

/** How long each part is. With a thing taken there is more to see than where a walk only ends. */
const SECONDS: Readonly<Record<Exclude<Part, 'escape'>, number>> = { closing: 3.1, plan: 3.4, down: 1.1, above: 0.45, opening: 2.2 };
const WALKED = 2.1;
/** Between two who are getting out, one who is still inside is gone on to at once. */
const [OUT_NEXT, FINISHED] = [1.5, 3.4];
/** The biggest choice in the game takes longer to read. */
const OFFERED = 5.5;
/** With the plan running late: quicker, but still a breath. A blown plan's escapes are quicker too. */
const HURRIED = 0.72;
/** Each change in a heist is so much shorter than the one before, down to a hurried one: by the sixth they know how it goes. */
const SHORTER = 0.05;

/** One part of a timeline: which of the escapes it is, for an escape. */
export interface Piece { readonly part: Part; readonly seconds: number; readonly which: number }
export interface Timeline {
  readonly pieces: readonly Piece[];
  readonly total: number;
  at(time: number): (Piece & { readonly index: number; readonly share: number }) | undefined;
  startOf(index: number): number;
}

export interface TimelineAsk {
  readonly hasThing: boolean;
  readonly isLate: boolean;
  /** How many changes there have been in this heist before it. */
  readonly before?: number;
  /** The least the plan is shown for, for a line that takes so long to say. */
  readonly plan?: number;
  /** How long each of the escapes is, in their order. Then they take the closing shot's place, but for a thing just taken. */
  readonly escapes?: readonly number[];
  /** The scene's end has been seen already, before the offer that was just taken. */
  readonly isSeen?: boolean;
  /** The offer between rounds is made on the plan, which is held for it. */
  readonly isOffer?: boolean;
  /** For whoever has asked their device for less motion: no way down into the drawing. */
  readonly isStill?: boolean;
  /** The next begins in the sky with a way in of its own, so there is no opening shot. */
  readonly isFlown?: boolean;
  /** Nobody is next: it ends with the plan. */
  readonly isEnd?: boolean;
}

export function timelineOf({ hasThing, isLate, before = 0, plan = 0, escapes = [], isSeen = false, isOffer = false, isStill = false, isFlown = false, isEnd = false }: TimelineAsk): Timeline {
  const pace = isLate ? HURRIED : isEnd || isOffer ? 1 : Math.max(HURRIED, 1 - before * SHORTER);
  const one = (part: Exclude<Part, 'escape'>, seconds = SECONDS[part]): Piece => ({ part, seconds: seconds * pace, which: 0 });
  const isOut = escapes.length > 0;
  const pieces: Piece[] = [
    ...((isOut && !hasThing) || isSeen ? [] : [one('closing', hasThing ? SECONDS.closing : WALKED)]),
    ...escapes.map((seconds, which): Piece => ({ part: 'escape', seconds: seconds * pace, which })),
    ...(isEnd ? [one('plan', FINISHED)] : isOut ? [one('opening', OUT_NEXT)] : (isStill ? (['plan', 'opening'] as const) : (['plan', 'down', 'above', 'opening'] as const)).filter((part) => part !== 'opening' || !isFlown).map((part) => one(part, part === 'plan' && isOffer ? OFFERED : SECONDS[part]))),
  ].map((piece) => (piece.part === 'plan' ? { ...piece, seconds: Math.max(piece.seconds, plan) } : piece));
  const starts = pieces.map((_, i) => pieces.slice(0, i).reduce((sum, { seconds }) => sum + seconds, 0));
  const total = pieces.reduce((sum, { seconds }) => sum + seconds, 0);
  return {
    pieces, total,
    at(time) {
      if (time >= total) return undefined;
      const index = Math.max(0, starts.filter((start) => time >= start).length - 1);
      return { ...pieces[index], index, share: Math.max(0, time - starts[index]) / pieces[index].seconds };
    },
    startOf: (index) => starts[index],
  };
}

/** The share of the plan's time at which its second line takes over from the first; at an offer, which is what the time is for, sooner. */
const SECOND = { usual: 0.55, offer: 0.25 } as const;

/**
 * How far the telling over the plan has got, while a narrator may lengthen it. It never goes back: a plan made longer half
 * way through is, for a while, less far on, and would say its first line again, and lengthen itself again, for ever.
 */
export function createTelling(isOffer: boolean): { on(share: number): number; readonly line: 0 | 1; least(since: number, seconds: number): number } {
  const second = isOffer ? SECOND.offer : SECOND.usual;
  let furthest = 0;
  const line = () => (furthest < second ? 0 : 1);
  return {
    on: (share) => (furthest = Math.max(furthest, share)),
    get line() { return line(); },
    /** How long the plan has to be for the line said now, begun `since` seconds into it, to be heard out. */
    least: (since, seconds) => (line() ? since + seconds : (since + seconds) / second),
  };
}
