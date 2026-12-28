// Leaves of doors and iron gates, and portcullises, each made to fill an arched way (docs/DOORS.md).
import * as THREE from 'three';
import {
  archedWay, DOOR, fitIronGate, fitLeaves, fitMouseDoor, fitPortcullis, fitWicket, MOUSE_DOOR, heightIn, IRON_GATE, LEAF, openLeaf, PORTCULLIS, type ArchedWay, type WicketFit,
} from '../doorFitting';
import type { Wall } from '../fitting';
import type { MaterialLibrary, MaterialName } from '../materials/library';
import { metres } from '../scale';
import { slab } from './arches';
import { box, Parts } from './parts';

/** Which side of the way a leaf hangs from, as seen from its front. */
export type Hand = 'left' | 'right';

export interface DoorLeafOptions {
  /** Whether it fills the way by itself, or meets another in the middle. */
  leaves?: 1 | 2;
  hand?: Hand;
  /** A third strap, scrolls on the straps, and rows of studs. */
  isGrand?: boolean;
  /** `open` leaves its hole empty, for a small door that stands open in it (`wicketLeaf`). */
  hasWicket?: boolean | 'open';
  /** A mouse door at its foot; `open` leaves its hole empty, for a flap that swings (`mouseFlap`). Not with a wicket. */
  mouseDoor?: 'shut' | 'open';
}

const reversed = <T>(list: readonly T[]): T[] => [...list].reverse();
const at = (x: number, y: number) => new THREE.Vector2(x, y);
const FRONT = DOOR.thick;
/** The iron of a strap is this thick. */
const FLAT = metres(0.012);
const UP = new THREE.Vector3(0, 1, 0);

/** A square bar from one place to another, lying on its edge so that it catches the light. */
function rod([ax, ay, az]: THREE.Vector3Tuple, [bx, by, bz]: THREE.Vector3Tuple, thick: number): THREE.BufferGeometry {
  const along = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const long = along.length();
  return new THREE.BoxGeometry(thick, long, thick).rotateY(Math.PI / 4)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.divideScalar(long)))
    .translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
}

/** A nail's head: a low point on four sides, its back on `z`. */
const stud = (x: number, y: number, z: number, size: number) =>
  new THREE.ConeGeometry(size, size * 0.8, 4, 1, true).rotateX(Math.PI / 2).translate(x, y, z + size * 0.4);

/** Turned about left to right, for the other leaf of a pair. */
function mirrored(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const [name, attribute] of Object.entries(loose.attributes)) {
    const size = attribute.itemSize;
    const numbers = attribute.array;
    for (let i = 0; i < numbers.length; i += size * 3) {
      for (let k = 0; k < size; k++) [numbers[i + size + k], numbers[i + size * 2 + k]] = [numbers[i + size * 2 + k], numbers[i + size + k]];
      if (name !== 'uv') for (let corner = 0; corner < 3; corner++) numbers[i + corner * size] *= -1;
    }
  }
  return loose;
}

/** Collects one leaf, drawn as the left one of a pair: its hinges at x = 0, and running to the right. */
class LeafParts {
  private readonly parts: Parts;
  constructor(library: MaterialLibrary, private readonly hand: Hand) { this.parts = new Parts(library); }

  add(name: MaterialName, geometry: THREE.BufferGeometry): this {
    this.parts.add(name, this.hand === 'left' ? geometry : mirrored(geometry));
    return this;
  }
  /** A timber across, its grain along it. */
  across(from: number, to: number, y: number, z: number, high: number, deep: number, slope = 0): this {
    const lie = new THREE.Matrix4().makeRotationZ(-Math.PI / 2 + slope).setPosition(this.hand === 'left' ? (from + to) / 2 : -(from + to) / 2, y, z);
    if (this.hand === 'right' && slope) lie.makeRotationZ(-Math.PI / 2 - slope).setPosition(-(from + to) / 2, y, z);
    this.parts.add('Rough timber', box(high, (to - from) / Math.cos(slope), deep), lie);
    return this;
  }
  build(name: string) { return this.parts.build(name); }
}

/** Half the gap between two planks. */
const JOINT = metres(0.005);

type Line = (x: number) => number;

/** Upright planks between two lines, from `from` to `to`, each its own stretch of timber. `cuts` are places a plank is also divided at. */
function planking(leaf: LeafParts, [from, to]: readonly [number, number], count: number, foot: (left: number, right: number) => Line, top: Line, [back, front]: readonly [number, number], { cuts = [], uneven = 1 }: { cuts?: readonly number[]; uneven?: number } = {}) {
  const wide = (to - from) / count;
  for (let k = 0; k < count; k++) {
    const [left, right] = [from + k * wide, from + (k + 1) * wide];
    // Some stand a little further out than others, which shows the joints between them.
    const sunk = [0, 0.004, 0.0015, 0.0055][(k * 7) % 4] * uneven;
    const stops = [left + JOINT, ...cuts.filter((x) => x > left + 0.004 && x < right - 0.004), right - JOINT];
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1], stops[i]];
      const low = foot(a, b);
      const steps = 3;
      const xs = Array.from({ length: steps + 1 }, (_, j) => a + ((b - a) * j) / steps);
      const outline = [...xs.map((x) => at(x, low(x))), ...reversed(xs).map((x) => at(x, top(x)))];
      const isLevel = xs.every((x) => low(x) === low(a));
      leaf.add('Rough timber', slab(isLevel ? [outline[0], outline[steps], ...outline.slice(steps + 1)] : outline, front - back - sunk * 1.6).translate(0, 0, back + sunk * 0.6));
    }
  }
}

/** An iron strap from the hinges, narrowing to a spear's head, with a rivet in each plank. */
function strap(leaf: LeafParts, from: number, to: number, y: number, { z = FRONT, scrolls = [] as readonly (1 | -1)[], rivets = 4, size = 1 } = {}) {
  const [wide, narrow, head] = [metres(0.045) * size, metres(0.024) * size, metres(0.12) * size];
  const neck = to - head;
  leaf.add('Wrought iron', slab([
    at(from, y - wide), at(neck, y - narrow), at(neck + head * 0.35, y - wide * 1.2), at(to, y), at(neck + head * 0.35, y + wide * 1.2), at(neck, y + narrow), at(from, y + wide),
  ], FLAT).translate(0, 0, z));
  for (let k = 0; k < rivets; k++) leaf.add('Wrought iron', stud(from + ((neck - from) * (k + 0.5)) / rivets, y, z + FLAT, metres(0.02) * size));
  // Scrolls that spring from it, up or down.
  const [radius, root] = [metres(0.13), from + (neck - from) * 0.52];
  for (const way of scrolls) {
    const curl = (k: number, thick: number) => {
      const turn = -Math.PI / 2 + (k / 5) * Math.PI * 1.35;
      return at(root + (radius + thick) * Math.cos(turn), y + way * (radius + narrow * 0.5 + (radius + thick) * Math.sin(turn)));
    };
    const ks = Array.from({ length: 6 }, (_, k) => k);
    const outline = [...ks.map((k) => curl(k, metres(0.014) * (1 - k / 7))), ...reversed(ks).map((k) => curl(k, -metres(0.014) * (1 - k / 7)))];
    leaf.add('Wrought iron', slab(way > 0 ? outline : reversed(outline), FLAT * 0.8).translate(0, 0, z));
  }
}

/** A ring to pull it by, on a plate. `side` is 1 on the front and -1 on the back. */
function handle(leaf: LeafParts, x: number, y: number, z: number, side: 1 | -1 = 1, size = 1) {
  const [ring, thin] = [metres(0.055) * size, metres(0.008) * size];
  leaf.add('Wrought iron', new THREE.CylinderGeometry(metres(0.034) * size, metres(0.034) * size, FLAT, 8).rotateX(Math.PI / 2).translate(x, y, z + (side * FLAT) / 2));
  leaf.add('Wrought iron', new THREE.TorusGeometry(ring, thin, 4, 11).translate(x, y - ring * 0.85, z + side * (FLAT + thin)));
}

/** The pin that a strap turns on. */
const pintle = (x: number, y: number) => new THREE.CylinderGeometry(metres(0.018), metres(0.018), metres(0.12), 6).translate(x - metres(0.004), y, metres(0.02));

/** The small door in a big leaf, hinged at `near`: thinner planks a little way back in its frame, two straps and a ring on each side. */
function wicketOn(leaf: LeafParts, near: number, wicket: WicketFit, way: ArchedWay) {
  const far = near + wicket.width;
  const head = archedWay({ width: wicket.width, height: wicket.height });
  const hold = Math.min(metres(1.05), (heightIn(way, DOOR.gap) - DOOR.gap) * 0.7);
  const [small, gap] = [2 * Math.round(wicket.width / DOOR.plank / 2), metres(0.012)];
  planking(leaf, [near + gap, far - gap], small, () => () => wicket.step + gap, (x) => wicket.step + heightIn(head, x - near) - gap, [metres(0.012), FRONT - metres(0.025)], { uneven: 0.4 });
  const own = FRONT - metres(0.025);
  const xs = Array.from({ length: 13 }, (_, k) => ((1 - Math.cos((k / 12) * Math.PI)) / 2) * wicket.width);
  leaf.add('Wrought iron', slab([at(near, wicket.step), at(far, wicket.step), ...reversed(xs).map((x) => at(near + x, wicket.step + heightIn(head, x)))], metres(0.006)).translate(0, 0, metres(0.024)));
  for (const y of [wicket.step + wicket.height * 0.16, wicket.step + wicket.height * 0.6]) {
    strap(leaf, near + gap, far - metres(0.12), y, { z: own, size: 0.8, rivets: 3 });
    leaf.across(near + gap * 2, far - gap * 2, y, 0, metres(0.09), metres(0.024));
  }
  handle(leaf, far - metres(0.09), hold, own, 1, 0.85);
  handle(leaf, far - metres(0.09), hold, 0, -1, 0.85);
}

/** That small door by itself, its hinge at x = 0, for one that stands open. */
export function wicketLeaf(library: MaterialLibrary, way: ArchedWay, hand: Hand): THREE.Group | undefined {
  const fit = fitLeaves(way, 2);
  const wicket = fit && fitWicket(way, fit);
  if (!wicket) return undefined;
  const leaf = new LeafParts(library, hand);
  wicketOn(leaf, 0, wicket, way);
  return leaf.build('Small door');
}

/** The mouse door's own small leaf, hinged at `x`, its foot at `y`: thin planks, two straps and a ring. */
function flapOn(leaf: LeafParts, x: number, y: number) {
  const { width, height } = MOUSE_DOOR;
  const [gap, head, front] = [metres(0.008), archedWay({ width, height }), FRONT - metres(0.022)];
  planking(leaf, [x + gap, x + width - gap], 3, () => () => y + gap, (at) => y + heightIn(head, at - x) - gap, [metres(0.016), front], { uneven: 0.4 });
  for (const share of [0.2, 0.56]) strap(leaf, x + gap, x + width - metres(0.09), y + height * share, { z: front, size: 0.5, rivets: 3 });
  handle(leaf, x + width - metres(0.075), y + height * 0.42, front, 1, 0.6);
  handle(leaf, x + width - metres(0.075), y + height * 0.42, metres(0.016), -1, 0.6);
}

/** That leaf by itself, its hinge at x = 0 and its foot at y = 0, for one that swings. */
export function mouseFlap(library: MaterialLibrary): THREE.Group {
  const leaf = new LeafParts(library, 'left');
  flapOn(leaf, 0, 0);
  return leaf.build('Mouse door');
}

/**
 * One leaf of a planked oak door with iron straps, to fill the way or half of it. Its hinges are at x = 0, its back
 * at z = 0 but for the timbers across it, and it faces +z. A left leaf runs to +x, and a right one to -x.
 */
export function doorLeaf(library: MaterialLibrary, way: ArchedWay, { leaves, hand = 'left', isGrand = false, hasWicket = false, mouseDoor }: DoorLeafOptions = {}): THREE.Group | undefined {
  const fit = fitLeaves(way, leaves);
  if (!fit) return undefined;
  const { width, planks } = fit;
  const isMouses = !hasWicket && mouseDoor !== undefined;
  const wicket = isMouses ? fitMouseDoor(fit) : hasWicket ? fitWicket(way, fit) : undefined;
  const leaf = new LeafParts(library, hand);
  const top: Line = (x) => heightIn(way, DOOR.gap + x) - DOOR.gap;
  const hinged = top(0);

  // The planks, with a dark core so that nothing shows through between them.
  const head = wicket && archedWay({ width: wicket.width, height: wicket.height });
  const [near, far] = wicket ? [wicket.from, wicket.from + wicket.width] : [0, 0];
  const overWicket: Line = (x) => wicket!.step + heightIn(head!, x - near);
  const isOver = (left: number, right: number) => wicket !== undefined && left >= near - 1e-6 && right <= far + 1e-6;
  const cuts = wicket ? [near, far] : [];
  const footOver = (left: number, right: number): Line => (isOver(left, right) ? overWicket : () => DOOR.foot);
  planking(leaf, [0, width], planks, footOver, top, [0, FRONT], { cuts });
  /** The line round the wicket, or a little outside it. */
  const round = (grow: number): THREE.Vector2[] => {
    if (!wicket || !head) return [];
    const own: ArchedWay = { width: wicket.width + grow * 2, springing: head.springing, top: head.top + grow };
    const xs = Array.from({ length: 13 }, (_, k) => ((1 - Math.cos((k / 12) * Math.PI)) / 2) * own.width);
    return [at(near - grow, wicket.step - grow), at(far + grow, wicket.step - grow), ...reversed(xs).map((x) => at(near - grow + x, wicket.step + heightIn(own, x)))];
  };
  const core = Array.from({ length: 13 }, (_, k) => 0.004 + ((width - 0.008) * k) / 12);
  leaf.add('Wrought iron', slab([at(core[0], DOOR.foot + 0.002), at(core[12], DOOR.foot + 0.002), ...reversed(core).map((x) => at(x, top(x) - 0.004))], DOOR.thick * 0.2, wicket ? [reversed(round(0))] : []).translate(0, 0, DOOR.thick * 0.4));

  // Where the straps go. Over a wicket they stop short of its frame.
  const heights = isGrand || wicket ? [hinged * 0.16, hinged * 0.62, Math.min(hinged * 1.2, (hinged + top(width / 2)) / 2)] : [hinged * 0.17, hinged * 0.84];
  const frame = metres(0.05);
  /** How far across a strap at some height can run, clear of the arch and of the wicket. */
  const reach = (y: number, high: number): [number, number] => {
    let [from, to] = [0.004, width - metres(0.05)];
    while (top(from) < y + high + metres(0.02) && from < width / 2) from += 0.005;
    if (leaves !== 2 && fit.leaves === 1) while (top(to) < y + high + metres(0.02) && to > width / 2) to -= 0.005;
    if (wicket && y - high < wicket.step + wicket.height + frame) to = Math.min(to, near - frame - metres(0.02));
    return [from, to];
  };
  for (const y of heights) {
    const [from, to] = reach(y, metres(0.045));
    strap(leaf, from, to, y, { scrolls: !isGrand || to - from < metres(0.6) ? [] : wicket || y < DOOR.foot + metres(0.32) ? [1] : [1, -1], rivets: Math.max(2, Math.round((to - from) / DOOR.plank)) });
    leaf.add('Wrought iron', pintle(from - 0.004, y));
    const [back, end] = reach(y, metres(0.07));
    leaf.across(back, end, y, -LEAF.back / 2, metres(0.14), LEAF.back);
  }
  // A plain door is braced against sagging, up from the hinges' foot.
  if (!isGrand && !wicket) {
    const [low, high] = [heights[0] + metres(0.07), heights[1] - metres(0.07)];
    const [from, to] = [width * 0.12, width * 0.86];
    leaf.across(from, to, (low + high) / 2, -LEAF.back * 0.4, metres(0.11), LEAF.back * 0.8, Math.atan2(high - low - metres(0.1), to - from));
  }
  if (isGrand) {
    // Rows of studs, one in the middle of each plank.
    for (let y = hinged * 0.16; y < way.top; y += hinged * 0.115) {
      if (heights.some((strapAt) => Math.abs(strapAt - y) < metres(0.07))) continue;
      for (let k = 0; k < planks; k++) {
        const x = ((k + 0.5) * width) / planks;
        const isOnWicket = wicket && x > near - frame * 1.5 && x < far + frame * 1.5 && y < wicket.step + wicket.height + frame * 2;
        if (y > top(x) - metres(0.06) || isOnWicket) continue;
        leaf.add('Wrought iron', stud(x, y, FRONT, metres(0.026)));
      }
    }
  }
  const hold = Math.min(metres(1.05), hinged * 0.7);
  if (!wicket || isMouses || leaves === 2) {
    handle(leaf, width - metres(0.075), hold, FRONT);
    handle(leaf, width - metres(0.075), hold, 0, -1);
  }

  if (wicket && head) {
    // The wicket: a frame let into the big leaf, and a small door of thinner planks a little way back in it.
    const [z0, z1] = [-metres(0.012), FRONT + metres(0.035)];
    leaf.add('Rough timber', slab(round(frame), z1 - z0, [reversed(round(0.0005))]).translate(0, 0, z0));
    // Shod with iron round the inside, which marks it out from the big leaf.
    leaf.add('Wrought iron', slab(round(metres(0.022)), FLAT, [reversed(round(0.0005))]).translate(0, 0, z1));
    if (isMouses) {
      // And on its back, for whoever comes to it from there is to see whose door it is.
      leaf.add('Wrought iron', slab(round(metres(0.03)), FLAT, [reversed(round(0.0005))]).translate(0, 0, z0 - FLAT));
      if (mouseDoor === 'shut') flapOn(leaf, near, wicket.step);
      return leaf.build('Door leaf');
    }
    if (hasWicket === true) wicketOn(leaf, near, wicket, way);
  }
  return leaf.build('Door leaf');
}

/** One leaf of an iron gate: upright bars in a frame that follows the arch, with rings between two rails. It hangs as `doorLeaf` does. */
export function ironGateLeaf(library: MaterialLibrary, way: ArchedWay, { leaves, hand = 'left' }: Pick<DoorLeafOptions, 'leaves' | 'hand'> = {}): THREE.Group | undefined {
  const fit = fitIronGate(way, leaves);
  if (!fit) return undefined;
  const { width, bars } = fit;
  const { bar, frame } = IRON_GATE;
  const leaf = new LeafParts(library, hand);
  const z = DOOR.thick / 2;
  const top: Line = (x) => heightIn(way, DOOR.gap + x) - DOOR.gap - frame * 0.75;
  const iron = (a: readonly [number, number], b: readonly [number, number], thick: number) => leaf.add('Wrought iron', rod([...a, z], [...b, z], thick));
  const [left, right] = [frame * 0.75, width - frame * 0.75];
  const foot = metres(0.08);
  iron([left, foot - frame / 2], [left, top(left)], frame);
  iron([right, foot - frame / 2], [right, top(right)], frame);
  const over = Array.from({ length: 11 }, (_, k): [number, number] => {
    const x = left + ((right - left) * (1 - Math.cos((k / 10) * (fit.leaves === 1 ? Math.PI : Math.PI / 2)))) / (fit.leaves === 1 ? 2 : 1);
    return [x, top(x)];
  });
  over.slice(1).forEach((point, k) => iron(over[k], point, frame));
  const pitch = (right - left) / (bars + 1);
  // Two rails with a row of rings between them.
  const [low, ring] = [Math.min(metres(0.95), way.springing * 0.6), pitch / 2];
  const high = low + ring * 2 + bar;
  for (const y of [foot, low, high]) iron([left, y], [right, y], frame);
  if (top(left) > high + metres(0.3)) iron([left, top(left) - metres(0.04)], [right, top(left) - metres(0.04)], bar * 1.2);
  for (let k = 1; k <= bars; k++) {
    const x = left + k * pitch;
    iron([x, foot], [x, low], bar);
    iron([x, high], [x, top(x)], bar);
  }
  for (let k = 0; k <= bars; k++) leaf.add('Wrought iron', new THREE.TorusGeometry(ring - bar * 0.25, bar * 0.4, 4, 10).translate(left + (k + 0.5) * pitch, (low + high) / 2, z));
  leaf.add('Wrought iron', box(metres(0.11), metres(0.2), metres(0.05), right - metres(0.06), (low + high) / 2, z));
  for (const y of [foot + metres(0.15), top(0) - metres(0.12)]) leaf.add('Wrought iron', pintle(0, y));
  return leaf.build('Iron gate leaf');
}

/** Bars go this far into the stone round the way. */
const LET_IN = metres(0.05);

/**
 * An iron grating, spiked along its foot, in the middle of its way: x = 0 across and z = 0 through it. Lowered, it stands
 * on height 0. Raised, only its foot shows, under the arch.
 */
export function portcullis(library: MaterialLibrary, way: ArchedWay, { isRaised = false } = {}): THREE.Group | undefined {
  const fit = fitPortcullis(way);
  if (!fit) return undefined;
  const parts = new Parts(library);
  const { uprights, crossbars, raised } = fit;
  const { bar, spike } = PORTCULLIS;
  const [point, pitch, half] = [isRaised ? raised : 0, way.width / uprights, way.width / 2];
  const foot = point + spike;
  const deep = metres(0.03);
  const columns = Array.from({ length: uprights }, (_, k) => -half + (k + 0.5) * pitch);
  for (const x of columns) {
    const top = heightIn(way, x + half) + LET_IN;
    if (top <= foot) continue;
    parts.add('Wrought iron', box(bar, top - foot, deep, x, (foot + top) / 2, deep / 2));
    parts.add('Wrought iron', new THREE.ConeGeometry(bar * Math.SQRT1_2, spike, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI).scale(1, 1, deep / bar).translate(x, foot - spike / 2, deep / 2));
  }
  for (let k = 0; k < crossbars; k++) {
    const y = foot + bar / 2 + metres(0.04) + k * pitch;
    if (y + bar / 2 > way.top) break;
    let side = -half - LET_IN;
    while (y > way.springing && heightIn(way, side + half) + LET_IN < y + bar / 2 && side < 0) side += 0.004;
    parts.add('Wrought iron', box(-side * 2, bar * 0.8, deep, 0, y, -deep / 2));
    for (const x of columns) if (heightIn(way, x + half) > y) parts.add('Wrought iron', stud(x, y, deep, metres(0.025)));
  }
  return parts.build('Portcullis');
}

export const DOOR_KINDS = ['Door', 'Double doors', 'Great doors with a wicket', 'Iron gate', 'Double iron gates', 'Portcullis'] as const;
export type DoorKind = (typeof DOOR_KINDS)[number];

/** How a kind of door fills a way: how many leaves, and what each is like. A portcullis has none. */
export const leavesOf = (kind: DoorKind, way: ArchedWay): { leaves: 1 | 2; isGrand: boolean; isIron: boolean; hasWicket: boolean } => ({
  leaves: kind === 'Door' || kind === 'Iron gate' ? 1 : kind === 'Great doors with a wicket' ? (way.width > DOOR.widestSingle ? 2 : 1) : 2,
  isGrand: kind === 'Great doors with a wicket' || kind === 'Double doors',
  isIron: kind === 'Iron gate' || kind === 'Double iron gates',
  hasWicket: kind === 'Great doors with a wicket',
});

/**
 * A whole door, gate or portcullis in its way through a wall whose face is at z = 0 and whose other face is at
 * z = -`deep`. Open, its leaves stand in the room in front, their fronts to the way. Closed, their fronts face the room.
 */
export function doorIn(library: MaterialLibrary, space: Wall, { kind = 'Door', isOpen = false, deep = metres(0.4), lean = 0.35 }: { kind?: DoorKind; isOpen?: boolean; deep?: number; lean?: number } = {}): THREE.Group | undefined {
  const way = archedWay(space);
  const whole = new THREE.Group();
  whole.name = kind;
  if (kind === 'Portcullis') {
    const grating = portcullis(library, way, { isRaised: isOpen });
    if (!grating) return undefined;
    grating.position.z = -deep / 2;
    return whole.add(grating);
  }
  const { leaves, isGrand, isIron, hasWicket } = leavesOf(kind, way);
  // Without room for its wicket, it is only a big door.
  if (hasWicket && !fitWicket(way, fitLeaves(way, leaves) ?? { leaves, width: 0, planks: 0 })) return undefined;
  for (const hand of leaves === 2 ? (['left', 'right'] as const) : (['left'] as const)) {
    const options = { leaves, hand, isGrand, hasWicket: hasWicket && (leaves === 1 || hand === 'right') };
    const leaf = isIron ? ironGateLeaf(library, way, options) : doorLeaf(library, way, options);
    if (!leaf) return undefined;
    // From behind, as it is seen when it opens towards you, a left leaf is on the right.
    const side = (hand === 'left') === isOpen ? 1 : -1;
    if (isOpen) {
      const { hinge, run } = openLeaf(metres(0.06), lean);
      leaf.position.set(side * (way.width / 2 + hinge.away), 0, hinge.into);
      const forward = hand === 'left' ? 1 : -1;
      // The turn that takes the leaf's own +x or -x to the way it runs.
      leaf.rotation.y = Math.atan2(-run.into * forward, side * run.away * forward);
    } else leaf.position.set(side * (way.width / 2 - DOOR.gap), 0, -deep / 2);
    whole.add(leaf);
  }
  return whole;
}
