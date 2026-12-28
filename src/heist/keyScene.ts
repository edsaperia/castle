// A link's key given from one paw to another (links.ts): whoever has it and whoever it goes to step up to each other, both
// reach, and as their paws meet it is the other's, who has a look at it and hangs it at their belt. One movement for every
// pair: it is their own `take`, with nothing on a table between them but the key. Nothing to press, and it takes no time off
// the heist. The key itself is drawn by `src/castle/features/linkDoors.ts`, from where `KeyInPlay` says that it is.
import type { Doing } from '../crew/acts';
import { bowSeat } from '../minigames/bowSeat';
import { ease } from '../minigames/crane';
import { judge } from '../minigames/frame';
import type { Body, Friend, Playing, Seen, Spot } from '../minigames/minigame';
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import type { CrewName } from './ask';
import { KEY_LINES } from './links';
import type { KeyInPlay } from './live';

/** Seconds from the start: they are before each other, their paws meet, it is looked at for long enough, it is at the belt, and it is over. */
export const GIVES = { up: 0.45, meet: 1.06, seen: 1.95, belt: 2.35, over: 2.75 } as const;
/** Each reaches so far with `take` (`Taking` in art/storybook/acting.py), some 0.6 s into it: so they stand twice that apart. */
const REACH = metres(0.49);
/** What they reach for is so high over the floor, in metres: as low as the shortest has it before her. */
const HELD_AT = 0.62;
/** The floor under one and the other is no more than this apart. */
const LEVEL = metres(0.12);

/** Where one stands to give or be given something by whoever is at `other`: on the side they come from, or as near that as there is floor and room. */
export function standsBefore(level: Pick<Level, 'nearest' | 'surfaceBelow'>, other: Pick<Spot, 'x' | 'y' | 'z'>, from: Pick<Spot, 'x' | 'z'>): Spot | undefined {
  const far = REACH * 2;
  const now = Math.atan2(from.x - other.x, from.z - other.z);
  for (let i = 0; i < 16; i++) {
    const way = now + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 8);
    const [x, z] = [other.x + Math.sin(way) * far, other.z + Math.cos(way) * far];
    const y = level.surfaceBelow(x, z, other.y + LEVEL, other.y - LEVEL);
    // Facing the other, who is down the body's own -z.
    if (y !== undefined && !level.nearest(x, z, y + metres(0.15), y + metres(1.4), metres(0.22))) return { x, y, z, yaw: way };
  }
  return undefined;
}

/** `who` is played, from where they are; `other` waits at a place of their own. `gives` has it that the key has a new holder. */
export function givingKey(one: KeyInPlay, level: Pick<Level, 'cast'>, from: Spot, stands: Spot, who: CrewName, other: { readonly who: CrewName; readonly at: Spot }, gives: () => void): Playing {
  const [holder, next] = [one.key.hands[one.handed - 1].who, one.key.hands[one.handed].who];
  const facing = stands.yaw + Math.PI;
  let time = 0;
  let isGiven = false;
  let isHeard = false;
  let seat: Seen | undefined;
  let result: Playing['result'];
  const give = () => {
    if (isGiven) return;
    isGiven = true;
    gives();
  };
  one.inPaws = true;

  function doingOf(own: CrewName): Doing {
    if (time < GIVES.up) return own === holder ? { isCarrying: true, feels: 'sly' } : { feels: 'alert' };
    if (time < GIVES.meet) return { play: 'take', tableAt: HELD_AT, feels: 'sly' };
    if (own === holder) return { feels: 'sly' };
    return time < GIVES.seen ? { play: 'take', tableAt: HELD_AT, feels: 'delighted' } : { play: 'put away', feels: 'delighted' };
  }
  const line = KEY_LINES.give(next);

  return {
    round: 1,
    who,
    isCutTo: true,
    isUnstoppable: true,
    tick(seconds) {
      if (result) return;
      time += seconds;
      if (time >= GIVES.meet) give();
      if (time >= GIVES.belt) one.inPaws = false;
      if (time >= GIVES.over) result = judge({ seconds: time, par: GIVES.over, noises: 0, mistakes: 0, clean: 1 });
    },
    get body(): Body {
      const k = ease(Math.min(1, time / GIVES.up));
      return { x: from.x + (stands.x - from.x) * k, y: from.y + (stands.y - from.y) * k, z: from.z + (stands.z - from.z) * k, yaw: stands.yaw, standing: true, vy: 0, doing: doingOf(who) };
    },
    get friends(): readonly Friend[] { return [{ who: other.who, at: { ...other.at, yaw: facing }, doing: doingOf(other.who) }]; },
    camera(): Seen {
      if (!seat) {
        // From beside the two of them, whichever side has more room.
        const about = { x: (stands.x + other.at.x) / 2, y: other.at.y, z: (stands.z + other.at.z) / 2 };
        const [ax, az] = [Math.cos(stands.yaw), -Math.sin(stands.yaw)];
        const seats = [1, -1].map((side) => bowSeat(level, about, { x: about.x + ax * side * metres(2.2), y: about.y + metres(1), z: about.z + az * side * metres(2.2) }));
        const room = ({ x, z }: { x: number; z: number }) => Math.abs((x - about.x) * ax + (z - about.z) * az);
        const free = seats.reduce((a, b) => (room(b) > room(a) + 1e-6 ? b : a));
        const [dx, dy, dz] = [about.x - free.x, about.y + metres(0.75) - free.y, about.z - free.z];
        seat = { x: free.x, y: free.y, z: free.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), distance: 10, zoom: 1.25 };
      }
      return seat;
    },
    get says() { return { task: line }; },
    button: '',
    meter: undefined,
    meterName: '',
    get seconds() { return time; },
    par: GIVES.over,
    another: '',
    counts: { clean: ['key given', 'keys given'], mistakes: ['', ''] },
    get result() { return result; },
    get verdict() { return result && line; },
    ends: stands,
    others: [],
    // From where they are seen: there may be no lamp where they meet.
    get shines() { return seat && { x: seat.x, y: seat.y + metres(0.2), z: seat.z, strength: 1.1 }; },
    heard(): HeardAt[] {
      if (!isGiven || isHeard) return [];
      isHeard = true;
      return [{ name: 'vase chinks', loud: 0.5, pitch: 1.9 }];
    },
    draw() { /* The key is drawn with the links' doors. */ },
    // However it ends, it is given.
    dispose() { give(); one.inPaws = false; },
  };
}
