// The head of each of the crew, in a few strokes that tell it at a glance: about 0,0 and 1 high, as the `d` of a path. They are
// as on the plan between scenes (src/heist/scenes/planView.ts).
import type { CrewName } from '../heist/ask';

const round = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

const FOX = 'M-.46-.52L-.16-.28L.16-.28L.46-.52L.4.02L0 .48L-.4 .02Z';
const MOUSE = round(-0.34, -0.26, 0.24) + round(0.34, -0.26, 0.24) + round(0, 0.1, 0.34, 0.36);
const BAT = 'M-.36-.62L-.08-.2L.08-.2L.36-.62Q.46 0 .3 .22Q0 .52-.3 .22Q-.46 0-.36-.62Z';
const HOUND = `${round(0, 0.06, 0.25, 0.44)}M-.14-.3Q-.62-.2-.42 .34Q-.2 .3-.2-.1ZM.14-.3Q.62-.2 .42 .34Q.2 .3 .2-.1Z`;

export const CREW_HEADS: Readonly<Record<CrewName, string>> = { fox: FOX, mouse: MOUSE, bat: BAT, dachshund: HOUND };
