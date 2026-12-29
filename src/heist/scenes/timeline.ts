// When each part of a change between two scenes is: what the scene was for, seen to be done; the plan on the tavern's
// table, where the way just walked is inked in and the pen goes on to who is next; down into the drawing, on to the real
// castle; and whoever it is, from a wide shot in to behind their shoulder. And at the end of a heist, how each of the crew
// gets away, and the plan as far as they got. Plain numbers, in seconds.
/** `stake` is what the next round has, seen in its room before the offer. `bells` is up the bell tower that the next scene is for, and down it. `caught` and `stopped` are the end of a plan that is blown: a guard has them by the collar, and there the picture stops. */
export type Part = 'closing' | 'escape' | 'plan' | 'down' | 'above' | 'opening' | 'caught' | 'stopped' | 'bells' | 'stake';

/** How long each part is. With a thing taken there is more to see than where a walk only ends. */
const SECONDS: Readonly<Record<Exclude<Part, 'escape' | 'plan'>, number>> = { closing: 3.1, down: 1.1, above: 0.45, opening: 2.2, caught: 0.95, stopped: 3.8, bells: 3.2, stake: 2.6 };
const WALKED = 2.1;
/** Somebody let out: the door, a few steps, a hug or a bow, and what they say. */
export const FREED = 5.4;
/** Between two who are getting out, one who is still inside is gone on to at once. */
/** With no plan between, whoever is next is seen for a little longer, and who they are is said. */
const STRAIGHT_ON = 3;
/** And one who first climbs out of what she rode in by, for so much longer. */
const CLIMBS_OUT = 1.6;
const OUT_NEXT = 1.5;
/** What one has made so for another, told on the plan: a key pushed over, a rope let down, a friend's pawn put there; and somebody led off. */
export const TOLD = { gives: 1.7, leadsOff: 2.6 } as const;
/** Where a scene did not go by the plan: its line is rubbed out first, in so many seconds, and then the way that it went is drawn. */
export const RUBS_FOR = 1.4;
/** And in the middle of a scene, with somebody caught: only that, on the plan, and then on with whoever comes for them. The line is rubbed out, and the other drawn, over these shares of it. */
const BENDS = { told: 2.4, seconds: 4, rubs: [0.06, 0.36], draws: [0.42, 0.9] } as const;
/** What is said of the scene just done has the plan to itself for so long, in seconds; it is ticked by then. */
const DONE = 1.9;
const TICKS = [0.25, 0.75] as const;
/** The biggest choice in the game is drawn for so long, and longer with something told before it, for its words come after that. */
const [OFFERED, OFFERED_THEN] = [3.9, 4.6];
/** At the end of a heist it stays so long, after what is said of it. */
const ENDS = 1.6;
const within = ([from, to]: readonly [number, number], x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

export interface PlanAsk { readonly told: number; readonly rubs: number; readonly isOffer: boolean; readonly isAnswered: boolean; readonly isBend: boolean; readonly isEnd: boolean; readonly pace: number }
/** What is drawn on the plan at a time of it, but for what is told of the next scene: each from 0 to 1. */
export interface Settled { readonly tick: number; readonly gives: number; readonly rubs: number; readonly draws: number; readonly on: number }

/** The plan's own clock: first what is said of the scene just done, with whatever came of it, and then what is to come. All in seconds from when the plan is there. */
export interface PlanClock {
  /** When what is to come begins to be told, and how long the plan stays for all of it. */
  readonly begins: number;
  readonly seconds: number;
  /** What is said of the scene just done takes so long: the rest waits for it. */
  hears(seconds: number): void;
  /** It is hurried on to what is to come. */
  hurries(time: number): void;
  /** What is to come has been told by then, and not before. */
  staysTill(time: number): void;
  drawn(time: number): Settled;
}

export function createPlanClock({ told, rubs, isOffer, isAnswered, isBend, isEnd, pace }: PlanAsk): PlanClock {
  let begins = isAnswered ? 0 : isBend ? BENDS.told : (DONE + rubs + told) * pace;
  let after = isBend ? BENDS.seconds - BENDS.told : isOffer ? (told ? OFFERED_THEN : OFFERED) : isEnd ? ENDS : 0;
  return {
    get begins() { return begins; },
    get seconds() { return begins + after; },
    hears(seconds) { begins = Math.max(begins, seconds); },
    hurries(time) { begins = Math.min(begins, time); },
    staysTill(time) { after = Math.max(0, time - begins); },
    drawn(time) {
      if (isBend) { const share = time / (begins + after); return { tick: 1, gives: 1, rubs: within(BENDS.rubs, share), draws: within(BENDS.draws, share), on: 0 }; }
      if (time >= begins) return { tick: 1, gives: 1, rubs: 1, draws: 1, on: after ? Math.min(1, (time - begins) / (isEnd ? 1.3 : after * 0.92)) : 1 };
      // The line that was is rubbed out and the other drawn first, then the tick, and then what was made so for another.
      const [first, own] = [rubs * pace, time - rubs * pace];
      return { rubs: first ? within([0, first * 0.55], time) : 1, draws: first ? within([first * 0.5, first], time) : 1, tick: within(TICKS, own), gives: told ? within([TICKS[1], TICKS[1] + told * pace], own) : 1, on: 0 };
    },
  };
}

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
  /** Nothing but the plan, in the middle of a scene: somebody was caught, and there is another line. */
  readonly isBend?: boolean;
  /** The next scene is for the bell tower, and that is seen first. */
  readonly hasBells?: boolean;
  /** Only a thing taken, by one who goes straight on. */
  readonly isTake?: boolean;
  /** It is blown, and stops at its height. */
  readonly isStopped?: boolean;
  /** How long the plan is shown for, by its own clock (`createPlanClock`). */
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

/** How quickly a change goes, of its usual. */
export const paceOf = ({ isLate, before = 0, isEnd = false, isOffer = false }: Pick<TimelineAsk, 'isLate' | 'before' | 'isEnd' | 'isOffer'>): number => (isLate ? HURRIED : isEnd || isOffer ? 1 : Math.max(HURRIED, 1 - before * SHORTER));

export function timelineOf({ hasThing, hasFriend = false, isLate, before = 0, plan = DONE, isBend = false, isStopped = false, hasBells = false, isTake = false, escapes = [], isSeen = false, isOffer = false, hasStake = false, isAnswered = false, isStill = false, isFlown = false, isStraightOn = false, isEnd = false, isKept = false, climbsOut = false }: TimelineAsk): Timeline {
  const pace = paceOf({ isLate, before, isEnd, isOffer });
  const one = (part: Exclude<Part, 'escape' | 'plan'>, seconds = SECONDS[part]): Piece => ({ part, seconds: seconds * pace, which: 0 });
  const onThePlan: Piece = { part: 'plan', seconds: plan, which: 0 };
  const isOut = escapes.length > 0;
  const pieces: Piece[] = (isStopped ? [one('caught'), one('stopped')] : isBend ? [onThePlan] : isTake ? [one('closing')] : isStraightOn ? (isFlown ? [one('closing', WALKED)] : [one('opening', STRAIGHT_ON)]) : [
    ...((isOut && !hasThing && !isKept) || isSeen ? [] : [one('closing', hasFriend ? FREED : hasThing || isKept ? SECONDS.closing : WALKED)]),
    ...escapes.map((seconds, which): Piece => ({ part: 'escape', seconds: seconds * pace, which })),
    ...(isEnd ? [onThePlan] : isOut ? [one('opening', OUT_NEXT)] : ([...(hasStake && isOffer && !isAnswered ? (['stake'] as const) : []), 'plan', ...(isStill ? [] : (['down', 'above'] as const)), ...(hasBells && !isFlown && !isLate ? (['bells'] as const) : []), 'opening'] as const).filter((part) => part !== 'opening' || !isFlown).map((part) => (part === 'plan' ? onThePlan : one(part)))),
  ]).map((piece) => (piece.part === 'opening' && climbsOut ? { ...piece, seconds: piece.seconds + CLIMBS_OUT } : piece));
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
