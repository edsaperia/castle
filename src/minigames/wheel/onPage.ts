// The great wheel as the page plays it: Dog in the castle's own treadwheel, seen from its open side, from behind with the
// gate beyond her, and then the bridge as it lands. Nothing is drawn for it: the wheel, the chains and the bridge are the castle's (docs/MACHINES.md).
import type { DressedCastle } from '../../castle/dressCastle';
import type { OpenCastle } from '../../castle/createCastle';
import type { Vec } from '../../clatter/clatter';
import { setWheelLeft } from '../../guards/live';
import { machinesInPlay } from '../../machines/live';
import type { MachineRun } from '../../machines/run';
import { byWheel, GETS_IN, TREADWHEEL_FLOOR, TREADWHEEL_LIP } from '../../machines/wheels';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { HeardAt } from '../../sounds/ears';
import type { Body, Minigame, Playing, Seen, Spot } from '../minigame';
import { standFor, type Standing } from '../standing';
import { PAR, RUNS, startWheelWalk } from './wheel';
import { INTRO, saysNow, TASK, VERDICTS } from './words';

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
  behind: { from: [2.1, -3.4, 2], to: [2.9, 4, 1.9] },
  bridge: { from: [3.41, 2.4, 1.7], to: [3.41, 9, 0.9] },
} as const;
/** The picture cuts to her with the gate beyond, once the bridge has come so far; just before it lands, to the bridge; and to her face after this share of what there is to see then. */
const CUTS_AT = { behind: 0.03, lands: 0.94, face: 0.4 } as const;

/** Off her feet, she is carried up the side behind her, and slides down again: so far round, in radians, and how long each time. */
const TUMBLES = { round: 1.25, seconds: 0.75 } as const;
const SEAT = metres(0.28);
/** The picture shakes for so long, as it lands with a bang. */
const SHAKES = { seconds: 0.6, by: metres(0.1) } as const;

export function wheeling(run: MachineRun, laid: LaidWheel, round: Round = 1): Playing {
  const wheel = run.part(laid.wheel);
  const { by, faces, inside } = byWheel(wheel);
  const side = by(GETS_IN, 0);
  const walk = startWheelWalk(run, laid.wheel, round);
  let isHeardLanding = false;
  const inYaw = Math.atan2(side.x - inside.x, side.z - inside.z);
  /** On her tail, on the boards: the movement is made for a seat so high. */
  const sits = (at: Spot): Body => ({ ...at, y: at.y - SEAT, standing: true, vy: 0, doing: { feels: 'afraid', play: 'sit' } });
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
  const seat = () => {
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
    get says() { const now = saysNow(walk); return { task: TASK, ...(now && { now }) }; },
    intro: INTRO,
    told: INTRO,
    button: 'Walk',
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
    get verdict() { return walk.result && VERDICTS[walk.landed!]; },
    get ends() { return spot(); },
    get leaves() { return walk.result && { room: laid.room, crates: [], plates: [], fact: 'way clear' as const }; },
    others: [],
    /** The bridge and the wheel are heard as the castle's own; a bang is more than they make. */
    heard(): HeardAt[] {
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
export function stand(laid: LaidWheel, { dressed }: Pick<OpenCastle, 'dressed'>): Standing {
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
    },
    open,
    show: () => ({ idle() {}, dispose: open }),
    isPlayed: false,
    version: 0,
  });
}

const begun = ({ dressed }: OpenCastle, laid: LaidWheel): Playing | undefined => { const run = runOf(dressed, laid); return run && wheeling(run, laid, laid.round); };

export const wheel: Minigame = {
  name: 'wheel',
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
