// How the church in VR moves its player and its sun, as plain numbers.

/** Hours of the day for each second: a day and a night take three minutes. */
const SUN_PACE = 24 / 180;
export const hourAfter = (hour: number, seconds: number): number => (hour + seconds * SUN_PACE) % 24;

/** Metres a second with the stick right over: a slow run, for it is a big church. */
const PACE = 3.5;
/** A stick at rest is never quite at 0. */
const AT_REST = 0.15;

/** How far the left stick takes the player, in metres. `yaw` is the way they look, 0 along -z and growing to their left. */
export function stepOf(stick: { x: number; y: number }, yaw: number, seconds: number): { x: number; z: number } {
  const push = Math.min(Math.hypot(stick.x, stick.y), 1);
  if (push < AT_REST) return { x: 0, z: 0 };
  const far = ((push - AT_REST) / (1 - AT_REST)) * PACE * seconds / Math.hypot(stick.x, stick.y);
  // A stick pushed forward reads as less than 0, and forward is -z.
  const [aside, back] = [stick.x * far, stick.y * far];
  return { x: aside * Math.cos(yaw) + back * Math.sin(yaw), z: back * Math.cos(yaw) - aside * Math.sin(yaw) };
}

/** A stick is pushed once it is this far over, and let go once it is back within half of that. */
const PUSHED = 0.6;

/** Reads the right stick: one turn for each push to a side, for a turn that glides makes many people sick. */
export function createTurner(): (x: number) => -1 | 0 | 1 {
  let isTurned = false;
  return (x) => {
    if (Math.abs(x) < PUSHED / 2) isTurned = false;
    if (Math.abs(x) < PUSHED || isTurned) return 0;
    isTurned = true;
    return x > 0 ? 1 : -1;
  };
}
