// The head of each house's animal, and of each of the crew, in a few strokes that tell it at a glance: about 0,0 and 1 high,
// as the `d` of a path. Those of the crew are as on the plan between scenes (src/heist/scenes/planView.ts).
import type { CrewName } from '../heist/ask';
import type { House } from './castles';

const round = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

const FOX = 'M-.46-.52L-.16-.28L.16-.28L.46-.52L.4.02L0 .48L-.4 .02Z';
const MOUSE = round(-0.34, -0.26, 0.24) + round(0.34, -0.26, 0.24) + round(0, 0.1, 0.34, 0.36);
const BAT = 'M-.36-.62L-.08-.2L.08-.2L.36-.62Q.46 0 .3 .22Q0 .52-.3 .22Q-.46 0-.36-.62Z';
const HOUND = `${round(0, 0.06, 0.25, 0.44)}M-.14-.3Q-.62-.2-.42 .34Q-.2 .3-.2-.1ZM.14-.3Q.62-.2 .42 .34Q.2 .3 .2-.1Z`;

export const CREW_HEADS: Readonly<Record<CrewName, string>> = { fox: FOX, mouse: MOUSE, bat: BAT, dachshund: HOUND };
export const HOUSE_HEADS: Readonly<Record<House, string>> = {
  foxes: FOX, mice: MOUSE, bats: BAT, hounds: HOUND,
  // A long neck with a round head, and the bill to one side.
  geese: 'M-.3 .5Q-.02 .2-.16-.12Q-.26-.5 .04-.5Q.26-.5 .26-.3L.56-.18L.24-.12Q.14 .1 .22 .5Z',
  // The crest of three feathers.
  peacocks: `M-.2 .5Q-.02 .2-.12-.02Q-.14-.26 .06-.26Q.24-.26 .24-.1L.46 0L.22 .04Q.14 .2 .2 .5Z${round(-0.2, -0.5, 0.08)}${round(0.02, -0.58, 0.08)}${round(0.24, -0.5, 0.08)}`,
  // Tufts, a wide face, and a beak.
  owls: `M-.42-.52L-.14-.36L.14-.36L.42-.52Q.5 .1 .3 .34Q0 .56-.3 .34Q-.5 .1-.42-.52Z${round(-0.17, -0.06, 0.12)}${round(0.17, -0.06, 0.12)}M-.06 .12L.06 .12L0 .26Z`,
};
