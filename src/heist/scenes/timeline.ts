// When each part of a change between two scenes is: what the scene was for, seen to be done; the plan on the tavern's
// table, where the way just walked is inked in and the pen goes on to who is next; down into the drawing, on to the real
// castle; and whoever it is, from a wide shot in to behind their shoulder. And at the end of a heist, how each of the crew
// gets away, and the plan as far as they got. Plain numbers, in seconds.
/** `stake` is what the next round has, seen in its room before the offer. `bells` is up the bell tower that the next scene is for, and down it. `caught` and `stopped` are the end of a plan that is blown: a guard has them by the collar, and there the picture stops. */
export type Part = 'closing' | 'escape' | 'plan' | 'down' | 'above' | 'opening' | 'caught' | 'stopped' | 'bells' | 'stake';

/** How long each part is. With a thing taken there is more to see than where a walk only ends. */
const SECONDS: Readonly<Record<Exclude<Part, 'escape'>, number>> = { closing: 3.1, plan: 3.4, down: 1.1, above: 0.45, opening: 2.2, caught: 0.95, stopped: 3.8, bells: 3.2, stake: 2.6 };
const WALKED = 2.1;
/** Somebody let out: the door, a few steps, a hug or a bow, and what they say. */
export const FREED = 5.4;
/** Between two who are getting out, one who is still inside is gone on to at once. */
/** With no plan between, whoever is next is seen for a little longer, and who they are is said. */
const STRAIGHT_ON = 3;
/** And one who first climbs out of what she rode in by, for so much longer. */
const CLIMBS_OUT = 1.6;
const [OUT_NEXT, FINISHED] = [1.5, 3.4];
/** What one has made so for another, told on the plan: a key pushed over, a rope let down, a friend's pawn put there; and somebody led off. */
export const TOLD = { gives: 1.7, leadsOff: 2.6 } as const;
/** Where a scene did not go by the plan: its line is rubbed out first, in so many seconds, and then the way that it went is drawn. */
export const RUBS_FOR = 1.4;
/** And in the middle of a scene, with somebody caught: only that, on the plan, and then on with whoever comes for them. The line is rubbed out, and the other drawn, over these shares of it. */
const BENDS = { seconds: 4, rubs: [0.06, 0.36], draws: [0.42, 0.9] } as const;
export const bendAt = (share: number) => ({ rubs: within(BENDS.rubs, share), draws: within(BENDS.draws, share) });
/** Shares of the plan's own time: the way is inked, its thing ticked, and the pen goes on. What is told is told between the last two. */
const PLAN = { inked: [0.04, 0.44], ticked: [0.42, 0.54], on: [0.54, 1], told: 0.54 } as const;
const within = ([from, to]: readonly [number, number], x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

/** The share of the plan's time that is for what is told. */
const shareTold = (told: number, isOffer: boolean) => told / (told + planFor(isOffer, told));

/** The share that is for rubbing out what did not go by the plan. */
const shareRubbed = (told: number, isOffer: boolean, rubs: number) => rubs / (rubs + told + planFor(isOffer, told));

/** How far each thing on the plan has got, at a share of its part: `rubs` seconds of it, the first, are for the line that is rubbed out, and `told` seconds for what is told. */
export function planAt(all: number, told: number, isOffer = false, rubs = 0): { readonly way: number; readonly tick: number; readonly gives: number; readonly on: number; readonly own: number; readonly rubs: number } {
  const first = shareRubbed(told, isOffer, rubs);
  if (all < first) return { own: 0, way: -0.25, tick: 0, gives: 0, on: 0, rubs: all / first };
  const share = (all - first) / (1 - first);
  const part = shareTold(told, isOffer);
  const from = PLAN.told * (1 - part);
  const own = share < from ? share / (1 - part) : share < from + part ? PLAN.told : (share - part) / (1 - part);
  return { rubs: 1, own, way: within(PLAN.inked, own) * 1.25 - 0.25, tick: within(PLAN.ticked, own), gives: part > 0 ? within([from, from + part], share) : 0, on: within(PLAN.on, own) };
}

/** Straight on from an answer given on the plan: what is done is drawn already, and only the pen goes on. */
const GOES_ON = 2.1;
export const goingOnAt = (share: number): ReturnType<typeof planAt> => ({ own: share, way: 1, tick: 1, gives: 1, on: share, rubs: 1 });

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
  /** And for how many the line that was planned is rubbed out before that. */
  readonly rubs?: number;
  /** Nothing but the plan, in the middle of a scene: somebody was caught, and there is another line. */
  readonly isBend?: boolean;
  /** The next scene is for the bell tower, and that is seen first. */
  readonly hasBells?: boolean;
  /** Only a thing taken, by one who goes straight on. */
  readonly isTake?: boolean;
  /** It is blown, and stops at its height. */
  readonly isStopped?: boolean;
  /** The least the plan is shown for, for a line that takes so long to say. */
  readonly plan?: number;
  /** How long each of the escapes is, in their order. Then they take the closing shot's place, but for a thing just taken. */
  readonly escapes?: readonly number[];
  /** The scene's end has been seen already, before the offer that was just taken. */
  readonly isSeen?: boolean;
  /** The offer between rounds is made on the plan, which is held for it; and before that, what is at stake is seen. */
  readonly isOffer?: boolean;
  readonly hasStake?: boolean;
  /** The plan is on the picture already, with the offer just answered on it. */
  readonly isAnswered?: boolean;
  /** For whoever has asked their device for less motion: no way down into the drawing. */
  readonly isStill?: boolean;
  /** The next begins in the sky with a way in of its own, so there is no opening shot. */
  readonly isFlown?: boolean;
  /** Whoever is next goes on where this one left off: only a cut to them. */
  readonly isStraightOn?: boolean;
  /** Whoever is next climbs out of a chest as they are found (climbOut.ts). */
  readonly climbsOut?: boolean;
  /** Out with a thing in their paws: their face is seen, and what is said of it. */
  readonly isKept?: boolean;
  /** Nobody is next: it ends with the plan. */
  readonly isEnd?: boolean;
}

export function timelineOf({ hasThing, hasFriend = false, isLate, before = 0, told = 0, rubs = 0, plan = 0, isBend = false, isStopped = false, hasBells = false, isTake = false, escapes = [], isSeen = false, isOffer = false, hasStake = false, isAnswered = false, isStill = false, isFlown = false, isStraightOn = false, isEnd = false, isKept = false, climbsOut = false }: TimelineAsk): Timeline {
  const pace = isLate ? HURRIED : isEnd || isOffer ? 1 : Math.max(HURRIED, 1 - before * SHORTER);
  const one = (part: Exclude<Part, 'escape'>, seconds = SECONDS[part]): Piece => ({ part, seconds: seconds * pace, which: 0 });
  const isOut = escapes.length > 0;
  const pieces: Piece[] = (isStopped ? [one('caught'), one('stopped')] : isBend ? [one('plan', BENDS.seconds)] : isTake ? [one('closing')] : isStraightOn ? (isFlown ? [one('closing', WALKED)] : [one('opening', STRAIGHT_ON)]) : [
    ...((isOut && !hasThing && !isKept) || isSeen ? [] : [one('closing', hasFriend ? FREED : hasThing || isKept ? SECONDS.closing : WALKED)]),
    ...escapes.map((seconds, which): Piece => ({ part: 'escape', seconds: seconds * pace, which })),
    ...(isEnd ? [one('plan', FINISHED + told)] : isOut ? [one('opening', OUT_NEXT)] : ([...(hasStake && isOffer && !isAnswered ? (['stake'] as const) : []), 'plan', ...(isStill ? [] : (['down', 'above'] as const)), ...(hasBells && !isFlown && !isLate ? (['bells'] as const) : []), 'opening'] as const).filter((part) => part !== 'opening' || !isFlown).map((part) => one(part, part === 'plan' ? (isAnswered ? GOES_ON : planFor(isOffer, told) + told + rubs) : SECONDS[part]))),
  ]).map((piece) => (piece.part === 'opening' && climbsOut ? { ...piece, seconds: piece.seconds + CLIMBS_OUT } : piece)).map((piece) => (piece.part === 'plan' ? { ...piece, seconds: Math.max(piece.seconds, plan) } : piece));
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

/** How long a phrase is there to be read, in seconds, where nobody says it: so many letters a second, and a moment to begin. */
const [READ, BEGINS] = [17, 0.5];
export const toRead = (words: string): number => BEGINS + words.length / READ;

/** The share of the plan's time at which its second line takes over from the first; at an offer, which is what the time is for, sooner. */
const SECOND = { usual: 0.55, offer: 0.25 } as const;

/**
 * How far the telling over the plan has got, while a narrator may lengthen it. It never goes back: a plan made longer half
 * way through is, for a while, less far on, and would say its first line again, and lengthen itself again, for ever.
 */
export function createTelling(isOffer: boolean, told = 0, isAnswered = false, rubs = 0): { on(share: number): number; readonly line: 0 | 1; /** The share at which the second line begins. */ readonly second: number; least(since: number, seconds: number): number } {
  // What one has made so for another is told in the first line's time, so the second waits until it has been shown.
  const [part, usual] = [shareTold(told, isOffer), isOffer ? SECOND.offer : SECOND.usual];
  const first = shareRubbed(told, isOffer, rubs);
  const second = isAnswered ? 0 : first + (1 - first) * (told > 0 ? part + Math.max(PLAN.told, usual) * (1 - part) : usual);
  let furthest = 0;
  const line = () => (furthest < second ? 0 : 1);
  return {
    on: (share) => (furthest = Math.max(furthest, share)),
    get line() { return line(); },
    second,
    /** How long the plan has to be for the line said now, begun `since` seconds into it, to be heard out. */
    least: (since, seconds) => (line() ? since + seconds : (since + seconds) / second),
  };
}
