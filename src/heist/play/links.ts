// The plan's links as they are played: a link's door opens for whoever comes up to it from the side it is barred on and swings open, its key is taken from its nail and handed on, its window's
// shutters swing back, and its room goes dark once its lamps are shot out. What they are made of is in `links.ts`; play.ts
// holds how far each has got, and asks these in each picture.
import { usedHere } from '../usedWords';
import { SLACK, type Deeds } from '../../deeds/deed';
import type { OpenCastle } from '../../castle/createCastle';
import type { NavGraph } from '../../guards/navigation';
import type { MinigamePlay } from '../../minigames/play';
import { turnBetween } from '../../guards/senses';
import { EYE_HEIGHT } from '../../player/measures';
import { type Player } from '../../player/movement';
import type { Clock } from '../clock';
import type { CrewName } from '../ask';
import { cue, sideFrom, type From } from '../guide';
import type { DoorInPlay, KeyInPlay, WindowInPlay } from '../live';
import { BEEN_HERE } from '../dogBreaks';
import type { LaidCells } from '../../minigames/push/cellsOnPage';
import { DOOR_LINES, doorLine, KEY_LINES, LINK_KEY, LINK_WINDOW, WINDOW_LINES } from '../links';
import { HEIST } from '../measures';
import { liftingBar, throughMouseDoor } from '../mouseDoor';
import type { Beat, LinkDoor, Plan } from '../plan';
import type { HeistNow, Spot } from './now';
import { VAULT } from '../vault';
import { givingKey, standsBefore } from '../keyScene';
import { liftDeed, openDeed, takeDeed, unlockDeed } from '../walkDeeds';

/** A link's door is opened by coming within this of it, in grid units (1.2 m), and swings open in so many seconds. */
export const [DOOR_REACH, DOOR_OPENS] = [0.6, 0.8];
/** How near a link's key, or one of the crew, the player comes to take it or hand it on; and how near to be told to. */
const [KEY_REACH, KEY_TOLD] = [LINK_KEY.reach, 4];
/** What is on the floor they are on, so far below their feet at the most, and so far over them. */
const isOnFloor = (high: number, feet: number) => high > feet - 0.4 && high < feet + 1.6;
/** Mouse goes in at her own door from so near: 1.7 m. */
const MOUSE_REACH = 0.85;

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
  /** What whoever is played can do at them, by a press. */
  readonly deeds: Deeds;
}

/** A link's locked door is unlocked by whoever has its key, come up to it from either side: it swings open over a moment, and is open from then on. */
export function openDoors(links: LinksNow, player: Player, seconds: number) {
  const { doors, castle, playing, deeds } = links;
  for (const one of doors) {
    const { at: [x, y, z] } = one.door;
    if (one.share > 0) continue;
    const [dx, dy] = [player.x - x, -player.z - y];
    // Only for whoever has its key, and in their own scene. A barred one is lifted by hand (`liftBar`).
    const key = one.door.lock === 'key' ? keyOf(links, one) : undefined;
    if (!key) continue;
    const isOnItsSide = key.handed === key.key.hands.length && key.key.hands.at(-1)!.who === playing;
    const far = Math.hypot(dx, dy) / DOOR_REACH;
    if (isOnItsSide && far <= SLACK && Math.abs(player.y - z) < 1.2 && deeds.offer(unlockDeed(key.key.door.toString(), { x, y: z, z: -y }, far)).isDone) {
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
/** The plan's doors that the links themselves keep shut, in their order: all but what Dog is to ram, which stands there by itself and is solid until she is through (dogBreaks.ts), and the strongroom's, which is the castle's own (src/castle/strongroom.ts). */
export const shutByLinks = (plan: Pick<Plan, 'doors'> | undefined): LinkDoor[] => (plan?.doors ?? []).filter(({ lock }) => lock !== 'ram' && lock !== 'strongroom');

const keyOf = ({ keys, plan }: LinksNow, one: DoorInPlay) => keys.find(({ key }) => plan?.doors?.[key.door] === one.door);

/** A key off its nail is in the paws for so many seconds. */
const IN_PAWS = 0.8;
/** Near enough to one of the crew for a key to be given. */
const isMet = (at: { x: number; y: number; z: number }, player: Player) => Math.hypot(at.x - player.x, at.z - player.z) <= KEY_REACH && Math.abs(at.y - player.y) < 1.2;

/**
 * A link's key is taken from its nail, by its button there, and handed on as two of its hands meet: in the scene it comes to the
 * next of them, whichever of the two is played walks up to the other, where they were left.
 */
export function handKeys({ keys, clock, playing, spots, deeds }: LinksNow, player: Player) {
  const near = (at: { x: number; y: number; z: number } | undefined) => at !== undefined && isMet(at, player);
  /** Its button, by the nail that it hangs from. */
  const isTaken = (one: KeyInPlay, { at } = one.key) => {
    const far = Math.abs(at.y - LINK_KEY.high - player.y) < 1.2 ? Math.hypot(at.x - player.x, at.z - player.z) / KEY_REACH : Infinity;
    return far <= SLACK && deeds.offer(takeDeed(`key ${one.key.door}`, at, far)).isDone;
  };
  for (const one of keys) {
    const { hands } = one.key;
    const next = hands[one.handed];
    if (!next || clock.beat < next.beat) continue;
    if (one.handed === 0 ? playing === next.who && isTaken(one) : (playing === hands[one.handed - 1].who && near(spots.get(next.who))) || (playing === next.who && near(spots.get(hands[one.handed - 1].who)))) {
      // Off its nail, it is in their paws for a moment.
      if (one.handed === 0) [one.inPaws, one.toBelt] = [true, IN_PAWS];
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

/** In the picture: so near to where one faces, to either side. */
const IN_PICTURE = 0.6;
/** What is on a wall, or in one, has it this near behind it. */
const ON_WALL = 0.35;

/** Whether whoever is played has a thing before their eyes: near, on this floor, about where they face, and nothing of the castle between. */
function hasInView({ castle }: Pick<LinksNow, 'castle'>, { x, y, z, yaw }: Player, at: { readonly x: number; readonly y: number; readonly z: number }): boolean {
  const [dx, dy, dz] = [at.x - x, at.y - (y + EYE_HEIGHT), at.z - z];
  const [level, far] = [Math.hypot(dx, dz), Math.hypot(dx, dy, dz)];
  if (level > KEY_TOLD || !isOnFloor(at.y, y)) return false;
  // As near as this it is told whichever way they turn.
  if (level > KEY_REACH * 2 && Math.abs(turnBetween(yaw, Math.atan2(-dx, -dz))) > IN_PICTURE) return false;
  const hit = far > 0 ? castle?.level.cast?.(x, y + EYE_HEIGHT, z, dx / far, dy / far, dz / far, far)?.distance : undefined;
  return hit === undefined || hit > far - ON_WALL;
}

/**
 * What is done with a link's key, given in place of the way's own line once it is before their eyes: "We take the key.",
 * "So the key goes over to our dog, just here.", "We unlock the door." Said sooner, it sent strangers to a wrong door and round a room for a key
 * (#429): till then it is the way there that is told, or in the key's own room where it hangs, from where they face (`from`).
 * Once seen it stays said for as long as they are by it, whichever way they turn.
 */
export function keyLine(links: LinksNow, player: Player, room: string | undefined, from?: From): string | undefined {
  const { keys, plan, doors, playing, clock, spots } = links;
  for (const one of keys) {
    const { hands, at } = one.key;
    const next = hands[one.handed];
    /** Whether it is before their eyes, or has been since they came by it. */
    const isSeen = (to: { x: number; y: number; z: number } | undefined, isBy = true) => {
      const isStill = to !== undefined && isBy && Math.hypot(to.x - player.x, to.z - player.z) <= KEY_TOLD && isOnFloor(to.y, player.y);
      const isSame = one.sees !== undefined && to !== undefined && one.sees.x === to.x && one.sees.z === to.z;
      one.sees = isStill && (isSame || hasInView(links, player, to)) ? { x: to.x, z: to.z } : undefined;
      return one.sees !== undefined;
    };
    if (!next) {
      const door = plan?.doors?.[one.key.door];
      const isShut = doors.some((own) => own.door === door && own.share === 0);
      if (door && isShut && playing === hands.at(-1)!.who && clock.beat === door.for && isSeen({ x: door.at[0], y: door.at[2] + EYE_HEIGHT, z: -door.at[1] }, room === door.room || room === door.other)) return KEY_LINES.open;
      continue;
    }
    if (clock.beat !== next.beat && !(one.handed === 0 && clock.beat >= next.beat)) continue;
    if (one.handed === 0) {
      // In its room: not through its wall from the next.
      if (playing !== next.who || room !== one.key.room) continue;
      return isSeen(at) ? KEY_LINES.near : KEY_LINES.hangs(sideFrom(from ?? { x: player.x, y: -player.z, facing: player.yaw }, { x: at.x, y: -at.z }));
    }
    const holder = hands[one.handed - 1].who;
    const eyeOf = (who: CrewName) => { const spot = spots.get(who); return spot && { x: spot.x, y: spot.y + EYE_HEIGHT * 0.7, z: spot.z }; };
    if (playing === next.who && isSeen(eyeOf(holder))) return KEY_LINES.near;
    if (playing === holder && isSeen(eyeOf(next.who))) return KEY_LINES.give(next.who);
  }
  return undefined;
}

/** What whoever comes after Dog sees at the way that she broke open for them, near it and on their own side of it; or where she shifted what was in it. */
export function beenHere({ plan, clock }: LinksNow, player: Player, room: string | undefined): string | undefined {
  const isNear = ([x, y]: readonly number[]) => Math.hypot(x - player.x, y + player.z) <= KEY_TOLD;
  const isBroken = plan?.doors?.some((door) => door.lock === 'ram' && door.for === clock.beat && room === door.other && isNear(door.at));
  // From the room that they come to her board by, too.
  const own = plan?.beats[clock.beat];
  const way = own ? [...own.route.through, own.where.room] : [];
  const isShifted = () => room !== undefined && plan?.beats.slice(0, clock.beat).some(({ game, links }) => {
    const link = game?.name === 'push' ? links?.find(({ beat, at }) => beat === clock.beat && isNear([at.x, -at.z])) : undefined;
    if (!link) return false;
    const { rooms } = game!.laid as LaidCells;
    return rooms.includes(room) || way[way.findIndex((one) => rooms.includes(one)) - 1] === room;
  });
  return isBroken || isShifted() ? BEEN_HERE : undefined;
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

/** A link's window is opened by whoever it was planned for, come up to it from inside in their own scene: they push its shutters back. */
export function openWindows({ windows, clock, playing, plan, deeds }: LinksNow, player: Player, seconds: number) {
  for (const one of windows) {
    const { inside, by } = one.window;
    if (one.share > 0 || clock.beat !== by || playing !== plan?.beats[by].who) continue;
    const far = Math.hypot(player.x - inside.x, player.z - inside.z) / LINK_WINDOW.reach;
    if (far <= SLACK && Math.abs(player.y - inside.y) < 1.2 && deeds.offer(openDeed(one.window, far)).isDone) {
      one.share = Math.min(1, seconds / DOOR_OPENS);
      cue('right');
    }
  }
}

/** A scene that whoever is played may begin at a link, in their own scene: what it is played with, and what is done if it cannot begin. */
export interface LinkScene {
  readonly make: Exclude<Parameters<MinigamePlay['begin']>[0], string>;
  /** It is no game of the beat's, which is still to come or is over, as it was before; and it takes no time. */
  readonly isAside?: boolean;
  notBegun?(): void;
}

/**
 * One kind of the plan's links, as it is played: what it does at each point of the heist, where it does anything there.
 * They are asked in the order of `LINK_KINDS`; for what is said near one, the first that has a line says it.
 */
export interface LinkKind {
  /** Put in play afresh from the plan, as the heist begins and begins again. */
  begin?(heist: HeistNow, links: LinksNow): void;
  /** Taken out of play, with the castle. */
  clear?(heist: HeistNow, links: LinksNow): void;
  /** The heist gone back to beat `i`: as those before it left them. */
  backTo?(heist: HeistNow, i: number): void;
  /** The plan has a backup in it now (lockedUp.ts): the same ones, as that plan has them. */
  backedUp?(heist: HeistNow): void;
  /** Leaving: nobody is kept behind one. */
  leave?(heist: HeistNow): void;
  /** In every picture of a plan, a change between scenes too. */
  swing?(links: LinksNow, seconds: number): void;
  /** In a picture of whoever is played, in their own scene, before anything is done at the links. */
  toBegin?(heist: HeistNow, seconds: number): void;
  /** The scenes whoever is played may begin at one, first to last; the first that begins is all of the picture. */
  scenes?(heist: HeistNow, player: Player): LinkScene[];
  /** And then, in the same picture: what they do to one, by its button there. */
  play?(links: LinksNow, player: Player, seconds: number): void;
  /** Whether the beat whose clock it is has opened one, for a beat that is done once it has. */
  isOpened?(heist: HeistNow): boolean;
  /** For a key: how many hands it has reached, if it is handed in the beat whose clock it is. */
  handed?(heist: HeistNow): number | undefined;
  /** Once the clock has gone on in a picture. */
  ticked?(links: LinksNow): void;
  /** Beat `beat` is over, however they got on. */
  ended?(heist: HeistNow, beat: number): void;
  /** Where beat `i` ends, if it is at one of these: `y` is the height of its way's end. */
  endOf?(heist: HeistNow, beat: Beat, i: number, y: number): { x: number; y: number; z: number } | undefined;
  /** What is said near one, given in place of the way's own line. */
  near?(heist: HeistNow, links: LinksNow, player: Player, room: string | undefined): string | undefined;
  /** What is said near one before the way's own line, which goes on after it. */
  first?(heist: HeistNow, links: LinksNow, player: Player, room: string | undefined): string | undefined;
}

/** A link's key, taken from its nail and handed on. */
export const KEYS: LinkKind = {
  begin(heist) { heist.keys = (heist.plan?.keys ?? []).map((key) => ({ key, handed: 0 })); },
  clear(heist) { heist.keys = []; },
  backTo(heist, i) { for (const one of heist.keys) one.handed = one.key.hands.filter(({ beat }) => beat < i).length; },
  backedUp(heist) { heist.keys.forEach((one, k) => { one.key = heist.plan!.keys![k]; }); },
  toBegin(heist) { comeToBeMet(heist); },
  swing({ keys }, seconds) {
    for (const one of keys) {
      if (one.toBelt === undefined || (one.toBelt -= seconds) > 0) continue;
      [one.toBelt, one.inPaws] = [undefined, false];
    }
  },
  scenes: giveKey,
  play(links, player) { handKeys(links, player); },
  // A beat in which a link's key comes to somebody is done only once it has.
  handed(heist) { return heist.keys.find(({ key }) => key.hands.some(({ beat: own }) => own === heist.clock.beat))?.handed; },
  endOf(heist, beat, i) {
    // Where a link's key is to be had next in this beat: under its nail, or where the one who has it, or the one it goes
    // to, was left. Once it has come to them, the beat's own end.
    const one = beat.hand !== undefined ? heist.keys.find(({ key: own }) => own.hands.some(({ beat: at }) => at === i)) : undefined;
    if (one && one.handed < beat.hand!) {
      const { hands, at, facing } = one.key;
      if (one.handed === 0) return { x: at.x + facing[0] * 0.5, y: at.y - LINK_KEY.high, z: at.z - facing[1] * 0.5 };
      const [holder, next] = [hands[one.handed - 1].who, hands[one.handed].who];
      const spot = heist.spots.get(beat.who === next ? holder : next);
      if (spot) return { x: spot.x, y: spot.y, z: spot.z };
    }
    return undefined;
  },
  // And near a link's key, what is done with it.
  near(heist, links, player, room) { return heist.clock.state === 'running' && !heist.leaving ? keyLine(links, player, room, heist.guiding?.room === room ? heist.guiding?.from : undefined) : undefined; },
};

/** The keys that somebody has, and who: from its nail until its door is open, or the beat that goes through it is over. */
export function keysHeld({ keys, plan, doors, clock }: Pick<HeistNow, 'keys' | 'plan' | 'doors' | 'clock'>): { one: KeyInPlay; who: CrewName }[] {
  return keys.flatMap((one) => {
    const { hands } = one.key;
    const door = plan?.doors?.[one.key.door];
    const isOfUse = door !== undefined && clock.beat <= door.for && !doors.some((own) => own.door === door && own.share > 0);
    return one.handed > 0 && isOfUse ? [{ one, who: hands[one.handed - 1].who }] : [];
  });
}

/** Two who are to have a key one after the other have met: it is given, to be seen. Where there is no room for that, `handKeys` has it handed on at once. */
function giveKey(heist: HeistNow, player: Player): LinkScene[] {
  const { castle, clock, playing, spots } = heist;
  if (!castle || !playing) return [];
  for (const one of heist.keys) {
    const { hands } = one.key;
    const [holder, next] = [hands[one.handed - 1], hands[one.handed]];
    if (!holder || !next || clock.beat < next.beat || (playing !== holder.who && playing !== next.who)) continue;
    const who = playing === next.who ? holder.who : next.who;
    const at = spots.get(who);
    if (!at || heist.prisoners.has(who) || heist.away.has(who) || !isMet(at, player)) continue;
    const stands = standsBefore(castle.level, at, player);
    if (!stands) continue;
    const from = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
    return [{ isAside: true, make: () => givingKey(one, castle.level, from, stands, playing, { who, at }, () => { one.handed++; cue('right'); }) }];
  }
  return [];
}

/** Whoever is to be brought a key in the beat that begins has come to where they are met, though a scene further back left them elsewhere. */
function comeToBeMet(heist: HeistNow) {
  if (!heist.plan || !heist.graph || heist.metFor === heist.clock.beat) return;
  heist.metFor = heist.clock.beat;
  const met = metIn(heist.plan, heist.keys, heist.clock.beat);
  const own = met && heist.spots.get(met.who);
  if (!own || heist.prisoners.has(met.who)) return;
  const [x, y, z] = [heist.graph.x[met.place], heist.graph.height[met.place], -heist.graph.y[met.place]];
  if (Math.hypot(x - own.x, z - own.z) < HEIST.reach && (Number.isNaN(y) || Math.abs(y - own.y) < 1)) return;
  heist.spots.set(met.who, { x, y: Number.isNaN(y) ? (heist.graph.floor[met.place] - 1) * 2 : y, z, yaw: own.yaw });
}

/** A link's door: barred, with a mouse door in it, or locked; shut, and solid, until it is wholly open. */
export const DOORS: LinkKind = {
  // The links' doors: shut and barred again, and solid (the castle's shut ways) until they are wholly open.
  begin(heist) {
    for (const { door } of heist.doors) heist.castle?.shut.delete(door);
    heist.doors = shutByLinks(heist.plan).map((door) => ({ door, share: 0 }));
    for (const { door } of heist.doors) heist.castle?.shut.add(door);
  },
  clear(heist) {
    for (const { door } of heist.doors) heist.castle?.shut.delete(door);
    heist.doors = [];
  },
  // And whatever those beats open is open: the links' doors, with their keys handed on.
  backTo(heist, i) {
    for (const one of heist.doors) if (one.door.by < i) {
      one.share = 1;
      heist.castle?.shut.delete(one.door);
    }
  },
  backedUp(heist) {
    const doors = shutByLinks(heist.plan);
    heist.doors.forEach((one, k) => {
      const isShut = heist.castle!.shut.delete(one.door);
      one.door = doors[k];
      if (isShut) heist.castle!.shut.add(one.door);
    });
  },
  // Getting out, nobody is kept behind a door that was never opened: the crew unbar what is in their way.
  leave(heist) {
    for (const one of heist.doors) {
      one.share = 1;
      heist.castle?.shut.delete(one.door);
    }
  },
  swing(links, seconds) { swingDoors(links, seconds); },
  scenes(heist, player) { return [...(heist.playing === 'mouse' ? goIn(heist, player) : []), ...liftBar(heist, player)]; },
  play(links, player, seconds) { openDoors(links, player, seconds); },
  isOpened(heist) { return heist.doors.some(({ door, share, isHeld }) => door.by === heist.clock.beat && share > 0 && !isHeld); },
  // A door that was to be unbarred in it is open, however they got on: whoever it was for would be stuck before it.
  ended(heist, beat) {
    for (const one of heist.doors) if (one.door.by === beat && one.share === 0) {
      one.share = 1;
      heist.castle?.shut.delete(one.door);
    }
  },
  // A door to unbar is reached on its barred side, close enough to lift the bar.
  endOf(heist, beat, i, y) {
    const door = beat.kind === 'unbar' ? heist.doors.find(({ door: own }) => own.by === i)?.door : undefined;
    return door && { x: door.at[0] + door.out[0] * DOOR_REACH * 0.6, y, z: -(door.at[1] + door.out[1] * DOOR_REACH * 0.6) };
  },
  // In the room of a door to unbar, the line is that and no more: the door is there to be seen.
  // So for whoever opens one, sent for it or passing it anyway, while they are in the room it is barred from.
  near(heist, _links, _player, room) {
    return heist.clock.state !== 'running' || heist.leaving?.isBlown ? undefined : heist.doors.flatMap(({ door, share }) => {
      if (door.by !== heist.clock.beat || share > 0 || (door.lock !== undefined && door.lock !== 'bar')) return [];
      return door.isMouses && heist.playing === 'mouse' && room === door.other ? [DOOR_LINES.mouses] : room === door.room ? [doorLine(heist.names?.get(door.other))] : [];
    })[0];
  },
};

/**
 * Whoever is played, come up to a barred door from the side it is barred on: as they press its button they take hold of the
 * bar, and lift it for as long as it is held; then the door swings open, and stays so (#366: it unbarred itself, and with what?).
 */
function liftBar(heist: HeistNow, player: Player): LinkScene[] {
  const farOf = ({ door: { at: [x, y] } }: DoorInPlay) => Math.hypot(player.x - x, -player.z - y) / DOOR_REACH;
  const one = heist.doors.find((door) => farOf(door) <= SLACK && isBarredHere(door, player));
  if (!one || !heist.castle || !heist.playing || !heist.plan) return [];
  // The thumb goes on holding it in the scene: that offers the same one.
  if (!heist.deeds.offer(liftDeed(one.door, 0, farOf(one))).isPressed) return [];
  const { level } = heist.castle;
  const who = heist.playing;
  return [{ make: () => liftingBar(one, level, player, heist.plan!.beats[one.door.for].who as CrewName, who), notBegun() { one.share = 0.01; } }];
}

/** Whether a door has its bar on, and whoever is played is on that side of it. */
const isBarredHere = ({ door: { lock, at: [x, y, z], out }, share }: DoorInPlay, player: Player) => (lock === undefined || lock === 'bar') && share === 0
  && (player.x - x) * out[0] + (-player.z - y) * out[1] > 0 && Math.abs(player.y - z) < 1.2;

/** Mouse, come up to a door with a mouse door in it, from the side that it is not barred on: in she goes, and has the bar off. */
function goIn(heist: HeistNow, player: Player): LinkScene[] {
  const one = heist.doors.find(({ door: { isMouses, by, at: [x, y, z], out }, share }) => isMouses && by === heist.clock.beat && share === 0
    && Math.hypot(player.x - x, -player.z - y) <= MOUSE_REACH && (player.x - x) * out[0] + (-player.z - y) * out[1] < 0 && Math.abs(player.y - z) < 1.2);
  if (!one || !heist.castle) return [];
  const { level } = heist.castle;
  return [{ make: () => throughMouseDoor(one, level, player, heist.plan!.beats[one.door.for].who as CrewName) }];
}

/** A link's window, opened from inside for whoever comes in at it. */
export const WINDOWS: LinkKind = {
  begin(heist) { heist.windows = (heist.plan?.windows ?? []).map((window) => ({ window, share: 0 })); },
  clear(heist) { heist.windows = []; },
  backedUp(heist) { heist.windows.forEach((one, k) => { one.window = heist.plan!.windows![k]; }); },
  leave(heist) { for (const one of heist.windows) one.share = 1; },
  play(links, player, seconds) { openWindows(links, player, seconds); },
  isOpened(heist) { return heist.windows.some(({ window, share }) => window.by === heist.clock.beat && share > 0); },
  // A window to open is reached from inside, where Bat comes down.
  endOf(heist, beat, i) {
    const window = beat.kind === 'unlatch' ? heist.windows.find(({ window: own }) => own.by === i)?.window : undefined;
    return window && { ...window.inside };
  },
  near(heist, _links, _player, room) { return heist.clock.state === 'running' && !heist.leaving?.isBlown && heist.windows.some(({ window, share }) => window.by === heist.clock.beat && share === 0 && room === window.room) ? WINDOW_LINES.near : undefined; },
};

/** The way that Dog breaks open for another of the crew (dogBreaks.ts), or shifts the sacks out of (dogsPlace.ts): only what is said at it is a link's. */
export const CLEARED: LinkKind = {
  // Whoever comes after her sees whose work the way is, and still which way to go.
  // Who has been here before them: Dog's broken doors and shifted sacks, and what any other has made for this scene (usedWords.ts).
  first(heist, links, player, room) { return heist.clock.state === 'running' && !heist.leaving?.isBlown ? beenHere(links, player, room) ?? (links.plan ? usedHere(links.plan, links.clock.beat, player.x, -player.z, ({ kind }) => kind !== 'draught' || heist.hasBrewed) : undefined) : undefined; },
};

/** A room's lamps shot out for another to cross dark. */
export const DARKS: LinkKind = {
  begin(_heist, { dark }) { dark.clear(); },
  clear(_heist, { dark }) { dark.clear(); },
  // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
  ticked(links) { darken(links); },
};

/** The kinds of link, in the order that they are asked: a new kind is one more. */
export const LINK_KINDS: readonly LinkKind[] = [KEYS, DOORS, WINDOWS, CLEARED, DARKS, VAULT];
