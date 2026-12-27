// The swoop as the page plays it: the hall from high above with its lid off while the line is drawn; then the camera comes
// down behind Bat as he flies it, and the hall goes dark a candle at a time.
import type { OpenCastle } from '../../castle/createCastle';
import type { Doing } from '../../crew/acts';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Minigame, Playing } from '../minigame';
import { between } from '../push/onPage';
import { findHall, type Hall } from './hall';
import { overHall, underFinger } from './picture';
import { createSwoopEars } from './sounds';
import { startSwoop, type SwoopRun } from './swoop';
import { createSwoopView, type SwoopView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';

/** The middle of his body as he lies on the air, over his feet. */
const MIDDLE = metres(0.7);
/** Behind him as he flies: so far, so high over him, and how quickly it follows; and how long the camera takes down and up. */
const CHASE = { back: metres(3.1), over: metres(1.5), ahead: metres(2.6), follows: 5 } as const;
/** The bow is seen from so far, at the height of his chest. */
const BOW = { far: metres(2.8), chest: metres(0.8) } as const;
const COMES = 1.15;
const OFF_STONE = metres(0.25);

const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function swooping(hall: Hall, level: Pick<Level, 'cast'>): Playing & { run: SwoopRun; over: View } {
  const run = startSwoop(hall);
  const over = overHall(hall);
  const ears = createSwoopEars(run);
  let view: SwoopView | undefined;
  /** How far down behind him the camera is, from 0 over the hall to 1. */
  let down = 0;
  const fingers = new Set<number>();
  let behind: { yaw: number; x: number; y: number; z: number } | undefined;

  /** Where the eye was as he came to the end of the line. From there it goes to `box`, where nothing is between it and him, and he takes his bow to it. */
  let stays: View | undefined;
  let box: { x: number; y: number; z: number } | undefined;
  /** The nearest to where the eye is of the places round him with room enough before him. */
  function boxFor({ x, y, z }: View) {
    const { ends } = run;
    const chest = ends.y + BOW.chest;
    const now = Math.atan2(x - ends.x, z - ends.z);
    const all = Array.from({ length: 24 }, (_, i) => {
      const way = now + (i * Math.PI) / 12;
      const [dx, dz] = [Math.sin(way), Math.cos(way)];
      const far = Math.min(BOW.far, (level.cast?.(ends.x, chest, ends.z, dx, 0, dz, BOW.far + OFF_STONE)?.distance ?? Infinity) - OFF_STONE);
      return { x: ends.x + dx * far, y: chest + metres(0.15), z: ends.z + dz * far, worth: far / BOW.far - Math.abs(turnBy(now, way)) * 0.12 };
    });
    const best = all.reduce((a, b) => (b.worth > a.worth ? b : a));
    const [dx, dy, dz] = [best.x - x, best.y - y, best.z - z];
    const far = Math.hypot(dx, dy, dz);
    // With stone on the way there, it is a cut.
    const isShut = far > 0.01 && (level.cast?.(x, y, z, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) < far;
    if (isShut) stays = { ...stays!, x: best.x, y: best.y, z: best.z, yaw: Math.atan2(best.x - run.at.x, best.z - run.at.z), pitch: 0 };
    return best;
  }

  function chase(seconds: number): View {
    const { at, yaw } = run;
    if (stays && (run.doing === 'lands' || run.doing === 'bows')) {
      box ??= boxFor(stays);
      const nears = 1 - Math.exp(-4.5 * seconds);
      stays = { ...stays, x: stays.x + (box.x - stays.x) * nears, y: stays.y + (box.y - stays.y) * nears, z: stays.z + (box.z - stays.z) * nears };
      const [dx, dy, dz] = [at.x - stays.x, at.y + metres(0.75) - stays.y, at.z - stays.z];
      const share = 1 - Math.exp(-4 * seconds);
      return (stays = { ...stays, yaw: stays.yaw + turnBy(stays.yaw, Math.atan2(-dx, -dz)) * share, pitch: stays.pitch + (Math.atan2(dy, Math.hypot(dx, dz)) - stays.pitch) * share });
    }
    const share = behind ? 1 - Math.exp(-CHASE.follows * seconds) : 1;
    const way = behind ? behind.yaw + turnBy(behind.yaw, yaw) * (behind ? 1 - Math.exp(-3.2 * seconds) : 1) : yaw;
    behind = behind ? { yaw: way, x: behind.x + (at.x - behind.x) * share, y: behind.y + (at.y - behind.y) * share, z: behind.z + (at.z - behind.z) * share } : { yaw, ...at };
    const middle = { x: behind.x, y: behind.y + CHASE.over * 0.4, z: behind.z };
    const [dx, dy, dz] = [Math.sin(way) * CHASE.back, CHASE.over * 0.6, Math.cos(way) * CHASE.back];
    const far = Math.hypot(dx, dy, dz);
    const hit = level.cast?.(middle.x, middle.y, middle.z, dx / far, dy / far, dz / far, far + OFF_STONE);
    const k = Math.max(0.15, Math.min(1, ((hit?.distance ?? Infinity) - OFF_STONE) / far));
    const eye = { x: middle.x + dx * k, y: middle.y + dy * k, z: middle.z + dz * k };
    const to = { x: behind.x - Math.sin(way) * CHASE.ahead, y: behind.y, z: behind.z - Math.cos(way) * CHASE.ahead };
    const [lx, ly, lz] = [to.x - eye.x, to.y - eye.y, to.z - eye.z];
    return (stays = { ...eye, yaw: Math.atan2(-lx, -lz), pitch: Math.atan2(ly, Math.hypot(lx, lz)), zoom: 1 });
  }
  function doing(): Doing {
    const { doing: does, lean, roll, tricks, time } = run;
    if (does === 'bows') return { play: 'bow', feels: 'sly' };
    if (does === 'draws' && run.at.y <= hall.floor + 0.02) return { feels: 'alert' };
    const rolled = (tricks.rolls + roll) * Math.PI * 2;
    const isStraight = Math.abs(lean) < 0.3 && time % 1.9 < 0.55;
    return { flies: { left: lean * 0.95 + rolled, up: 0 }, banks: Math.max(-1, Math.min(1, lean)), play: roll > 0 || !isStraight && does === 'flies' ? 'glide' : 'fly', feels: roll > 0 || run.combo > 2 ? 'delighted' : 'sly' };
  }

  return {
    round: hall.round,
    who: 'bat',
    isByTouch: true,
    tick(seconds, asked) {
      run.tick(seconds, { isHeld: asked.isHeld || isDown(asked.touches), touches: (asked.touches ?? []).map(({ kind, x, y }) => ({ kind, at: underFinger(over, { x, y }, hall.y) })) });
    },
    get body() {
      const { at, yaw, doing: does } = run;
      const isUp = does === 'flies' || at.y > hall.floor + 0.02;
      // Down, he turns to whoever is looking, until it is over.
      const faces = !isUp && stays && does !== 'draws' && !run.result ? Math.atan2(-(stays.x - at.x), -(stays.z - at.z)) : yaw;
      return { x: at.x, y: isUp ? Math.max(hall.floor, at.y - MIDDLE * Math.min(1, (at.y - hall.floor) / MIDDLE)) : at.y, z: at.z, yaw: faces, standing: !isUp, vy: 0, doing: doing() };
    },
    camera(seconds) {
      const wants = run.doing === 'draws' ? 0 : 1;
      down = Math.min(1, Math.max(0, down + (wants - down > 0 ? 1 : -1) * Math.min(Math.abs(wants - down), seconds / COMES)));
      if (down <= 0) {
        behind = undefined;
        return over;
      }
      const near = chase(seconds);
      // As a crane moves; what is in sight is worked out from in the hall, until the eye is in there itself.
      return down >= 1 ? near : { ...between(over, near, ease(down), hall.floor), sightFrom: over.sightFrom };
    },
    get says() {
      const now = saysNow(run);
      const left = run.lit.filter(Boolean).length;
      return { task: taskOf(run), left: `${left > 0 ? `${left} alight` : 'all out'}${run.style > 0 ? ` · style ${run.style}` : ''}`, ...(now && { now }) };
    },
    intro: INTRO,
    // The whole picture is the button; the word is for a computer's key.
    get button() { return run.doing === 'draws' ? 'Draw' : 'Roll'; },
    get meter() { return run.doing === 'draws' ? Math.min(0.994, run.breath) : undefined; },
    meterName: 'Breath',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another hall',
    counts: { clean: ['one candle', 'candles'], mistakes: ['one only flickered', 'only flickered'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run); },
    get ends() { return run.ends; },
    others: [],
    // On his face as he bows.
    get shines() { return stays && run.doing === 'bows' ? { x: run.at.x + (stays.x - run.at.x) * 0.45, y: run.at.y + metres(1.5), z: run.at.z + (stays.z - run.at.z) * 0.45 } : undefined; },
    heard: ears,
    draw(stage, seconds) { (view ??= createSwoopView(stage, run, over)).draw(run, seconds, 1 - ease((down - 0.55) / 0.45)); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, over,
  };

  function isDown(touches: readonly { kind: string; id: number }[] = []): boolean {
    for (const { kind, id } of touches) if (kind === 'down') fingers.add(id); else if (kind !== 'move') fingers.delete(id);
    return fingers.size > 0;
  }
}

export const swoop: Minigame = {
  name: 'swoop',
  label: 'One swoop',
  beginLaid: (castle, laid) => swooping(laid as Hall, castle.level),
  begin(castle: OpenCastle, round, seed, room) {
    const search = findHall(castle, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && swooping(value, castle.level);
    }
  },
};
