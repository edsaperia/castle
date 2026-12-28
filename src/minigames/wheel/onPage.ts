// The great wheel as the page plays it: Dog in the castle's own treadwheel, seen from its open side, from behind with the
// gate beyond her, and then the bridge as it lands. Nothing is drawn for it: the wheel, the chains and the bridge are the castle's (docs/MACHINES.md).
import { underfootIn } from '../../castle/underfoot';
import { createGuardEars } from '../../guards/sounds';
import { houseOf } from '../../houses';
import type { DressedCastle } from '../../castle/dressCastle';
import type { OpenCastle } from '../../castle/createCastle';
import type { Vec } from '../../clatter/clatter';
import { setWheelLeft } from '../../guards/live';
import { machinesInPlay } from '../../machines/live';
import type { MachineRun } from '../../machines/run';
import { byWheel, GETS_IN, TREADWHEEL_FLOOR, TREADWHEEL_LIP } from '../../machines/wheels';
import { metres } from '../../scale';
import type { Player } from '../../player/movement';
import type { Round } from '../frame';
import type { HeardAt } from '../../sounds/ears';
import type { Body, Minigame, Playing, Seen, Spot } from '../minigame';
import { standFor, type Standing } from '../standing';
import { byTheScarf, ledOff } from '../evade/caught';
import type { Company } from '../evade/onPage';
import { wayToLook } from './comesBy';
import { startVisit, type VisitWay } from './visit';
import { PAR, RUNS, startWheelWalk } from './wheel';
import { INTRO, saysNow, STILL_TASK, TASK, VERDICTS } from './words';

export interface LaidWheel { readonly machine: string; readonly wheel: string; readonly room: string; readonly gate: Vec; readonly round?: Round }

/** The castle's treadwheel, if it has one in that room, or in any. */
export function wheelIn({ machines }: Pick<DressedCastle, 'machines'>, room?: string): LaidWheel | undefined {
  for (const { name, parts } of machines) {
    const wheel = parts.find((part) => part.kind === 'treadwheel' && part.room !== null && (room === undefined || part.room === room));
    const gate = parts.find(({ what }) => what === 'portcullis');
    if (wheel && gate) return { machine: name, wheel: wheel.id, room: wheel.room!, gate: gate.at };
  }
  return undefined;
}

const runOf = (dressed: object, laid: LaidWheel): MachineRun | undefined => machinesInPlay(dressed).find(({ machine }) => machine.name === laid.machine);
/** Wound up for the night, with nobody in the wheel; or as it is by day. */
export function setGate(dressed: object, laid: LaidWheel, isShut: boolean): void {
  setWheelLeft(dressed, isShut);
  const run = runOf(dressed, laid);
  if (isShut) run?.standWith(laid.wheel, 'missing');
  else run?.mend(laid.wheel);
}

/** The eye, in metres along the axle, ahead of her and up; and what it looks at. */
const EYES = {
  side: { from: [-3.1, -1, 1.5], to: [0.3, 0.2, 1] },
  behind: { from: [2.1, -3.4, 2], to: [1.7, 4, 1.6] },
  bridge: { from: [3.41, 2.4, 1.7], to: [3.41, 9, 0.9] },
} as const;
/** The picture cuts to her with the gate beyond, once the bridge has come so far; just before it lands, to the bridge; and to her face after this share of what there is to see then. */
const CUTS_AT = { behind: 0.03, lands: 0.94, face: 0.4 } as const;

/** Off her feet, she is carried up the side behind her, and slides down again: so far round, in radians, and how long each time. */
const TUMBLES = { round: 1.25, seconds: 0.75 } as const;
/** Sitting, she is so much lower to be seen by whoever looks. */
const SITS_LOWER = metres(0.28);
/** The picture shakes for so long, as it lands with a bang. */
const SHAKES = { seconds: 0.6, by: metres(0.1) } as const;

/** Whoever comes to look does so from the first of these that he can get to: along the axle from the wheel's middle, and ahead of whoever is in it, in metres. */
const LOOKS_FROM = [[-1.9, 1.5], [-2.2, 0.6], [-0.9, 1.98], [-1.9, -1.5]] as const;
/** She and he are seen from the first of these that sees both, looking between them; else from her side. */
const STILL = [[-5, -1.2, 1.9], [-4.4, -2.4, 1.9], [-4, 0, 2.1], [-3.6, -1.6, 1.7]] as const;

/** Who could come to look, if the castle has a way for him: in a heist `company` says who sits there, and whether somebody could come for her. */
export interface Looked { readonly castle: OpenCastle; readonly company?: Company }

export function wheeling(run: MachineRun, laid: LaidWheel, round: Round = 1, looked?: Looked): Playing {
  const wheel = run.part(laid.wheel);
  const { by, faces, inside } = byWheel(wheel);
  const side = by(GETS_IN, 0);
  let visited: VisitWay | undefined;
  const comes = () => {
    if (!looked) return undefined;
    const { castle: { dressed, level }, company } = looked;
    const way = wayToLook(dressed.storeys, level, laid.room, LOOKS_FROM.map(([along, on]) => by(along, on)));
    visited = way && { way, bridge: laid.gate, wheel: inside };
    return visited && startVisit(visited, (from, at) => (company?.canCome() ? ledOff : byTheScarf)(from, at));
  };
  const walk = startWheelWalk(run, laid.wheel, round, comes, () => ({ ...spotAt(inside), y: inside.y - SITS_LOWER, yaw: outYaw, pitch: 0, vx: 0, vz: 0, vy: 0, standing: true }) as Player);
  let isHeardLanding = false;
  /** His steps, once there is somebody to be heard. */
  let guardEars: ReturnType<typeof createGuardEars> | undefined;
  let [listened, creaked] = [0, 0];
  const inYaw = Math.atan2(side.x - inside.x, side.z - inside.z);
  /** On her tail, on the boards. */
  const sits = (at: Spot): Body => ({ ...at, standing: true, vy: 0, doing: { feels: 'afraid', play: 'sit', seat: 0 } });
  const outYaw = inYaw + Math.PI;
  const spotAt = ({ x, y, z }: Vec) => ({ x, y, z });
  const pace = metres(TREADWHEEL_FLOOR) * Math.abs(wheel.rate);
  const look = ({ from, to }: (typeof EYES)[keyof typeof EYES]): Seen => {
    const [a, b] = [by(from[0], from[1], from[2]), by(to[0], to[1], to[2])];
    const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    return { ...a, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  };
  const [aside, behind, bridge] = [look(EYES.side), look(EYES.behind), look(EYES.bridge)];
  const spot = (): Spot => {
    const { phase, through, awayFor } = walk;
    if (awayFor !== undefined) {
      const up = Math.sin(Math.PI * ((awayFor / TUMBLES.seconds) % 1)) * TUMBLES.round * (phase === 'there' ? Math.max(0, 1 - through * 2) : 1);
      const [back, high] = [Math.sin(up) * TREADWHEEL_FLOOR, (1 - Math.cos(up)) * TREADWHEEL_FLOOR];
      return { ...by(0, -back, TREADWHEEL_LIP + high), yaw: faces };
    }
    if (phase === 'over') return { ...side, yaw: inYaw + Math.PI };
    // The wheel is seen before she is in it.
    const k = phase === 'in' ? Math.max(0, through * 1.4 - 0.4) : phase === 'out' ? 1 - through : 1;
    const yaw = phase === 'in' ? inYaw : phase === 'out' ? inYaw + Math.PI : faces;
    return { x: side.x + (inside.x - side.x) * k, y: side.y + (inside.y - side.y) * Math.min(1, k * 2.5), z: side.z + (inside.z - side.z) * k, yaw };
  };
  // Off her feet, she is what there is to see.
  let still: Seen | undefined;
  /** Both of them in one picture, wherever there is room to stand back. */
  const seesBoth = (): Seen => {
    const him = visited!.way.at(-1)!;
    const marks = [{ ...inside, y: inside.y + metres(0.5) }, { ...him, y: him.y + metres(1.2) }];
    const { level } = looked!.castle;
    const from = STILL.find(([along, on, up]) => {
      const eye = by(along, on, up);
      return !level.nearest(eye.x, eye.z, eye.y - 0.1, eye.y + 0.1, metres(0.25)) && marks.every((mark) => {
        const [dx, dy, dz] = [mark.x - eye.x, mark.y - eye.y, mark.z - eye.z];
        const long = Math.hypot(dx, dy, dz);
        return !level.cast?.(eye.x, eye.y, eye.z, dx / long, dy / long, dz / long, long - metres(0.9));
      });
    });
    if (!from) return aside;
    const eye = by(from[0], from[1], from[2]);
    const [mx, mz] = [(inside.x + him.x) / 2 - eye.x, (inside.z + him.z) / 2 - eye.z];
    return { ...eye, yaw: Math.atan2(-mx, -mz), pitch: Math.atan2(inside.y + metres(0.7) - eye.y, Math.hypot(mx, mz)) };
  };
  const seat = () => {
    if (walk.phase === 'keeps still') return still ??= seesBoth();
    if (walk.phase === 'there') return walk.through < CUTS_AT.face ? bridge : aside;
    if (walk.phase === 'walks' && walk.share > CUTS_AT.lands) return bridge;
    return walk.phase !== 'walks' || walk.awayFor !== undefined || walk.share < CUTS_AT.behind ? aside : behind;
  };
  let landing: number | undefined;
  const landedAt = () => (landing ??= walk.seconds);
  return {
    round,
    who: 'dachshund',
    isCutTo: true,
    tick: (seconds, asked) => walk.tick(seconds, asked),
    get body(): Body {
      const own = spot();
      const { phase, awayFor, landed } = walk;
      // At the end she turns to be seen: pleased with herself, or on her tail at the bottom of the wheel.
      if (phase === 'there') return landed === 'with a bang' ? sits({ ...spotAt(inside), yaw: outYaw }) : { ...spotAt(inside), yaw: outYaw, standing: true, vy: 0, doing: { feels: 'delighted', play: 'proud' } };
      const held = walk.visit?.capture?.player;
      if (held) return { x: held.x, y: held.y, z: held.z, yaw: held.yaw, standing: held.standing, vy: held.vy, doing: { feels: 'afraid' } };
      if (phase === 'keeps still') return sits({ ...spotAt(inside), yaw: outYaw });
      if (awayFor !== undefined) return sits(own);
      const isAlarmed = phase === 'walks' && walk.pace / RUNS > 0.66;
      const speed = (phase === 'in' && walk.through > 0.29) || phase === 'out' ? metres(1.1) : phase === 'in' ? 0 : pace * run.speedOf(laid.wheel) * Math.min(2, run.pace);
      return {
        ...own, standing: true, vy: 0, doing: { feels: phase === 'out' && landed !== 'with a bang' ? 'delighted' as const : phase === 'out' || isAlarmed ? 'afraid' as const : 'straining' as const },
        walks: { vx: -Math.sin(own.yaw) * speed, vz: -Math.cos(own.yaw) * speed, pitch: 0, crouching: false }, faces: own.yaw,
      };
    },
    camera() {
      const seen = seat();
      const since = walk.phase === 'there' && walk.landed === 'with a bang' ? walk.seconds - landedAt() : Infinity;
      // It trembles besides, as it is about to get away from her.
      const near = walk.phase === 'walks' && walk.awayFor === undefined ? Math.max(0, walk.pace / RUNS - 0.6) * 0.03 : 0;
      if (since > SHAKES.seconds && near === 0) return seen;
      const by = near || SHAKES.by * (1 - since / SHAKES.seconds) ** 2;
      const time = walk.seconds;
      return { ...seen, x: seen.x + by * Math.sin(time * 83), y: seen.y + by * Math.sin(time * 97 + 1) };
    },
    get says() { const now = saysNow(walk); return { task: walk.phase === 'keeps still' ? STILL_TASK : TASK, ...(now && { now }) }; },
    intro: INTRO,
    told: INTRO,
    get button() { return walk.phase === 'keeps still' ? 'Hush' : 'Walk'; },
    get isIdle() { return walk.phase === 'keeps still'; },
    /** How near it is to running away with her. */
    get meter() { return walk.phase === 'walks' && walk.share > 0.02 ? Math.min(1, walk.pace / RUNS) : undefined; },
    meterName: 'Pull',
    meterIs: 'a danger',
    get isReady() { return walk.isTreading; },
    get seconds() { return walk.seconds; },
    par: PAR,
    another: 'Again',
    counts: { clean: ['set down softly', 'set down softly'], mistakes: ['a thump', 'thumps'], noises: ['a bang', 'bangs'] },
    get result() { return walk.result; },
    get verdict() { return walk.result && (walk.result.isTaken ? '' : VERDICTS[walk.landed!]); },
    get ends() { return spot(); },
    get leaves() { return walk.result && { room: laid.room, crates: [], plates: [], fact: 'way clear' as const }; },
    get others() { return walk.visit && walk.phase !== 'out' && walk.phase !== 'over' ? [walk.visit.body] : []; },
    /** The bridge and the wheel are heard as the castle's own; a bang is more than they make. */
    heard(): HeardAt[] {
      const since = walk.seconds - listened;
      listened = walk.seconds;
      const { visit } = walk;
      if (visit && looked && walk.phase === 'keeps still') {
        const { castle } = looked;
        guardEars ??= createGuardEars(underfootIn(castle), castle.plan.seed, houseOf(castle.plan.seed));
        const creaks = visit.heard > creaked;
        creaked = visit.heard;
        return [...guardEars(since, [visit.body], inside), ...(creaks ? [{ name: 'board creaks' as const, loud: 1.6, pitch: 0.7 }] : [])];
      }
      if (isHeardLanding || walk.landed !== 'with a bang') return [];
      isHeardLanding = true;
      return [{ name: 'stone lands', loud: 2, pitch: 0.4 }, { name: 'armour lands', loud: 1.6, pitch: 0.6, after: 0.08 }, { name: 'gasps', loud: 0.8, pitch: 0.9, after: 0.3 }];
    },
    draw() {},
    dispose() { run.pace = 1; },
  };
}

/** Whoever has shut a castle's gate last: one stood there before has no more say in it. */
const keeps = new WeakMap<object, LaidWheel>();

/** The gate as she finds it, wound up as the round begins that she has it in, with nobody in the wheel; until then it is as by day. The castle draws it, and lets nobody through. */
/** `found` puts it as it is come upon, if it is not wound right up. */
export function stand(laid: LaidWheel, { dressed }: Pick<OpenCastle, 'dressed'>, found?: (run: MachineRun) => void): Standing {
  const own = { ...laid };
  keeps.set(dressed, own);
  let [isShut, isDone] = [false, false];
  const open = () => {
    if (isDone || keeps.get(dressed) !== own) return;
    isDone = true;
    if (!isShut) return;
    const run = runOf(dressed, laid);
    // Walked down already, it stays so, and nobody comes back to it tonight.
    if (!run || run.machine.parts.some(({ id, kind, ends }) => kind === 'works' && ends && run.movedOf(id) < 1)) setGate(dressed, laid, false);
  };
  return standFor(laid, {
    rooms: [laid.room],
    around: { ...laid.gate, radius: metres(3) },
    shut: () => [],
    comes() {
      if (isShut || isDone || keeps.get(dressed) !== own) return;
      isShut = true;
      setGate(dressed, laid, true);
      const run = runOf(dressed, laid);
      if (run) found?.(run);
    },
    open,
    show: () => ({ idle() {}, dispose: open }),
    isPlayed: false,
    version: 0,
  });
}

/** Played in a heist it has its company. */
export const wheelingIn = (castle: OpenCastle, laid: LaidWheel, company?: Company): Playing | undefined => { const run = runOf(castle.dressed, laid); return run && wheeling(run, laid, laid.round, { castle, company }); };
const begun = wheelingIn;

export const WHEEL_NAME = 'wheel';
export const wheel: Minigame = {
  name: WHEEL_NAME,
  label: 'The great wheel',
  begin(castle, round, _seed, room) {
    const laid = wheelIn(castle.dressed, room);
    if (!laid || !runOf(castle.dressed, laid)) return undefined;
    setGate(castle.dressed, laid, true);
    return begun(castle, { ...laid, round });
  },
  beginLaid: (castle, laid) => begun(castle, laid as LaidWheel),
  stand: (laid, castle) => stand(laid as LaidWheel, castle),
};
