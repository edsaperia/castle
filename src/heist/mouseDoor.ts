// Mouse through her own door (Ed, 2026-12-27: "a regular door with a mouse sized tiny door, she goes through and opens the
// big door for the others"): she ducks and pushes in at it, it falls to behind her, and on the other side she heaves the bar
// up for as long as its button is held, on the bar itself, whose rim fills as it comes up. Then the big door swings open, and stays so (links.ts).
import type { Level } from '../player/level';
import type { Player } from '../player/movement';
import { bowSeat } from '../minigames/bowSeat';
import { ease } from '../minigames/crane';
import { judge, type Happening } from '../minigames/frame';
import type { Body, Friend, Playing, Seen, Spot } from '../minigames/minigame';
import type { HeardAt } from '../sounds/ears';
import { metres } from '../scale';
import { liftDeed } from './walkDeeds';
import type { CrewName } from './ask';
import { our } from './crewNames';
import { hungAt, mouseDoorAside } from '../castle/ownLeaves';
import type { DoorInPlay } from './live';

/** Seconds: up to it, through it, and back out of the big door's way. */
const TAKES = { up: 0.8, through: 1.4, back: 0.7 } as const;
/** The bar goes up in so many seconds of heaving, and sinks again so much slower. */
const [HEAVES, SINKS] = [0.9, 2.2];
/** As the bar is drawn, it is off at this share of the door's opening. */
const OFF = 1 / 3;
/** Where she stands: before it, at the bar, and clear of the big door's swing. */
const STANDS = { before: metres(0.6), bar: metres(0.66), clear: metres(2), waits: metres(1.25), aside: metres(0.75) } as const;

/** `?heist&try=mousedoor` begins just before one. */
export const MOUSE_DOOR_TRY = 'mousedoor';

/** Whom it is for is in every line: fresh players lifted the bar and did not know who came in by it. */
export const mouseDoorWords = (friend: string) => ({ task: `In by the mouse door, to let ${friend} in.`, heave: `Hold to lift the bar for ${friend}.`, off: `That’s the bar. In comes ${friend}.` });
type Kind = 'pushes' | 'through' | 'heaves' | 'off';

/** And for whoever comes up to a barred door from its barred side, and has only the bar to lift (#366: it unbarred itself). */
export const barWords = (friend: string | undefined) => (friend ? { ...mouseDoorWords(friend), task: `Lift the bar off the door, to let ${friend} through.`, off: `That’s the bar. A way through for ${friend}.` } : BAR_ALONE);
/** For one who opens it for nobody but themselves, such as Fox past a door his ledge went round. */
const BAR_ALONE = { task: 'Lift the bar off the door.', heave: 'Hold to lift the bar.', off: 'That’s the bar.' } as const;

/** Whoever is played, come up to a barred door on its barred side: up to the bar, and it is lifted for as long as the button is held. */
export const liftingBar = (one: DoorInPlay, level: Pick<Level, 'cast'>, from: Pick<Player, 'x' | 'y' | 'z'>, friend: CrewName, who: CrewName): Playing => throughMouseDoor(one, level, from, friend, who);


/** Mouse through her own door; or, given someone else who lifts it, only the bar, from its own side. */
export function throughMouseDoor(one: DoorInPlay, level: Pick<Level, 'cast'>, from: Pick<Player, 'x' | 'y' | 'z'>, friend: CrewName, who?: CrewName): Playing {
  const isThrough = who === undefined;
  const words = isThrough ? mouseDoorWords(our(friend)) : barWords(friend === who ? undefined : our(friend));
  const { at: [x, y, z], out: [ox, oy] } = one.door;
  const inward = Math.atan2(-ox, oy);
  /** So far through her own door from the middle of the wall, in the drawing's coordinates; for the bar alone, the middle. */
  const [ax, ay] = (isThrough && mouseDoorAside(one.door)) || [0, 0];
  const on = (far: number, yaw = inward): Spot => ({ x: x + ax + ox * far, y: z, z: -(y + ay + oy * far), yaw });
  /** How far aside of the way it is seen from: hinged on the one side, from the other. */
  const [{ run, leaves: count }] = hungAt(one.door);
  const away = metres(1.5) * (count === 1 && run[0] * oy - run[1] * ox < 0 ? -1 : 1);
  // Whoever it is for waits outside, before the big door, and off her way to her own.
  const wait = on(-STANDS.waits);
  const friends: readonly Friend[] = [{ who: friend, at: { ...wait, x: wait.x - oy * STANDS.aside * Math.sign(away), z: wait.z - ox * STANDS.aside * Math.sign(away) }, doing: { feels: 'alert' } }];
  const ends = on(STANDS.clear, inward + Math.PI);
  const happenings: Happening<Kind>[] = [];
  let [time, since, lifted, told] = [0, 0, 0, 0];
  let doing: 'up' | 'through' | 'bar' | 'back' = 'up';
  let isHeaving = false;
  let result: Playing['result'];
  let seat: Seen | undefined;
  let isSeatIn = false;
  const say = (kind: Kind) => happenings.push({ kind, number: happenings.length + 1, at: time });
  const begin = (what: typeof doing) => { [doing, since] = [what, 0]; };
  one.isHeld = true;

  function spot(): Spot {
    if (doing === 'up') {
      const [to, k] = [isThrough ? on(-STANDS.before) : on(STANDS.bar, inward + Math.PI), ease(since / TAKES.up)];
      return { ...to, x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k };
    }
    if (doing === 'through') return on(-STANDS.before + (STANDS.before + STANDS.bar) * ease(since / TAKES.through));
    // At the bar she faces the door again; and goes back from it as it swings.
    const k = doing === 'back' ? ease(since / TAKES.back) : 0;
    return on(STANDS.bar + (STANDS.clear - STANDS.bar) * k, inward + Math.PI);
  }
  return {
    round: 1,
    who: who ?? 'mouse',
    isCutTo: true,
    tick(seconds, { isHeld: isDown, deeds }) {
      // By the bar's own button, or anywhere on the right half of the picture, or Space.
      const isHeld = isDown || [...(deeds?.values() ?? [])].some((one) => one.isHeld);
      if (result) return;
      time += seconds;
      since += seconds;
      if (doing === 'up' && since >= TAKES.up) {
        if (isThrough) { say('pushes'); begin('through'); } else begin('bar');
      }
      else if (doing === 'through') {
        const k = since / TAKES.through;
        // It is pushed open before her, and swings to and fro once behind her.
        one.flap = k < 0.75 ? ease(k / 0.3) : Math.max(0, Math.cos((k - 0.75) * 18) * (1 - (k - 0.75) / 0.25));
        if (since >= TAKES.through) { one.flap = 0; say('through'); begin('bar'); }
      } else if (doing === 'bar') {
        if (isHeld && !isHeaving) say('heaves');
        isHeaving = isHeld;
        lifted = Math.max(0, Math.min(1, lifted + (isHeld ? seconds / HEAVES : -seconds / SINKS)));
        one.share = lifted * OFF;
        if (lifted === 1) { say('off'); one.isHeld = false; begin('back'); }
      } else if (doing === 'back' && since >= TAKES.back) result = judge({ seconds: time, par: 4, noises: 0, mistakes: 0, clean: 1 });
    },
    get body(): Body {
      const isLow = isThrough && (doing === 'through' || (doing === 'up' && since > TAKES.up * 0.6));
      const own = spot();
      return { ...own, standing: true, vy: 0, doing: { feels: doing === 'back' ? 'delighted' : 'sly', ...(isHeaving && doing === 'bar' && { feels: 'straining' as const }) }, walks: { vx: 0, vz: 0, pitch: 0, crouching: isLow }, faces: own.yaw };
    },
    camera(): Seen {
      const isIn = !isThrough || doing === 'bar' || doing === 'back' || (doing === 'through' && since > TAKES.through * 0.45);
      const side = isIn ? 1 : -1;
      if (!seat || isSeatIn !== isIn) {
        const about = on(side * STANDS.bar);
        // From the side away from its hinge, out of the big door's swing, and high enough for the bar to be seen over her.
        const beside = on(side * metres(3.2));
        const free = bowSeat(level, about, { ...beside, x: beside.x + oy * away, z: beside.z + ox * away });
        const high = metres(isIn ? 0.85 : 0.35);
        const [dx, dy, dz] = [x - free.x, z + metres(isIn ? 0.8 : 0.6) - free.y - high, -y - free.z];
        seat = { x: free.x, y: free.y + high, z: free.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
        isSeatIn = isIn;
      }
      return { ...seat, distance: 10 };
    },
    get says() { return { task: doing === 'bar' ? words.heave : words.task, ...(doing === 'back' ? { now: words.off } : {}) }; },
    get button() { return doing === 'bar' ? 'Lift' : ''; },
    get isReady() { return doing === 'bar'; },
    // Whoever had hold of it as they came up to it has it still.
    get deeds() { return doing === 'bar' || (doing === 'up' && !isThrough) ? [liftDeed(one.door, lifted)] : []; },
    // Its rim says how far up it is.
    meter: undefined,
    meterName: 'Bar',
    get seconds() { return time; },
    par: 4,
    another: '',
    counts: { clean: ['door opened', 'doors opened'], mistakes: ['', ''] },
    get result() { return result; },
    get verdict() { return result && words.off; },
    ends,
    others: [],
    friends,
    heard(): HeardAt[] {
      const heard: HeardAt[] = [];
      for (const { number, kind } of happenings) {
        if (number <= told) continue;
        told = number;
        if (kind === 'pushes') heard.push({ name: 'board creaks', loud: 0.6, pitch: 1.7 }, { name: 'paws scrabble', loud: 0.5, pitch: 1.4 });
        if (kind === 'through') heard.push({ name: 'put down', loud: 0.5, pitch: 1.6 });
        if (kind === 'heaves') heard.push({ name: 'board creaks', loud: 0.7, pitch: 1 });
        if (kind === 'off') heard.push({ name: 'sack lands', loud: 0.7, pitch: 1.3 }, { name: 'board creaks', loud: 0.9, pitch: 0.7, after: 0.15 });
      }
      return heard;
    },
    draw() { /* The door is the castle's own (`src/castle/features/linkDoors.ts`). */ },
    // However it ends, nobody has hold of the bar: a door she was through opens.
    dispose() { one.isHeld = false; if (doing !== 'up' && one.share === 0) one.share = 0.01; one.flap = 0; },
  };
}
