import * as THREE from 'three';
import { dentilMiddles, fitDentils, SMALL_DENTIL } from '../dentilFitting';
import { FIRE_PIT, fitBrazier, fitFireplace, fitFirePit, fitLongHearth, FIREPLACE, LONG_HEARTH, type Floor, type Wall } from '../fitting';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { slab } from './arches';
import { addLogs, fireLight, flames, type FireSize } from './fire';
import { at, ball, bar, box, Parts, turned } from './parts';
import { tracery } from './tallWindows';
import { foiled } from './windowPlans';

export interface FireOptions {
  /** Whether it burns. Unlit, it has its logs and no lamp. */
  isLit?: boolean;
  /** Burnt down: embers in the ash, and no flame nor lamp. */
  isEmbers?: boolean;
  seed?: number;
}

/** The stone between a mantel's dentils, which little light gets to. */
const SHADED_STONE = new THREE.MeshStandardMaterial({ name: 'Shaded stone', color: 0x7d746a, roughness: 1 });
const SOOT = new THREE.MeshStandardMaterial({ name: 'Soot', color: 0x2a2623, roughness: 1 });

function light(group: THREE.Group, size: FireSize, x: number, y: number, z: number, lamp: THREE.Vector3, seed: number): void {
  const burning = flames(size, seed);
  burning.position.set(x, y, z);
  group.add(burning, fireLight(size, lamp.x, lamp.y, lamp.z));
}

/** A box whose top is smaller than its foot, its back flat against z = 0. */
function hood(low: readonly [number, number], high: readonly [number, number], from: number, to: number): THREE.BufferGeometry {
  const corner = ([width, depth]: readonly [number, number], y: number) => [at(-width / 2, y, 0), at(-width / 2, y, depth), at(width / 2, y, depth), at(width / 2, y, 0)];
  const [foot, top] = [corner(low, from), corner(high, to)];
  const points: THREE.Vector3[] = [];
  for (let k = 0; k < 3; k++) points.push(foot[k], foot[k + 1], top[k + 1], foot[k], top[k + 1], top[k]);
  points.push(top[0], top[1], top[2], top[0], top[2], top[3], foot[0], foot[2], foot[1], foot[0], foot[3], foot[2]);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A stone fireplace in proportion to its wall; nothing if none fits. It stands against the wall, so that the wall needs no
 * hole: its back is at z = 0 and it stands on height 0. Its chimney breast rises to the wall's top.
 */
export function fireplace(library: MaterialLibrary, wall: Wall, { isEmbers = false, isLit = !isEmbers, isDentilled = false, seed = library.seed }: FireOptions & { isDentilled?: boolean } = {}): THREE.Group | undefined {
  const fit = fitFireplace(wall);
  if (!fit) return undefined;
  const { units, width, height, opening } = fit;
  const parts = new Parts(library);
  // Dentils take their height from the frieze, so that the shelf is as high as without them.
  const [side, over] = [FIREPLACE.sides / 2, FIREPLACE.mantel - metres(0.1)];
  const frieze = over - (isDentilled ? SMALL_DENTIL.high : 0);
  const depth = 0.2 + 0.1 * opening.width;
  const lip = metres(0.05);
  // The body stops short of the full width, which is the shelf's.
  const body = width - lip * 2;
  const post = side - lip;

  // The front, with a low arch over the opening, and thick sides behind it.
  const plate = metres(0.12);
  const rise = Math.min(opening.height * 0.22, opening.width * 0.16);
  const arch = Array.from({ length: 13 }, (_, k) => {
    const across = 1 - (k / 12) * 2;
    return new THREE.Vector2((across * opening.width) / 2, opening.height - rise + rise * Math.sqrt(1 - across * across * 0.96));
  });
  const [half, top] = [body / 2, opening.height + over * 0.1];
  const edge = [[-half, 0], [-opening.width / 2, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  parts.add('Carved stone', slab([...edge, ...arch.reverse(), new THREE.Vector2(opening.width / 2, 0), new THREE.Vector2(half, 0), new THREE.Vector2(half, top), new THREE.Vector2(-half, top)], plate).translate(0, 0, depth - plate));
  for (const way of [-1, 1]) {
    parts.add('Carved stone', box(post, top, depth - plate, way * (half - post / 2), top / 2, (depth - plate) / 2));
    // The fireback's sides lean in, blackened.
    const cheek = new THREE.PlaneGeometry(1, opening.height + metres(0.04));
    const [near, far] = [at(way * (opening.width / 2 - 0.001), 0, depth - plate), at(way * opening.width * 0.4, 0, metres(0.05))];
    const long = near.distanceTo(far);
    cheek.scale(long, 1, 1).rotateY(Math.atan2(near.z - far.z, far.x - near.x)).translate((near.x + far.x) / 2, opening.height / 2 + metres(0.02), (near.z + far.z) / 2);
    parts.addWith(SOOT, cheek);
  }
  parts.addWith(SOOT, box(opening.width, opening.height + metres(0.04), metres(0.03), 0, opening.height / 2 + metres(0.02), metres(0.035)));
  parts.addWith(SOOT, box(opening.width, metres(0.03), depth - plate, 0, opening.height + metres(0.025), (depth - plate) / 2));

  // The frieze: a quatrefoil for each unit, cut through a slab in front of a plain one.
  const low = top;
  parts.add('Carved stone', box(body, frieze, depth - metres(0.05), 0, low + frieze / 2, (depth - metres(0.05)) / 2));
  const [wide, foil] = [units * FIREPLACE.unit, frieze * 0.36];
  const face = [[-wide / 2, low], [wide / 2, low], [wide / 2, low + frieze], [-wide / 2, low + frieze]].map(([x, y]) => new THREE.Vector2(x, y));
  const foils = Array.from({ length: units }, (_, k) => foiled((k + 0.5 - units / 2) * FIREPLACE.unit, low + frieze / 2, foil, 4, 0, 24));
  parts.add('Carved stone', tracery(face, foils, depth - metres(0.05), depth, metres(0.012)));
  for (let k = 0; k < units; k++) parts.add('Carved stone', ball(foil * 0.26, (k + 0.5 - units / 2) * FIREPLACE.unit, low + frieze / 2, depth - metres(0.04)));
  // A block at each end of it, over a column standing against each side.
  const r = post * 0.26;
  const tall = top - metres(0.02);
  for (const way of [-1, 1]) {
    const x = way * (half - post / 2);
    parts.add('Carved stone', box(post, frieze, metres(0.05), x, low + frieze / 2, depth - metres(0.025)));
    parts.add('Carved stone', turned(([
      [0, 0], [1.75, 0], [1.75, 0.06], [1.3, 0.09], [1.5, 0.115], [1, 0.14], [1, 0.82], [1.25, 0.835], [1, 0.85], [1.2, 0.9], [1.7, 0.96], [1.7, 1], [0, 1],
    ] as const).map(([radius, h]) => [radius * r, h * tall] as const), x, 0, depth + r * 0.4, 14));
  }
  if (isDentilled) {
    const row = fitDentils(body, SMALL_DENTIL)!;
    const middle = low + frieze + SMALL_DENTIL.high / 2;
    parts.addWith(SHADED_STONE, box(body, SMALL_DENTIL.high, depth, 0, middle, depth / 2));
    for (const x of dentilMiddles(row)) parts.add('Carved stone', box(row.wide, SMALL_DENTIL.high, SMALL_DENTIL.proud, x - body / 2, middle, depth + SMALL_DENTIL.proud / 2));
  }
  // The shelf, in three steps, each further out.
  const shelf = low + frieze + (isDentilled ? SMALL_DENTIL.high : 0);
  [[0.45, 0.028], [0.75, 0.028], [1, 0.044]].reduce((y, [out, thick]) => {
    const [across, deep] = [body + lip * 2 * out, depth + (r * 1.6 + lip) * out];
    parts.add('Carved stone', box(across, metres(thick), deep, 0, y + metres(thick) / 2, deep / 2));
    return y + metres(thick);
  }, shelf);
  const breast = shelf + metres(0.1);
  // The chimney breast narrows above the shelf and then goes straight up.
  if (height - breast > 0.02) {
    const slope = Math.min(breast + 0.55 * width, height);
    const shrink = (slope - breast) / (0.55 * width);
    const [foot, neck] = [[body * 0.94, depth * 0.95], [body * (0.94 - 0.24 * shrink), depth * (0.95 - 0.35 * shrink)]] as const;
    parts.add('Ashlar wall', hood(foot, neck, breast, slope));
    if (height > slope) parts.add('Ashlar wall', hood(neck, neck, slope, height));
  }
  // The hearth, a low step in front.
  const reach = depth + 0.1 + 0.12 * opening.width;
  parts.add('Flagstone floor', box(width, metres(0.05), reach, 0, metres(0.025), reach / 2));

  const size: FireSize = { width: opening.width * 0.66, depth: Math.min(depth * 0.62, 0.3), height: opening.height * 0.78 };
  const [y, z] = [metres(0.05), depth * 0.46];
  addDogs(parts, size, y, z);
  const lift = Math.min(size.height * 0.1, metres(0.12));
  addLogs(parts, size, seed, isLit || isEmbers, 0, y + lift, z);
  const group = parts.build('Fireplace');
  if (isLit) light(group, { ...size, height: size.height - lift }, 0, y + lift, z, at(0, opening.height * 0.55, depth + 0.2), seed);
  return group;
}

/** A pair of iron fire-dogs, that hold the logs up off the hearth. */
function addDogs(parts: Parts, { width, depth, height }: FireSize, y: number, z: number): void {
  const thin = metres(0.014);
  const lift = Math.min(height * 0.1, metres(0.12));
  for (const way of [-1, 1]) {
    const x = way * width * 0.32;
    const front = z + depth * 0.52;
    parts.add('Wrought iron', box(thin * 2, thin * 2, depth, x, y + lift - thin, z));
    parts.add('Wrought iron', box(thin * 2, lift, thin * 2, x, y + lift / 2, z - depth * 0.45));
    parts.add('Wrought iron', box(thin * 2.4, lift + height * 0.28, thin * 2.4, x, y + (lift + height * 0.28) / 2, front));
    parts.add('Wrought iron', ball(thin * 2.6, x, y + lift + height * 0.28 + thin * 2, front));
    parts.add('Wrought iron', bar([at(x - thin * 5, y + thin, front + thin), at(x, y + lift * 0.7, front), at(x + thin * 5, y + thin, front + thin)], thin, 8));
  }
}

/** One kerb stone, its long side along x, a little unlike its neighbours. */
const KERB_HEIGHT = metres(0.16);
const kerbStone = (length: number, k: number): THREE.BufferGeometry => {
  const tall = KERB_HEIGHT * (0.88 + 0.12 * ((k * 7) % 5) / 4);
  return hood([length * 0.97, FIRE_PIT.kerb], [length * 0.9, FIRE_PIT.kerb * 0.86], 0, tall).translate(0, 0, -FIRE_PIT.kerb / 2);
};

/** A round fire in the floor of a hall, in a kerb of whole stones; nothing if there is no room to pass round it. Its middle is at 0. */
export function firePit(library: MaterialLibrary, floor: Floor, { isLit = true, seed = library.seed }: FireOptions = {}): THREE.Group | undefined {
  const fit = fitFirePit(floor);
  if (!fit) return undefined;
  const parts = new Parts(library);
  const ring = (fit.width - FIRE_PIT.kerb) / 2;
  // Each stone's outer corners touch the circle that is the pit's size.
  const out = Math.sqrt((ring + FIRE_PIT.kerb / 2) ** 2 - (FIRE_PIT.stone * 0.485) ** 2) - FIRE_PIT.kerb / 2;
  for (let k = 0; k < fit.stones; k++) {
    parts.add('Carved stone', kerbStone(FIRE_PIT.stone, k), new THREE.Matrix4().makeRotationY((k / fit.stones) * 2 * Math.PI).multiply(new THREE.Matrix4().makeTranslation(0, 0, out)));
  }
  const inner = ring - FIRE_PIT.kerb / 2;
  parts.addWith(SOOT, new THREE.CylinderGeometry(inner * 1.05, inner * 1.05, metres(0.02), 32).translate(0, metres(0.01), 0));
  const size: FireSize = { width: inner * 1.35, depth: inner * 1.35, height: Math.min(0.55, inner * 1.6) };
  addLogs(parts, size, seed, isLit, 0, metres(0.02));
  const group = parts.build('Fire-pit');
  if (isLit) light(group, size, 0, metres(0.02), 0, at(0, size.height + 0.12, 0), seed);
  return group;
}

/** An oblong hearth for the middle of a long hall, its length along z; nothing if it does not fit. Its middle is at 0. */
export function longHearth(library: MaterialLibrary, floor: Floor, { isLit = true, seed = library.seed }: FireOptions = {}): THREE.Group | undefined {
  const fit = fitLongHearth(floor);
  if (!fit) return undefined;
  const parts = new Parts(library);
  const { width, length, middles } = fit;
  const stone = (x: number, z: number, turn: number, long: number, k: number) =>
    parts.add('Carved stone', kerbStone(long, k), new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
  // Two stones along each side of a middle unit; an end has one at each side and three across it.
  const [side, end] = [width / 2 - FIRE_PIT.kerb / 2, length / 2 - FIRE_PIT.kerb / 2];
  for (const way of [-1, 1]) {
    const turn = way * Math.PI / 2;
    for (let k = 0; k < middles * 2; k++) stone(way * side, -length / 2 + LONG_HEARTH.end + (k + 0.5) * LONG_HEARTH.middle / 2, turn, LONG_HEARTH.middle / 2, k + way);
    for (const which of [-1, 1]) {
      const beside = LONG_HEARTH.end - FIRE_PIT.kerb;
      stone(way * side, which * (length / 2 - FIRE_PIT.kerb - beside / 2), turn, beside, which + 3);
    }
    for (let k = 0; k < 3; k++) stone((k - 1) * (width / 3), way * end, way > 0 ? 0 : Math.PI, width / 3, k + 1);
  }
  parts.addWith(SOOT, box(width - FIRE_PIT.kerb * 1.6, metres(0.02), length - FIRE_PIT.kerb * 1.6, 0, metres(0.01), 0));
  // The fire is laid along x, and turned with its logs across the hearth's length.
  const size: FireSize = { width: length - FIRE_PIT.kerb * 2 - 0.08, depth: width - FIRE_PIT.kerb * 2 - 0.04, height: 0.4 };
  const logs = new Parts(library);
  addLogs(logs, size, seed, isLit, 0, metres(0.02));
  const group = parts.build('Long hearth');
  const fire = logs.build('Fire bed');
  if (isLit) light(fire, size, 0, metres(0.02), 0, at(0, size.height + 0.12, 0), seed);
  fire.rotation.y = Math.PI / 2;
  return group.add(fire);
}

/** An iron basket of burning coals on three legs, as wide as fits up to 0.45; nothing if there is no room to pass it. It stands round 0. */
export function brazier(library: MaterialLibrary, floor: Floor, { isLit = true, seed = library.seed }: FireOptions = {}): THREE.Group | undefined {
  const fit = fitBrazier(floor);
  if (!fit) return undefined;
  const parts = new Parts(library);
  const r = fit.width / 2;
  const thin = metres(0.012) + r * 0.02;
  const [bowl, rim] = [metres(0.5) + r * 0.4, metres(0.5) + r * 1.5];
  const around = (k: number, count: number, radius: number, y: number) => {
    const angle = (k / count) * 2 * Math.PI;
    return at(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  };
  parts.add('Wrought iron', turned([[0, 0], [r * 0.45, 0.01], [r * 0.72, r * 0.18], [r * 0.7, r * 0.22], [0, 0.04]], 0, bowl, 0, 20));
  for (const [radius, y] of [[r - thin, rim], [r * 0.86, bowl + (rim - bowl) * 0.5]] as const) {
    parts.add('Wrought iron', new THREE.TorusGeometry(radius, thin, 6, 28).rotateX(Math.PI / 2).translate(0, y, 0));
  }
  for (let k = 0; k < fit.bars; k++) {
    parts.add('Wrought iron', bar([around(k, fit.bars, r * 0.66, bowl + r * 0.12), around(k, fit.bars, r * 0.86, bowl + (rim - bowl) * 0.5), around(k, fit.bars, r - thin, rim)], thin * 0.7, 6));
  }
  for (let k = 0; k < 3; k++) {
    parts.add('Wrought iron', bar([around(k, 3, r * 0.5, bowl + r * 0.1), around(k, 3, r * 0.42, bowl * 0.5), around(k, 3, r - thin * 3, thin * 1.2)], thin * 1.2, 10));
    parts.add('Wrought iron', ball(thin * 1.9, ...around(k, 3, r - thin * 3, thin * 1.9).toArray()));
  }
  parts.add('Wrought iron', new THREE.TorusGeometry(r * 0.44, thin * 0.8, 6, 24).rotateX(Math.PI / 2).translate(0, bowl * 0.5, 0));
  const size: FireSize = { width: r * 1.35, depth: r * 1.35, height: r * 2.1 };
  addLogs(parts, { ...size, width: r * 1.2, depth: r * 1.2 }, seed, isLit, 0, bowl + r * 0.3);
  const group = parts.build('Brazier');
  if (isLit) light(group, size, 0, bowl + r * 0.35, 0, at(0, rim + size.height * 0.5, 0), seed);
  return group;
}
