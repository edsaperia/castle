// Shields, weapons, racks of weapons and suits of armour (docs/ARMS.md). What hangs on a wall has its back at z = 0 and
// its foot at height 0; a rack stands so too. Every part shows a piece of one sheet, so that each is drawn at once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ARMOUR, AXE_HEAD, curvedEdge, displayBounds, fitDisplay, fitWeaponRack, GUARD, HALBERD_HEAD, MACE_HEAD, SHAFT, SHIELDS, shieldScale, SPEAR_HEAD, WEAPON_LENGTHS, WEAPON_RACK, weaponsOf,
  type Display, type ShieldForm, type Weapon,
} from '../armsFitting';
import type { Wall } from '../fitting';
import { armsSheet, shieldBox, stuffBox, type ArmsStuff, type Swatch } from '../materials/arms';
import type { PictureBox } from '../materials/flags';
import { surfaceMaterial, type MaterialLibrary, type MaterialName } from '../materials/library';
import { metres } from '../scale';
import { slab } from './arches';
import type { Contact } from './contactShadow';
import { box } from './parts';
import { shared } from './shared';

export interface ArmsOptions {
  /** Whose arms are on it: 0 is the castle's own house, and 1 and 2 its guests'. */
  house?: number;
  /** The castle whose houses they are. Without one, the library's seed. */
  seed?: number;
}

/** Of the parts of a piece, those with this name are fine work, to be seen from close by. */
export const FINE_WORK = 'Fine work';

/** The sheet that all of a castle's arms show. */
export function armsMaterial(library: MaterialLibrary, seed: number): THREE.MeshStandardMaterial {
  return shared(library, `arms ${seed}`, () => {
    const swatch = (name: MaterialName): Swatch => {
      const { data, width, height } = library.get(name).map!.image as { data: Uint8Array; width: number; height: number };
      return { pixels: data, width, height };
    };
    const material = surfaceMaterial(armsSheet(seed, { iron: swatch('Wrought iron'), timber: swatch('Rough timber'), gilding: swatch('Gilding') }));
    material.name = `Arms ${seed}`;
    return material;
  });
}

/** Lays a part of the sheet over a shape, seen from the front: its picture runs up the longest way of the shape. */
function cover(source: THREE.BufferGeometry, [left, bottom, width, height]: PictureBox): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const size = max.clone().sub(min);
  const [across, up] = size.x > size.y ? ['y', 'x'] as const : ['x', 'y'] as const;
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    uv[i * 2] = left + ((p[across] - min[across]) / Math.max(size[across], 1e-6)) * width;
    uv[i * 2 + 1] = bottom + ((p[up] - min[up]) / Math.max(size[up], 1e-6)) * height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** The pieces of one thing: what is always drawn, and its fine work. */
class Work {
  private readonly plain: THREE.BufferGeometry[] = [];
  private readonly fine: THREE.BufferGeometry[] = [];

  add(stuff: ArmsStuff | PictureBox, geometry: THREE.BufferGeometry, isFine = false): this {
    const covered = cover(geometry, typeof stuff === 'string' ? stuffBox(stuff) : stuff);
    for (const name of Object.keys(covered.attributes)) if (!['position', 'normal', 'uv'].includes(name)) covered.deleteAttribute(name);
    (isFine ? this.fine : this.plain).push(covered);
    return this;
  }

  /** Puts all of another's pieces somewhere in this. */
  take(other: Work, move: THREE.Matrix4): this {
    for (const [own, its] of [[this.plain, other.plain], [this.fine, other.fine]]) own.push(...its.map((geometry) => geometry.applyMatrix4(move)));
    return this;
  }

  build(name: string, material: THREE.Material): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [part, geometries] of [[name, this.plain], [FINE_WORK, this.fine]] as const) {
      if (!geometries.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries([...geometries]), material);
      mesh.name = part;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
    return group;
  }
}

/** A shape with flat faces, each catching its own light. */
function faceted(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  loose.computeVertexNormals();
  return loose;
}
/** An upright shaft or bar of a few sides. */
const rod = (radius: number, from: number, to: number, { top = radius, sides = 6, flat = 1, x = 0, z = 0 } = {}) =>
  new THREE.CylinderGeometry(top, radius, to - from, sides, 1, true).scale(1, 1, flat).translate(x, (from + to) / 2, z);
const ball = (radius: number, x: number, y: number, z: number, sides = 8) => new THREE.SphereGeometry(radius, sides, Math.max(4, Math.round(sides * 0.6))).translate(x, y, z);
/** A thin plate cut to an outline, seen from the front, its middle at z = 0. */
const plate = (points: readonly (readonly [number, number])[], thick: number) => slab(points.map(([x, y]) => new THREE.Vector2(x, y)), thick).translate(0, 0, -thick / 2);

/** A blade or point of diamond section, narrowing to its tip. */
function blade(half: number, thick: number, from: number, to: number, tip: number): THREE.BufferGeometry {
  const body = rod(half, from, tip, { top: half * 0.72, sides: 4, flat: thick / half });
  const point = new THREE.ConeGeometry(half * 0.72, to - tip, 4, 1, true).scale(1, 1, thick / half).translate(0, (tip + to) / 2, 0);
  return faceted(mergeGeometries([body, point])!);
}

/** A weapon standing upright, the middle of its length at 0 and its edge to +x. */
function weaponWork(weapon: Weapon): Work {
  const work = new Work();
  const [top, foot] = [WEAPON_LENGTHS[weapon] / 2, -WEAPON_LENGTHS[weapon] / 2];
  const shaft = (to: number, radius = SHAFT) => work.add('timber', rod(radius, foot, to));
  if (weapon === 'Sword') {
    const guard = foot + GUARD.up;
    work.add('steel', blade(metres(0.028), metres(0.007), guard, top, top - metres(0.14)));
    work.add('leather', rod(metres(0.014), foot + metres(0.05), guard));
    work.add('iron', box(GUARD.width, metres(0.022), metres(0.026), 0, guard));
    work.add('gilding', ball(metres(0.028), 0, foot + metres(0.028), 0));
    for (const side of [-1, 1]) work.add('gilding', ball(metres(0.017), side * (GUARD.width / 2 - metres(0.017)), guard, 0, 6), true);
    for (let k = 0; k < 4; k++) work.add('gilding', rod(metres(0.0165), foot + metres(0.075 + k * 0.04), foot + metres(0.083 + k * 0.04)), true);
    return work;
  }
  if (weapon === 'Mace') {
    shaft(top - MACE_HEAD.top);
    // Eight flanges, as four plates crossing on the shaft.
    const [low, high, half] = [top - MACE_HEAD.foot, top - MACE_HEAD.top, MACE_HEAD.out];
    const middle = (low + high) / 2;
    for (let k = 0; k < 4; k++) work.add('steel', plate([[-half * 0.35, low], [half * 0.35, low], [half, middle], [half * 0.35, high], [-half * 0.35, high], [-half, middle]], metres(0.012)).rotateY((k * Math.PI) / 4));
    work.add('gilding', new THREE.ConeGeometry(metres(0.024), MACE_HEAD.top + metres(0.01), 6, 1, true).translate(0, top - MACE_HEAD.top / 2 - metres(0.005), 0));
    work.add('leather', rod(metres(0.02), foot + metres(0.03), foot + metres(0.24)));
    work.add('iron', rod(metres(0.024), foot + metres(0.24), foot + metres(0.26)), true);
    return work;
  }
  if (weapon === 'Axe') {
    const { back } = AXE_HEAD;
    shaft(top);
    work.add('steel', plate([[-SHAFT, top - metres(0.2)], [SHAFT, top - metres(0.2)], [metres(0.08), top - metres(0.215)], ...curvedEdge(AXE_HEAD, top), [metres(0.08), top - metres(0.09)], [SHAFT, top - metres(0.1)], [-SHAFT, top - metres(0.1)]], metres(0.012)));
    work.add('iron', box(back * 2, metres(0.1), metres(0.042), 0, top - metres(0.15)));
    work.add('leather', rod(metres(0.021), foot + metres(0.04), foot + metres(0.22)));
    for (const y of [0.05, 0.21]) work.add('iron', rod(metres(0.0235), foot + metres(y), foot + metres(y + 0.012)), true);
    return work;
  }
  // The long ones: a spear, and a halberd with its spear head, axe blade and spike.
  const { out, up } = SPEAR_HEAD;
  shaft(top - metres(0.34));
  const [neck, waist] = [top - metres(0.36), top - up];
  work.add('iron', rod(metres(0.022), neck, waist, { top: metres(0.014) }));
  work.add('steel', faceted(mergeGeometries([
    rod(metres(0.012), waist - metres(0.05), waist, { top: weapon === 'Spear' ? out : metres(0.022), sides: 4, flat: 0.3 }),
    new THREE.ConeGeometry(weapon === 'Spear' ? out : metres(0.022), up, 4, 1, true).scale(1, 1, 0.3).translate(0, top - up / 2, 0),
  ])!));
  work.add('iron', rod(metres(0.02), foot, foot + metres(0.07)));
  if (weapon === 'Halberd') {
    const { top: high, foot: low, back, spike } = HALBERD_HEAD;
    work.add('steel', plate([[0, top - low + metres(0.1)], [metres(0.07), top - low + metres(0.08)], ...curvedEdge(HALBERD_HEAD, top), [metres(0.07), top - high - metres(0.06)], [0, top - high - metres(0.07)]], metres(0.01)));
    work.add('steel', plate([[0, top - spike - metres(0.05)], [0, top - spike + metres(0.05)], [-back, top - spike]], metres(0.012)));
    work.add('iron', rod(metres(0.024), top - low + metres(0.06), top - high - metres(0.03)));
  } else {
    // A tassel of red cloth would hide the join; this one has a bound collar.
    work.add('gilding', rod(metres(0.026), neck - metres(0.02), neck + metres(0.01)), true);
  }
  for (const y of [0.42, 0.5]) work.add('gilding', rod(metres(0.0205), foot + metres(y), foot + metres(y + 0.012)), true);
  return work;
}

/** Half a shield's width at a share of its height, 0 at its foot and 1 at its top, as a share of half its greatest width. */
function halfWidth(form: ShieldForm, up: number): number {
  if (form === 'Round shield') return Math.sqrt(Math.max(0, 1 - (up * 2 - 1) ** 2));
  if (form === 'Heater shield') return up >= 0.62 ? 1 : Math.sqrt(1 - (1 - up / 0.62) ** 1.75);
  // A kite: a round head as wide as the shield, and long sides that curve in to its point.
  return up >= 0.75 ? Math.sqrt(Math.max(0, 1 - ((up - 0.75) / 0.25) ** 2)) : Math.sin((up / 0.75) * (Math.PI / 2)) ** 0.85;
}

const SHIELD_THICK = metres(0.02);
/** How far the middle of a shield stands out before its sides. */
const BULGE = metres(0.075);

/** A shield, its middle at 0, 0 and the back of its edge at z = 0. */
function shieldWork(form: ShieldForm, house: number): Work {
  const work = new Work();
  const { width, height } = SHIELDS[form];
  const half = width / 2;
  const isRound = form === 'Round shield';
  const ROWS = 12;
  const COLUMNS = 8;
  // Rows closer together towards the foot and the head of a shape that is round there.
  const rows = Array.from({ length: ROWS + 1 }, (_, k) => (form === 'Heater shield' ? (k / ROWS) ** 1.35 : (1 - Math.cos((k / ROWS) * Math.PI)) / 2));
  const front = (x: number, y: number) => SHIELD_THICK + BULGE * (1 - (x / half) ** 2) * (isRound ? 1 - ((y / half) ** 2) * (1 - Math.min(1, (x / half) ** 2)) : 1);
  const positions: number[] = [];
  const index: number[] = [];
  for (const up of rows) {
    const y = (up - 0.5) * height;
    const reach = halfWidth(form, up) * half;
    for (let c = 0; c <= COLUMNS; c++) {
      const x = ((c / COLUMNS) * 2 - 1) * reach;
      positions.push(x, y, front(x, y));
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      const i = r * (COLUMNS + 1) + c;
      index.push(i, i + 1, i + COLUMNS + 2, i, i + COLUMNS + 2, i + COLUMNS + 1);
    }
  }
  const face = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index);
  face.computeVertexNormals();
  // The heater's picture is the top of the tall one, down to its own height.
  const [left, bottom, wide, high] = shieldBox(isRound ? 'round' : 'tall', house);
  const share = isRound ? 1 : height / width / 2;
  work.add([left, bottom + high * (1 - share), wide, high * share], face);

  // Its edge: up the left side, over the top and down the right, clockwise from the foot.
  const side = rows.map((up) => new THREE.Vector2(halfWidth(form, up) * half, (up - 0.5) * height));
  const across = form === 'Heater shield' ? [0.5, 0, -0.5].map((x) => new THREE.Vector2(-x * half, height / 2)) : [];
  const line = [...side.map(({ x, y }) => new THREE.Vector2(-x, y)), ...across, ...side.slice().reverse()].filter((point, i, all) => i === 0 || point.distanceTo(all[i - 1]) > 1e-4);
  if (line[0].distanceTo(line.at(-1)!) > 1e-4) line.push(line[0].clone());
  const RIM = metres(0.028);
  const rim: number[] = [];
  const corner = (p: THREE.Vector2, isIn: boolean, isBack: boolean) => {
    const reach = Math.max(1e-6, p.length());
    const x = p.x * (isIn ? 1 - RIM / reach : 1);
    const y = p.y * (isIn ? 1 - RIM / reach : 1);
    return [x, y, isBack ? 0 : front(x, y) + metres(0.006)];
  };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [ao, ai, ab, bo, bi, bb] = [corner(a, false, false), corner(a, true, false), corner(a, false, true), corner(b, false, false), corner(b, true, false), corner(b, false, true)];
    rim.push(...ao, ...ai, ...bi, ...ao, ...bi, ...bo, ...ab, ...bo, ...bb, ...ab, ...ao, ...bo);
  }
  const edge = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rim, 3));
  edge.computeVertexNormals();
  work.add('iron', edge);

  if (isRound) {
    const boss = new THREE.SphereGeometry(metres(0.075), 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, SHIELD_THICK + BULGE * 0.93);
    work.add('steel', boss);
    work.add('iron', new THREE.TorusGeometry(metres(0.078), metres(0.009), 4, 12).translate(0, 0, SHIELD_THICK + BULGE * 0.95), true);
  }
  // Rivets round the edge.
  let gone = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const long = a.distanceTo(b);
    for (; gone < long; gone += metres(0.11)) {
      const spot = a.clone().lerp(b, gone / long);
      const reach = spot.length();
      spot.multiplyScalar(1 - (RIM * 0.5) / reach);
      work.add('steel', new THREE.ConeGeometry(metres(0.01), metres(0.008), 5, 1, true).rotateX(Math.PI / 2).translate(spot.x, spot.y, front(spot.x, spot.y) + metres(0.009)), true);
    }
    gone -= long;
  }
  return work;
}

/** How far apart the weapons of a display lie, one before another: they cross out of sight, behind the shield. */
const LAYER = metres(0.012);
/** How far off the wall the middle of the first is: a mace's flanges stand out all round it. */
const offWall = (weapon: Weapon) => (weapon === 'Mace' ? MACE_HEAD.out + metres(0.008) : metres(0.034));

/** A shield, a weapon, weapons crossed behind a shield, or a trophy: as `fitDisplay` says, if the wall has room for it. */
export function wallArms(library: MaterialLibrary, wall: Wall, display: Display, { house = 0, seed = library.seed }: ArmsOptions = {}): THREE.Group | undefined {
  if (!fitDisplay(wall, display)) return undefined;
  const { left, right, foot } = displayBounds(display);
  const work = new Work();
  const placed = weaponsOf(display);
  const [x, y] = [-(left + right) / 2, -foot];
  for (const { weapon, lean, isTurned, layer } of placed) {
    const move = new THREE.Matrix4().makeRotationZ(-lean).multiply(new THREE.Matrix4().makeRotationY(isTurned ? Math.PI : 0));
    work.take(weaponWork(weapon), move.setPosition(x, y, offWall(weapon) + layer * LAYER));
  }
  const material = armsMaterial(library, seed);
  if (display.kind === 'Weapon') {
    // Two iron hooks hold it.
    const out = offWall(display.weapon) + metres(0.03);
    for (const up of [-0.22, 0.2]) work.add('iron', box(metres(0.07), metres(0.018), out, x, y + WEAPON_LENGTHS[display.weapon] * up, out / 2));
    return work.build(display.kind, material);
  }
  const scale = shieldScale(display);
  const behind = placed.length ? offWall(placed[0].weapon) + placed.length * LAYER + metres(0.012) : metres(0.012);
  const group = work.take(shieldWork(display.shield, house), new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(x, y, behind)).build(display.kind, material);
  // Its shadow is less than the whole of it, for its shape is not square.
  const [width, height] = [SHIELDS[display.shield].width * scale, SHIELDS[display.shield].height * scale];
  group.userData.contact = { on: 'wall', width: width * 0.78, height: height * 0.66, middle: [x, y + height * 0.06], spread: metres(placed.length ? 0.16 : 0.1) } satisfies Contact;
  return group;
}

/** Spears and halberds standing in a rack of timber, as many as fit along a wall. */
export function weaponRack(library: MaterialLibrary, wall: Wall, { seed = library.seed }: ArmsOptions = {}): THREE.Group | undefined {
  const fit = fitWeaponRack(wall);
  if (!fit) return undefined;
  const { width, weapons } = fit;
  const { ends, unit, depth, foot } = WEAPON_RACK;
  const work = new Work();
  const post = ends / 2;
  const middle = depth / 2;
  for (const side of [-1, 1]) {
    work.add('timber', box(post, metres(1.36), metres(0.09), side * (width - post) / 2, metres(0.68), middle));
    work.add('timber', box(post, metres(0.1), depth, side * (width - post) / 2, metres(0.05), middle));
  }
  work.add('timber', box(width - post * 2, foot, metres(0.16), 0, foot / 2, middle));
  // A shaft goes between the two rails of each pair.
  for (const y of [0.62, 1.26]) for (const z of [-1, 1]) work.add('timber', box(width - post * 2, metres(0.075), metres(0.022), 0, metres(y), middle + z * metres(0.032)));
  for (let k = 0; k < weapons; k++) {
    const isHalberd = k % 2 === 1;
    // The blades are turned a little, so that each clears the next.
    work.take(weaponWork(isHalberd ? 'Halberd' : 'Spear'), new THREE.Matrix4().makeRotationY(isHalberd ? -Math.PI / 4 : 0).setPosition((k - (weapons - 1) / 2) * unit, foot + WEAPON_LENGTHS.Spear / 2, middle));
  }
  for (const side of [-1, 1]) for (const y of [0.62, 1.26]) work.add('iron', ball(metres(0.013), side * (width - post) / 2, metres(y), middle + metres(0.045), 6), true);
  return work.build('Weapon rack', armsMaterial(library, seed));
}

/** A tube of plate through some rings: a height, half its width and half its depth. */
function plates(rings: readonly (readonly [number, number, number])[], x = 0, z = 0, sides = 10): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (const [y, wide, deep] of rings) {
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      positions.push(x + Math.sin(angle) * metres(wide), metres(y), z + Math.cos(angle) * metres(deep));
    }
  }
  for (let r = 1; r < rings.length; r++) {
    for (let k = 0; k < sides; k++) {
      const i = (r - 1) * (sides + 1) + k;
      index.push(i, i + 1, i + sides + 2, i, i + sides + 2, i + sides + 1);
    }
  }
  const tube = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index);
  tube.computeVertexNormals();
  return tube;
}

/** A suit of plate armour on a low stand, its hands on the pommel of its sword, with its house's arms on its tabard. */
export function suitOfArmour(library: MaterialLibrary, { house = 0, seed = library.seed }: ArmsOptions = {}): THREE.Group {
  const work = new Work();
  const m = metres;
  const { width, depth } = ARMOUR;
  work.add('timber', box(width, m(0.05), depth, 0, m(0.025), depth / 2));
  work.add('timber', box(width - m(0.08), m(0.04), depth - m(0.08), 0, m(0.07), depth / 2));
  const [floor, z] = [0.09, m(0.24)];
  for (const side of [-1, 1]) {
    const x = side * m(0.115);
    // Its foot, shin, knee and thigh.
    work.add('steel', new THREE.SphereGeometry(m(0.06), 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 1.1, 2.1).translate(x * 1.1, m(floor), z + m(0.07)));
    work.add('steel', plates([[floor + 0.02, 0.048, 0.055], [floor + 0.12, 0.05, 0.055], [floor + 0.32, 0.068, 0.075], [floor + 0.43, 0.056, 0.06]], x, z));
    work.add('steel', ball(m(0.066), x, m(floor + 0.46), z + m(0.012)));
    work.add('steel', plates([[floor + 0.47, 0.062, 0.066], [floor + 0.7, 0.088, 0.09], [floor + 0.8, 0.088, 0.09]], x, z));
    // Its shoulder, upper arm, elbow, and forearm to the sword before it.
    work.add('steel', new THREE.SphereGeometry(m(0.105), 9, 6).scale(1, 0.88, 1).translate(side * m(0.245), m(floor + 1.375), z));
    const arm = (from: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number) => {
      const way = to.clone().sub(from);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
      return new THREE.CylinderGeometry(m(thin), m(thick), way.length(), 8, 1, true).applyQuaternion(turn).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    };
    const [shoulder, elbow, hand] = [new THREE.Vector3(side * m(0.27), m(floor + 1.34), z), new THREE.Vector3(side * m(0.3), m(floor + 1.07), z + m(0.03)), new THREE.Vector3(side * m(0.035), m(floor + 0.99), m(0.47))];
    work.add('steel', arm(shoulder, elbow, 0.062, 0.052));
    work.add('steel', ball(m(0.062), elbow.x, elbow.y, elbow.z));
    work.add('steel', arm(elbow, hand, 0.052, 0.044));
    work.add('steel', ball(m(0.05), hand.x, hand.y, hand.z));
    for (const y of [1.33, 1.42]) work.add('gilding', new THREE.TorusGeometry(m(y > 1.4 ? 0.075 : 0.103), m(0.006), 4, 12).rotateX(Math.PI / 2).translate(side * m(0.245), m(floor + y), z), true);
  }
  // Its skirt of plates, waist, breast and neck.
  work.add('steel', plates([[floor + 0.72, 0.215, 0.17], [floor + 0.93, 0.165, 0.125], [floor + 1.0, 0.15, 0.112], [floor + 1.2, 0.2, 0.155], [floor + 1.36, 0.19, 0.125], [floor + 1.45, 0.08, 0.08]], 0, z, 14));
  work.add('iron', plates([[floor + 1.43, 0.08, 0.08], [floor + 1.5, 0.074, 0.074]], 0, z, 8));
  // Its helm: a round skull with a comb, a pointed visor and a dark slit for the eyes.
  const skull = floor + 1.475;
  work.add('steel', plates([[skull, 0.1, 0.105], [skull + 0.1, 0.112, 0.122], [skull + 0.2, 0.1, 0.112], [skull + 0.27, 0.062, 0.074], [skull + 0.3, 0.005, 0.005]], 0, z, 12));
  work.add('steel', faceted(new THREE.ConeGeometry(m(0.1), m(0.1), 8, 1, true).rotateX(Math.PI / 2).scale(0.95, 0.85, 1).translate(0, m(skull + 0.095), z + m(0.145))));
  work.add('iron', box(m(0.17), m(0.016), m(0.03), 0, m(skull + 0.188), z + m(0.104)));
  work.add('gilding', plate([[m(-0.115), m(skull + 0.2)], [m(0.1), m(skull + 0.2)], [m(0.075), m(skull + 0.29)], [m(-0.03), m(skull + 0.345)], [m(-0.1), m(skull + 0.31)]], m(0.012)).rotateY(-Math.PI / 2).translate(0, 0, z));
  // The tabard: a curved cloth from its breast to its thighs, with the whole picture of a tall shield.
  const tabard: number[] = [];
  const index: number[] = [];
  const falls = [[1.36, 0.13, 0.135], [1.2, 0.14, 0.168], [1.0, 0.135, 0.15], [0.9, 0.14, 0.155], [0.62, 0.155, 0.19]] as const;
  for (const [y, half, out] of falls) for (let k = 0; k <= 6; k++) {
    const x = (k / 3 - 1) * half;
    tabard.push(m(x), m(floor + y), z + m(out * Math.sqrt(1 - (x / 0.24) ** 2) + 0.006));
  }
  for (let r = 1; r < falls.length; r++) for (let k = 0; k < 6; k++) {
    const i = r * 7 + k;
    index.push(i, i + 1, i - 6, i, i - 6, i - 7);
  }
  const cloth = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tabard, 3)).setIndex(index);
  cloth.computeVertexNormals();
  work.add(shieldBox('tall', house), cloth);
  work.add('leather', plates([[floor + 0.94, 0.176, 0.166], [floor + 0.98, 0.17, 0.164]], 0, z, 14));
  work.add('gilding', box(m(0.045), m(0.05), m(0.012), 0, m(floor + 0.96), z + m(0.17)), true);
  // Its sword stands on its point. Upside down, so turned about the way it faces.
  work.take(weaponWork('Sword'), new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(0, m(floor) + WEAPON_LENGTHS.Sword / 2, m(0.49)));
  return work.build('Suit of armour', armsMaterial(library, seed));
}
