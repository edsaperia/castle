// Where Mouse turns the pipes of a cloister: before the panel on its wall, from where all of it is seen; and where the
// fountain is seen to run dry from. Plain data, in the drawing's coordinates.
import type { OpenCastle } from '../../castle/createCastle';
import { pipesIn } from '../../castle/machines/pipeWall';
import type { Part } from '../../machines/machine';
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Spot } from '../minigame';
import { sightFrom, viewFrom } from '../tug/place';
import type { OnSquares } from './turning';
import { PANEL } from './measures';

export interface PipesPlace {
  readonly room: string;
  readonly part: Part;
  readonly stand: Spot;
  /** Straight at the panel, and from behind Mouse. */
  readonly close: View;
  readonly behind: View;
  /** Of the fountain, if it can be seen from anywhere near. */
  readonly fountain?: View;
}

/** How far out from the wall she stands, at the best and the least; and how high her head is. */
const STANDS = [1, 0.85, 1.15, 0.7].map(metres);
const EYE = { up: metres(1.5), nearest: metres(1.5), furthest: metres(3), step: metres(0.1) } as const;
const BEHIND = { out: metres(2.6), aside: metres(0.9), up: metres(1.75) } as const;
/** How far up and down the picture the panel's top and the goose's bowl are, in halves of its height: under the words, which lie over its top. */
const FRAME = { top: 0.56, foot: 0.8 } as const;
/** The pipes and the bowl are so much nearer than the wall. */
const STANDS_OUT = metres(0.3);
/** No wider a picture than this share of the page's own. */
const WIDEST = 0.55;
const LEVEL = metres(0.1);

/** Out from the wall, and to the right of one who looks at it. */
const waysOf = ({ yaw }: Part) => ({ out: { x: Math.cos(yaw), z: -Math.sin(yaw) }, right: { x: -Math.sin(yaw), z: -Math.cos(yaw) } });

export function* findPipesPlace({ dressed, level }: { readonly dressed: Pick<OpenCastle['dressed'], 'machines'>; readonly level: Level }, inRoom?: string): Generator<void, PipesPlace | undefined> {
  const part = pipesIn(dressed.machines);
  if (!part || part.room === null || !level.cast || (inRoom !== undefined && inRoom !== part.room)) return undefined;
  const { out, right } = waysOf(part);
  const { x, y, z } = part.at;
  const place = (far: number, aside = 0, up = 0) => ({ x: x + out.x * far + right.x * aside, y: y + up, z: z + out.z * far + right.z * aside });
  const floorAt = (at: { x: number; z: number }) => level.surfaceBelow(at.x, at.z, y, y - metres(2.6));
  const own = floorAt(place(metres(0.6)));
  if (own === undefined) return undefined;
  const yaw = Math.atan2(out.x, out.z);
  let stand: Spot | undefined;
  for (const far of STANDS) for (const aside of [0, -0.4, 0.4, -0.8, 0.8].map(metres)) {
    if (stand) break;
    const at = place(far, aside);
    const under = floorAt(at);
    if (under !== undefined && Math.abs(under - own) < LEVEL && !level.nearest(at.x, at.z, own + metres(0.1), own + metres(1.1), metres(0.24))) stand = { ...at, y: under, yaw };
  }
  if (!stand) return undefined;
  yield;
  // As near as takes in the whole panel, and straight before it; the narrower the room, the wider the picture.
  const tall = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const [top, foot] = [y + (PANEL.up * PANEL.square) / 2, own + metres(0.04)];
  /** Half of what is to be seen, from the top of the picture to its foot. */
  const half = (top - foot) / (FRAME.top + FRAME.foot);
  const wanted = half / tall + STANDS_OUT;
  let far = 0;
  while (far + EYE.step <= Math.min(EYE.furthest, wanted) + 1e-9) {
    const at = place(far + EYE.step + metres(0.3));
    if (level.nearest(at.x, at.z, y - metres(0.1), y + metres(0.1), metres(0.15))) break;
    far += EYE.step;
  }
  if (far < EYE.nearest) return undefined;
  const zoom = Math.min(1, (tall * (far - STANDS_OUT)) / half);
  if (zoom < WIDEST) return undefined;
  const close: View = { ...place(far, 0, foot + half * FRAME.foot - y), yaw, pitch: 0, zoom };
  const eyes = [1, -1, 0].map((side) => place(BEHIND.out, side * BEHIND.aside, own + BEHIND.up - y));
  const looks = (from: { x: number; y: number; z: number }): View => { const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z]; return { ...from, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  const seen = eyes.find((eye) => !level.nearest(eye.x, eye.z, eye.y - 0.1, eye.y + 0.1, metres(0.2)) && sightFrom(level, eye)({ x: x + out.x * 0.2, y, z: z + out.z * 0.2 }));
  yield;
  const fountain = yield* fountainFrom(dressed.machines.flatMap(({ parts }) => parts).find(({ what }) => what === 'fountain'), level, part);
  return { room: part.room, part, stand, close, behind: looks(seen ?? { ...close }), ...(fountain && { fountain }) };
}

/** From the panel's side of it, near and a little over it. */
function* fountainFrom(own: Part | undefined, level: Level, { at }: Part): Generator<void, View | undefined> {
  if (!own) return undefined;
  const { size } = own;
  const middle = { ...own.at, y: own.at.y + size * 0.45 };
  const framed = [[-0.6, 0], [0.6, 0], [0, 0.8], [0, 0]].flatMap(([side, up]) => [0, Math.PI / 2].map((turn) => ({ x: middle.x + Math.cos(turn) * side * size, y: own.at.y + up * size, z: middle.z + Math.sin(turn) * side * size })));
  const towards = Math.atan2(at.z - middle.z, at.x - middle.x);
  let best: { worth: number; view: View } | undefined;
  for (let k = 0; k < 16; k++) {
    yield;
    const turn = towards + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8;
    for (let far = metres(2.4); far <= metres(6); far += metres(0.6)) {
      const from = { x: middle.x + Math.cos(turn) * far, y: own.at.y + metres(1.9), z: middle.z + Math.sin(turn) * far };
      const view = viewFrom(level, from, middle, framed);
      if (!view || !sightFrom(level, from)({ ...middle, y: middle.y + size * 0.3 })) continue;
      const worth = view.zoom / far - k * 0.01;
      if (!best || worth > best.worth) best = { worth, view };
    }
  }
  return best?.view;
}

/** Where on the panel a place on the picture is, seen from `close`: in squares from its left and from its foot, and beyond it too. */
export function onSquares({ part, close }: PipesPlace, { x, y }: { x: number; y: number }): OnSquares {
  const { out, right } = waysOf(part);
  const [dx, dz] = [close.x - part.at.x, close.z - part.at.z];
  // The pipes stand a little out from the wall.
  const far = dx * out.x + dz * out.z - metres(0.19);
  const tall = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / (close.zoom ?? 1);
  const [aside, up] = [dx * right.x + dz * right.z + x * tall * far, close.y - part.at.y + y * tall * far];
  return { column: aside / PANEL.square + PANEL.across / 2, row: up / PANEL.square + PANEL.up / 2 };
}
/** The middle of a square, so far out from the wall. */
export function onPanel({ at, yaw }: Part, square: number, far: number, aside = 0, up = 0): { x: number; y: number; z: number } {
  const { out, right } = waysOf({ yaw } as Part);
  const across = ((square % PANEL.across) + 0.5 - PANEL.across / 2) * PANEL.square + aside;
  return { x: at.x + out.x * far + right.x * across, y: at.y + (Math.floor(square / PANEL.across) + 0.5 - PANEL.up / 2) * PANEL.square + up, z: at.z + out.z * far + right.z * across };
}
