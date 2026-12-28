// The plan's links as they are played (#386: moved out of play.ts as they were): a link's door opens for whoever comes up
// to it from the side it is barred on and swings open, its key is taken from its nail and handed on, its window's
// shutters swing back, and its room goes dark once its lamps are shot out. What they are made of is in `links.ts`; play.ts
// holds how far each has got, and asks these in each picture.
import type { OpenCastle } from '../castle/createCastle';
import type { NavGraph } from '../guards/navigation';
import { type Player } from '../player/movement';
import type { Clock } from './clock';
import type { CrewName } from './ask';
import { cue } from './guide';
import type { DoorInPlay, KeyInPlay, WindowInPlay } from './live';
import { BEEN_HERE } from './dogBreaks';
import { KEY_LINES, LINK_KEY, LINK_WINDOW } from './links';
import type { LinkDoor, Plan } from './plan';
import type { Spot } from './play';

/** A link's door is opened by coming within this of it, in grid units (1.2 m), and swings open in so many seconds. */
export const [DOOR_REACH, DOOR_OPENS] = [0.6, 0.8];
/** How near a link's key, or one of the crew, the player comes to take it or hand it on; and how near to be told to. */
const [KEY_REACH, KEY_TOLD] = [LINK_KEY.reach, 4];

/** What the links are played with, as the heist has it just now. */
export interface LinksNow {
  readonly plan: Plan | undefined;
  readonly castle: OpenCastle | undefined;
  readonly graph: NavGraph | undefined;
  readonly doors: readonly DoorInPlay[];
  readonly keys: readonly KeyInPlay[];
  readonly windows: readonly WindowInPlay[];
  /** The rooms whose lamps are out. */
  readonly dark: Set<string>;
  readonly clock: Clock;
  readonly playing: CrewName | undefined;
  /** Where each of the crew was left. */
  readonly spots: ReadonlyMap<CrewName, Spot>;
}

/**
 * A link's door opens for whoever comes up to it from the side it is barred on: the bar lifted off, and the door
 * swung open over a moment, and open from then on. From the other side it stays shut.
 */
export function openDoors(links: LinksNow, player: Player, seconds: number) {
  const { doors, castle, playing } = links;
  for (const one of doors) {
    const { at: [x, y, z] } = one.door;
    if (one.share > 0) continue;
    const [dx, dy] = [player.x - x, -player.z - y];
    // A locked one opens from either side, but only for whoever has its key, and in their own scene.
    // A barred one is lifted by hand (play.ts `liftBar`), and does not open by itself (#366: it then unbarred itself).
    const key = one.door.lock === 'key' ? keyOf(links, one) : undefined;
    if (!key) continue;
    const isOnItsSide = key.handed === key.key.hands.length && key.key.hands.at(-1)!.who === playing;
    if (isOnItsSide && Math.hypot(dx, dy) <= DOOR_REACH && Math.abs(player.y - z) < 1.2) {
      one.share = Math.min(1, seconds / DOOR_OPENS);
      // A slow picture may open it wholly at once.
      if (one.share === 1) castle?.shut.delete(one.door);
      cue('right');
    }
  }
}

/** The links' doors that are still barred, by their places on the graph. */
export function barredNow({ graph, doors }: LinksNow): Map<number, DoorInPlay> {
  const own = graph;
  return new Map(!own ? [] : doors.filter(({ share }) => share === 0).flatMap((one) => {
    const [x, y, z] = one.door.at;
    const id = own.kind.findIndex((kind, k) => kind === 'way' && own.floor[k] === Math.round(z / 2) + 1 && Math.hypot(own.x[k] - x, own.y[k] - y) < 0.01);
    return id < 0 ? [] : [[id, one] as const];
  }));
}

/**
 * Once the beat with a link's shot is done, its room's lamps are out, and stay out till the castle begins anew: put out
 * where the castle keeps which of its candles are (snuffed.ts), as Bat's swoop puts them, so that the flames, the light on
 * the stone and the guards' eyes all know.
 */
export function darken({ plan, castle, clock, dark }: LinksNow) {
  if (!plan || !castle) return;
  for (const { room, by } of plan.darks ?? []) {
    if (clock.beat <= by || dark.has(room)) continue;
    dark.add(room);
    castle.snuffed.putRoom(room);
  }
}

/** The key of a locked door. */
/** The plan's doors that the links themselves keep shut, in their order: all but what Dog is to ram, which stands there by itself and is solid until she is through (dogBreaks.ts). */
export const shutByLinks = (plan: Pick<Plan, 'doors'> | undefined): LinkDoor[] => (plan?.doors ?? []).filter(({ lock }) => lock !== 'ram');

const keyOf = ({ keys, plan }: LinksNow, one: DoorInPlay) => keys.find(({ key }) => plan?.doors?.[key.door] === one.door);

/**
 * A link's key is taken by walking up to its nail, and handed on as two of its hands meet: in the scene it comes to the
 * next of them, whichever of the two is played walks up to the other, where they were left.
 */
export function handKeys({ keys, clock, playing, spots }: LinksNow, player: Player) {
  const near = (at: { x: number; y: number; z: number } | undefined, high = at?.y ?? 0) => at !== undefined && Math.hypot(at.x - player.x, at.z - player.z) <= KEY_REACH && Math.abs(high - player.y) < 1.2;
  for (const one of keys) {
    const { hands, at } = one.key;
    const next = hands[one.handed];
    if (!next || clock.beat < next.beat) continue;
    if (one.handed === 0 ? playing === next.who && near(at, at.y - LINK_KEY.high) : (playing === hands[one.handed - 1].who && near(spots.get(next.who))) || (playing === next.who && near(spots.get(hands[one.handed - 1].who)))) {
      one.handed++;
      cue('right');
    }
  }
}

/**
 * Who is to be met in a beat, for a key to be handed to them, and at which place of the graph: where the way there ends,
 * which is where their own next one begins. They may have been left somewhere else, by a scene further back.
 */
export function metIn({ beats }: Pick<Plan, 'beats'>, keys: LinksNow['keys'], beat: number): { who: CrewName; place: number } | undefined {
  const own = beats[beat];
  const to = keys.flatMap(({ key: { hands } }) => hands).find((hand) => hand.beat === beat && hand.who !== own?.who);
  return to && { who: to.who, place: own.route.path.at(-1)! };
}

/** What is done with a link's key, given in place of the way's own line while it is near: "We take the key.", "So the key goes to Dog.", "We unlock the door." */
export function keyLine({ keys, plan, doors, playing, clock, spots }: LinksNow, player: Player, room: string | undefined): string | undefined {
  const isNear = (at: { x: number; z: number } | undefined) => at !== undefined && Math.hypot(at.x - player.x, at.z - player.z) <= KEY_TOLD;
  for (const one of keys) {
    const { hands } = one.key;
    const next = hands[one.handed];
    if (!next) {
      const door = plan?.doors?.[one.key.door];
      const isShut = doors.some((own) => own.door === door && own.share === 0);
      if (door && isShut && playing === hands.at(-1)!.who && clock.beat === door.for && isNear({ x: door.at[0], z: -door.at[1] })) return KEY_LINES.open;
      continue;
    }
    if (clock.beat !== next.beat && !(one.handed === 0 && clock.beat >= next.beat)) continue;
    // In its room: not through its wall from the next.
    if (one.handed === 0 && playing === next.who && room === one.key.room) return KEY_LINES.near;
    if (one.handed > 0 && playing === next.who && isNear(spots.get(hands[one.handed - 1].who))) return KEY_LINES.near;
    if (one.handed > 0 && playing === hands[one.handed - 1].who && isNear(spots.get(next.who))) return KEY_LINES.give(next.who);
  }
  return undefined;
}

/** What whoever comes after Dog sees at the way that she broke open for them, near it and on their own side of it. */
export function beenHere({ plan, clock }: LinksNow, player: Player, room: string | undefined): string | undefined {
  const isNear = ([x, y]: readonly number[]) => Math.hypot(x - player.x, y + player.z) <= KEY_TOLD;
  return plan?.doors?.some((door) => door.lock === 'ram' && door.for === clock.beat && room === door.other && isNear(door.at)) ? BEEN_HERE : undefined;
}

/** A door once begun swings on open in every picture, through a change too, for the scene often ends as it is opened. */
export function swingDoors({ doors, windows, castle }: LinksNow, seconds: number) {
  for (const one of doors) {
    if (one.share <= 0 || one.share >= 1 || one.isHeld) continue;
    one.share = Math.min(1, one.share + seconds / DOOR_OPENS);
    if (one.share === 1) castle?.shut.delete(one.door);
  }
  for (const one of windows) if (one.share > 0 && one.share < 1) one.share = Math.min(1, one.share + seconds / DOOR_OPENS);
}

/** A link's window opens for whoever it was planned for, come up to it from inside in their own scene: its shutters swing back. */
export function openWindows({ windows, clock, playing, plan }: LinksNow, player: Player, seconds: number) {
  for (const one of windows) {
    const { inside, by } = one.window;
    if (one.share > 0 || clock.beat !== by || playing !== plan?.beats[by].who) continue;
    if (Math.hypot(player.x - inside.x, player.z - inside.z) <= LINK_WINDOW.reach && Math.abs(player.y - inside.y) < 1.2) {
      one.share = Math.min(1, seconds / DOOR_OPENS);
      cue('right');
    }
  }
}
