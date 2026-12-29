// Drawn curtains, as the sun has them (docs/ASLEEP.md): two dark cloths just outside each window, with a line between them
// for the sun to fall in by.
import * as THREE from 'three';
import { frameOf } from './halfWall';
import { FLOOR, HALF_WALL } from './measures';
import type { CastleWindow, DressedCastle } from './dressCastle';
import type { SunLine } from '../guards/live';
import { dot, rightOf, shaftThrough, type DirectLight } from '../lighting/shaft';
import { metres } from '../scale';
import { betweenCurtains, paneOf, slantIn } from './shafts';

/** Wider than the cloths hang apart, for the sun's map of the whole castle has no finer lines. */
export const SUN_LINE = metres(0.12);

/** Sunlight weaker than this comes through cloud, and makes no line. */
const LEAST = 0.5;
/** How bright the line of sun is drawn: the air in it, and what it falls on. */
const LIT = { air: 0.085, stripe: 0.8 } as const;
/** How much of the lit air's height each of its edges fades over. */
const SOFT = 0.3;

/** `direction`: towards the sun. It slants through the wall to the line at the inner face, so the line out here is as far aside. */
export function curtainsInTheSun({ windows, storeys }: Pick<DressedCastle, 'windows' | 'storeys'>, direction: DirectLight['direction']): THREE.BufferGeometry[] {
  return windows.filter(({ isCurtained }) => isCurtained).flatMap((window) => {
    const { cell, side: i, width, foot, top } = window;
    const side = storeys.cells.get(cell)!.sides[i];
    const { at, length } = frameOf(side.from, side.to, 0);
    const pane = paneOf(window, storeys);
    const out = HALF_WALL + 0.03;
    // Outside the wall's face, to be before the glass wherever the sun is.
    const corner = (along: number, z: number) => { const [x, y] = at(length / 2 + along, -out, 0); return [x, z, -y]; };
    const aside = -(slantIn(pane, direction, HALF_WALL + out)?.aside ?? 0);
    // Which way along the side is to the right from the room.
    const [ax, ay] = [side.to[0] - side.from[0], side.to[1] - side.from[1]];
    const line = Math.sign(dot(rightOf(pane), { x: ax, y: ay, z: 0 })) * aside;
    const [low, high] = [foot - 0.12, top + 0.12];
    // No line at all where it would be beyond the window.
    const [from, to, gap] = [-width / 2 - 0.12, width / 2 + 0.12, Math.abs(line) < width / 2 ? SUN_LINE / 2 : 0];
    const middle = gap ? line : 0;
    return [[from, middle - gap], [middle + gap, to]].map(([a, b]) => new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute([...corner(a, low), ...corner(b, low), ...corner(b, high), ...corner(a, high)], 3)).setIndex([0, 1, 2, 0, 2, 3]));
  });
}

/** The line of sun that a drawn window lets into its room: none by the moon's light or under cloud, or if the sun is not on that side. */
export function sunBetween(window: CastleWindow, storeys: DressedCastle['storeys'], light: DirectLight & { source: string }): SunLine | undefined {
  const pane = light.source === 'sun' && light.strength > LEAST ? betweenCurtains(window, storeys, light) : undefined;
  const shaft = pane && shaftThrough(pane, light);
  if (!pane || !shaft) return undefined;
  const { travel: { x, y, z } } = shaft;
  const level = Math.hypot(x, y);
  const [dx, dy, falls] = [x / level, y / level, -z / level];
  const room = storeys.plan.rooms.find(({ id }) => id === window.room)!;
  const cells = new Set(room.cells);
  const [low, high] = [pane.foot.z, pane.foot.z + pane.height];
  const most = (high - ((room.floor - 1) * FLOOR - storeys.dropOf(room))) / falls;
  let reach = 0.1;
  while (reach < most && cells.has(storeys.cellAt(pane.foot.x + dx * (reach + HALF_WALL), pane.foot.y + dy * (reach + HALF_WALL)) ?? '')) reach += 0.05;
  return { x: pane.foot.x, z: -pane.foot.y, dx, dz: -dy, falls, low, high, reach: Math.min(reach, most) };
}

/** That line as it is drawn: a sheet of lit air from the curtains down, and the stripe that it makes on the floor and up the wall. White, and dimmer further off. */
export function lineOfSun({ x, z, dx, dz, falls, low, high, reach }: SunLine, floor: number): { air: THREE.BufferGeometry; stripe: THREE.BufferGeometry } {
  let [places, shades]: [number[], number[]] = [[], []];
  const made = () => {
    const one = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(places, 3)).setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
    [places, shades] = [[], []];
    return one;
  };
  type Spot = readonly [along: number, y: number, aside: number];
  const face = (corners: readonly Spot[], share: number, isSoft = false) => {
    for (let k = 2; k < corners.length; k++) for (const [along, y, aside] of [corners[0], corners[k - 1], corners[k]]) {
      places.push(x + dx * along - dz * aside, y, z + dz * along + dx * aside);
      // Fading to nothing at its upper and its lower edge, not to be a pane of glass.
      const up = (y + falls * along - low) / (high - low);
      const shade = share * (1 - 0.45 * (along / reach)) * (isSoft ? Math.min(1, Math.max(0, up) / SOFT, Math.max(0, 1 - up) / SOFT) : 1);
      shades.push(shade, shade * 0.93, shade * 0.77);
    }
  };
  const [first, last] = [low, high].map((from) => Math.min(reach, (from - floor) / falls));
  const [half, over] = [SUN_LINE / 2, floor + 0.025];
  // In layers, each down as far as the floor or the wall.
  const layers = [0, SOFT, 1 - SOFT, 1].map((share) => low + (high - low) * share);
  for (let k = 1; k < layers.length; k++) {
    const [under, top] = [layers[k - 1], layers[k]];
    const [from, to] = [under, top].map((height) => Math.min(reach, (height - floor) / falls));
    face([[0, under, 0], [from, under - falls * from, 0], ...(from < reach && to >= reach ? [[reach, floor, 0] as const] : []), [to, top - falls * to, 0], [0, top, 0]], LIT.air, true);
  }
  const air = made();
  if (last > first) face([[first, over, -half], [last, over, -half], [last, over, half], [first, over, half]], LIT.stripe);
  const [foot, head] = [Math.max(floor, low - falls * reach), high - falls * reach];
  if (head > foot + 0.01) face([[reach - 0.02, foot, -half], [reach - 0.02, head, -half], [reach - 0.02, head, half], [reach - 0.02, foot, half]], LIT.stripe);
  return { air, stripe: made() };
}

/** So far off the sheet of lit air is seen whole, in grid units; nearer than that it fades, for it is not to cut a picture in two. */
const SEEN_FROM = 1.1;
export const airSeenFrom = ({ x, z, dx, dz }: Pick<SunLine, 'x' | 'z' | 'dx' | 'dz'>, eye: { readonly x: number; readonly z: number }): number =>
  Math.min(1, Math.abs((eye.x - x) * dz - (eye.z - z) * dx) / SEEN_FROM);
