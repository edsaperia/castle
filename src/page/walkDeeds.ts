// What whoever is played can do anywhere on a heist's walk, each by a button only while it is of use (docs/DEEDS.md): a jump,
// where there is something to get over or on to; Bat's wings in the air; and a crouch, while a guard is about,
// or with something in their paws that jingles.
import type { OpenCastle } from '../castle/createCastle';
import type { Deed, Done, Place } from '../deeds/deed';
import type { DeedsOnPage } from '../deeds/onPage';
import { asleepIn, gaolerOf, guardsInPlay } from '../guards/live';
import { jumpTo } from '../player/jumpTo';
import { EYE_HEIGHT } from '../player/measures';
import type { Player } from '../player/movement';
import { metres } from '../scale';

/** A guard is about within so far, on this floor; from nearer than the second, whatever is between: he would hear. */
const ABOUT = { far: metres(9), hears: metres(4), high: metres(2) } as const;
/** It is looked round again only so often; and what was found stays so long after it is lost, so that no button flickers. In seconds. */
const LOOKS = 0.15;
const STAYS = { jump: 0.3, crouch: 1.2 } as const;

/** So much of the way to where a jump is felt for now is gone in a second, as a power. */
const GOES_ALONG = 10;

export interface WalkDeedsPage {
  deeds: DeedsOnPage;
  isCrouching(): boolean;
  toggleCrouch(): void;
}

/** Whether a jump was pressed, and whether it is still held, for one with wings. */
export interface JumpAsked { readonly jump: boolean; readonly isHeld: boolean }
const NO_JUMP: JumpAsked = { jump: false, isHeld: false };

/** How far off the nearest guard is whom one might have to creep by, as a share of what counts as near. */
export function guardAbout({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, { x, y, z }: Pick<Player, 'x' | 'y' | 'z'>): number {
  const gaoler = gaolerOf(dressed);
  const all = [...(guardsInPlay(dressed)?.bodies() ?? []), ...asleepIn(dressed).map(({ own }) => own.body), ...(gaoler ? [gaoler.body] : [])];
  return Math.min(Infinity, ...all.map((body) => {
    const [dx, dy, dz] = [body.x - x, body.y - y, body.z - z];
    const far = Math.hypot(dx, dz);
    if (far > ABOUT.far * 1.2 || Math.abs(dy) > ABOUT.high) return Infinity;
    if (far > ABOUT.hears && level.cast?.(x, y + EYE_HEIGHT, z, dx / far, 0, dz / far, far) !== undefined) return Infinity;
    return far / ABOUT.far;
  }));
}

export function createWalkDeeds({ deeds, isCrouching, toggleCrouch }: WalkDeedsPage) {
  let looked = 0;
  let jump: { deed: Deed; to: Place; left: number } | undefined;
  let about: { far: number; left: number } | undefined;
  let last: Done | undefined;

  function look(castle: OpenCastle, player: Player, yaw: number) {
    const to = jumpTo(castle.level, player, yaw);
    if (to) jump = { deed: jump?.deed ?? { id: 'jump', at: to, word: 'Jump', gesture: { kind: 'hold' }, key: 'Space' }, to, left: STAYS.jump };
    const far = guardAbout(castle, player);
    if (far <= 1) about = { far, left: STAYS.crouch };
  }

  return {
    /** In a picture of a walk, before anybody moves. `yaw` is the way that they go, or face; `isHigh`, that they are in the air, well over the floor, with wings; `isAtEdge`, that a jump from here is another button's, with the same key; and `isLoaded`, that they carry what jingles unless they creep. */
    offer(castle: OpenCastle, player: Player, yaw: number, isHigh: boolean, isLoaded: boolean, seconds: number, isAtEdge = false): JumpAsked {
      if ((looked -= seconds) <= 0) {
        looked = LOOKS;
        look(castle, player, yaw);
      }
      if (about && (about.left -= seconds) <= 0) about = undefined;
      if (about || isLoaded || isCrouching()) {
        const { isPressed } = deeds.offer({ id: 'crouch', at: 'right thumb', word: isCrouching() ? 'Stand' : 'Crouch', gesture: { kind: 'press' }, isOn: isCrouching(), key: 'KeyC' });
        if (isPressed) toggleCrouch();
      }
      // Held from the ground up, it is the wings too: so it stays theirs for as long as they hold it.
      if (last?.isHeld && jump) {
        last = deeds.offer(jump.deed);
        return { jump: false, isHeld: last.isHeld };
      }
      last = undefined;
      if (isHigh) return { jump: false, isHeld: deeds.offer({ id: 'wings', at: 'right thumb', word: 'Glide', gesture: { kind: 'hold' }, key: 'Space', isAnywhere: true }).isHeld };
      if (jump && (jump.left -= seconds) <= 0) jump = undefined;
      // It is felt for anew as they walk, a step at a time, and its button goes along with that smoothly.
      if (jump) {
        const [{ at }, { to }, k] = [jump.deed as { at: Place }, jump, 1 - Math.exp(-GOES_ALONG * seconds)];
        jump.deed = { ...jump.deed, at: { x: at.x + (to.x - at.x) * k, y: at.y + (to.y - at.y) * k, z: at.z + (to.z - at.z) * k } };
      }
      // Where something else can be done, that is what they are there for.
      if (!jump || isAtEdge || isCrouching() || deeds.offered.some(({ deed: { id }, isShown }) => isShown && !['jump', 'crouch'].includes(id))) return NO_JUMP;
      last = deeds.offer(jump.deed);
      return { jump: last.isPressed, isHeld: last.isHeld };
    },
  };
}
