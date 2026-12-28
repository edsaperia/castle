// The long shot (#276): a great crossbow with a spyglass, smuggled into a castle as five innocent things and put together
// on a roof. Each thing is one shape with its colours in its corners, as the other carried things are (`playThings.ts`),
// so that each is drawn at once; and the crossbow is made of those very shapes, moved, so that it reads at a glance as
// a pair of skis, a lute, a bottle of wine, a coil of washing line and an umbrella.
//
// | Looks like      | Carried by  | Is                                              |
// |-----------------|-------------|-------------------------------------------------|
// | a pair of skis  | Dog         | the bow: across the front, their tips curled out |
// | a lute          | Fox         | the stock: its belly at the front, its pegs the winder at the back |
// | a bottle of wine| Mouse       | the spyglass, strapped along the neck            |
// | a washing line  | Bat         | the string, pegs and all                         |
// | an umbrella     | whoever is left | the bolt, furled, its ferrule the point      |
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';

/** The lodge's skis are painted red with two cream bands (art/tavern/taverns/lodge.py), and these are those. */
const SKI_RED = 0xb43a2a;
const CREAM = 0xeee2c4;
const LEATHER = 0x7a4a2a;
const POLE = 0xa86a34;
const LUTE_RIB = [0xa8682e, 0x7e4a20] as const;
const SOUNDBOARD = 0xdcc08a;
const ROSE = 0x3a2614;
const NECK = 0x3e2a1a;
const GUT = 0xf2e8d0;
const BOTTLE = 0x1d4a2c;
const LABEL = 0xe8dcb8;
const WAX = 0x8a1a1a;
const LINE = 0xd2c098;
const PEG = 0x9a7040;
const CANOPY = 0x2a2232;
const HANDLE = 0x6b4a2c;
const IRON = 0x3b3b3e;
const BRASS = 0xc9a24a;

/** One part, in one colour. Only positions, normals and colours are kept. */
function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  if (!loose.getAttribute('normal')) loose.computeVertexNormals();
  const { r, g, b } = new THREE.Color(colour);
  const count = loose.getAttribute('position').count;
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}

function joined(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries([...parts])!;
  for (const part of parts) part.dispose();
  return geometry;
}

/** A box between two points, `width` across and `thick` up, lying flat. Sizes in metres. */
function slat(from: THREE.Vector3, to: THREE.Vector3, width: number, thick: number, colour: number): THREE.BufferGeometry {
  const along = to.clone().sub(from);
  const box = new THREE.BoxGeometry(metres(width), metres(thick), along.length());
  box.lookAt(along);
  return tinted(box.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), colour);
}

/** A round rod between two points, in metres. */
function rod(from: THREE.Vector3, to: THREE.Vector3, radius: number, colour: number, sides = 6): THREE.BufferGeometry {
  const along = to.clone().sub(from);
  const cylinder = new THREE.CylinderGeometry(metres(radius), metres(radius), along.length(), sides).rotateX(Math.PI / 2);
  cylinder.lookAt(along);
  return tinted(cylinder.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), colour);
}

/** A shape turned on a lathe round y, from a profile of [radius, height] in metres. */
const lathe = (profile: readonly (readonly [number, number])[], colour: number, sides = 14) =>
  tinted(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(metres(r), metres(h))), sides), colour);

const at = (x: number, y: number, z: number) => new THREE.Vector3(metres(x), metres(y), metres(z));

// --- The skis: the bow ---

/** One ski, lying on its back along -z, its tip at z = -0.85 m curling up, its tail at +0.85 m. Its middle is at the origin. */
function oneSki(): THREE.BufferGeometry {
  const points = [at(0, 0, 0.85), at(0, 0, -0.62), at(0, 0.012, -0.72), at(0, 0.04, -0.8), at(0, 0.085, -0.86), at(0, 0.12, -0.88)];
  const parts = points.slice(1).map((to, k) => slat(points[k], to, 0.085 - k * 0.008, 0.016, SKI_RED));
  // Two cream bands, and the leather strap for a boot.
  for (const z of [0.36, 0.42]) parts.push(slat(at(0, 0.009, z - 0.012), at(0, 0.009, z + 0.012), 0.087, 0.004, CREAM));
  parts.push(slat(at(0, 0.03, 0.05), at(0, 0.03, -0.05), 0.095, 0.02, LEATHER));
  return joined(parts);
}

/** The pair of skis as they lean on the lodge's wall: side by side, upright, tips at the top and a little apart. */
export function skisShape(): THREE.BufferGeometry {
  const parts = [-1, 1].map((side) => oneSki().rotateX(Math.PI / 2 - 0.12).rotateZ(side * 0.04).translate(metres(side * 0.06), metres(0.85), 0));
  // Their poles beside them, with leather rings.
  for (const side of [-1, 1]) {
    parts.push(rod(at(side * 0.16, 0, 0.02), at(side * 0.18, 1.3, -0.12), 0.011, POLE));
    parts.push(tinted(new THREE.TorusGeometry(metres(0.05), metres(0.005), 4, 12).rotateX(Math.PI / 2).translate(metres(side * 0.162), metres(0.1), metres(0.01)), LEATHER));
  }
  return joined(parts);
}

/** The pair of skis lying flat side by side along x, as they are carried, their tips at +x. Their middle is at the origin. */
export const skisSideBySide = (): THREE.BufferGeometry => joined([-1, 1].map((side) => oneSki().rotateY(-Math.PI / 2).translate(0, 0, metres(side * 0.05))));

// --- The lute: the stock ---

/** A lute lying on its back, its belly towards +y, its neck along +z and its pegbox bent back at the end. Its belly's middle is at the origin. */
function luteParts(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  // The bowl: ribs of two woods, a half egg below the belly.
  const ribs = 9;
  for (let k = 0; k < ribs; k++) {
    const half = new THREE.SphereGeometry(1, 4, 10, (k * Math.PI) / ribs, Math.PI / ribs, 0, Math.PI);
    parts.push(tinted(half.rotateX(Math.PI / 2).scale(metres(0.17), metres(0.12), metres(0.25)), LUTE_RIB[k % 2]));
  }
  // The belly, with its carved rose and the bridge.
  parts.push(tinted(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(metres(0.168), 1, metres(0.248)).translate(0, metres(0.001), 0), SOUNDBOARD));
  parts.push(tinted(new THREE.CircleGeometry(metres(0.045), 16).rotateX(-Math.PI / 2).translate(0, metres(0.002), metres(0.06)), ROSE));
  parts.push(slat(at(-0.07, 0.006, -0.13), at(0.07, 0.006, -0.13), 0.02, 0.01, NECK));
  // The neck, the fingerboard, and the pegbox bent back with its pegs.
  parts.push(slat(at(0, 0.0, 0.22), at(0, 0.0, 0.56), 0.055, 0.035, NECK));
  parts.push(slat(at(0, 0.0, 0.56), at(0, -0.07, 0.7), 0.05, 0.03, NECK));
  for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
    const z = 0.585 + k * 0.024;
    const y = -0.015 - (z - 0.56) * 0.5;
    parts.push(rod(at(side * 0.025, y, z), at(side * 0.065, y, z), 0.006, NECK, 5));
  }
  // Six courses of gut from the bridge to the pegbox.
  for (let k = 0; k < 6; k++) parts.push(rod(at(-0.025 + k * 0.01, 0.012, -0.13), at(-0.012 + k * 0.005, 0.022, 0.56), 0.0012, GUT, 3));
  return parts;
}

/** The lute lying on its back, belly up, its neck along +z: as it lies to be put together. */
export const luteOnItsBack = (): THREE.BufferGeometry => joined(luteParts());

/** The lute as it stands propped in a corner of the tavern: upright on the end of its bowl, its neck up, its belly forward. */
export const luteShape = (): THREE.BufferGeometry => joined(luteParts()).rotateX(Math.PI / 2).rotateZ(Math.PI).rotateX(-0.18).translate(0, metres(0.26), metres(0.1));

// --- The bottle: the spyglass ---

/** A bottle of wine standing upright, its foot at the origin: dark green glass, a cream label, red wax over the cork. */
export function bottleShape(): THREE.BufferGeometry {
  return joined([
    lathe([[0, 0], [0.038, 0], [0.041, 0.01], [0.041, 0.2], [0.03, 0.24], [0.016, 0.27], [0.014, 0.31], [0, 0.31]], BOTTLE),
    lathe([[0.0425, 0.07], [0.0425, 0.16]], LABEL),
    lathe([[0, 0.3], [0.0165, 0.3], [0.0165, 0.335], [0, 0.335]], WAX),
  ]);
}

// --- The washing line: the string ---

/** A coil of washing line lying flat, its middle at the origin, with three wooden pegs still clipped on to it. */
export function lineShape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    parts.push(tinted(new THREE.TorusGeometry(metres(0.15 + k * 0.006), metres(0.006), 4, 28).rotateX(Math.PI / 2).translate(metres(k * 0.004), metres(0.006 + k * 0.009), 0), LINE));
  }
  for (const turn of [0.4, 2.3, 4.1]) parts.push(peg().rotateY(turn).translate(Math.cos(turn) * metres(0.165), metres(0.03), -Math.sin(turn) * metres(0.165)));
  return joined(parts);
}

/** A clothes peg standing on its jaws, at the origin. */
function peg(): THREE.BufferGeometry {
  return joined([-1, 1].map((side) => slat(at(side * 0.004, -0.02, 0), at(side * 0.006, 0.06, 0), 0.008, 0.012, PEG)));
}

// --- The umbrella: the bolt ---

/** A furled umbrella, along y from its ferrule at the origin to its crook, about 0.95 m. */
function umbrellaUp(): THREE.BufferGeometry {
  return joined([
    lathe([[0, 0], [0.006, 0.0], [0.006, 0.05], [0, 0.05]], IRON, 8),
    // The canopy, furled tight about the shaft and tied with a strap.
    lathe([[0.004, 0.05], [0.03, 0.18], [0.042, 0.52], [0.03, 0.68], [0.008, 0.7]], CANOPY, 10),
    lathe([[0.043, 0.36], [0.043, 0.39]], BRASS, 10),
    rod(at(0, 0.7, 0), at(0, 0.86, 0), 0.009, HANDLE),
    tinted(new THREE.TorusGeometry(metres(0.045), metres(0.011), 6, 12, Math.PI).translate(metres(0.045), metres(0.86), 0), HANDLE),
  ]);
}

/** How the open umbrella is made: its ribs, how long they are, where they meet the shaft, and their angle to it, furled and open. */
const OPEN = { ribs: 8, long: 0.55, top: 0.05, furled: 0.06, wide: 1.22 } as const;

/**
 * The umbrella opening, in the same place as the furled one: along y from its ferrule at the origin to its crook.
 * `open` goes from 0, furled about the shaft, to 1, wide, the canopy a dome round the ferrule with eight ribs and a
 * gore between each two, sagging a little, with the stretchers under it. At Bearbridge it opens on the far bank, and
 * that is what holds the rope. The canopy is drawn on both sides.
 */
export function umbrellaOpen(open = 1): THREE.BufferGeometry {
  const angle = OPEN.furled + (OPEN.wide - OPEN.furled) * Math.max(0, Math.min(1, open));
  const ribAt = (k: number, along: number) => at(Math.cos((k * 2 * Math.PI) / OPEN.ribs) * Math.sin(angle) * along, OPEN.top + Math.cos(angle) * along, Math.sin((k * 2 * Math.PI) / OPEN.ribs) * Math.sin(angle) * along);
  const top = at(0, OPEN.top, 0);
  const points: number[] = [];
  for (let k = 0; k < OPEN.ribs; k++) {
    const [a, b] = [ribAt(k, OPEN.long), ribAt(k + 1, OPEN.long)];
    // The gore sags between its ribs: its middle is drawn in towards the shaft.
    const sag = a.clone().add(b).multiplyScalar(0.5).lerp(top, 0.1);
    for (const [p, q, r] of [[top, a, sag], [top, sag, b], [a, b, sag]]) points.push(...p.toArray(), ...q.toArray(), ...r.toArray(), ...p.toArray(), ...r.toArray(), ...q.toArray());
  }
  const canopy = new THREE.BufferGeometry();
  canopy.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  canopy.computeVertexNormals();
  const runner = at(0, OPEN.top + 0.26 * (1 - Math.max(0, Math.min(1, open))) + 0.12, 0);
  const parts = [
    lathe([[0, 0], [0.006, 0.0], [0.006, 0.05], [0, 0.05]], IRON, 8),
    tinted(canopy, CANOPY),
    rod(at(0, 0.05, 0), at(0, 0.86, 0), 0.006, IRON),
    rod(at(0, 0.7, 0), at(0, 0.86, 0), 0.009, HANDLE),
    tinted(new THREE.TorusGeometry(metres(0.045), metres(0.011), 6, 12, Math.PI).translate(metres(0.045), metres(0.86), 0), HANDLE),
  ];
  for (let k = 0; k < OPEN.ribs; k++) {
    parts.push(rod(top, ribAt(k, OPEN.long), 0.003, IRON, 3));
    parts.push(rod(runner, ribAt(k, OPEN.long * 0.45), 0.0025, IRON, 3));
  }
  return joined(parts);
}

/** The umbrella as the bolt, furled along the lute's neck: its crook at the nut, its ferrule out past the bow. */
export const umbrellaInStock = (drawn = 1): THREE.BufferGeometry => umbrellaUp().rotateX(Math.PI / 2).translate(0, metres(0.075), nutAt(drawn).z - metres(0.86));

/** The umbrella as it leans by the door, ferrule down. */
export const umbrellaShape = (): THREE.BufferGeometry => umbrellaUp().rotateZ(0.08);

// --- Put together ---

/** Where the string is drawn back to on the neck, and how far apart the ski tips are, in metres. */
const NUT = 0.3;
/** Where the string is drawn back to, from the bow at 0 to the nut at 1. */
const nutAt = (drawn: number) => at(0, 0.06, -0.24 + (NUT + 0.24) * drawn);

/** How far the skis bend, in radians at each tail, with the string wound all the way back. */
const BEND = 0.22;
/** How far out from the lute's middle each ski's middle lies in the bow, in metres. */
const REACH = 0.55;

/** One ski by itself, as `oneSki` makes it: on its back along -z, tip at -z, its middle at the origin. */
export const oneSkiShape = (): THREE.BufferGeometry => oneSki();

/**
 * Where one ski lies in the bow, `side` -1 for the left and 1 for the right: flat across the front of the belly, its
 * tip out and curling forward, its tail in its strap. `bend` turns it back about its tail, as the string draws it.
 */
export const skiPlace = (side: number, bend = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeTranslation(metres(side * REACH * Math.cos(bend)), metres(0.05 + (side + 1) * 0.009), metres(-0.24 + REACH * Math.sin(bend)))
    .multiply(new THREE.Matrix4().makeRotationY(side * bend - (side * Math.PI) / 2));

/** Where the string is tied on one ski, just short of the tip where it begins to curl. */
export const skiTip = (side: number, bend = 0): THREE.Vector3 => at(0, 0.03, -0.78).applyMatrix4(skiPlace(side, bend));

/** How far the string is drawn back for a wind from 0 to 1, as `longShotShape` draws it. */
export const bendOf = (drawn: number): number => BEND * drawn;
export const nutOf = (drawn: number): THREE.Vector3 => nutAt(drawn);

/** The bottle as the spyglass, on its side in its cradle beside the neck, foot forward and neck to the eye. */
export const bottleInCradle = (): THREE.BufferGeometry => bottleShape().rotateX(Math.PI / 2).translate(metres(0.075), metres(0.08), metres(0.12));

/**
 * What the lute is given to take the pieces, so that what each fits is seen on it: two leather straps across the front
 * of the belly, buckled open, one for each ski's tail; a hook of iron at the end of the pegbox for the line; and a
 * wooden cradle on the neck, two forks, for the bottle.
 */
export function luteFittings(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // Each strap across the belly's front, its loose end lying out to its own side, and a brass buckle at its root.
    parts.push(slat(at(side * 0.02, 0.012, -0.24), at(side * 0.15, 0.012, -0.24), 0.05, 0.008, LEATHER));
    parts.push(slat(at(side * 0.15, 0.006, -0.24), at(side * 0.26, 0.004, -0.22), 0.045, 0.006, LEATHER));
    parts.push(tinted(new THREE.TorusGeometry(metres(0.022), metres(0.004), 4, 10).rotateX(Math.PI / 2).scale(0.8, 1, 1.2).translate(metres(side * 0.03), metres(0.02), metres(-0.24)), BRASS));
  }
  // The hook at the pegbox's end.
  parts.push(rod(at(0, -0.07, 0.7), at(0, -0.03, 0.75), 0.005, IRON, 4));
  parts.push(tinted(new THREE.TorusGeometry(metres(0.025), metres(0.005), 4, 10, Math.PI * 1.3).rotateY(Math.PI / 2).translate(0, metres(-0.005), metres(0.75)), IRON));
  // The cradle: two forks standing on the neck's side, for the bottle to lie in.
  for (const z of [0.18, 0.38]) for (const x of [0.03, 0.12]) parts.push(rod(at(x, 0.0, z), at(x + (x < 0.07 ? -0.008 : 0.008), 0.09, z), 0.006, NECK, 4));
  return joined(parts);
}

/**
 * The great crossbow, put together from those five shapes, pointing along -z with the middle of the lute's belly at the
 * origin. The skis lie across the front, bound to the lute's belly with its own strap; the washing line is strung from
 * tip to tip and drawn back to the nut, two of its pegs still on it; the umbrella lies furled along the neck, its ferrule
 * past the bow; the bottle is strapped beside the neck as the spyglass; the lute's pegs at the back are the winder; and
 * the two ski poles are its two front legs, its back end resting on Fox's shoulder. `drawn` is how far the string is wound back, from 0 to 1.
 */
export function longShotShape(drawn = 1, stage: number = LONG_SHOT_STAGES.length): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const has = (piece: (typeof LONG_SHOT_STAGES)[number]) => LONG_SHOT_STAGES.indexOf(piece) < stage;
  // The stock: the lute with its neck towards the shooter (+z), so that its pegbox is at the back to be wound.
  parts.push(...luteParts(), luteFittings());
  // The bow: the two skis, flat, end to end across the front of the belly, their tips out and curling forward.
  // Their tails overlap across the belly, where they are bound; drawn, the tips sweep back.
  const bend = has('line') ? BEND * drawn : 0;
  if (!has('skis')) return joined(parts);
  for (const side of [-1, 1]) parts.push(oneSki().applyMatrix4(skiPlace(side, bend)));
  // Two legs in front, the two ski poles splayed under the belly down to the roof; behind, it rests on Fox's shoulder
  // (or, while it is put together, on the parapet), so that it stands only when Fox is at it.
  for (const side of [-1, 1]) parts.push(rod(at(side * 0.05, -0.08, -0.12), at(side * 0.4, -0.75, -0.45), 0.011, POLE));
  // The string: from each ski's tip back to the nut on the neck, with a peg still clipped on near each tip. Before it is
  // strung, the skis lie straight.
  const nut = nutAt(drawn);
  if (!has('line')) return joined(parts);
  for (const side of [-1, 1]) {
    // The string is tied just short of the tip, where the ski begins to curl.
    const tip = skiTip(side, bend);
    parts.push(rod(tip, nut, 0.0045, LINE, 4));
    parts.push(peg().rotateZ(Math.PI).translate(tip.x + (nut.x - tip.x) * 0.12, tip.y + metres(0.02) + (nut.y - tip.y) * 0.12, tip.z + (nut.z - tip.z) * 0.12));
  }
  if (!has('bottle')) return joined(parts);
  // The spyglass: the bottle on its side beside the neck, its foot forward and its neck to the eye, in two straps.
  parts.push(bottleInCradle());
  if (!has('umbrella')) return joined(parts);
  // The bolt: the umbrella furled along the neck, its crook at the nut and its ferrule out past the bow.
  parts.push(umbrellaInStock(drawn));
  return joined(parts);
}

/**
 * The order the pieces go on to the lute (#276, the coordinator): Mouse puts on the skis (with their poles as legs), the
 * line and the bottle, and Fox puts in the umbrella last.
 */
export const LONG_SHOT_STAGES = ['skis', 'line', 'bottle', 'umbrella'] as const;

/** The five things by their names in the plan, each in its own shape. */
export const LONG_SHOT_PIECES = [
  { name: 'skis', shape: skisShape, is: 'the bow', carriedBy: 'our dog' },
  { name: 'lute', shape: luteShape, is: 'the stock', carriedBy: 'old fox' },
  { name: 'bottle of wine', shape: bottleShape, is: 'the spyglass', carriedBy: 'our mouse' },
  { name: 'washing line', shape: lineShape, is: 'the string', carriedBy: 'our bat' },
  { name: 'umbrella', shape: umbrellaShape, is: 'the bolt', carriedBy: 'whoever is left' },
] as const;
