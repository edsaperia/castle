// The drop as the page plays it: the run turned into the bat's body in the air, with something in its feet, a camera behind
// and above it that looks down the way the thing will fall, the friend who waits below, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { Doing, Feeling } from '../../crew/acts';
import type { GuardBody } from '../../guards/guards';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Friend, Minigame, Playing } from '../minigame';
import { startDrop, type DropRun } from './drop';
import { dropIn, type Drop } from './lay';
import { onOval } from './space';
import { createDropEars } from './sounds';
import { createDropView, type DropView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';

/** The middle of its body as it lies on the air, over its feet. */
const MIDDLE = metres(0.7);
/** How far behind and above it the camera is, and to the inside of the bend, where what comes next is seen past it; how far on along the way and how high over the floor it looks, and how quickly it turns. */
const CAMERA = { behind: metres(4.3), above: metres(0.9), inside: metres(1.1), ahead: metres(4.8), over: metres(0.9), turns: 4.5, clear: metres(0.3) } as const;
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
export function dropping(drop: Drop, level: Level, friend: { readonly who: string; readonly called: string } = { who: 'dachshund', called: 'Dog' }): Playing & { run: DropRun } {
  const run = startDrop(drop);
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

  function camera(seconds: number): View {
    const { at, s, right } = run;
    const { oval } = drop;
    const on = (far: number, share: number) => {
      const own = onOval(oval, s + far);
      return { x: own.x + Math.cos(own.yaw) * right * share, z: own.z - Math.sin(own.yaw) * right * share, yaw: own.yaw };
    };
    const [back, front] = [on(-CAMERA.behind, 0.8), on(CAMERA.ahead, 0.7)];
    // As far back and up as there is air for: under a vault it comes nearer.
    const [ix, iz] = [oval.x - back.x, oval.z - back.z];
    const inside = CAMERA.inside / (Math.hypot(ix, iz) || 1);
    const [dx, dy, dz] = [back.x + ix * inside - at.x, CAMERA.above, back.z + iz * inside - at.z];
    const long = Math.hypot(dx, dy, dz);
    const free = Math.min(long, Math.max(metres(0.8), (level.cast?.(at.x, at.y, at.z, dx / long, dy / long, dz / long, long + CAMERA.clear)?.distance ?? long + CAMERA.clear) - CAMERA.clear)) / long;
    const place = { x: at.x + dx * free, y: at.y + dy * free, z: at.z + dz * free };
    const [lx, ly, lz] = [front.x - place.x, oval.floor + CAMERA.over - place.y, front.z - place.z];
    const [yaw, pitch] = [Math.atan2(-lx, -lz), Math.atan2(ly, Math.hypot(lx, lz))];
    const share = seen ? 1 - Math.exp(-CAMERA.turns * seconds) : 1;
    seen = { yaw: seen ? seen.yaw + turnBy(seen.yaw, yaw) * share : yaw, pitch: seen ? seen.pitch + (pitch - seen.pitch) * share : pitch };
    return { ...place, ...seen };
  }

  return {
    round: drop.round,
    who: 'bat',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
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
    button: 'Let go',
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another hall',
    counts: { clean: ['one on the mark', 'on the mark'], mistakes: ['one off the mark', 'off the mark'], noises: ['heard once', 'times heard'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    get ends() {
      // Down beside the friend, or where a guard was.
      const by = drop.friend ?? { ...drop.guards[0].from, yaw: 0 };
      const from = onOval(drop.oval, run.s);
      const far = Math.hypot(from.x - by.x, from.z - by.z) || 1;
      const reach = Math.min(metres(1.1), far);
      return { x: by.x + ((from.x - by.x) / far) * reach, y: by.y, z: by.z + ((from.z - by.z) / far) * reach, yaw: Math.atan2(from.x - by.x, from.z - by.z) };
    },
    get others() { return others(); },
    get friends() { return friends(); },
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
