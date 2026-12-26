import * as THREE from 'three';
import { averageGlow, stainedGlassPointedWindow, stainedGlassRoseWindow, stainedGlassTraceriedWindow } from '../materials/glass';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import type { Surface } from '../materials/surface';
import { metres } from '../scale';
import { circle, pictureFace, pointedArch, slab } from './arches';
import { Parts } from './parts';

export interface WindowSize {
  /** Overall, with its stone surround. */
  width: number;
  height: number;
  depth: number;
  seed: number;
}

/** Stone in two steps round an opening, with the glass set back in the middle. The back is at z = 0. */
function glazedOpening(library: MaterialLibrary, name: string, outlineAt: (inset: number) => THREE.Vector2[], surround: number, depth: number, surface: Surface): THREE.Group {
  const parts = new Parts(library);
  const [outer, step, inner] = [outlineAt(0), outlineAt(surround * 0.5), outlineAt(surround)];
  parts.add('Carved stone', slab(outer, depth, [step]));
  parts.add('Carved stone', slab(step, depth * 0.7, [inner]));
  const glass = surfaceMaterial(surface);
  glass.name = 'Stained glass';
  glass.side = THREE.DoubleSide;
  parts.addWith(glass, pictureFace(inner, depth * 0.35));
  const group = parts.build(name);
  const [r, g, b] = averageGlow(surface);
  group.userData.glowColour = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace).getHex();
  return group;
}

/** The size of the picture for an opening: its height over its width. */
const pointed = (width: number, height: number) => (inset: number) =>
  pointedArch(width - inset * 2, height - inset * 2).map((p) => p.add(new THREE.Vector2(0, inset)));

/** A tall pointed window of leaded panes. It stands on height 0. */
export function pointedWindow(library: MaterialLibrary, {
  width = metres(1.1), height = metres(2.3), depth = metres(0.2), seed = library.seed,
}: Partial<WindowSize> = {}): THREE.Group {
  const surround = Math.min(width, height) * 0.1;
  const [w, h] = [width - surround * 2, height - surround * 2];
  return glazedOpening(library, 'Pointed window', pointed(width, height), surround, depth, stainedGlassPointedWindow(seed, h / w, w));
}

/** A wide pointed window with branching stone bars. It stands on height 0. */
export function traceriedWindow(library: MaterialLibrary, {
  width = metres(2.6), height = metres(4.4), depth = metres(0.3), seed = library.seed,
}: Partial<WindowSize> = {}): THREE.Group {
  const surround = Math.min(width, height) * 0.08;
  const [w, h] = [width - surround * 2, height - surround * 2];
  return glazedOpening(library, 'Traceried window', pointed(width, height), surround, depth, stainedGlassTraceriedWindow(seed, h / w, w));
}

export interface RoseWindowSize {
  /** Overall, with its stone surround. */
  diameter: number;
  depth: number;
  seed: number;
}

/** A round window. It stands on height 0. */
export function roseWindow(library: MaterialLibrary, {
  diameter = metres(2), depth = metres(0.25), seed = library.seed,
}: Partial<RoseWindowSize> = {}): THREE.Group {
  const surround = diameter * 0.07;
  const outline = (inset: number) => circle(diameter / 2 - inset, diameter / 2);
  return glazedOpening(library, 'Rose window', outline, surround, depth, stainedGlassRoseWindow(seed, diameter - surround * 2));
}
