// What a heist asks of a castle, as plain data (docs/HEIST.md, "What a heist asks"): Ed, 2026-12-27, "The heist decides
// the critical route(s), the generator fills in the rest." The plan is written first, from a seed; this is the part of
// it the castle is built round, and what the castle says back about what it could give. Agreed with the coordinator on
// PR #105, as the format the floor plan builder builds to (issue #94, part B).
import type { ThingKind } from '../play/carry';

/** Whether the plan cannot do without an ask, or would only like it. Musts are few: the gate, the crown, perhaps two more. */
export type Rank = 'must' | 'would like';

/** Who walks a stretch. The crew differ only in looks (Ed, 2026-12-27); the picture cuts between them. */
export type CrewName = 'fox' | 'bat' | 'mouse' | 'dachshund' | 'cat';

/**
 * What a stop is for, as the player will know it by what is in it (src/heist/places.ts names rooms the same way). `way`
 * is a bare room or corridor that the route only goes through, asked for so that a stage has something to name.
 */
export type StopPurpose =
  | 'gate hall' | 'crown room'
  | 'kitchen' | 'chapel' | 'library' | 'great hall' | 'stables' | 'guard room' | 'games room' | 'study' | 'bath room'
  | 'portrait gallery' | 'best bedchamber' | 'court' | 'way';

/**
 * Roughly where a stop is: how high (the ground floor, low, high, or the top floor), and what it is near, if that
 * matters. Rough on purpose: the generator resolves it to a floor, and its answer says which.
 */
export interface Whereabouts {
  height: 'ground' | 'low' | 'high' | 'top';
  near?: 'gate' | 'crown' | 'the stop before';
}

/** One place the plan goes to. Stops are listed in the order they are played. */
export interface Stop {
  /** "s1", "s2"…, for the ways and signs to name. */
  id: string;
  /** Whose stop it is. Each stretch is walked by one of the crew. */
  who: CrewName;
  /**
   * The first stop of each of the crew after the first is a `start`: where they are waiting when the picture cuts to
   * them. It is no beat. The first of the crew starts at the gate hall, which is a stop of its own.
   */
  isStart?: boolean;
  purpose: StopPurpose;
  where: Whereabouts;
  /** The room must be the only one its words could mean: the only chapel, or the only one on its floor. */
  isOnly: boolean;
  /** For a beat that picks something up: what, and on what kind of thing it stands ("Goblet" on a "Trestle table"). */
  thing?: { kind: ThingKind; on: string };
  /** Later: what a minigame there needs of the room ("two places to tie a rope", "a gallery over a hall"). Not built yet. */
  needs?: string[];
  rank: Rank;
}

/**
 * The way from one of a crew member's stops to their next: whether it climbs, and through how many rooms at most, so
 * that it stays a walk and not a tour. A second way is slower (longer, or by another stair), for a beat whose fact is not
 * there. Ways never join two of the crew.
 */
export interface Way {
  from: string;
  to: string;
  climb: 'level' | 'up' | 'down';
  /**
   * At most this many things passed between the two stops: rooms, stretches of corridor and stairs alike (#106). The
   * floor plan's builder gives about 8 on one floor and 13 for each floor climbed; ask for less and it will often not be.
   */
  mostRooms: number;
  rank: Rank;
  second?: { climb: 'level' | 'up' | 'down'; mostRooms: number; rank: Rank };
}

/**
 * Something at the forks of a way to know the way by, asked of the dressing: a thing that belongs in such a room or
 * corridor, never a marker. The words name the true ones. False ones stand at the same forks on a way the plan does not
 * take, and differ from the true ones, so that signs are never arrows. The castle may give one kind for another, and says.
 */
export interface Sign {
  /** The way at whose forks it stands, by its stops. */
  way: { from: string; to: string };
  /** True: on the way taken. False: on a way not taken, at the same forks. */
  isTrue: boolean;
  kind: 'tapestry' | 'shields' | 'banners' | 'statue' | 'painting';
  /** What it shows, where that tells it apart: a tapestry of a hunt, the arms of the second house. */
  subject?: string;
  rank: Rank;
}

/** All that a heist asks of one castle. */
export interface HeistAsk {
  /** The same seed always gives the same ask, and the same castle. */
  seed: number;
  /** In the order they first play: at most as many as the castle has paths to its top room (#106), 4 in the demo. */
  crew: CrewName[];
  stops: Stop[];
  ways: Way[];
  signs: Sign[];
}

/** What the castle gave for one ask, or why not. */
export type Given<T> = { asked: T; given: true; rooms: string[] } | { asked: T; given: false; why: string };

/**
 * What the castle says back, for the plan to be told from, in two parts (#106): the floor plan answers for the stops and
 * ways; whether each thing fitted, and where the signs hang, is known only once the rooms are furnished. Every ask appears
 * once, given or not. When a must cannot be given, the generator tries its next seeds a few times; then the beat is
 * dropped and the plan rewritten. A castle is always made.
 */
export interface PlanAnswer {
  /** Each stop's room and the floor it resolved to, or why there is none. */
  stops: (Given<Stop> & { floor?: number })[];
  /** Each way's rooms, first stop to last, or why there is none. */
  ways: Given<Way>[];
}

/** The second part of the answer, once the rooms are furnished. */
export interface FurnishedAnswer {
  /** Each stop's thing, as the stop asked it, in the stop's room, or why it does not fit. */
  things: Given<{ stop: string; thing: NonNullable<Stop['thing']> }>[];
  /** Each sign, with the rooms at whose forks it stands, or why not. */
  signs: Given<Sign>[];
}

export type HeistAnswer = PlanAnswer & FurnishedAnswer;
