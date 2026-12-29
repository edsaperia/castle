// The crew as they are drawn on the page, besides whoever is played as such: the others where they wait or where they
// stopped, and what is carried, a great prize walked out and the links' keys.
import { animalNamed } from '../crew/crew';
import { drawnBeside } from '../crew/crowding';
import { createPlayerFigure, type PlayerFigure } from '../crew/figure';
import { AHEAD, WORN, type Scenes } from '../heist/scenes/scenes';
import { metres } from '../scale';
import { createMotion, type Motion } from '../crew/motion';
import { FIELD_OF_VIEW } from '../player/measures';
import { placePlayer } from '../player/movement';
import type { View } from '../player/walk';
import type { Friend } from '../minigames/minigame';
import type { CrewName } from '../heist/ask';
import { carryKeys, type Holder } from '../heist/carriedKeys';
import type { HeistPlay } from '../heist/play/heistPlay';
import type { MinigamePlay } from '../minigames/play';
import type { PageNow } from './now';

/** What drawing them needs of the page. */
export interface DrawCrewTools {
  now: PageNow;
  /** Whoever is played, as drawn. */
  fox: PlayerFigure;
  heistPlay: HeistPlay;
  minigames: Pick<MinigamePlay, 'isPlaying' | 'playing'>;
  scenes: Pick<Scenes, 'cast'>;
  canvas: HTMLCanvasElement;
}

export function createDrawCrew({ now, fox, heistPlay, minigames, scenes, canvas }: DrawCrewTools) {
  /** Where a crown sits on the head of whoever is played, as drawn. */
  function crownOnHead() {
    const at = fox.attach('head');
    at.updateWorldMatrix(true, false);
    const m = at.matrixWorld.elements;
    // Down on to the head from the highest of it; the dachshund's is the candle on the front of its cap, and the crown goes behind that.
    const [down, back] = (fox.animal.name === 'dachshund' ? [0.19, 0.05] : [0.03, 0]).map(metres);
    return { x: m[12] - m[4] * down + m[8] * back, y: m[13] - m[5] * down + m[9] * back, z: m[14] - m[6] * down + m[10] * back, turn: now.motion!.facing };
  }

  /** The heist's crew who are not being played, drawn where they wait or where they stopped. */
  const waiting = new Map<string, { figure: PlayerFigure; motion: Motion; drawn?: number }>();
  /** `seen` is the picture, where whoever only waits is not to stand before it; undefined in a shot, which has them where it wants them. */
  function others(seconds: number, isNobodyIn: boolean, seen?: View) {
    // Never the one the player is: the fox climbs in though the first beat is somebody else's, and is not at the top yet.
    // A minigame has those of them in it that it needs, where it needs them, and until the picture has cut away from it. By itself, with the player as the one it needs, that is Fox.
    const { playing } = minigames;
    const isSeen = minigames.isPlaying || (playing?.result !== undefined && (!heistPlay.isOn || heistPlay.isCutting));
    const friends = isSeen ? (playing?.friends ?? []).map((one): Friend => (!heistPlay.isOn && one.who === fox.animal.name ? { ...one, who: 'fox' } : one)) : [];
    const them: readonly (Pick<Friend, 'who' | 'at'> & Partial<Friend>)[] = [...friends, ...(heistPlay.isOn && !isNobodyIn ? heistPlay.others() : [])].filter(({ who }, i, all) => who !== fox.animal.name && all.findIndex((one) => one.who === who) === i);
    for (const [who, one] of waiting) {
      one.figure.object.visible = them.some((other) => other.who === who);
      if (!one.figure.object.visible) one.drawn = undefined;
    }
    for (const { who, at: own, doing: does } of them) {
      // In a scene that they are in themselves, they are where that has them.
      const cast = scenes.cast?.who === who ? scenes.cast : undefined;
      const at = cast?.at ?? own;
      let one = waiting.get(who);
      if (!one) {
        const animal = animalNamed(who);
        const figure = createPlayerFigure(animal);
        now.view?.addFigure(figure.object, figure.material);
        one = { figure, motion: createMotion(at.yaw, () => animal.habits) };
        waiting.set(who, one);
      }
      const standing = { ...placePlayer(at.x, at.y, at.z, at.yaw), standing: true, vx: cast?.vx ?? 0, vz: cast?.vz ?? 0 };
      one.motion.advance(standing, seconds, at.yaw, cast?.doing ?? does);
      one.figure.place(at.x, at.y, at.z, one.motion.facing, at.y);
      one.figure.apply(one.motion.pose());
      one.drawn = seen ? drawnBeside(seen, at, (FIELD_OF_VIEW * Math.PI) / 360, canvas.clientWidth / Math.max(1, canvas.clientHeight), does === undefined, now.walk!.player, one.drawn, seconds) : undefined;
      one.figure.thin(one.drawn ?? 1);
      one.figure.object.visible = (one.drawn ?? 1) > 0.02;
    }
  }

  /** The bell between the paws, or the crown on the head, all the way out (src/heist/carryOut.ts). */
  function carryOut() {
    if (!heistPlay.isCarryingOut) return;
    const [paws, far, way] = [fox.pawsAt(), AHEAD[fox.animal.name as CrewName], now.motion!.facing];
    heistPlay.carries(heistPlay.isCarryingOut === 'Crown' ? { ...crownOnHead(), size: WORN } : { x: paws.x - Math.sin(way) * far, y: paws.y - metres(0.04), z: paws.z - Math.cos(way) * far, turn: way, size: 1 });
  }

  /** The key that somebody has, in their paws or at their belt; and none before the camera of one who is thinned out for it, `body` being how much is left of them. */
  function keys(body: number) {
    carryKeys(heistPlay.keys, heistPlay.keysHeld, (who): Holder | undefined => {
      const isPlayed = who === fox.animal.name;
      const other = waiting.get(who);
      const own = isPlayed ? (fox.object.visible && body > 0.5 ? { figure: fox, motion: now.motion! } : undefined) : other?.figure.object.visible && (other.drawn ?? 1) > 0.5 ? other : undefined;
      return own && { paws: () => own.figure.pawsAt(), belt: () => own.figure.beltAt(), yaw: own.motion.facing };
    });
  }

  /** Who of the crew is drawn besides the player. */
  const drawn = () => [...waiting].filter(([, { figure }]) => figure.object.visible).map(([who]) => who);

  return { others, crownOnHead, carryOut, keys, drawn };
}
