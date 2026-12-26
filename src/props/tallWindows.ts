import { housesOf } from '../materials/flags';
import * as THREE from 'three';
import { fitGreatWindow, fitLancetRow, fitRoseWindow, type Wall } from '../fitting';
import { GLAZING_DESIGNS, glazingSheet, type GlazingDesign } from '../materials/glazing';
import { surfaceMaterial, texture, type MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { pick } from '../materials/surface';
import { createRng } from '../rng';
import { metres } from '../scale';
import { slab } from './arches';
import { glassGeometry, glazeCells, lightPicture } from './glazedCells';
import { Parts } from './parts';
import { shared } from './shared';
import { greatWindowPlan, lancetRowPlan, roseWindowPlan, TRACERIES, type Opening, type Tracery, type WindowPlan } from './windowPlans';

export interface FittedWindowOptions {
  /** From the back of the window to its front, in grid units. */
  depth?: number;
  /** Chooses what the options leave open, and which panel goes where. */
  seed?: number;
  glazing?: GlazingDesign;
}

/** The stone between the openings: flat bars with their corners cut off, front and back. */
export function tracery(outline: readonly THREE.Vector2[], openings: readonly Opening[], back: number, front: number, cut: number): THREE.BufferGeometry {
  const points: number[] = [];
  const add = (p: THREE.Vector2, z: number) => points.push(p.x, p.y, z);
  const [wide, narrow] = [openings.map((opening) => opening.outline(-cut)), openings.map((opening) => opening.outline(0))];
  const flat = [...outline, ...wide.flat()];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape([...outline], wide)) {
    for (const k of [a, b, c]) add(flat[k], front);
    for (const k of [a, c, b]) add(flat[k], back);
  }
  wide.forEach((outer, k) => {
    const inner = narrow[k];
    // From the front face in to the glass and out to the back face again.
    const rings = [[outer, front], [inner, front - cut], [inner, back + cut], [outer, back]] as const;
    for (let r = 0; r < 3; r++) {
      const [[from, z0], [to, z1]] = [rings[r], rings[r + 1]];
      for (let i = 0; i < from.length; i++) {
        const j = (i + 1) % from.length;
        add(from[i], z0); add(from[j], z0); add(to[j], z1);
        add(from[i], z0); add(to[j], z1); add(to[i], z1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds a window from its plan. Its back is at z = 0, it stands on height 0, and its glass is `depth * 0.35` from the
 * back, as in the windows of `windows.ts`. `userData.outline` is its edge, to cut its hole in a wall by. Its glass carries the picture of its light that `windowOfProp` looks for.
 */
function buildWindow(library: MaterialLibrary, plan: WindowPlan, { depth, seed, glazing }: Required<FittedWindowOptions>): THREE.Group {
  const parts = new Parts(library);
  const { surround } = plan;
  const [outer, step, inner] = [plan.outline(0), plan.outline(surround / 2), plan.outline(surround)];
  parts.add('Carved stone', slab(outer, depth, [step]));
  parts.add('Carved stone', slab(step, depth * 0.8, [inner]));
  parts.add('Carved stone', tracery(inner, plan.openings, depth * 0.1, depth * 0.6, Math.min(metres(0.03), surround * 0.35)));
  const group = parts.build(plan.name);
  group.userData.outline = outer;

  // The seed of the sheet is the library's, so that all of a castle's windows of one design share it.
  const { sheet, master } = shared(library, `glazing ${glazing}`, () => {
    // A window of arms carries those of the library's own first house.
    const made = glazingSheet(glazing, library.seed, glazing === 'House arms' ? housesOf(library.seed)[0] : undefined);
    return { sheet: made, master: surfaceMaterial(made.surface) };
  });
  const cells = glazeCells(plan, glazing, seed, sheet);
  const geometry = glassGeometry(cells, depth * 0.35);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  // Its own material, for each window shines as brightly as the sky behind it, but the sheet's own pictures.
  const glass = master.clone();
  glass.name = 'Stained glass';
  glass.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, glass);
  mesh.castShadow = mesh.receiveShadow = true;
  const light = lightPicture(cells, sheet, new THREE.Box2(new THREE.Vector2(min.x, min.y), new THREE.Vector2(max.x, max.y)));
  const picture = texture(light.pixels, { ...sheet.surface, width: light.width, height: light.height, tiles: false }, true);
  mesh.userData.lightPicture = picture;
  geometry.addEventListener('dispose', () => picture.dispose());
  return group.add(mesh);
}

const chosen = (library: MaterialLibrary, options: FittedWindowOptions, depth: number): Required<FittedWindowOptions> => {
  const seed = options.seed ?? library.seed;
  return { depth: options.depth ?? depth, glazing: options.glazing ?? pick(GLAZING_DESIGNS, createRng(deriveSeed(seed, 'glazing'))()), seed };
};

/** As many tall pointed lights as fit a wall, in a row in a square stone frame; nothing if none does. */
export function lancetRow(library: MaterialLibrary, wall: Wall, options: FittedWindowOptions = {}): THREE.Group | undefined {
  const fit = fitLancetRow(wall);
  return fit && buildWindow(library, lancetRowPlan(fit), chosen(library, options, metres(0.24)));
}

/** The largest window under one pointed arch that fits a wall, with tracery in its head; nothing if none does. */
export function greatWindow(library: MaterialLibrary, wall: Wall, options: FittedWindowOptions & { tracery?: Tracery } = {}): THREE.Group | undefined {
  const fit = fitGreatWindow(wall);
  const all = chosen(library, options, metres(0.36));
  return fit && buildWindow(library, greatWindowPlan(fit, options.tracery ?? pick(TRACERIES, createRng(deriveSeed(all.seed, 'tracery'))())), all);
}

/** The largest round window that fits a wall; nothing if none does. */
export function fittedRoseWindow(library: MaterialLibrary, wall: Wall, options: FittedWindowOptions = {}): THREE.Group | undefined {
  const fit = fitRoseWindow(wall);
  return fit && buildWindow(library, roseWindowPlan(fit), chosen(library, options, metres(0.3)));
}
