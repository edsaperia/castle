// Sizes of a machine's wheels that more than their drawing goes by.
import type { Vec } from '../clatter/clatter';
import { metres } from '../scale';

/** Metres, from a treadwheel's middle to the boards that one treads on. */
export const TREADWHEEL_FLOOR = 1.42;
/** And how high those are over the ground at the lowest. */
export const TREADWHEEL_LIP = 0.22;

/** A treadwheel as it stands: its middle, the way its axle points, to the drum's side, and which way it turns: its part's `rate`. */
export interface WheelStands { readonly at: Vec; readonly yaw: number; readonly rate: number }

/** Where one is in it and by it, and the way one faces who walks in it: against the way that its floor comes. */
export function byWheel({ at, yaw, rate }: WheelStands) {
  const floor = at.y - metres(TREADWHEEL_FLOOR);
  const ground = floor - metres(TREADWHEEL_LIP);
  const faces = yaw + (rate > 0 ? Math.PI : 0);
  const [ahead, axle] = [[-Math.sin(faces), -Math.cos(faces)], [Math.cos(yaw), -Math.sin(yaw)]] as const;
  /** So far along its axle and ahead of whoever is in it, and over the ground, in metres. */
  const by = (along: number, on: number, up = 0): Vec => ({ x: at.x + axle[0] * metres(along) + ahead[0] * metres(on), y: ground + metres(up), z: at.z + axle[1] * metres(along) + ahead[1] * metres(on) });
  return { faces, by, inside: { x: at.x, y: floor, z: at.z } as Vec };
}
/** Before its open side, where one gets in: so far along the axle, in metres. */
export const GETS_IN = -1.3;
