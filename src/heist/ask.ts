// What a heist asks of a castle, as plain data (docs/HEIST.md, "What a heist asks"): Ed, 2026-12-27, "The heist decides
// the critical route(s), the generator fills in the rest." The plan is written first, from a seed; this is the part of
// it the castle is built round, and what the castle says back about what it could give.
//
// Types only, for now: the floor plan builder builds to them (issue #94, part B), and the heist fills them (part A).
import type { ThingKind } from '../play/carry';

/** Whether the plan cannot do without an ask, or would only like it. What cannot be given is dropped, lowest first. */
export type Rank = 'must' | 'would like';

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
 * matters. Rough on purpose: the floor plan builder places it.
 */
export interface Whereabouts {
  height: 'ground' | 'low' | 'high' | 'top';
  near?: 'gate' | 'crown' | 'the stop before';
}

/** One place the plan goes to, in the order it is played. The first is always the gate hall. */
export interface Stop {
  /** "s1", "s2"…, for the ways and signs to name. */
  id: string;
  purpose: StopPurpose;
  where: Whereabouts;
  /** For a beat that picks something up: what, and on what kind of thing it stands ("Goblet" on a "Trestle table"). */
  thing?: { kind: ThingKind; on: string };
  rank: Rank;
}

/**
 * The way from one stop to the next: whether it climbs, and through how many rooms at most, so that it stays a walk and
 * not a tour. A second way is slower (longer, or by another stair), for a beat whose fact is not there.
 */
export interface Way {
  from: string;
  to: string;
  climb: 'level' | 'up' | 'down';
  /** At most this many rooms between the two stops. */
  mostRooms: number;
  rank: Rank;
  second?: { climb: 'level' | 'up' | 'down'; mostRooms: number; rank: Rank };
}

/**
 * Something at each fork of a way to know the way by, asked of the dressing: the words name it, and the walker that knows
 * only the words should then never guess. The castle may give one kind for another, and says which.
 */
export interface Sign {
  /** The way it is on, by its stops. */
  way: { from: string; to: string };
  kind: 'tapestry' | 'shields' | 'banners' | 'statue' | 'painting';
  /** What it shows, where that tells it apart: a tapestry of a hunt, the arms of the second house. */
  subject?: string;
  rank: Rank;
}

/** All that a heist asks of one castle. */
export interface HeistAsk {
  /** The same seed always gives the same ask, and the same castle. */
  seed: number;
  stops: Stop[];
  ways: Way[];
  signs: Sign[];
}

/** What the castle gave for one ask, or why not. */
export type Given<T> = { asked: T; given: true; rooms: string[] } | { asked: T; given: false; why: string };

/** What the castle says back, for the plan to be told from. Every ask appears once, given or not. */
export interface HeistAnswer {
  /** Each stop's room, or why there is none. */
  stops: Given<Stop>[];
  /** Each way's rooms, first stop to last, or why there is none. */
  ways: Given<Way>[];
  /** Each sign, with the rooms at whose forks it stands, or why not. */
  signs: Given<Sign>[];
}
