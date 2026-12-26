// Points and directions as plain numbers, in the drawing's coordinates: x and z are level, y is up.

export interface Vec { readonly x: number; readonly y: number; readonly z: number }

export const vec = (x: number, y: number, z: number): Vec => ({ x, y, z });
export const add = (a: Vec, b: Vec, k = 1): Vec => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vec): number => Math.hypot(a.x, a.y, a.z);
export const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export function unit(a: Vec): Vec {
  const size = length(a);
  return size > 0 ? scale(a, 1 / size) : { x: 0, y: 0, z: 0 };
}

/** The way the eye looks: yaw 0 is along -z and grows to the left; pitch is up. As the camera has it. */
export const lookWay = (yaw: number, pitch: number): Vec =>
  ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
