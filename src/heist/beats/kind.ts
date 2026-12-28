// What a kind of beat is. Each kind is a file in this folder and one line in `../beats.ts`.
import type { Beat, PlanItem } from '../plan';
import type { Friend } from '../friend';
import type { NamedRoom } from '../places';

/** What is so at a moment of play, for a beat to say whether it is done. */
export interface Now {
  /** The room the player is in, and its floor; undefined outside the castle. */
  room: string | undefined;
  /** Whether the beat's thing is in the player's hands. */
  hasItem: boolean;
  /** Whether a door the beat opens for a link is open (links.ts). */
  opened?: boolean;
  /** Whether the beat's own minigame has been begun and is over, however it went. */
  isGameOver?: boolean;
  /** How many hands a link's key has reached (links.ts): 1 once it is taken from its nail. */
  handed?: number;
  /** Whether the beat's friend has been let out. */
  isFree?: boolean;
}

export interface BeatKind {
  readonly kind: string;
  /** Whether a room can be the place of such a beat, and with what thing. Undefined if it cannot. */
  fits(place: NamedRoom): { item?: PlanItem } | undefined;
  /** What there is to do there, as the plan tells it: "the one with the big hearth". For whoever is to be let out, once their door is what is left to find, where that is from the player: "on the left". */
  act(place: NamedRoom, item: PlanItem | undefined, friend?: Friend, door?: string): string;
  isDone(beat: Beat, now: Now): boolean;
}
