// The great prize in a heist, in play: spoken of by whoever passes it before its time, and walked out jingling once it is
// theirs, with who hears it. And what else is taken: by whom, the best of it, and a set's pieces as they are passed.
import { byGreatness } from '../loot';
import { metres } from '../../scale';
import type { Player } from '../../player/movement';
import type { ThingToTake, Carried } from '../live';
import { doesJingle, withCarriedOut } from '../carryOut';
import { createJingling, JINGLE } from '../jingle';
import { setSays, setTakenWords } from '../sets';
import { reachOf } from '../inReach';
import { SLACK } from '../../deeds/deed';
import { takeDeed } from '../walkDeeds';
import { cue } from '../guide';
import type { CrewName } from '../ask';
import type { Noise } from '../../guards/gaoler';
import { asleepIn } from '../../guards/live';
import { isGreatPrize, type ThingKind } from '../../play/carry';
import { laterWords } from '../scenes/words';
import type { HeistNow } from './now';
import type { HeardAt } from '../../sounds/ears';
import type { Where } from './where';

/** The great prize is spoken of by whoever passes within so much of it, 5 m, before its time. */
const PRIZE_SEEN = 2.5;
/** Out with it, at the end of the way within so much, or after so many seconds in the room. */
const WELL_IN = { near: metres(0.9), seconds: 1.6 } as const;
/** How loud and how high the bell and the crown are. */
const JINGLES = { tinkles: { bell: { loud: 0.1, pitch: 2.9 }, crown: { loud: 0.3, pitch: 2.4 } }, rings: { bell: { loud: 0.45, pitch: 1.9 }, crown: { loud: 1.1, pitch: 1.7 } } } as const;
/** How long a beat's place is said done, in seconds. */
export const ARRIVED = 2;

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface PrizeTools extends Pick<Where, 'placeOf'> {
  speak(who: CrewName, words: string, isUrgent?: boolean): void;
}

export function createPrize(heist: HeistNow, { speak, placeOf }: PrizeTools) {
  /** The great prize, passed before its time: it is for last, and whoever passes it says so, once. */
  function passThePrize({ x, y, z }: Player) {
    if (heist.hasSeenPrize || heist.leaving || !heist.playing || !heist.castle || heist.plan?.beats.slice(0, heist.clock.beat + 1).some(({ item }) => item && isGreatPrize(item.kind))) return;
    const prize = heist.things.find(({ kind, isTaken }) => isGreatPrize(kind) && !isTaken);
    if (!prize || Math.abs(prize.at.y - y) > 1.5) return;
    const [dx, dy, dz] = [prize.at.x - x, prize.at.y + 0.1 - (y + 0.7), prize.at.z - z];
    const far = Math.hypot(dx, dy, dz);
    // What it stands on may be in the way of its foot, but no wall.
    if (far > PRIZE_SEEN || heist.castle.level.cast?.(x, y + 0.7, z, dx / far, dy / far, dz / far, far - 0.3) !== undefined) return;
    heist.hasSeenPrize = true;
    speak(heist.playing, laterWords(prize.kind));
  }

  /** What jingles is not out yet, though it is theirs, as the last beat is done: they walk on with it (carryOut.ts). */
  function walkItOut(thing: ThingToTake | undefined, player: Player, room: string | undefined) {
    if (!heist.plan || !heist.castle || heist.leaving || heist.jingling || heist.clock.beat !== heist.plan.beats.length - 1 || !thing?.isTaken || !doesJingle(thing.kind, heist.castle.dressed)) return;
    const { dressed } = heist.castle;
    heist.plan = withCarriedOut(heist.plan, { graph: heist.graph!, storeys: dressed.storeys, names: heist.names!, marks: heist.marks }, placeOf(player, room) ?? placeOf(player), dressed.sleepers.asleep);
    if (heist.plan.beats.length <= heist.clock.beat + 1) return;
    heist.jingling = { own: createJingling(), thing, heard: [], hasRung: false, inFor: 0 };
    heist.castle.greatDoors.open();
    // Whoever slept through its being lifted has nothing left to hold him now.
    for (const one of asleepIn(dressed)) one.own.lightens();
  }

  /** Whether whoever walks the great prize out has got to where the way ends, or been long enough in its room. */
  function isWellIn(player: Player, isInRoom: boolean, seconds: number) {
    const end = heist.graph && heist.plan?.beats[heist.clock.beat].route.path.at(-1);
    if (!heist.jingling || end === undefined || !isInRoom) return false;
    heist.jingling.inFor += seconds;
    return heist.jingling.inFor > WELL_IN.seconds || Math.hypot(heist.graph!.x[end] - player.x, heist.graph!.y[end] + player.z) < WELL_IN.near;
  }

  /** The great prize on its way out, in the paws or on the head of whoever has it: what it does, and who hears it. */
  function jingle(player: Player, seconds: number) {
    if (!heist.jingling || heist.leaving || heist.plan?.beats[heist.clock.beat]?.kind !== 'out') return;
    const does = heist.jingling.own.tick(seconds, player, heist.jingling.asked);
    if (heist.jingling.last) heist.jingling.last.since += seconds;
    if (!does) return;
    const at = { x: player.x, y: player.y + 0.5, z: player.z };
    heist.jingling.hasRung ||= does === 'rings';
    // As with footsteps, not through a wall or a floor: whoever is told that somebody stirs is to see who it is.
    const reaches = (to: { x: number; y: number; z: number }) => {
      const [dx, dy, dz] = [to.x - at.x, to.y + 0.65 - at.y, to.z - at.z];
      const far = Math.hypot(dx, dy, dz);
      return far < 0.2 || heist.castle!.level.cast?.(at.x, at.y, at.z, dx / far, dy / far, dz / far, far - 0.1) === undefined;
    };
    const isBell = heist.jingling.thing.kind === 'Jewelled bell';
    heist.jingling.heard.push({ name: isBell ? 'bell rings' : 'armour clinks', at, ...JINGLES[does][isBell ? 'bell' : 'crown'] });
    heist.jingling.last = { x: player.x, y: player.y, z: player.z, reach: JINGLE[does].carries, since: 0 };
    globalThis.dispatchEvent?.(new CustomEvent('heist-noise', { detail: { at, carries: JINGLE[does].carries, reaches } satisfies Noise }));
  }

  /** The things picked up so far. */
  const held = (): ThingKind[] => heist.things.filter(({ isTaken, isLost }) => isTaken && !isLost).map(({ kind }) => kind);

  /** The best of what one of the crew has taken. */
  function loadOf(who: CrewName): ThingToTake | undefined {
    const own = (heist.plan?.beats ?? []).flatMap((beat) => (beat.who === who && beat.item ? heist.things.filter((one) => one.isTaken && !one.isLost && one.at === beat.item!.at) : []));
    return own.sort((a, b) => byGreatness(a.kind, b.kind))[0];
  }

  /**
   * A set's pieces are taken by whoever passes one, in any scene, as a thing is, each by its button; and it is said how many
   * of how many are had: "Two of six amber necklaces" (sets.ts).
   */
  function takeSet(player: Player) {
    const set = heist.plan?.set;
    if (!set) return;
    const pieces = heist.things.filter(({ kind, at }) => kind === set.kind && set.pieces.some((piece) => piece.at === at));
    for (const piece of pieces) {
      if (piece.isTaken || !heist.castle) continue;
      const far = reachOf(player, piece.at, heist.castle.level);
      if (far > SLACK || !heist.deeds.offer(takeDeed(`piece ${pieces.indexOf(piece)}`, piece.at, far)).isDone) continue;
      piece.isTaken = true;
      cue('right');
      const had = pieces.filter(({ isTaken }) => isTaken).length;
      heist.arrived = { words: setTakenWords(had, set), left: ARRIVED * 1.5, pieces: { had, all: pieces.length } };
      if (had === 1) speak('fox', setSays(set));
    }
  }

  function carries(at: Carried | undefined): void {
    if (!heist.jingling) return;
    const { last, own, thing } = heist.jingling;
    const share = last ? last.since / JINGLE.spreads : 1;
    thing.carried = at && { ...at, tips: own.tips, ...(last && share < 1 && { spreads: { x: last.x, y: last.y, z: last.z, reach: last.reach, share } }) };
  }

  function jingled(asked: number | undefined): readonly HeardAt[] {
    if (!heist.jingling) return [];
    const { heard } = heist.jingling;
    [heist.jingling.heard, heist.jingling.asked] = [[], asked];
    return heard;
  }

  return { passThePrize, isWellIn, walkItOut, jingle, held, loadOf, takeSet, carries, jingled };
}

export type Prize = ReturnType<typeof createPrize>;
