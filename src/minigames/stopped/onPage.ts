// The guard and his stopped wheel as the page plays it: over Dog's shoulder, with the wheel large before her and him seen
// through its spokes, facing her as he looks into it. Everything in it is the castle's own but the two of them.
import type { OpenCastle } from '../../castle/createCastle';
import type { Vec } from '../../clatter/clatter';
import type { GuardBody } from '../../guards/guards';
import { houseOf } from '../../houses';
import { machinesInPlay } from '../../machines/live';
import type { MachineRun } from '../../machines/run';
import { byWheel, GETS_IN, TREADWHEEL_FLOOR } from '../../machines/wheels';
import { BODY_RADIUS } from '../../player/measures';
import { metres } from '../../scale';
import { turnTo } from '../../sums';
import type { HeardAt } from '../../sounds/ears';
import { ease } from '../crane';
import type { Body, Minigame, Playing, Seen, Spot } from '../minigame';
import { setGate, stand, wheelIn, type LaidWheel } from '../wheel/onPage';
import { halfWay, PAR, startStopped, type StoppedPhase } from './stopped';
import { HIMSELF, INTRO, saysNow, TASK } from './words';

export interface LaidStopped extends LaidWheel { readonly seed: number }

/** In metres along the axle, ahead of whoever lets the bridge down (he winds it up the other way) and up: where she holds it, where she is seen from and what is looked at, and where she ends. */
const SHE = { at: [1.85, -0.22], faces: [0.5, 0.05], ends: [2.35, -0.1] } as const;
const EYES = {
  hers: { from: [3.3, -1.1, 2.15], to: [0, 0, 0.8] },
  bridge: { from: [3.41, 2.4, 1.7], to: [3.41, 9, 0.9] },
  // Him where he fell, with his lantern and halberd before him.
  his: { from: [-3.4, 1.2, 1.7], to: [0.2, -0.1, 0.7] },
} as const;
const [LIGHT, HIS_LIGHT]: readonly Mark[] = [[2.5, 0.2, 2.3], [-2.2, 0.6, 2.4]];
/** Where he stands outside, before its open side, along the axle and ahead. */
const [OUT, ASIDE, FOOT_IN, SMELLS] = [[-1.45, -0.3], [-1.55, -0.8], [-0.62, -0.1], [-1.3, -0.35]] as const;
/** Where his lantern is to lie, to be seen under his arms as he pushes; and where that is from his feet as he puts it down: before him, and to his left. */
const LANTERN = { at: [-1.45, -0.6], from: [0.35, 0.5] } as const;

/** He treads so far up the side before him, which is where she sees him best. */
const UP = -0.45;
/** The picture shakes by so much, in radians, as he pushes his hardest. */
const SHAKES = 0.004;
/** The bridge is seen going up for so long at first, in seconds. */
const STAKE = 1.4;
/** So fast he goes at the most, and turns, a second. */
const [FASTEST, TURNS] = [metres(2.6), 8] as const;

type Place = Pick<OpenCastle, 'level' | 'dressed'>;
type Mark = readonly [number, number, number];

/** Whether the eye has room there, and sees each of those: what is in its way short of them is a pillar or a wall. */
function sees(level: OpenCastle['level'], by: ReturnType<typeof byWheel>['by'], from: Mark, marks: readonly Mark[]): boolean {
  const eye = by(...from);
  return !level.nearest(eye.x, eye.z, eye.y - 0.1, eye.y + 0.1, metres(0.25)) && marks.every((mark) => {
    const to = by(...mark);
    const [dx, dy, dz] = [to.x - eye.x, to.y - eye.y, to.z - eye.z];
    const long = Math.hypot(dx, dy, dz);
    return !level.cast?.(eye.x, eye.y, eye.z, dx / long, dy / long, dz / long, long - metres(0.15));
  });
}

/** Whether there is room for her behind it, for the eye, and for him to lay down his things: where there is not, she walks the bridge down herself. */
export function hasRoom({ level, dressed }: Place, laid: LaidWheel): boolean {
  const wheel = dressed.machines.find(({ name }) => name === laid.machine)!.parts.find(({ id }) => id === laid.wheel)!;
  const { by } = byWheel(wheel);
  const isFree = ([along, on]: readonly [number, number], radius: number) => { const { x, y, z } = by(along, on); return !level.nearest(x, z, y + 0.15, y + 0.8, radius); };
  // The wheel is itself in anybody's way: so it is looked at only as far as its near side.
  return isFree(SHE.ends, BODY_RADIUS) && isFree(OUT, metres(0.2)) && isFree(ASIDE, metres(0.2)) && isFree(LANTERN.at, metres(0.2)) && isFree([-1.8, LANTERN.at[1]], metres(0.2))
    && sees(level, by, EYES.hers.from, [[1.9, -0.2, 1.2], [1.9, -0.9, 1], [1.9, 0.3, 1]]);
}

export function stopping(run: MachineRun, laid: LaidStopped, { dressed, level }: Place): Playing & { readonly doing: StoppedPhase } {
  const wheel = run.part(laid.wheel);
  const { by, faces, inside } = byWheel(wheel);
  const round = laid.round ?? 1;
  const own = startStopped(run, laid.wheel, round, laid.seed);
  const at = ([along, on]: readonly [number, number], up = 0): Vec => by(along, on, up);
  const yawTo = (from: Vec, to: Vec) => Math.atan2(from.x - to.x, from.z - to.z);
  const spot = (place: Vec, yaw: number): Spot => ({ ...place, yaw });
  const axle = by(1, 0);
  const alongYaw = yawTo(by(0, 0), axle);
  // He puts it down with his left paw: which way that is from him depends on which way the wheel turns.
  const lays = (() => {
    const [ahead, left] = LANTERN.from;
    const [zero, on] = [by(0, 0), by(0, 1)];
    const isLeft = Math.sign((axle.x - zero.x) * -(on.z - zero.z) - -(axle.z - zero.z) * (on.x - zero.x));
    return spot(by(LANTERN.at[0] - ahead, LANTERN.at[1] - left * isLeft), alongYaw);
  })();
  const windsYaw = faces + Math.PI;
  const open = by(GETS_IN, 0);
  const isDrool = houseOf(dressed.plan.seed) === 'drool';
  const look = (eye: { readonly from: Mark; readonly to: Mark }): Seen => { const [from, to] = [by(...eye.from), by(...eye.to)]; const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z]; return { ...from, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), distance: 10 }; };
  const [hers, bridge] = [look(EYES.hers), look(EYES.bridge)];
  const his = sees(level, by, EYES.his.from, [[-0.9, 0, 1], [-0.9, -0.6, 0.8]]) ? look(EYES.his) : hers;
  const [out, aside, footIn, smells] = [at(OUT), at(ASIDE), at(FOOT_IN, 0.12), at(SMELLS)];
  const middle = by(0.2, 0);
  const holds = spot(at(SHE.at), yawTo(at(SHE.at), at(SHE.faces)));
  const ends = spot(at(SHE.ends), holds.yaw);
  /** The wheel has her along with it a little, as he pushes. */
  const dragged = at([SHE.at[0], SHE.at[1] + 0.14]);
  const mix = (a: Vec, b: Vec, k: number): Vec => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
  /** Along a way of places, by so much of it. */
  const goes = (places: readonly Vec[], k: number): Vec => { const on = Math.min(places.length - 2, Math.floor(k * (places.length - 1))); return mix(places[on], places[on + 1], k * (places.length - 1) - on); };
  let [stride, told] = [0, 0];

  /** What he is about, and where that has him; he gets there on his own legs, however suddenly it changes. */
  function wants(): GuardBody {
    const { phase, through: k, hasLaid, isHeld, seconds } = own;
    const base = { state: 'patrolling' as const, awareness: 0, stride, speed: 0, down: 0, hasLantern: true, ...(hasLaid && !(phase === 'lays down' && k < 0.5) && { laidFrom: lays }) };
    const does = (place: Vec, yaw: number, clip?: string, more: Partial<GuardBody> = {}): GuardBody => ({ ...base, ...place, yaw, ...(clip && { act: { clip } }), ...more });
    /** In the wheel, so far up the side before or behind him. */
    const within = (on: number) => { const { x, z } = by(0, on); return { x, y: inside.y + metres(TREADWHEEL_FLOOR - Math.sqrt(TREADWHEEL_FLOOR ** 2 - on ** 2)), z }; };
    switch (phase) {
      // His lantern stays in his paw, for its place on the floor is to mean something.
      case 'winds': return does(within(UP), windsYaw, isHeld ? 'wonder' : undefined, { speed: isHeld ? 0 : metres(0.6) });
      case 'wonders': return does(within(UP), windsYaw, 'wonder');
      case 'gets out': { const place = goes([within(UP), open, out], k); return does(place, k < 0.85 ? yawTo(inside, open) : yawTo(out, middle), undefined, { speed: metres(1.1) }); }
      // From here, and from there.
      case 'looks': return k < 0.5 ? does(out, yawTo(out, middle), 'wonder') : does(aside, yawTo(aside, middle), 'wonder');
      case 'smells': return does(smells, yawTo(smells, middle), isDrool ? 'habit' : 'wonder');
      // In with one, a while, and out again.
      case 'foot in': return does(mix(out, footIn, ease(Math.min(1, k / 0.28)) * (1 - ease(Math.max(0, (k - 0.74) / 0.26)))), yawTo(out, middle), 'wonder');
      case 'lays down': return does(lays, lays.yaw, 'lays down', { act: { clip: 'lays down', at: k } });
      case 'climbs in': return does(goes([lays, open, within(-0.2)], k), k < 0.8 ? yawTo(lays, inside) : windsYaw, 'treads', { speed: metres(1.1) });
      // He only treads at it, upright; and steps back to think.
      case 'tries': return does(within(-0.3), windsYaw, 'treads');
      case 'spits': return does(within(-0.2), windsYaw, 'wonder');
      case 'heaves': return does(within(-0.2), windsYaw, 'heaves');
      case 'gives up': return does(within(UP), windsYaw, 'wonder');
      case 'it goes': return k < 0.5 ? does(out, yawTo(out, middle)) : does(goes([out, open, within(UP)], k * 2 - 1), yawTo(open, inside), undefined, { speed: metres(1.1) });
      case 'whips': return does(within(-0.2 - 0.6 * Math.sin(Math.PI * k)), windsYaw, 'heaves', { state: 'chasing' });
      // Round he turns, and runs for it; and it carries him up the side behind him all the same.
      case 'runs': return does(within(-0.25 - 0.35 * Math.sin(seconds * 5)), faces, 'run', { state: 'chasing' });
      case 'lands': return does(within(-0.2), faces, 'run', { state: 'chasing' });
      default: return does(inside, faces, undefined, { state: 'stunned', down: 1 });
    }
  }

  /** She has let go as he pushed: the rest is his. */
  const isHisDoing = () => ['whips', 'runs', 'lands', 'dizzy', 'over'].includes(own.phase);
  let him = wants();
  function follows(seconds: number): void {
    const next = wants();
    const [dx, dz] = [next.x - him.x, next.z - him.z];
    const far = Math.hypot(dx, dz);
    const share = far > 1e-9 ? Math.min(1, (FASTEST * seconds) / far) : 1;
    const turns = turnTo(him.yaw, next.yaw);
    stride += (far * share) / metres(1.4);
    him = { ...next, x: him.x + dx * share, y: him.y + (next.y - him.y) * share, z: him.z + dz * share, yaw: him.yaw + Math.sign(turns) * Math.min(Math.abs(turns), TURNS * seconds), stride };
  }

  return {
    round,
    who: 'dachshund',
    isCutTo: true,
    get doing() { return own.phase; },
    tick(seconds, asked) {
      own.tick(seconds, asked);
      follows(seconds);
    },
    get body(): Body {
      const { phase, isHeld, through } = own;
      if (phase === 'over') return { ...ends, standing: true, vy: 0, doing: { feels: 'delighted' } };
      const isAfter = isHisDoing();
      // Off she comes with the last of her pull, and stands back to see it.
      const place = isAfter ? mix(holds, ends, phase === 'whips' ? ease(through) : 1) : phase === 'heaves' ? mix(holds, dragged, through) : holds;
      return { ...place, yaw: holds.yaw, standing: true, vy: 0, doing: isAfter ? { feels: 'delighted', ...(phase !== 'whips' && { play: 'proud' }) } : isHeld ? { feels: 'straining', play: 'pull' } : { feels: 'sly' } };
    },
    camera(): Seen {
      const { phase, share } = own;
      // First, what he is about, until she takes hold.
      if (phase === 'winds' && own.seconds < STAKE && !own.isHeld && own.mistakes === 0) return bridge;
      // Him running, from the open side, where no spoke is before him; and then what he does by it.
      if (phase === 'lands' || (phase === 'runs' && share > 0.75)) return bridge;
      if (phase === 'runs' || phase === 'dizzy' || phase === 'over') return his;
      // The more he pushes, the more it all creaks and shakes.
      const shakes = phase === 'heaves' ? SHAKES * own.through : 0;
      return { ...hers, pitch: hers.pitch + shakes * Math.sin(own.seconds * 47), yaw: hers.yaw + shakes * Math.sin(own.seconds * 31) };
    },
    get says() { const now = saysNow(own); return { task: isHisDoing() ? '' : TASK, ...(now && { now }) }; },
    intro: INTRO,
    told: INTRO,
    get button() { return isHisDoing() ? '' : own.isHeld ? 'Let go' : 'Hold'; },
    meter: undefined,
    meterName: '',
    get seconds() { return own.seconds; },
    par: PAR,
    another: 'Another go',
    counts: { clean: ['he never knew', ''], mistakes: ['let go too soon once', 'times let go too soon'] },
    get result() { return own.result; },
    get verdict() { return own.result && HIMSELF; },
    ends,
    get leaves() { return own.result && { room: laid.room, crates: [], plates: [], fact: 'way clear' as const }; },
    get others() { return [him]; },
    /** He sleeps it off where he fell. */
    get stays() { return [him]; },
    get shines() { const { x, y, z } = by(...(isHisDoing() && own.phase !== 'whips' ? HIS_LIGHT : LIGHT)); return { x, y, z, strength: 0.8 }; },
    heard(): HeardAt[] {
      const heard: HeardAt[] = [];
      for (const { number, kind } of own.happenings) {
        if (number <= told) continue;
        told = number;
        if (kind === 'holds') heard.push({ name: 'strains', loud: 0.6, pitch: 0.9 }, { name: 'board creaks', loud: 0.9, pitch: 0.7 });
        if (kind === 'wonders' || kind === 'looks') heard.push({ name: 'guard mutters', loud: 0.7, pitch: 1 });
        if (kind === 'lays down') heard.push({ name: 'put down', loud: 0.9, pitch: 0.8, after: 0.42 });
        if (kind === 'heaves') heard.push({ name: 'guard grumbles', loud: 0.9, pitch: 0.9 }, { name: 'board creaks', loud: 0.7, pitch: 0.6, after: 0.5 });
        if (kind === 'it goes') heard.push({ name: 'board creaks', loud: 0.8, pitch: 1.1 });
        if (kind === 'whips') heard.push({ name: 'bow is ready', loud: 1, pitch: 0.4 }, { name: 'guard shouts', loud: 0.9, pitch: 1.1, after: 0.35 });
        if (kind === 'lands') heard.push({ name: 'stone lands', loud: 1.6, pitch: 0.4 });
        if (kind === 'dizzy') heard.push({ name: 'guard groans', loud: 0.8, pitch: 1, after: 0.3 }, { name: 'armour lands', loud: 0.8, pitch: 0.8, after: 1 });
      }
      return heard;
    },
    draw() {},
    dispose() {
      run.pace = 1;
      // Left before he has let it down, it is found wound up, with nobody in it.
      if (!own.result) setGate(dressed, laid, true);
    },
  };
}

const runOf = (dressed: object, laid: LaidWheel) => machinesInPlay(dressed).find(({ machine }) => machine.name === laid.machine);

export const stopped: Minigame = {
  name: 'stopped',
  label: 'The wheel that stopped',
  begin(castle, round, seed, room) {
    const laid = wheelIn(castle.dressed, room);
    const run = laid && runOf(castle.dressed, laid);
    if (!run || !hasRoom(castle, laid)) return undefined;
    setGate(castle.dressed, laid, true);
    return stopping(run, { ...laid, round, seed }, castle);
  },
  beginLaid(castle, laid) { const own = laid as LaidStopped; const run = runOf(castle.dressed, own); return run && stopping(run, own, castle); },
  // Whoever comes to it finds the bridge half up: he is not done with it yet.
  stand: (laid, castle) => stand(laid as LaidWheel, castle, halfWay),
};
