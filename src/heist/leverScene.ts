// A lever of one of the castle's machines, thrown (src/machines/levers.ts): whoever has come up to it jumps for its knob and
// dangles there, too light for it; a kick or two, and over it goes with them. Then they watch what they have set going, wheel
// by wheel. Nothing to press: it is a few seconds' reward for having come.
import type { Feeling } from '../crew/acts';
import { knobOf, type AtLever } from '../machines/levers';
import { bowSeat } from '../minigames/bowSeat';
import { ease } from '../minigames/crane';
import { judge, type Happening } from '../minigames/frame';
import type { Body, Playing, Seen, Spot } from '../minigames/minigame';
import type { Level } from '../player/level';
import type { Player } from '../player/movement';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';

/** Seconds: up to it, the jump, hanging still, kicking, over it goes, hanging there, down; and at the most to look on for. */
export const THROWS = { up: 0.4, jump: 0.28, hangs: 0.5, kicks: 0.75, over: 0.3, there: 0.3, down: 0.25, looks: 5 } as const;
type Doing = keyof typeof THROWS;
const NEXT: Readonly<Partial<Record<Doing, Doing>>> = { up: 'jump', jump: 'hangs', hangs: 'kicks', kicks: 'over', over: 'there', there: 'down', down: 'looks' };
/** On a rope, the paws of each of the crew are so far over their place. */
export const PAWS_UP = metres(1.78);
/** Where they stand once they are down: so far out from the knob as it is then. */
const STEPS_BACK = metres(0.35);
/** What moves while they hang on it. */
const GIVES = 0.07;
/** Once the last wheel goes, so long to see it. */
const SEES = 0.9;
/** And what is at the far end of it all, by itself, for so long. */
const SHOWS = 1.7;
/** Where it is seen from: well to one side, for their back is to the room and their paws before them; and out from its wall, in metres. */
const SEATS = [[3, 2.7], [-3, 2.7], [2.5, 2.3], [-2.5, 2.3], [2, 3], [-2, 3], [1.2, 3.1], [-1.2, 3.1], [1.5, 2.3], [-1.5, 2.3]] as const;
const EYE = metres(1.65);
/** What is within this of the lever is seen with it. */
const WITH = metres(3);

/** Seconds that it takes. */
export const LEVER_PAR = 7;

export const LEVER_WORDS = { task: 'Up we go, and hang on.', stiff: 'It’s stiff.', over: 'There it goes.' } as const;

export function throwingLever({ run, lever, throws }: AtLever, level: Pick<Level, 'cast'>, from: Pick<Player, 'x' | 'y' | 'z'>): Playing {
  const { at, yaw } = lever;
  const floor = from.y;
  /** Facing the wall that it is on. */
  const faces = yaw;
  const [ox, oz] = [Math.sin(yaw), Math.cos(yaw)];
  /** What waits on it, which is looked at until it all goes. */
  const opened = run.machine.parts.filter(({ id }) => id !== lever.id);
  /** The last of it in the room, where that is not on this wall: what the lever is for, such as the dinner's lift. */
  const last = opened.filter(({ room }) => room === lever.room).at(-1);
  const end = last && Math.hypot(last.at.x - at.x, last.at.z - at.z) > WITH ? last : undefined;
  const isShown = () => doing === 'looks' && end !== undefined && run.stateOf(end.id) === 'going';
  let endSeat: Seen | undefined;
  const happenings: Happening<Doing>[] = [];
  let [time, since, told, saw] = [0, 0, 0, 0];
  let doing: Doing = 'up';
  let isThrown = false;
  let result: Playing['result'];
  let seat: Seen | undefined;

  const under = (moved: number, out = 0, y = floor): Spot => {
    const knob = knobOf(lever, moved);
    return { x: knob.x + ox * out, y, z: knob.z + oz * out, yaw: faces };
  };
  const hanging = (moved: number): Spot => under(moved, 0, knobOf(lever, moved).y - PAWS_UP);
  const mix = (a: Spot, b: Spot, k: number): Spot => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: b.yaw });
  /** How far over it is now. */
  function moved(): number {
    if (doing === 'kicks') return GIVES * Math.abs(Math.sin((since / THROWS.kicks) * Math.PI * 3));
    if (doing === 'over') return (since / THROWS.over) ** 2;
    return doing === 'there' || doing === 'down' || doing === 'looks' ? 1 : 0;
  }
  const ends = under(1, STEPS_BACK);
  function spot(): Spot {
    const k = Math.min(1, since / THROWS[doing]);
    if (doing === 'up') return mix({ ...from, yaw: faces }, under(0), ease(k));
    if (doing === 'jump') return mix(under(0), hanging(0), ease(k));
    if (doing === 'down') return mix(hanging(1), ends, k);
    return doing === 'looks' ? ends : hanging(Math.min(1, moved()));
  }
  function over() {
    if (isThrown) return;
    isThrown = true;
    throws();
  }

  return {
    round: 1,
    isCutTo: true,
    tick(seconds) {
      if (result) return;
      time += seconds;
      since += seconds;
      if (!isThrown) run.put(lever.id, Math.min(1, moved()));
      while (doing !== 'looks' && since >= THROWS[doing]) {
        since -= THROWS[doing];
        doing = NEXT[doing]!;
        happenings.push({ kind: doing, number: happenings.length + 1, at: time });
        if (doing === 'there') over();
      }
      if (doing !== 'looks') return;
      saw = opened.every(({ id }) => run.stateOf(id) !== 'still') ? saw + seconds : 0;
      if (saw >= (end ? SHOWS : SEES) || since >= THROWS.looks) result = judge({ seconds: time, par: LEVER_PAR, noises: 0, mistakes: 0, clean: 1 });
    },
    get body(): Body {
      const isUp = doing === 'hangs' || doing === 'kicks' || doing === 'over' || doing === 'there';
      const feels: Feeling = doing === 'kicks' || doing === 'hangs' ? 'straining' : isThrown ? 'delighted' : 'sly';
      const own = spot();
      if (doing === 'up') return { ...own, standing: true, vy: 0, doing: { feels }, faces, walks: { vx: 0, vz: 0, pitch: 0, crouching: false } };
      return { ...own, standing: doing === 'looks', vy: doing === 'jump' ? 1 : doing === 'down' ? -1 : 0, doing: { feels, ...(isUp && { play: doing === 'kicks' ? 'rope' : 'rope still' }) } };
    },
    camera(): Seen {
      if (isShown()) {
        if (!endSeat) {
          const front = { x: end!.at.x + Math.sin(end!.yaw) * metres(0.7), y: floor, z: end!.at.z + Math.cos(end!.yaw) * metres(0.7) };
          const eye = bowSeat(level, front, { x: at.x + ox * metres(3), y: floor, z: at.z + oz * metres(3) });
          const [dx, dy, dz] = [end!.at.x - eye.x, floor + metres(1.25) - eye.y, end!.at.z - eye.z];
          endSeat = { x: eye.x, y: eye.y, z: eye.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), distance: 10 };
        }
        return endSeat;
      }
      if (!seat) {
        // Between them and what they set going on the same wall.
        const mates = opened.filter((part) => part.room === lever.room && part.kind === 'cog' && Math.hypot(part.at.x - at.x, part.at.z - at.z) < WITH);
        const mean = (axis: 'x' | 'y' | 'z') => mates.reduce((sum, part) => sum + part.at[axis], at[axis]) / (mates.length + 1);
        const look = { x: (at.x + mean('x')) / 2, y: (at.y + mean('y')) / 2, z: (at.z + mean('z')) / 2 };
        const free = SEATS.map(([side, out]) => {
          const [dx, dy, dz] = [oz * metres(side) + ox * metres(out), floor + EYE - look.y, -ox * metres(side) + oz * metres(out)];
          const far = Math.hypot(dx, dy, dz);
          // From a little out of the wall, so that what is on it is not in the way.
          const [sx, sz] = [look.x + ox * metres(0.5), look.z + oz * metres(0.5)];
          const room = Math.min(1, ((level.cast?.(sx, look.y, sz, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) + metres(0.2)) / far);
          return { room, x: look.x + dx * room, y: look.y + dy * room, z: look.z + dz * room };
        });
        // Them on it, too, and the lever: a doorway's side may stand between, where the seat itself is free.
        const knob = knobOf(lever, 0);
        const across = metres(0.35);
        const marks = [knob, { ...knob, y: floor + metres(0.8) }, { x: at.x + ox * metres(0.12), y: at.y, z: at.z + oz * metres(0.12) }, ...[-across, across].map((aside) => ({ x: knob.x + oz * aside, y: knob.y, z: knob.z - ox * aside }))];
        const sees = (eye: { x: number; y: number; z: number }) => marks.filter((mark) => {
          const [dx, dy, dz] = [eye.x - mark.x, eye.y - mark.y, eye.z - mark.z];
          const far = Math.hypot(dx, dy, dz);
          return !level.cast?.(mark.x, mark.y, mark.z, dx / far, dy / far, dz / far, far);
        }).length;
        // Those that see the most of it, and of them the first with all its room.
        const most = Math.max(...free.map(sees));
        const from = free.filter((eye) => sees(eye) === most);
        const best = from.find(({ room }) => room === 1) ?? from.reduce((a, b) => (b.room > a.room ? b : a));
        const [dx, dy, dz] = [look.x - best.x, look.y - best.y, look.z - best.z];
        seat = { x: best.x, y: best.y, z: best.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), distance: 10 };
      }
      return seat;
    },
    get says() { return { task: isThrown ? LEVER_WORDS.over : LEVER_WORDS.task, ...(doing === 'kicks' ? { now: LEVER_WORDS.stiff } : {}) }; },
    button: '',
    meter: undefined,
    meterName: '',
    get seconds() { return time; },
    par: LEVER_PAR,
    another: '',
    counts: { clean: ['lever thrown', 'levers thrown'], mistakes: ['', ''] },
    get result() { return result; },
    get verdict() { return result && LEVER_WORDS.over; },
    ends,
    others: [],
    // The fire is behind them, and they would be a black shape before it. From where they are seen, so that no shadow of it shows.
    get shines() { const { x, y, z } = (isShown() ? endSeat : undefined) ?? seat ?? at; return { x, y: y + metres(0.3), z, strength: 1.1 }; },
    heard(): HeardAt[] {
      const heard: HeardAt[] = [];
      for (const { number, kind } of happenings) {
        if (number <= told) continue;
        told = number;
        if (kind === 'jump') heard.push({ name: 'jump', loud: 0.7, pitch: 1.1 });
        if (kind === 'hangs') heard.push({ name: 'paws catch', loud: 0.8, pitch: 1.1 });
        if (kind === 'kicks') heard.push({ name: 'strains', loud: 0.8, pitch: 1.1 }, { name: 'board creaks', loud: 0.6, pitch: 1.5, after: 0.2 });
        // Iron on iron, and the flue's plate falling open.
        if (kind === 'there') heard.push({ name: 'bow is ready', loud: 1, pitch: 0.45 }, { name: 'armour lands', loud: 0.6, pitch: 0.6, after: 0.03 });
        if (kind === 'looks') heard.push({ name: 'landing', loud: 0.6, pitch: 1.1 });
      }
      return heard;
    },
    draw() { /* The machine is the castle's own (`src/castle/features/machines.ts`). */ },
    // However it ends, it is thrown: they had hold of it.
    dispose: over,
  };
}
