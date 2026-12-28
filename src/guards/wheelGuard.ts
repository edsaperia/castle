// The guard who walks in a castle's treadwheel (docs/GUARDS.md, *The guard in the wheel*): he treads for as long as it goes.
// When it stops he gets out, looks at it from one side and from the other, and gets in again once it can go. Where a
// scene has him gone for the night (`setWheelLeft`, live.ts), he is not there at all. Plain data, with no drawing.
import type { Vec } from '../clatter/clatter';
import type { MachineRun } from '../machines/run';
import { byWheel, GETS_IN, TREADWHEEL_FLOOR, type WheelStands } from '../machines/wheels';
import { metres } from '../scale';
import type { GuardBody } from './guards';

export type WheelGuardState = 'treading' | 'looking' | 'waiting' | 'walking';

export interface WheelGuard {
  readonly state: WheelGuardState;
  readonly isIn: boolean;
  readonly body: GuardBody;
  tick(seconds: number): void;
}

export interface WheelPlace extends WheelStands { readonly id: string }

/** After the wheel has stood so long he gets out; and he looks at it so long from each side. Seconds. */
const STOPPED = 1.2;
const LOOKS = { first: 3.2, second: 4 } as const;
const WALKS = metres(1.05);
/** Places by the wheel, in metres: along its axle, and the way he faces in it. The first is before its open side, the last before the drum. */
const BY = { side: [GETS_IN, 0], corner: [-0.9, 1.98], drum: [0.7, 1.98] } as const;

/** The drum he looks at from there, along the axle. */
const DRUM_AT = 1.15;

interface Going { readonly places: readonly Vec[]; next: number; readonly then: () => void }

export function createWheelGuard(run: Pick<MachineRun, 'speedOf' | 'faultOf' | 'fail' | 'mend'>, { id, at, yaw, rate }: WheelPlace): WheelGuard {
  const { faces, inside, by: near } = byWheel({ at, yaw, rate });
  const by = ([along, on]: readonly [number, number]): Vec => near(along, on);
  const yawTo = (from: Vec, to: Vec) => Math.atan2(from.x - to.x, from.z - to.z);

  let state: WheelGuardState = 'treading';
  let place: Vec = inside;
  let facing = faces;
  let [since, stood, isIn] = [0, 0, true];
  let going: Going | undefined;

  const go = (places: readonly Vec[], then: () => void) => { [state, isIn] = ['walking', false]; going = { places, next: 0, then }; };
  const stand = (to: WheelGuardState, towards?: Vec) => { [state, since, going] = [to, 0, undefined]; if (towards) facing = yawTo(place, towards); };
  /** With nobody in it, it stands: what is missing is he. */
  const leave = () => { if (!run.faultOf(id)) run.fail(id, 'missing'); };
  const canGo = () => { const fault = run.faultOf(id); return fault === undefined || fault === 'missing'; };
  const getIn = () => go([by(BY.side), inside], () => {
    stand('treading');
    [isIn, facing, stood] = [true, faces, 0];
    if (run.faultOf(id) === 'missing') run.mend(id);
  });

  return {
    get state() { return state; },
    get isIn() { return isIn; },
    get body(): GuardBody {
      const speed = isIn ? Math.abs(rate) * metres(TREADWHEEL_FLOOR) * run.speedOf(id) : state === 'walking' ? WALKS : 0;
      return {
        ...place, yaw: facing, state: state === 'looking' ? 'suspicious' : 'patrolling', awareness: 0, stride: 0, speed, down: 0, hasLantern: true,
        ...(isIn && { act: { clip: 'treads' } }),
      };
    },
    tick(seconds) {
      since += seconds;
      // Whatever was mended meanwhile, it does not go without him.
      if (!isIn) leave();
      if (state === 'treading') {
        stood = run.speedOf(id) < 0.02 ? stood + seconds : 0;
        if (stood < STOPPED) return;
        // From before its open side, and then the drum from the other.
        go([by(BY.side)], () => stand('looking', at));
        return;
      }
      if (state === 'looking') {
        const isFirst = Math.hypot(place.x - by(BY.side).x, place.z - by(BY.side).z) < 0.05;
        if (canGo()) getIn();
        else if (isFirst && since > LOOKS.first) go([by(BY.corner), by(BY.drum)], () => stand('looking', by([DRUM_AT, 0])));
        else if (!isFirst && since > LOOKS.second) go([by(BY.corner), by(BY.side)], () => stand('waiting', at));
        return;
      }
      if (state === 'waiting') { if (canGo()) getIn(); return; }
      if (!going) return;
      for (let left = WALKS * seconds; left > 1e-9 && going; ) {
        const to = going.places[going.next];
        if (!to) { const { then } = going; going = undefined; then(); break; }
        const far = Math.hypot(to.x - place.x, to.z - place.z);
        if (far > 1e-6) facing = yawTo(place, to);
        const share = far <= left ? 1 : left / far;
        place = { x: place.x + (to.x - place.x) * share, y: place.y + (to.y - place.y) * share, z: place.z + (to.z - place.z) * share };
        left -= Math.min(left, far);
        if (share === 1) going.next++;
      }
    },
  };
}
