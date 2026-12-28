// What the treadwheel works at the front gate (docs/MACHINES.md): the drawbridge and the two portcullises, as whoever walks
// there meets them. They are solid while they are not wholly out of the way.
import * as THREE from 'three';
import { machinesInPlay } from '../../machines/live';
import type { Machine, Part } from '../../machines/machine';
import type { Level } from '../../player/level';
import { TREADWHEEL } from '../../props/treadwheel';
import { FRAME, MILL } from '../../props/millWorks';
import { metres } from '../../scale';
import { SPIT } from '../../spitMeasures';
import { DECK } from '../entranceStone';
import { entrancesOf } from '../entrances';
import { wayThrough } from '../measures';
import { withShutWays, type ShutWay } from '../shutWays';
import type { FloorPlan } from '../../floorplan/floorPlan';
import { distance } from '../../architecture/plan';

/** The arch a portcullis fills: the gate's own, or the gatehouse's front one. */
export function archOf(plan: FloorPlan, { room }: Pick<Part, 'room'>) {
  const { half, springing, top } = entrancesOf(plan)[0].gatehouse!.arch;
  return room === null ? { width: half * 2, springing, top } : wayThrough('gate', distance(...plan.gates[0].edge));
}
export const bridgeOf = (plan: FloorPlan) => { const { bridge, gatehouse } = entrancesOf(plan)[0]; return { ...bridge!, arch: gatehouse!.arch }; };

const isGateWork = ({ kind, what }: Part) => kind === 'works' && (what === 'portcullis' || what === 'drawbridge');
/** Up, or down, as far as this, one can go by. */
const CLEAR = 0.97;
/** The deck is this thick, for whoever stands on it. */
const DECK_THICK = 0.12;

/** Out from the gate, in plan: against the way that a part on the wall faces. */
const outOf = (yaw: number): [number, number] => [-Math.sin(yaw), Math.cos(yaw)];

function shutWayOf(plan: FloorPlan, part: Part): ShutWay {
  const out = outOf(part.yaw);
  const { x, y, z } = part.at;
  if (part.what === 'portcullis') { const { width, top } = archOf(plan, part); return { at: [x, -z, y], out, half: width / 2, high: top, thick: metres(0.16) }; }
  // While it is not down nobody is let on to where it would be.
  const { halfWidth } = bridgeOf(plan);
  const middle = part.size / 2 + 0.1;
  return { at: [x + out[0] * middle, -z + out[1] * middle, y], out, half: halfWidth + 0.05, high: 2, thick: part.size - 0.2 };
}

/** A level in which the gate is as shut as its machine has it. */
export function withGateWorks(level: Level, dressed: { readonly machines: readonly Machine[] }, plan: FloorPlan): Level {
  const ways = dressed.machines.flatMap((machine) => machine.parts.filter(isGateWork).map((part) => ({ name: machine.name, id: part.id, way: shutWayOf(plan, part) })));
  if (!ways.length) return level;
  return withShutWays(level, { * [Symbol.iterator]() {
    const runs = machinesInPlay(dressed);
    for (const { name, id, way } of ways) if ((runs.find(({ machine }) => machine.name === name)?.movedOf(id) ?? 1) < CLEAR) yield way;
  } });
}

/** What of the machines is always solid: the bridge's deck, where it lies when it is down, and the wheel on its trestles. */
export function machineSolids(machines: readonly Machine[]): THREE.BufferGeometry[] {
  return machines.flatMap(({ parts }) => parts.flatMap((part): THREE.BufferGeometry[] => {
    const { kind, what, at, yaw, size } = part;
    const put = (geometry: THREE.BufferGeometry) => [geometry.rotateY(yaw).translate(at.x, at.y, at.z)];
    if (kind === 'works' && what === 'drawbridge') return put(new THREE.BoxGeometry(1.56, DECK_THICK, size).translate(0, DECK - DECK_THICK / 2, -size / 2));
    if (kind === 'works' && what === 'millstones') return put(new THREE.BoxGeometry(FRAME.deep * 2 + 0.14, MILL.stones.high, FRAME.aside * 2 + 0.14).translate(0, MILL.stones.high / 2, 0));
    if (kind === 'works' && (what === 'dumb waiter' || what === 'hall waiter')) {
      const { wide, deep, out, high } = SPIT.waiter;
      return put(new THREE.BoxGeometry(metres(wide), metres(high), metres(deep)).translate(0, metres(high / 2), metres(deep / 2 - out)));
    }
    if (what === 'hand wheel') return put(new THREE.BoxGeometry(0.44, MILL.hand.high + size, size * 2).translate(0.05, (size - MILL.hand.high) / 2, 0));
    // The star clock's shelf; the tower clock's train lies on a piece of furniture.
    if (what === 'shelf') return put(new THREE.BoxGeometry(size, metres(0.1), part.reach!).translate(0, -metres(0.04), 0));
    if (kind !== 'treadwheel') return [];
    const [from, to] = [-TREADWHEEL.wide / 2 - 0.05, TREADWHEEL.trestles[1] + 0.12].map(metres);
    const high = metres(TREADWHEEL.floor + TREADWHEEL.lip + TREADWHEEL.rim);
    return put(new THREE.BoxGeometry(to - from, high, size * 2).translate((from + to) / 2, high / 2 - metres(TREADWHEEL.floor + TREADWHEEL.lip), 0));
  }));
}
