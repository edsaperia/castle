// Somebody of the house, come to look at what fell with a bang (docs/MACHINES.md, *The gate found shut*): in by a door of the
// gate hall, up to the wheel, a look at the bridge and a look at the wheel, and off again. Whoever sits in it keeps still till
// he has gone: at the first creak he looks again, and at the second he has them, as past the guards. Plain data, no drawing.
import type { Vec } from '../../clatter/clatter';
import type { GuardBody } from '../../guards/guards';
import type { Player } from '../../player/movement';
import { metres } from '../../scale';
import type { Capture, OnCaught } from '../evade/caught';

/** Where he goes: from beyond the door to where he looks from; and what he looks at from there, first and then. */
export interface VisitWay { readonly way: readonly Vec[]; readonly bridge: Vec; readonly wheel: Vec }

/** He walks so fast, and stands so long over each of the two; and at a creak he turns to the wheel, for so long again. */
const WALKS = metres(1.5);
const LOOKS = { bridge: 1.4, wheel: 2 } as const;
const AGAIN = 2.6;
/** A door is heard so long before he is through it. */
const COMES_AFTER = 0.6;
const HEARD_TWICE = 2;

export type VisitPhase = 'comes' | 'looks' | 'goes' | 'has her' | 'gone';
export interface Visit {
  readonly phase: VisitPhase;
  /** How often he has heard her. */
  readonly heard: number;
  /** Seconds since he last did. */
  readonly heardFor: number;
  readonly capture: Capture | undefined;
  readonly body: GuardBody;
  /** She stirs, and the wheel creaks under her. */
  creaks(at: Player): void;
  tick(seconds: number): void;
}

export function startVisit({ way, bridge, wheel }: VisitWay, onCaught: OnCaught): Visit {
  const lengths = way.slice(1).map((to, i) => Math.hypot(to.x - way[i].x, to.z - way[i].z));
  const long = lengths.reduce((sum, one) => sum + one, 0);
  let phase: VisitPhase = 'comes';
  let [gone, since, heard, heardFor, stride] = [-COMES_AFTER * WALKS, 0, 0, Infinity, 0];
  let looks: number = LOOKS.bridge + LOOKS.wheel;
  let capture: Capture | undefined;
  const yawTo = (from: Vec, to: Vec) => Math.atan2(from.x - to.x, from.z - to.z);
  /** So far along, and which way that goes. */
  function placeAt(far: number): Vec & { yaw: number } {
    let left = Math.max(0, Math.min(long, far));
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
    const [a, b] = [way[i], way[i + 1]];
    const k = left / Math.max(1e-6, lengths[i]);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: yawTo(a, b) };
  }
  const place = () => {
    const at = placeAt(gone);
    if (phase === 'comes' && heard === 0) return at;
    // What he has heard he looks at, wherever he is by then.
    if (phase !== 'goes') return { ...at, yaw: yawTo(at, heard > 0 || since >= LOOKS.bridge ? wheel : bridge) };
    return { ...at, yaw: at.yaw + Math.PI };
  };
  return {
    get phase() { return phase; },
    get heard() { return heard; },
    get heardFor() { return heardFor; },
    get capture() { return capture; },
    get body(): GuardBody {
      const { x, y, z, yaw } = place();
      const by = capture?.guard;
      const isWalking = phase === 'goes' || (phase === 'comes' && gone > 0);
      return {
        ...(by ? { x: by.x, y: by.y, z: by.z, yaw: by.yaw } : { x, y, z, yaw }), state: heard > 0 || phase === 'looks' ? 'suspicious' : 'patrolling', awareness: heard / HEARD_TWICE,
        ...(by && !by.isRunning && { act: { clip: capture!.since < 1 ? 'hold up' : 'holding' } }),
        stride: stride + (by?.stride ?? 0), speed: by?.isRunning ? metres(4) : isWalking ? WALKS : 0, down: 0, hasLantern: true,
      };
    },
    creaks(at) {
      if (phase === 'has her' || phase === 'gone') return;
      [heard, heardFor] = [heard + 1, 0];
      const { x, y, z } = place();
      if (heard >= HEARD_TWICE) [phase, capture] = ['has her', onCaught({ x, y, z }, at)];
      // Come only to the door, he comes on; on his way out, he stops where he is.
      else if (phase !== 'comes') [phase, since, looks] = ['looks', LOOKS.bridge, LOOKS.bridge + AGAIN];
    },
    tick(seconds) {
      heardFor += seconds;
      if (phase === 'has her') { capture!.tick(seconds); return; }
      if (phase === 'gone') return;
      if (phase === 'looks') {
        since += seconds;
        if (since >= looks) phase = 'goes';
        return;
      }
      gone += (phase === 'comes' ? 1 : -1) * WALKS * seconds;
      stride += seconds * 1.4;
      if (phase === 'comes' && gone >= long) [phase, since] = ['looks', heard > 0 ? LOOKS.bridge : 0];
      else if (phase === 'goes' && gone <= 0) phase = 'gone';
    },
  };
}
