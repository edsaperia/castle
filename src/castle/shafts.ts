// Shafts of light from the windows near the player that the sun or moon shines through (docs/LIGHT.md). The patches where
// they land are not drawn by these: all the castle's stone takes the real light through the glass (`castleLight.ts`).
import * as THREE from 'three';
import { frameOf } from './halfWall';
import { FLOOR, HALF_WALL } from './measures';
import type { CastleWindow, DressedCastle } from './dressCastle';
import { sideOf, type Side as LandingSide } from '../lighting/pools';
import { rightOf, shaftThrough, type DirectLight, type WindowPane } from '../lighting/shaft';
import { createWindowLights, type WindowLights } from '../lighting/windowLights';
import { CURTAINS } from '../props/curtains';
import { metres } from '../scale';
import type { Sky } from '../sky/sky';
import type { Point } from '../grid/grid';
import type { Storeys } from './storeys';
import { landingOf, stepBefore } from './stairs';
import { spiralSteps } from '../architecture/stairs';

/** The most shafts there are at once, on a computer and on a phone. */
export const MOST_SHAFTS = 6;
export const FEWER_SHAFTS = 3;
/** Made ones kept for when the player comes back. */
const MOST_KEPT = 24;
const FURTHEST = 9;
const MOTES = 90;
/** Thinner air than a single hall's, for there may be six shafts across one room. */
const HAZE = 0.04;

/** A window's glass as the lighting needs it. */
export function paneOf({ cell, side, foot, top, width }: CastleWindow, storeys: Storeys): WindowPane {
  const { from, to } = storeys.cells.get(cell)!.sides[side];
  const { at, length } = frameOf(from, to, 0);
  const [[x, y], [ix, iy]] = [at(length / 2, 0, 0), at(length / 2, 1, 0)];
  return { foot: { x, y, z: foot }, inward: { x: ix - x, y: iy - y }, width, height: top - foot, reveal: HALF_WALL };
}

/** How far aside, to the right as seen from the room, light goes as it crosses so much of a window's wall; and how far down. Nothing if it is not on that side. */
export function slantIn(pane: WindowPane, { x, y, z }: { x: number; y: number; z: number }, deep: number): { aside: number; down: number } | undefined {
  const [inwards, right] = [-(x * pane.inward.x + y * pane.inward.y), rightOf(pane)];
  return inwards > 1e-3 && z > 0 ? { aside: (-(x * right.x + y * right.y) * deep) / inwards, down: (z * deep) / inwards } : undefined;
}

/** All that the light has of a window whose curtains are drawn: the line between them, at the wall's inner face where they hang. None if what comes to the middle there has not come in by the window. */
export function betweenCurtains(window: CastleWindow, storeys: Storeys, { direction }: Pick<DirectLight, 'direction'>): WindowPane | undefined {
  const pane = paneOf(window, storeys);
  const slant = slantIn(pane, direction, 2 * HALF_WALL);
  if (!slant || Math.abs(slant.aside) >= pane.width / 2 || slant.down >= pane.height) return undefined;
  const { foot, inward } = pane;
  return { ...pane, foot: { x: foot.x + inward.x * HALF_WALL, y: foot.y + inward.y * HALF_WALL, z: foot.z }, width: metres(CURTAINS.gap), height: pane.height - slant.down, reveal: 0 };
}

/**
 * The height of the first tread of a spiral stair that the light through one of its windows meets, followed in plan from
 * the middle of the window's pane; or none, if the window is not on a turn that starts on its floor.
 */
function stepMet(window: CastleWindow, storeys: Storeys, travel: { x: number; y: number; z: number }): number | undefined {
  const cell = storeys.cells.get(window.cell)!;
  const { plan } = storeys;
  if (!plan.stairs.some(({ kind, bottom }) => kind === 'spiral' && bottom.floor === window.floor && bottom.cell === cell.id)) return undefined;
  const base = (window.floor - 1) * FLOOR;
  const { steps } = spiralSteps(cell.cell.outline, cell.centre, landingOf(plan, window.floor, cell));
  const pane = paneOf(window, storeys);
  const level = Math.hypot(travel.x, travel.y);
  const fall = level < 1e-3 ? Infinity : -travel.z / level;
  for (let along = 0; along < 3; along += 0.05) {
    const [x, y] = [pane.foot.x + pane.inward.x * HALF_WALL + (travel.x / (level || 1)) * along, pane.foot.y + pane.inward.y * HALF_WALL + (travel.y / (level || 1)) * along];
    const light = pane.foot.z + pane.height / 2 - fall * along;
    const under = steps.find(({ outline }) => isInside([x, y], outline));
    if (under && light <= base + under.top) return base + under.top;
    if (light <= base) return base;
  }
  const before = stepBefore(plan, cell, window.floor, cell.sides[window.side]);
  return before === undefined ? undefined : base + before;
}

/** Whether a point is inside a polygon. */
function isInside([x, y]: Point, outline: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [outline[i], outline[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * What a window's light lands on: the room's floor, and each wall that the light meets, found by following it in plan from
 * the window's sides and middle. The lighting wants a convex room, and this gives it the part the light goes through.
 */
export function landingSides(window: CastleWindow, storeys: Storeys, travel: { x: number; y: number; z: number }): LandingSide[] {
  const room = storeys.plan.rooms.find(({ id }) => id === window.room)!;
  // Through a spiral stair's clear window the light lies on the first step that it meets (#213), not on the tower's floor far below.
  const step = window.isClear ? stepMet(window, storeys, travel) : undefined;
  const floor = step ?? (room.floor - 1) * FLOOR - storeys.dropOf(room);
  const ceiling = storeys.topFloorOf(room, window.cell) * FLOOR;
  const [sx, sy] = storeys.cells.get(window.cell)!.centre;
  const reach = 20;
  const sides = [sideOf([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: sx + x * reach, y: sy + y * reach, z: floor })))];
  const level = Math.hypot(travel.x, travel.y);
  if (level < 1e-3) return sides;
  const way: Point = [travel.x / level, travel.y / level];
  const pane = paneOf(window, storeys);
  const right: Point = [-pane.inward.y, pane.inward.x];
  const met = new Set<string>();
  for (const across of [-0.4, 0, 0.4]) {
    let [x, y] = [pane.foot.x + right[0] * across * pane.width + pane.inward.x * 0.2, pane.foot.y + right[1] * across * pane.width + pane.inward.y * 0.2];
    let cell = storeys.cellAt(x, y);
    for (let steps = 0; steps < 12 && cell; steps++) {
      // The side of this cell that the light leaves by.
      let leaves: { distance: number; side: number } | null = null;
      storeys.cells.get(cell)!.sides.forEach(({ from, to }, side) => {
        const [ex, ey] = [to[0] - from[0], to[1] - from[1]];
        const cross = way[0] * ey - way[1] * ex;
        if (cross <= 1e-9) return;
        const distance = ((from[0] - x) * ey - (from[1] - y) * ex) / cross;
        const along = ((from[0] - x) * way[1] - (from[1] - y) * way[0]) / cross;
        if (distance > 1e-6 && along >= -1e-6 && along <= 1 + 1e-6 && (!leaves || distance < leaves.distance)) leaves = { distance, side };
      });
      if (!leaves) break;
      const { distance, side: index } = leaves as { distance: number; side: number };
      const side = storeys.cells.get(cell)!.sides[index];
      if (storeys.standing(room.floor, cell, side).kind !== 'clear') {
        const key = `${cell} ${index}`;
        if (!met.has(key)) {
          met.add(key);
          const { at, length } = frameOf(side.from, side.to, 0);
          const corner = (s: number, z: number) => { const [px, py] = at(s, HALF_WALL, z); return { x: px, y: py, z }; };
          sides.push(sideOf([corner(length + 0.4, floor), corner(-0.4, floor), corner(-0.4, ceiling), corner(length + 0.4, ceiling)]));
        }
        break;
      }
      [x, y] = [x + way[0] * (distance + 1e-4), y + way[1] * (distance + 1e-4)];
      cell = side.beyond;
    }
  }
  return sides;
}

export interface Shafts {
  readonly object: THREE.Object3D;
  /** Chooses the windows to have shafts: the nearest in the rooms in sight that the light comes through. */
  showFor(rooms: ReadonlySet<string>, eye: { x: number; y: number; z: number }): void;
  draw(seconds: number, camera: THREE.Camera): void;
  dispose(): void;
}

export function createShafts({ windows, storeys }: DressedCastle, sky: Sky, pictureOf: (tile: number) => THREE.DataTexture, most: number): Shafts {
  const object = new THREE.Group();
  object.name = 'Light shafts';
  // An open window has no picture for the light to bring in, and between drawn curtains it is a line (sleepersInTheSun.ts).
  const lit = windows.filter(({ isOpen, isCurtained }) => !isOpen && !isCurtained).flatMap((window) => {
    const pane = paneOf(window, storeys);
    const shaft = shaftThrough(pane, sky.direct);
    return shaft ? [{ window, pane, shaft, middle: new THREE.Vector3(pane.foot.x, pane.foot.z + pane.height / 2, -pane.foot.y) }] : [];
  });
  type Lit = (typeof lit)[number];
  const made = new Map<Lit, WindowLights>();
  let shown: Lit[] = [];

  function make(one: Lit): WindowLights {
    // Clear glass, or none, brings in the light as it is.
    const lights = createWindowLights([{ pane: one.pane, picture: one.window.isClear ? clearLight() : pictureOf(one.window.tile), sides: landingSides(one.window, storeys, one.shaft.travel) }], { motes: MOTES, hasPools: false, haze: HAZE });
    lights.show(sky);
    return lights;
  }

  return {
    object,
    showFor(rooms, eye) {
      const place = new THREE.Vector3(eye.x, eye.y, eye.z);
      const next = lit.filter(({ window }) => rooms.has(window.room))
        .map((one) => ({ one, away: one.middle.distanceTo(place) })).filter(({ away }) => away < FURTHEST)
        .sort((a, b) => a.away - b.away).slice(0, most).map(({ one }) => one);
      for (const one of shown) if (!next.includes(one)) object.remove(made.get(one)!.object);
      for (const one of next) {
        const own = made.get(one) ?? make(one);
        // The last used are at the end, so that those put away longest ago go first.
        made.delete(one);
        made.set(one, own);
        object.add(own.object);
      }
      shown = next;
      for (const [one, lights] of made) {
        if (made.size <= MOST_KEPT) break;
        if (shown.includes(one)) continue;
        lights.dispose();
        made.delete(one);
      }
    },
    draw(seconds, camera) { for (const one of shown) made.get(one)!.draw(seconds, camera); },
    dispose() { for (const lights of made.values()) lights.dispose(); },
  };
}

let clear: THREE.DataTexture | undefined;
/** The picture of a pane of clear glass: white. */
function clearLight(): THREE.DataTexture {
  if (!clear) {
    clear = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    clear.needsUpdate = true;
  }
  return clear;
}
