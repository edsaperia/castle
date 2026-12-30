// What the hall in VR does with the controllers, as plain numbers: where a pointed ray meets the floor, and what a stick asks.
export interface Place { x: number; y: number; z: number }

/** Where a ray from `from` along `way` meets the floor (y = 0), kept `room` from the walls; nothing if it points level or up. */
export function floorPointedAt(from: Place, way: Place, hall: { width: number; length: number }, room: number): { x: number; z: number } | undefined {
  if (way.y > -0.05 || from.y <= 0) return undefined;
  const far = -from.y / way.y;
  const within = (value: number, size: number) => Math.min(Math.max(value, room - size / 2), size / 2 - room);
  return { x: within(from.x + way.x * far, hall.width), z: within(from.z + way.z * far, hall.length) };
}

/** A stick is pushed once it is this far over, and let go once it is back within half of that. */
const PUSHED = 0.6;

/** Reads one stick. Sideways gives one turn for each push; up and down gives how fast the sun goes, for as long as it is held. */
export function createStick(): (x: number, y: number) => { turn: -1 | 0 | 1; sun: number } {
  let isTurned = false;
  return (x, y) => {
    if (Math.abs(x) < PUSHED / 2) isTurned = false;
    if (Math.abs(x) >= PUSHED && Math.abs(x) > Math.abs(y) && !isTurned) {
      isTurned = true;
      return { turn: x > 0 ? 1 : -1, sun: 0 };
    }
    // A stick pushed forward reads as less than 0.
    return { turn: 0, sun: Math.abs(y) >= PUSHED && Math.abs(y) > Math.abs(x) ? -y : 0 };
  };
}
