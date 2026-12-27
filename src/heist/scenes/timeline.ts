// When each part of a change between two scenes is: what the scene was for, seen to be done; the plan on the tavern's
// table, where the way just walked is inked in and the pen goes on to who is next; down into the drawing, on to the real
// castle; and whoever it is, from a wide shot in to behind their shoulder. And at the end of a heist, how each of the crew
// gets away, and the plan as far as they got. Plain numbers, in seconds.
export type Part = 'closing' | 'escape' | 'plan' | 'down' | 'above' | 'opening';

/** How long each part is. With a thing taken there is more to see than where a walk only ends. */
const SECONDS: Readonly<Record<Exclude<Part, 'escape'>, number>> = { closing: 3.1, plan: 3.4, down: 1.1, above: 0.45, opening: 2.2 };
const WALKED = 2.1;
/** Somebody let out: the door, a few steps, a hug or a bow, and what they say. */
export const FREED = 5.4;
/** Between two who are getting out, one who is still inside is gone on to at once. */
const [OUT_NEXT, FINISHED] = [1.5, 3.4];
/** What one has made so for another, told on the plan: a key pushed over, a rope let down, a friend's pawn put there; and somebody led off. */
export const TOLD = { gives: 1.7, leadsOff: 2.6 } as const;
/** Shares of the plan's own time: the way is inked, its thing ticked, and the pen goes on. What is told is told between the last two. */
const PLAN = { inked: [0.04, 0.44], ticked: [0.42, 0.54], on: [0.54, 1], told: 0.54 } as const;
const within = ([from, to]: readonly [number, number], x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

/** How far each thing on the plan has got, at a share of its part, `told` seconds of which are for what is told. */
export function planAt(share: number, told: number, isOffer = false): { readonly way: number; readonly tick: number; readonly gives: number; readonly on: number; readonly own: number } {
  const part = told / (told + planFor(isOffer, told));
  const from = PLAN.told * (1 - part);
  const own = share < from ? share / (1 - part) : share < from + part ? PLAN.told : (share - part) / (1 - part);
  return { own, way: within(PLAN.inked, own) * 1.25 - 0.25, tick: within(PLAN.ticked, own), gives: part > 0 ? within([from, from + part], share) : 0, on: within(PLAN.on, own) };
}

/** Whether the plan still tells of the scene just done, and not yet of what is next: until all that is told is told. An offer's own words take longer to read, so they come sooner where there is nothing to tell. */
export const isStillTold = (share: number, told: number, isOffer: boolean): boolean => {
  const { own, gives } = planAt(share, told, isOffer);
  return told ? gives < 1 : own < (isOffer ? 0.25 : 0.55);
};

/** The biggest choice in the game takes longer to read. */
const OFFERED = 5.5;
/** And with something told before it, there is still time for its words, which come after that. */
const OFFERED_THEN = 7;
const planFor = (isOffer: boolean, told: number) => (!isOffer ? SECONDS.plan : told ? OFFERED_THEN : OFFERED);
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
  /** Somebody has been let out, and is seen to come. */
  readonly hasFriend?: boolean;
  /** How many changes there have been in this heist before it. */
  readonly before?: number;
  /** How many seconds of the plan are for what is told on it besides. */
  readonly told?: number;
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

export function timelineOf({ hasThing, hasFriend = false, isLate, before = 0, told = 0, plan = 0, escapes = [], isSeen = false, isOffer = false, isStill = false, isFlown = false, isEnd = false }: TimelineAsk): Timeline {
  const pace = isLate ? HURRIED : isEnd || isOffer ? 1 : Math.max(HURRIED, 1 - before * SHORTER);
  const one = (part: Exclude<Part, 'escape'>, seconds = SECONDS[part]): Piece => ({ part, seconds: seconds * pace, which: 0 });
  const isOut = escapes.length > 0;
  const pieces: Piece[] = [
    ...((isOut && !hasThing) || isSeen ? [] : [one('closing', hasFriend ? FREED : hasThing ? SECONDS.closing : WALKED)]),
    ...escapes.map((seconds, which): Piece => ({ part: 'escape', seconds: seconds * pace, which })),
    ...(isEnd ? [one('plan', FINISHED + told)] : isOut ? [one('opening', OUT_NEXT)] : (isStill ? (['plan', 'opening'] as const) : (['plan', 'down', 'above', 'opening'] as const)).filter((part) => part !== 'opening' || !isFlown).map((part) => one(part, part === 'plan' ? planFor(isOffer, told) + told : SECONDS[part]))),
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
