// The prototype abilities together: the crossbow, the grappling hook, climbing and carrying. What the player asks for
// comes in as presses; the walk asks, each tick, whether an ability moves the player instead of walking. No browser and
// no drawing here.
import type { Level } from '../player/level';
import { tick as walkTick, type Player, type Wish } from '../player/movement';
import type { View } from '../player/walk';
import { boltAimedAt, castIn, createQuarrels, flyBolts, loose, type Quarrels } from './bolts';
import { createThings, isWorn, pickUp, putDown, sendHome, takeOff, thingAimedAt, throwHeld, moveThings, wear, type Things } from './carry';
import { climbTick, grab, rest, type Grip } from './climb';
import { aimHook, letGoOfRope, ropeTick, throwRope, type Rope } from './grapple';
import type { Hits } from './hits';
import { HAND_REACH, QUIVER, RELOAD } from './measures';
import { metres } from '../scale';
import { lookWay, vec, type Vec } from './vec';

/** A short sign for the player: what was refused, or what happened. Each new one has a new number. */
export interface Sign { words: string; number: number }

export interface Abilities {
  readonly quarrels: Quarrels;
  readonly things: Things;
  readonly rope: Rope | undefined;
  readonly grip: Grip | undefined;
  /** From 0 to 1: how long the hands can still hold on. */
  readonly stamina: number;
  /** Bolts left to shoot. */
  readonly quiver: number;
  /** Seconds until the bow is spanned again. */
  readonly reloading: number;
  readonly sign: Sign | undefined;
  /** Whether the grab is held down. */
  readonly isGrabbing: boolean;

  /** Shoots a bolt from the eye, or, with something in the hands, throws it gently. */
  fire(eye: View): void;
  /** Throws the hook, or lets go of the rope. */
  grapple(eye: View, player: Player): void;
  /** Holds the grab down, or lets it go, which drops from whatever the hands held. */
  grab(isHeld: boolean): void;
  /** Picks up what the eye is on, or a bolt, or puts down what is held. The crown goes on the head, and comes off with nothing else to pick up. */
  use(eye: View): void;
  /** What moves the player in each tick instead of walking, if anything does now. */
  ownTick(wish: Wish): ((player: Player) => Player) | undefined;
  /** Lets time pass for bolts and things, the bow and the hands. */
  pass(seconds: number, player: Player): void;
  /** Lets go of everything, as when the player starts again or is caught. The great prize goes back to its stand. */
  letGo(): void;
}

const TICK = 1 / 60;

export const eyeOf = ({ x, y, z }: View): Vec => vec(x, y, z);
const wayOf = ({ yaw, pitch }: View): Vec => lookWay(yaw, pitch);

/** The bolt leaves from a little below the eye and to the right, where the bow is held. */
function bowAt(eye: View): Vec {
  const [sin, cos] = [Math.sin(eye.yaw), Math.cos(eye.yaw)];
  return vec(eye.x + cos * metres(0.12), eye.y - metres(0.12), eye.z - sin * metres(0.12));
}

export function createAbilities(level: Level, hits: Pick<Hits, 'targets' | 'tell'>): Abilities {
  const cast = castIn(level);
  const quarrels = createQuarrels();
  const things = createThings();
  let rope: Rope | undefined;
  let grip: Grip | undefined;
  let [stamina, quiver, reloading] = [1, QUIVER, 0];
  let sign: Sign | undefined;
  let isGrabbing = false;
  /** A rope let go or a grip lost: the player is to fall from here, keeping this pace. */
  let letGoAs: ((player: Player) => Player) | undefined;
  const say = (words: string) => { sign = { words, number: (sign?.number ?? 0) + 1 }; };

  /** Aims the bow at where the eye looks: the bolt leaves from beside the eye, so it is turned to cross the eye's line there. */
  function aimFromBow(eye: View): Vec {
    const way = wayOf(eye);
    const hit = cast(eyeOf(eye), way, 400);
    const target = { x: eye.x + way.x * (hit?.distance ?? 400), y: eye.y + way.y * (hit?.distance ?? 400), z: eye.z + way.z * (hit?.distance ?? 400) };
    const from = bowAt(eye);
    const to = vec(target.x - from.x, target.y - from.y, target.z - from.z);
    const size = Math.hypot(to.x, to.y, to.z);
    return size > metres(1) ? vec(to.x / size, to.y / size, to.z / size) : way;
  }

  return {
    quarrels, things,
    get rope() { return rope; },
    get grip() { return grip; },
    get stamina() { return stamina; },
    get quiver() { return quiver; },
    get reloading() { return reloading; },
    get sign() { return sign; },
    get isGrabbing() { return isGrabbing; },

    fire(eye) {
      if (things.held) {
        throwHeld(things, eyeOf(eye), wayOf(eye), eye.yaw);
        return;
      }
      if (reloading > 0) return;
      if (quiver <= 0) {
        say('No bolts left: pick some up');
        return;
      }
      loose(quarrels, bowAt(eye), aimFromBow(eye));
      quiver--;
      reloading = RELOAD;
    },

    grapple(eye, player) {
      if (rope) {
        const was = rope;
        rope = undefined;
        letGoAs = (now) => letGoOfRope(now, was);
        return;
      }
      const aim = aimHook(cast, eyeOf(eye), wayOf(eye), player.y);
      if ('refusal' in aim) {
        say(aim.refusal);
        return;
      }
      grip = undefined;
      rope = throwRope(player, aim.hold);
    },

    grab(isHeld) {
      isGrabbing = isHeld;
      if (!isHeld && grip) {
        grip = undefined;
        letGoAs = (now) => ({ ...now, vx: 0, vy: 0, vz: 0, standing: false });
      }
    },

    use(eye) {
      const [from, way] = [eyeOf(eye), wayOf(eye)];
      if (things.held) {
        putDown(things, cast, from, way, eye.yaw);
        return;
      }
      const far = cast(from, way, HAND_REACH)?.distance ?? HAND_REACH;
      const bolt = boltAimedAt(quarrels, from, way, far + metres(0.1), metres(0.15));
      const thing = thingAimedAt(things, from, way, far);
      const along = (at: Vec) => (at.x - from.x) * way.x + (at.y - from.y) * way.y + (at.z - from.z) * way.z;
      if (bolt && (!thing || along(bolt.at) < along(thing.at))) {
        quarrels.bolts.splice(quarrels.bolts.indexOf(bolt), 1);
        quiver++;
        say(`Bolt picked up: ${quiver} left`);
        return;
      }
      if (thing) {
        if (isWorn(thing.kind)) wear(things, thing);
        else pickUp(things, thing);
        return;
      }
      // With nothing else to pick up, the crown comes off the head into the hands.
      if (takeOff(things)) return;
      say('Nothing to pick up');
    },

    ownTick(wish) {
      if (!rope && !grip && !isGrabbing && !letGoAs) return undefined;
      return (player) => {
        if (letGoAs) {
          const next = letGoAs(player);
          letGoAs = undefined;
          return walkTick(level, next, wish);
        }
        if (rope) {
          const next = ropeTick(level, player, rope, wish, TICK);
          rope = next.rope;
          // Hanging on the rope, the grab takes a ceiling or wall within reach.
          if (rope?.phase === 'hang' && isGrabbing) {
            const taken = grab(level, next.player, stamina);
            if (taken) [grip, rope] = [taken, undefined];
          }
          return next.player;
        }
        if (!grip && isGrabbing) grip = grab(level, player, stamina);
        if (!grip) return walkTick(level, player, wish);
        const next = climbTick(level, player, grip, stamina, wish, TICK);
        grip = next.grip;
        stamina = next.stamina;
        if (!grip && stamina === 0) say('Too tired to hold on');
        return next.player;
      };
    },

    pass(seconds, player) {
      reloading = Math.max(0, reloading - seconds);
      if (!grip) stamina = rest(stamina, seconds, player.standing);
      flyBolts(quarrels, seconds, cast, hits);
      moveThings(things, seconds, cast);
    },

    letGo() {
      [rope, grip, letGoAs, isGrabbing] = [undefined, undefined, undefined, false];
      sendHome(things);
      stamina = 1;
    },
  };
}
