// The drop as the page plays it: the run turned into the bat's body in the air, with something in its feet, a camera that
// keeps to one side and sees all of the room, the friend who waits below, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { Doing, Feeling } from '../../crew/acts';
import type { GuardBody } from '../../guards/guards';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Asked } from '../frame';
import type { Friend, Minigame, Playing } from '../minigame';
import { startDrop, type DropRun } from './drop';
import { dropIn, type Drop } from './lay';
import { leaning } from './seat';
import { createDropEars } from './sounds';
import { createDropView, type DropView } from './view';
import { INTRO, TOLD, resultWords, saysNow, taskOf } from './words';

/** The middle of its body as it lies on the air, over its feet. */
const MIDDLE = metres(0.7);
/** How quickly the camera leans after her. */
const CAMERA = { leans: 1.6 } as const;
/** `let go` is so long. */
const LETS_GO = 0.7;
/** Its wings beat for so much of each while. */
const BEATS = { every: 2.6, for: 1.25 } as const;
/** How long a guard takes to go down. */
const GOES_DOWN = 0.7;

const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function feelingOf({ happenings, time, mark }: DropRun): Feeling {
  const last = happenings.filter(({ kind }) => kind === 'caught' || kind === 'knocked' || kind === 'missed').at(-1);
  if (last && time - last.at < 1.4) return last.kind === 'missed' ? 'afraid' : 'delighted';
  return mark?.isOn ? 'sly' : 'alert';
}

/** `friend` is who waits below: by name as `src/crew/` has it, and as the words do. */
export function dropping(drop: Drop, level: Pick<Level, 'cast'>, friend: { readonly who: string; readonly called: string } = { who: 'dachshund', called: 'our dog' }): Playing & { run: DropRun } {
  const run = startDrop(drop, level);
  const { seat } = drop;
  const ears = createDropEars(run);
  let view: DropView | undefined;
  let seen: { yaw: number; pitch: number } | undefined;

  function doing(): Doing {
    const { happenings, time, held, lean } = run;
    const banks = Math.max(-1, Math.min(1, lean / 0.6));
    const flies = { left: lean * 0.7, up: 0 };
    const went = happenings.filter(({ kind }) => kind === 'lets go').at(-1);
    if (went && time - went.at < LETS_GO) return { flies, play: 'let go', banks };
    const beats = time % BEATS.every < BEATS.for;
    return { flies, banks, play: held ? (beats ? 'fly laden' : 'glide laden') : beats ? 'fly' : 'glide' };
  }

  function friends(): Friend[] {
    if (!drop.friend) return [];
    const { doing: does, since } = run.friend;
    const { time, held, loose, drop: { things }, which } = run;
    const isDue = held?.for === 'friend' || loose.some(({ isFalling, thing }) => isFalling && thing.for === 'friend');
    const isDone = !things.slice(which).some((thing) => thing.for === 'friend');
    const play = does !== 'waits' && time - since < 1.6 ? (does === 'caught' ? 'caught it' : 'missed it') : isDue ? 'look up for it' : undefined;
    // They turn to look at Bat while they wait for it.
    const yaw = Math.atan2(drop.friend.x - run.at.x, drop.friend.z - run.at.z);
    return [{ who: friend.who, at: { ...drop.friend, yaw: isDue ? yaw : drop.friend.yaw }, doing: { ...(play && { play }), feels: does === 'caught' || isDone ? 'delighted' : does === 'missed' ? 'afraid' : 'alert' } }];
  }

  function others(): GuardBody[] {
    return run.guards.map(({ at, yaw, speed, stride, downAt, looksUpTill }): GuardBody => {
      const isDown = downAt !== undefined;
      const isWary = !isDown && run.time < looksUpTill;
      return { ...at, yaw, speed, stride, state: isDown ? 'stunned' : isWary ? 'suspicious' : 'patrolling', awareness: isWary ? 0.5 : 0, down: isDown ? Math.min(1, (run.time - downAt) / GOES_DOWN) : 0, hasLantern: !isDown };
    });
  }

  /** Whom what is held is for, or the next thing: they are kept in the picture. */
  function keeps() {
    const { which, guards } = run;
    const next = run.held ?? drop.things[which];
    return next?.for === 'friend' ? [drop.friend!] : guards.filter(({ downAt }) => downAt === undefined).map(({ at }) => at);
  }
  /** From its seat, leaning after her. */
  function camera(seconds: number): View {
    const want = leaning(seat, drop, run.at, keeps(), run.mark);
    const share = seen ? 1 - Math.exp(-CAMERA.leans * seconds) : 1;
    seen = { yaw: seen ? seen.yaw + turnBy(seen.yaw, want.yaw) * share : want.yaw, pitch: seen ? seen.pitch + (want.pitch - seen.pitch) * share : want.pitch };
    return { ...want, ...seen };
  }
  /** The stick points in the picture, and she goes that way as far as it is across her own. */
  function across({ right, up }: Asked): number {
    const [cx, cz] = [Math.cos(seat.yaw) * right - Math.sin(seat.yaw) * up, -Math.sin(seat.yaw) * right - Math.cos(seat.yaw) * up];
    const { yaw } = run;
    return Math.max(-1, Math.min(1, cx * Math.cos(yaw) - cz * Math.sin(yaw)));
  }

  return {
    round: drop.round,
    who: 'bat',
    tick(seconds, asked) {
      const before = run.happenings.length;
      run.tick(seconds, { ...asked, right: across(asked) });
      // What comes down on the floor is heard by the castle's own guards too (#163).
      for (const { thing, where, kind } of run.happenings.slice(before)) {
        if (kind === 'missed' || kind === 'beside') globalThis.window?.dispatchEvent(new CustomEvent('heist-noise', { detail: { at: where, carries: thing!.carries } }));
      }
    },
    get body() {
      // Over, Bat is down on the floor beside whoever it was.
      if (run.result) return { ...drop.ends, standing: true, vy: 0, doing: {} };
      const { at, yaw } = run;
      return { x: at.x, y: at.y - MIDDLE, z: at.z, yaw, standing: false, vy: 0, doing: { ...doing(), feels: feelingOf(run) } };
    },
    camera,
    get says() {
      const now = saysNow(run, friend.called);
      const left = drop.things.length - run.which;
      return { task: taskOf(run, friend.called), left: left > 0 ? `${left} to drop` : 'all dropped', ...(now && { now }) };
    },
    intro: INTRO,
    told: TOLD,
    // Nothing to let go of while it falls, or is fetched.
    get button() { return run.held ? 'Let go' : 'Wait'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.spent; },
    par: run.par,
    another: 'Another hall',
    counts: { clean: ['one on the mark', 'on the mark'], mistakes: ['one off the mark', 'off the mark'], noises: ['heard once', 'times heard'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    ends: drop.ends,
    get others() { return others(); },
    get friends() { return friends(); },
    // By the lantern at their feet.
    get shines() { return drop.friend && { x: drop.friend.x + Math.sin(drop.friend.yaw + Math.PI) * metres(0.7), y: drop.friend.y + metres(1.5), z: drop.friend.z + Math.cos(drop.friend.yaw + Math.PI) * metres(0.7) }; },
    heard: ears,
    draw(stage, seconds) { (view ??= createDropView(stage, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const drop: Minigame = {
  name: 'drop',
  label: 'The drop',
  begin(castle: OpenCastle, round, seed, room) {
    const own = dropIn(castle, round, seed, room);
    return own && dropping(own, castle.level);
  },
};
