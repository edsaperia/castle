// What an animal with a model file plays, moment by moment: which of its clips and how much of each, what its face shows and
// where it looks, and how its tail, ears, cape and scarf trail behind. Plain numbers in and out, with no drawing.
//
// Clips are heaped: each layer is laid over those under it by its weight, and a layer always comes and goes by degrees, so
// nothing jumps whatever happens when. Paces go with the ground: a clip that covers ground is played as fast as the player goes.
import { createRng } from '../../rng';
import { METRES_PER_UNIT } from '../../scale';
import type { Doing, Feeling } from '../acts';

/** What the performer needs to know of each clip. */
export type Repertoire = Readonly<Record<string, { readonly seconds: number; readonly loops: boolean; readonly goes: number; readonly lands: readonly number[]; readonly marks: Readonly<Record<string, number>>; readonly isAway: readonly [boolean, boolean] }>>;

/** A clip `at` 0 to 1 through itself, laid by `weight` over the parts of its layer before it. */
export interface PlayedClip { readonly clip: string; readonly at: number; readonly weight: number }
/** Clips laid one over another, and all of that laid over the layers before it; `on` says on which of its bones. */
export interface Layer { readonly clips: readonly PlayedClip[]; readonly weight: number; readonly on: 'all' | 'paws' | 'upper' }
/** Two angles in radians: to the left, and up or back. */
export interface Sway { readonly left: number; readonly up: number }

export interface Performance {
  readonly layers: readonly Layer[];
  /** Metres it is drawn away from its place, to its right, up and back, as it comes over a ledge. */
  readonly offset: readonly [number, number, number];
  /** Radians the whole of it leans ahead and to its left, along a swinging rope, about its hold, or as it flies, about its middle. */
  readonly tilt: { readonly ahead: number; readonly left: number; /** Metres over the feet of what it leans about, if that is not the hold on a rope. */ readonly about?: number };
  /** Radians the head turns, besides its clips. */
  readonly look: Sway;
  /** Radians the bow is raised, and from 0 to 1 how much of it there is to be seen. */
  readonly aimUp: number;
  readonly bow: number;
  /** What trails: three parts of the tail from its root to its tip, the ears, the cape and the scarf's end. */
  readonly tail: readonly [Sway, Sway, Sway];
  readonly ears: Sway;
  readonly cape: Sway;
  readonly scarf: Sway;
  /** How much what it carries is in its mouth, and not in its paws. */
  readonly inMouth: number;
  /** How much of each shape of the face, by name. */
  readonly face: Readonly<Record<string, number>>;
}

/** What the motion tells it each picture. Paces are in grid units a second. */
export interface Cue {
  readonly seconds: number;
  /** How fast it goes over the ground, and across its own way (to its left) and up. */
  readonly speed: number;
  readonly rise: number;
  readonly aside: number;
  /** Radians a second to the left. */
  readonly turning: number;
  /** Radians the camera looks to the left of, and above, the way it faces. */
  readonly lookLeft: number;
  readonly lookUp: number;
  readonly standing: boolean;
  readonly crouching: boolean;
  /** Up is more than nothing. */
  readonly fallSpeed: number;
  /** As it is told, but for the way of a rope, which is by the way it faces: to its right, up and ahead. */
  readonly doing: Doing;
  /** Set for the one picture in which it lands, from 0 to 1 how hard; and in which it is put over a ledge, how far that moved it: to its right, up and back. */
  readonly landed?: number;
  readonly overLedge?: readonly [number, number, number];
}

/** What an animal feels in what it does, and how quickly it looks. */
export interface Temper {
  /** Down low, taking aim, after a throw, and as it looks about. */
  readonly creeps: Feeling;
  readonly aims: Feeling;
  readonly threw: Feeling;
  readonly looks: Feeling;
  /** In a long fall: fear, unless it can fly. */
  readonly falls?: Feeling;
  /** How far its eyes go to its left, from 0 to 1, where they are that way as it stands: 1. */
  readonly eyesLeft?: number;
  /** How quickly a jump and a landing take over from what it was doing, a share a second: 16, unless there are wings to unfold. */
  readonly leaps?: number;
  /** How quickly it swings up to a ceiling, likewise: 3.4, unless there is a lot of it to bring. */
  readonly swingsUp?: number;
  /** How fast the head turns to what it looks at, a share a second, and how long it is content to stand. */
  readonly turns: number;
  readonly rests: readonly [least: number, most: number];
  /** It hurries, hides and falls on all fours, so that what it carries is then in its mouth, and it gets up on two to aim or to throw. */
  readonly isOnFours?: boolean;
}
export const VAIN: Temper = { creeps: 'sly', aims: 'sly', threw: 'sly', looks: 'sly', turns: 5, rests: [4.5, 8], eyesLeft: 0.1 };
export const GRAND: Temper = { creeps: 'sly', aims: 'sly', threw: 'delighted', looks: 'sly', turns: 3.5, rests: [4, 7], falls: 'delighted', leaps: 8, eyesLeft: 0.3 };
export const NERVOUS: Temper = { creeps: 'alert', aims: 'straining', threw: 'delighted', looks: 'alert', turns: 14, rests: [2.6, 5], eyesLeft: 0.1 };
export const WEARY: Temper = { creeps: 'alert', aims: 'alert', threw: 'sly', looks: 'alert', turns: 3, rests: [6, 11], isOnFours: true, swingsUp: 2.3, eyesLeft: 0.1 };

export interface Performer {
  advance(cue: Cue): void;
  /** How many times a foot has come down, walking, running or creeping. */
  readonly steps: number;
  readonly performance: Performance;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const ease = (value: number) => { const k = clamp(value, 0, 1); return k * k * (3 - 2 * k); };
const toMetres = (units: number) => units * METRES_PER_UNIT;

/** Paces in metres a second: standing still, and what counts as going for each clip. */
const STILL = 0.08;
const [WALK, RUN] = [1.4, 3.5];
/** Metres over the feet that one leans about as it flies. */
const MIDDLE = 0.7;
/** How long a blink takes, and the shortest and longest waits between blinks. */
const BLINK = 0.17;
const BLINKS = [1.8, 5.2] as const;
/** Metres over the feet of the things that `take` and `take high` are made for. */
const [LOW_TABLE, HIGH_TABLE] = [0.6, 0.9];
/** `sit` is made for a seat so high, in metres. */
const SIT_HIGH = 0.46;
/** Metres between the two that `hug high` and `hug low` are made for. */
const MOST_BESIDE = 0.54;
/** Metres over the feet of the helmets that `bonk` and `bonk high` are made for. */
const [LOW_HELMET, HIGH_HELMET] = [1.2, 1.75];
/** What it does on its wings, which each comes slowly over the last. */
const FLIGHTS: readonly string[] = ['fly', 'glide', 'fly laden', 'glide laden', 'let go'];
/** The furthest the head turns towards where the camera looks, and how much of the way. */
const NECK = 1.0;
const NOD = 0.45;
const HEAD_FOLLOWS = 0.7;

/** Something that is pulled to where it should be and swings past it: stiffness and drag for each second. */
function createSpring(stiff: number, drag: number) {
  let [is, pace] = [0, 0];
  return {
    get value() { return is; },
    /** In short steps, so that a slow picture does not throw it about. */
    pull(to: number, seconds: number, most: number) {
      for (let left = Math.min(seconds, 0.1); left > 1e-6; left -= 1 / 120) {
        const step = Math.min(left, 1 / 120);
        pace += ((to - is) * stiff - pace * drag) * step;
        is = clamp(is + pace * step, -most, most);
      }
      return is;
    },
  };
}
/** Two springs, side to side and up and down, in a row of `count`, each pulled along by the one before. */
function createTrail(count: number, stiff: number, drag: number, most: number) {
  const links = Array.from({ length: count }, (_, i) => ({ left: createSpring(stiff * (1 - 0.18 * i), drag * (1 - 0.1 * i)), up: createSpring(stiff * (1 - 0.18 * i), drag * (1 - 0.1 * i)) }));
  return {
    pull(left: number, up: number, seconds: number) {
      let [toLeft, toUp] = [left, up];
      for (const link of links) [toLeft, toUp] = [link.left.pull(toLeft, seconds, most), link.up.pull(toUp, seconds, most)];
    },
    sways: () => links.map((link) => ({ left: link.left.value, up: link.up.value })),
  };
}

/** One thing it does for a while: a state of its own, or something done once over whatever is under it. */
interface Act {
  readonly name: State | string;
  /** Seconds since it began. */
  since: number;
  weight: number;
  /** A share a second. */
  readonly comes: number;
  /** The clip it was asked to play, if that is what it is doing. */
  readonly clip?: string;
}
type State = 'ground' | 'jump' | 'fall' | 'wall' | 'ceiling' | 'rope' | 'play';

export function createPerformer(clips: Repertoire, seed = 1, temper: Temper = VAIN): Performer {
  const rng = createRng(seed);
  const between = ([low, high]: readonly [number, number]) => low + rng() * (high - low);
  let time = 0;

  // The states it is or lately was in, the latest last.
  let states: Act[] = [{ name: 'ground', since: 0, weight: 1, comes: 5 }];
  /** Done once: over the ground's own clips, and over everything. */
  let once: { clip: string; at: number; on: Layer['on']; isLeaving: boolean; weight: number; most: number }[] = [];

  /** How far through a stride it is, and how much of each pace, eased. */
  let stride = 0;
  let steps = 0;
  let [going, jog, low] = [0, 0, 0];
  /** How much one that is on all fours for those has got up to use its paws. */
  let up = 0;
  let [sinceStill, sinceFast, ranFor, stillFor] = [10, 10, 0, 0];
  /** Seconds of standing before it finds something to do, and between two such things. */
  let restless = between(temper.rests);
  let lastHabit = '';
  let turned = 0;

  let [reach, along, under, pawOver] = [0, 0, 0, 0];
  let [upShare, sideShare, underShare, ropeShare, pulled] = [0, 0, 0, 0, 0];
  let banked = 0;
  let seat: number = SIT_HIGH;
  /** How much of `take` is from a high table. */
  let high = 0.5;
  /** How far `hug` is made for one taller than it (up to 1) or shorter (down to -1). */
  let reachesUp = 0;
  /** How much of `bonk` is for a high helmet. */
  let leaps = 0.4;
  let tilt: Performance['tilt'] = { ahead: 0, left: 0 };

  let [carry, aim, aimUp, sinceShot] = [0, 0, 0, 10];
  let wasCarrying = false;
  let ledge: { by: readonly [number, number, number]; since: number } | undefined;

  const tail = createTrail(3, 70, 8.5, 0.75);
  const ears = createTrail(1, 260, 17, 0.6);
  const cape = createTrail(1, 90, 9, 0.7);
  const scarf = createTrail(1, 60, 6, 0.9);
  let [lastSpeed, lastRise, hastened, lifted] = [0, 0, 0, 0];

  const face: Record<string, number> = { alert: 0, sly: 0, afraid: 0, delighted: 0, straining: 0 };
  let [blink, blinkAt] = [0, between(BLINKS)];
  let [headLeft, headUp, eyesLeft, eyesUp] = [0, 0, 0, 0];
  let glance = { left: 0, up: 0, until: 0 };
  let passing: { feels: Feeling; left: number } | undefined;
  let fallingFor = 0;
  let made: Performance;

  const has = (clip: string) => clip in clips;
  function begin(clip: string, on: Layer['on'] = 'all', most = 1) {
    if (!has(clip)) return;
    once = once.filter((one) => one.clip !== clip);
    once.push({ clip, at: 0, on, isLeaving: false, weight: 0, most });
  }
  const isPlaying = (clip: string) => once.some((one) => one.clip === clip && !one.isLeaving);
  const leave = (...names: string[]) => { for (const one of once) if (names.includes(one.clip)) one.isLeaving = true; };

  /** The clips of a state, the first of them whole. */
  function clipsOf(own: Act): PlayedClip[] {
    const state = own.name;
    const loop = (clip: string) => (time / clips[clip].seconds) % 1;
    const round = (at: number) => ((at % 1) + 1) % 1;
    const act = states.filter(({ name }) => name === state).at(-1)!;
    switch (state) {
      case 'jump': return [{ clip: 'jump', at: Math.min(1, act.since / clips.jump.seconds), weight: 1 }];
      case 'fall': return [{ clip: 'fall', at: loop('fall'), weight: 1 }];
      case 'wall': return [{ clip: 'cling', at: loop('cling'), weight: 1 }, { clip: 'climb', at: round(reach), weight: ease(upShare) }, { clip: 'climb along', at: round(along), weight: ease(sideShare) }];
      case 'ceiling': return [{ clip: 'hang', at: loop('hang'), weight: 1 }, { clip: 'hang along', at: round(under), weight: ease(underShare) }];
      case 'rope': return [{ clip: 'rope still', at: loop('rope still'), weight: 1 }, { clip: 'rope', at: round(pawOver), weight: ease(ropeShare) }, { clip: 'rope pulled', at: loop('rope pulled'), weight: ease(pulled) }];
      case 'play': {
        const clip = own.clip!;
        const at = clips[clip].loops ? (own.since / clips[clip].seconds) % 1 : Math.min(1, own.since / clips[clip].seconds);
        const also = (name: string, weight: number) => (weight > 0 && has(name) ? [{ clip: name, at, weight }] : []);
        if (clip === 'take') return [{ clip, at, weight: 1 }, ...also('take high', high)];
        if (clip === 'glide') return [{ clip, at, weight: 1 }, ...also('bank left', banked), ...also('bank right', -banked)];
        if (clip === 'glide laden') return [{ clip, at, weight: 1 }, ...also('bank left laden', banked), ...also('bank right laden', -banked)];
        if (clip === 'bonk') return [{ clip, at, weight: 1 }, ...also('bonk high', leaps)];
        if (clip === 'hug') return [{ clip, at, weight: 1 }, ...also('hug high', reachesUp), ...also('hug low', -reachesUp)];
        return [{ clip, at, weight: 1 }];
      }
      default: {
        const own = once.filter(({ clip }) => STANDING.includes(clip)).map(({ clip, at, weight, most }) => ({ clip, at, weight: ease(weight) * most }));
        return [
          { clip: 'stand', at: loop('stand'), weight: 1 }, ...own.filter(({ clip }) => clip !== 'set off'),
          { clip: 'walk', at: round(stride), weight: ease(going) }, { clip: 'run', at: round(stride), weight: ease(jog) * (1 - ease(up)) },
          { clip: 'crouch', at: loop('crouch'), weight: ease(low) * (1 - ease(up)) }, { clip: 'creep', at: round(stride), weight: ease(low) * ease(going) * (1 - ease(up)) },
          ...own.filter(({ clip }) => clip === 'set off'),
        ];
      }
    }
  }
  /** What is done once while it stands, which the paces are laid over. */
  const STANDING = ['look', 'preen', 'pull up', 'set off', 'turn left', 'turn right'];

  /** How much it is on all fours, of those that go so. */
  function onFours(): number {
    if (!temper.isOnFours) return 0;
    // As it lands and as it pulls up it starts on them, and ends on two.
    const rising = once.filter(({ clip }) => clip === 'land' || clip === 'pull up').map(({ at, weight }) => ease(weight) * (1 - ease((at - 0.3) / 0.5)));
    const paces = Math.max(Math.max(ease(jog), ease(low)) * (1 - ease(up)), ...rising);
    return states.reduce((share, { name, weight }, i) => share + ((name === 'ground' ? paces : name === 'jump' || name === 'fall' ? 1 : 0) - share) * (i === 0 ? 1 : ease(weight)), 0);
  }

  /** How far it is let down on to what it sits on, coming and going with the clip. */
  const lowered = () => states.reduce((down, { clip, weight }, i) => down + ((clip === 'sit' ? SIT_HIGH - seat : 0) - down) * (i === 0 ? 1 : ease(weight)), 0);

  function compose(): Performance {
    const fours = onFours();
    const layers: Layer[] = states.map((act, i) => ({ clips: clipsOf(act), weight: i === 0 ? 1 : ease(act.weight), on: 'all' as const }));
    if (carry > 0.001 && has('carry')) layers.push({ clips: [{ clip: 'carry', at: (time / clips.carry.seconds) % 1, weight: 1 }], weight: ease(carry) * (1 - fours), on: 'paws' });
    if (aim > 0.001 && has('aim')) {
      const kick = Math.min(1, sinceShot / clips.shot.seconds);
      const isStill = 1 - ease(going);
      const bow = [{ clip: 'aim', at: (time / clips.aim.seconds) % 1, weight: 1 }, ...(kick < 1 ? [{ clip: 'shot', at: kick, weight: ease((1 - kick) * 4) * ease(sinceShot * 40) }] : [])];
      layers.push({ clips: bow, weight: ease(aim) * isStill, on: 'all' }, { clips: bow, weight: ease(aim), on: 'upper' });
    }
    for (const one of once) if (!STANDING.includes(one.clip)) layers.push({ clips: [{ clip: one.clip, at: one.at, weight: 1 }], weight: ease(one.weight) * one.most, on: one.on });
    const shown: Record<string, number> = {};
    for (const [name, much] of Object.entries(face)) if (much > 0.002) shown[name] = ease(much);
    // A blink shuts eyes that are open; those shut already by a feeling have no need of it.
    const shut = Math.max(shown.delighted ?? 0, shown.straining ?? 0);
    if (blink > 0) for (const wide of ['alert', 'afraid', 'sly']) if (shown[wide]) shown[wide] *= 1 - 0.75 * blink;
    shown.blink = blink * (1 - shut);
    [shown['look left'], shown['look up']] = [eyesLeft * (1 - shut) * (1 - blink), eyesUp * (1 - shut) * (1 - blink)];
    const over = ledge ? ledge.since / clips['over the edge'].seconds : 1;
    const [up, across] = [1 - ease(over / 0.62), 1 - ease((over - 0.30) / 0.62)];
    const [t0, t1, t2] = tail.sways();
    return {
      layers, tilt, aimUp: aimUp * ease(aim), bow: ease((aim - 0.25) * 2.5),
      offset: ledge && over < 1 ? [-ledge.by[0] * across, -ledge.by[1] * up, -ledge.by[2] * across] : [0, -lowered(), 0],
      look: { left: headLeft, up: headUp }, tail: [t0, t1, t2], inMouth: ease(carry) * fours, ears: ears.sways()[0], cape: cape.sways()[0], scarf: scarf.sways()[0],
      face: shown,
    };
  }

  /** What it feels, from what is happening to it, unless it is told. */
  function feeling({ doing, standing, landed }: Cue, isFast: boolean): Feeling {
    if (doing.feels) return doing.feels;
    if (landed !== undefined && landed > 0.75) passing = { feels: 'straining', left: 0.5 };
    if (passing) return passing.feels;
    if (doing.hold) return doing.hold.on === 'rope' && doing.hold.isPulled ? 'alert' : upShare + sideShare + underShare + ropeShare > 0.4 ? 'straining' : 'neutral';
    if (!standing && fallingFor > 0.55) return temper.falls ?? 'afraid';
    if (doing.aim) return temper.aims;
    if (low > 0.5) return temper.creeps;
    if (isFast) return 'neutral';
    return isPlaying('look') ? temper.looks : 'neutral';
  }

  function advance(cue: Cue) {
    const { seconds, doing, standing } = cue;
    if (seconds <= 0) return;
    time += seconds;
    const toward = (is: number, to: number, pace: number) => is + (to - is) * (1 - Math.exp(-pace * seconds));
    const ramp = (is: number, isOn: boolean, takes: number) => clamp(is + ((isOn ? 1 : -1) * seconds) / takes, 0, 1);
    const [speed, rise, aside] = [toMetres(cue.speed), toMetres(cue.rise), toMetres(cue.aside)];
    const { hold } = doing;

    // The state it is in now, laid over the last.
    let state: State = 'ground';
    if (doing.play && has(doing.play)) state = 'play';
    else if (hold?.on === 'wall') state = 'wall';
    else if (hold?.on === 'ceiling') state = 'ceiling';
    else if (hold?.on === 'rope') state = 'rope';
    else if (!standing) {
      const now = states[states.length - 1].name;
      // Going up is no fall yet.
      if (cue.fallSpeed <= 0.05) fallingFor += seconds;
      // The top of a step is not a fall. A jump turns into one as it comes down, and so does letting go of a hold.
      if (cue.fallSpeed > 0.05) state = 'jump';
      else state = fallingFor > 0.12 || now !== 'ground' ? 'fall' : 'ground';
    }
    if (standing || hold) fallingFor = 0;
    banked = toward(banked, clamp(doing.banks ?? 0, -1, 1), 7);
    if (doing.play === 'sit') seat = doing.seat ?? SIT_HIGH;
    if (doing.tableAt !== undefined) high = clamp((doing.tableAt - LOW_TABLE) / (HIGH_TABLE - LOW_TABLE), 0, 1);
    if (doing.strikesAt !== undefined) leaps = clamp((doing.strikesAt - LOW_HELMET) / (HIGH_HELMET - LOW_HELMET), 0, 1);
    if (doing.beside !== undefined) reachesUp = clamp(doing.beside / MOST_BESIDE, -1, 1);
    const clip = state === 'play' ? doing.play : undefined;
    const latest = states[states.length - 1];
    if (latest.name !== state || latest.clip !== clip) {
      // One that begins or ends with its body away from its place is cut to, and from: whoever asks for it puts it where that is.
      const isCut = (clip !== undefined && clips[clip].isAway[0]) || (latest.clip !== undefined && clips[latest.clip].isAway[latest.since * 2 < clips[latest.clip].seconds ? 0 : 1]);
      // From a wall, a ceiling or a rope it falls out of its hold; from the ground it is falling already.
      const held = ['wall', 'ceiling', 'rope'].includes(states[states.length - 1].name);
      const comes = { ground: ledge || cue.overLedge ? 9 : 6, jump: temper.leaps ?? 16, fall: held ? 2.5 : 6, wall: 6.5, ceiling: temper.swingsUp ?? 3.4, rope: 5.5, play: clip !== undefined && FLIGHTS.includes(clip) ? 2.6 : 4 }[state];
      states.push({ name: state, since: 0, weight: isCut ? 1 : 0, comes, ...(clip && { clip }) });
    }
    for (const act of states) {
      act.since += seconds;
      act.weight = Math.min(1, act.weight + seconds * act.comes);
    }
    // Whatever is wholly covered is over.
    const whole = states.reduce((last, { weight }, i) => (weight >= 1 ? i : last), 0);
    if (whole > 0) states = states.slice(whole);

    // The paces.
    const isFast = speed > (WALK + RUN) / 2;
    const isStill = speed < STILL;
    const onFoot = state === 'ground';
    going = toward(going, onFoot ? clamp(speed / (WALK * 0.55), 0, 1) : 0, isStill ? 11 : 13);
    // One that runs on all fours is either on them or off them, and stays on them until it has stopped or slowed for good.
    const runs = temper.isOnFours ? (isFast || (jog > 0.5 && !isStill && sinceFast < 0.35) ? 1 : 0) : clamp((speed - WALK * 1.05) / (RUN - WALK * 1.05), 0, 1);
    jog = toward(jog, onFoot ? runs : 0, 10);
    low = toward(low, cue.crouching && state !== 'play' ? 1 : 0, 9);
    up = temper.isOnFours ? Math.max(aim, ...once.filter(({ clip }) => clip === 'throw').map(({ weight }) => weight)) : 0;
    const goes = clips.walk.goes + (clips.run.goes - clips.walk.goes) * jog * (1 - up);
    const before = stride;
    stride += (speed * seconds) / (goes + (clips.creep.goes - goes) * low * (1 - up));
    // Heard as they are seen: whichever pace is the most of what is drawn says when its feet come down.
    const paced = clips[low * (1 - up) > 0.5 ? 'creep' : jog * (1 - up) > 0.5 ? 'run' : 'walk'];
    if (onFoot) for (const lands of paced.lands) steps += Math.floor(stride - lands) - Math.floor(before - lands);
    // From standing, the first step is always a new one.
    if (isStill && going < 0.03) stride = 0.93;
    if (onFoot) {
      if (isStill) sinceStill = 0; else sinceStill += seconds;
      if (isFast) [sinceFast, ranFor] = [0, ranFor + seconds];
      else sinceFast += seconds;
      if (isFast && sinceStill < 0.3 && low < 0.3 && ranFor <= seconds * 1.5) begin('set off');
      if (isStill && sinceFast < 0.35 && ranFor > 0.4 && low < 0.3 && !isPlaying('pull up')) {
        begin('pull up');
        ranFor = 0;
      }
      if (!isFast && sinceFast > 0.35) ranFor = 0;
      if (!isStill) leave('look', 'preen', 'pull up', 'turn left', 'turn right', 'pick up');
    } else leave(...STANDING);

    // On the spot it steps round, and left alone it finds something to do.
    turned = isStill && onFoot ? turned * Math.exp(-3 * seconds) + cue.turning * seconds : 0;
    if (Math.abs(turned) > 0.35 && low < 0.3 && aim < 0.3) {
      if (!isPlaying('turn left') && !isPlaying('turn right')) begin(turned > 0 ? 'turn left' : 'turn right');
      leave('look', 'preen');
      turned = 0;
    }
    const isIdle = onFoot && isStill && low < 0.05 && carry < 0.05 && aim < 0.05 && !doing.isCarrying && Math.abs(cue.lookLeft) < 1.2;
    stillFor = isIdle && !isPlaying('look') && !isPlaying('preen') ? stillFor + seconds : isIdle ? 0 : 0;
    if (!isIdle) leave('look', 'preen');
    if (stillFor > restless) {
      lastHabit = lastHabit === 'look' ? 'preen' : 'look';
      begin(lastHabit);
      [stillFor, restless] = [0, between(temper.rests)];
    }

    // On a wall, a ceiling and a rope, each clip goes as far as it does.
    const share = (pace: number, whole_: number) => clamp(Math.abs(pace) / (whole_ * 0.6), 0, 1);
    const isUp = Math.abs(rise) >= Math.abs(aside);
    upShare = toward(upShare, state === 'wall' && isUp ? share(rise, 0.7) : 0, 9);
    sideShare = toward(sideShare, state === 'wall' && !isUp ? share(aside, 0.7) : 0, 9);
    underShare = toward(underShare, state === 'ceiling' ? share(speed, 0.6) : 0, 8);
    pulled = toward(pulled, hold?.on === 'rope' && hold.isPulled ? 1 : 0, 9);
    ropeShare = toward(ropeShare, state === 'rope' && hold?.on === 'rope' && !hold.isPulled ? share(rise, 1.2) : 0, 8);
    if (state === 'wall') [reach, along] = [reach + (rise * seconds) / clips.climb.goes, along + (aside * seconds) / clips['climb along'].goes];
    if (state === 'ceiling') under += (speed * seconds) / clips['hang along'].goes;
    // Pulled in by the hook, it only holds on.
    if (state === 'rope' && hold?.on === 'rope' && !hold.isPulled) pawOver += (rise * seconds) / clips.rope.goes;

    // The paws.
    if (doing.isCarrying && !wasCarrying) {
      if (onFoot && isStill && low < 0.3) begin('pick up');
      passing = { feels: 'delighted', left: 1.6 };
    }
    if (doing.took) {
      if (onFoot && isStill && low < 0.3) begin('pick up');
      passing = { feels: 'delighted', left: 2 };
    }
    wasCarrying = doing.isCarrying === true;
    carry = ramp(carry, wasCarrying && !doing.aim, 0.28);
    aim = ramp(aim, doing.aim !== undefined, 0.24);
    if (doing.aim) aimUp = toward(aimUp, doing.aim.pitch, 22);
    sinceShot = doing.shot ? 0 : sinceShot + seconds;
    // A throw takes the whole of it if it stands, and only its upper body on the way somewhere.
    if (doing.threw) {
      begin('throw', onFoot && isStill ? 'all' : 'upper');
      passing = { feels: temper.threw, left: 1.1 };
    }
    if (cue.landed !== undefined) begin('land', 'all', clamp(0.55 + cue.landed * 0.6, 0, 1) * (isStill ? 1 : 0.6));
    if (cue.overLedge) {
      ledge = { by: cue.overLedge, since: 0 };
      begin('over the edge');
    } else if (ledge) {
      ledge = { ...ledge, since: ledge.since + seconds };
      if (ledge.since > clips['over the edge'].seconds) ledge = undefined;
    }
    for (const one of once) {
      one.at = Math.min(1, one.at + seconds / clips[one.clip].seconds);
      const isShort = clips[one.clip].seconds < 1;
      // It is over by degrees too, in its last part.
      if (one.at > (isShort ? 0.62 : 0.93)) one.isLeaving = true;
      one.weight = ramp(one.weight, !one.isLeaving, one.isLeaving ? (isShort ? 0.2 : 0.3) : one.clip === 'land' || one.clip === 'over the edge' ? 1.12 / (temper.leaps ?? 16) : isShort ? 0.1 : 0.35);
    }
    once = once.filter(({ isLeaving, weight }) => !isLeaving || weight > 0);

    // Along the rope it swings on.
    const rope = hold?.on === 'rope' ? hold.up : undefined;
    const { flies } = doing;
    const [aheadTo, leftTo] = flies ? [-flies.up / 0.85, flies.left / 0.85] : rope ? [Math.atan2(rope[2], Math.max(0.2, rope[1])), Math.atan2(-rope[0], Math.max(0.2, rope[1]))] : [0, 0];
    // Let go of, it comes upright more slowly than a rope can pull it.
    const swings = rope || flies ? 9 : 3.6;
    const about = flies ? MIDDLE : rope || Math.abs(tilt.ahead) + Math.abs(tilt.left) < 0.02 ? undefined : tilt.about;
    // Whole turns are let go of: one who has rolled over and over does not unwind.
    const nearest = (now: number, to: number) => now + 2 * Math.PI * Math.round((to * 0.85 - now) / (2 * Math.PI));
    tilt = { ...(about !== undefined && { about }), ahead: toward(nearest(tilt.ahead, aheadTo), aheadTo * 0.85, swings), left: toward(nearest(tilt.left, leftTo), leftTo * 0.85, swings) };

    // What trails: it is left behind by a turn, a start and a rise, and swings on past a stop.
    hastened = toward(hastened, clamp((speed - lastSpeed) / seconds, -16, 16), 14);
    lifted = toward(lifted, clamp((toMetres(cue.fallSpeed) - lastRise) / seconds, -25, 25), 14);
    [lastSpeed, lastRise] = [speed, toMetres(cue.fallSpeed)];
    const swing = clamp(-cue.turning, -7, 7);
    tail.pull(swing * 0.095, clamp(-hastened * 0.030 - lifted * 0.012, -0.5, 0.5), seconds);
    ears.pull(swing * 0.02, clamp(hastened * 0.022 + lifted * 0.012, -0.35, 0.35), seconds);
    cape.pull(swing * 0.05, clamp(hastened * 0.028 - lifted * 0.010, -0.4, 0.5), seconds);
    scarf.pull(swing * 0.08, clamp(hastened * 0.04 - lifted * 0.014, -0.5, 0.7), seconds);

    // The face.
    if (passing) passing = passing.left > seconds ? { ...passing, left: passing.left - seconds } : undefined;
    const feels = feeling(cue, isFast);
    for (const name of Object.keys(face)) face[name] = clamp(face[name] + clamp((feels === name ? 1 : 0) - face[name], -seconds / 0.24, seconds / 0.16), 0, 1);
    if (time > blinkAt + BLINK) blinkAt = time + (rng() < 0.16 ? 0.05 : between(BLINKS) * (feels === 'afraid' ? 0.5 : 1));
    const into = (time - blinkAt) / BLINK;
    blink = into > 0 && into < 1 ? (into < 0.4 ? ease(into / 0.4) : 1 - ease((into - 0.4) / 0.6)) : 0;

    // The eyes go first and the head after them, to where the camera looks.
    const looksAbout = isStill && (onFoot || clip === 'sit') && !isPlaying('preen') && !isPlaying('look');
    if (time > glance.until) glance = { left: rng() < 0.45 ? 0 : (rng() - 0.5) * 1.1, up: (rng() - 0.5) * 0.5, until: time + 0.7 + rng() * 2.4 };
    const [wantLeft, wantUp] = looksAbout || aim > 0.5
      ? [clamp(cue.lookLeft, -NECK, NECK) * HEAD_FOLLOWS, clamp(cue.lookUp, -NOD, NOD) * 0.6]
      : [clamp(cue.turning * 0.10, -0.45, 0.45), 0];
    [headLeft, headUp] = [toward(headLeft, aim > 0.5 ? 0 : wantLeft, temper.turns), toward(headUp, aim > 0.5 ? 0 : wantUp, temper.turns)];
    eyesLeft = toward(eyesLeft, clamp((wantLeft - headLeft) * 2.2 + (looksAbout ? glance.left : glance.left * 0.3), -1, temper.eyesLeft ?? 1), 26);
    eyesUp = toward(eyesUp, clamp((wantUp - headUp) * 2 + (looksAbout ? glance.up : 0), -1, 1), 26);
    made = compose();
  }

  made = compose();
  return { advance, get steps() { return steps; }, get performance() { return made; } };
}
