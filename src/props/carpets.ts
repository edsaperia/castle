import * as THREE from 'three';
import { CARPET_BORDER, CARPET_FIELD, fitCarpet, type CarpetKind, type Floor } from '../fitting';
import { BORDER_VERSIONS, CARPET_DESIGNS, carpetBorder, carpetField, FIELD_VERSIONS, type CarpetDesign } from '../materials/carpets';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { pickVersions, versionBox } from '../materials/sheet';
import { pick, type Surface } from '../materials/surface';
import { createRng } from '../rng';
import { metres } from '../scale';
import { shared } from './shared';
import { fillWithVersions, Rectangles, slowTone } from './versionedFace';

/**
 * How far a carpet's top is above the floor: enough never to flicker against it, and less than the 0.004 at which
 * `src/lighting/` lays pools of light, so that they fall on the carpet and not under it.
 */
export const CARPET_RAISE = metres(0.005);

export interface CarpetOptions {
  kind?: CarpetKind;
  design?: CarpetDesign;
  seed?: number;
}

function wool(surface: Surface, name: string): THREE.MeshStandardMaterial {
  const material = surfaceMaterial(surface);
  material.name = name;
  material.vertexColors = true;
  return material;
}

/**
 * The largest carpet of whole repeats that fits a floor; nothing if none does. It lies flat round 0, its width along x
 * and its length along z.
 */
export function carpet(library: MaterialLibrary, floor: Floor, options: CarpetOptions = {}): THREE.Group | undefined {
  const { kind = 'Large rug', seed = library.seed } = options;
  const design = options.design ?? pick(CARPET_DESIGNS, createRng(deriveSeed(seed, 'carpet design'))());
  const fit = fitCarpet(floor, kind);
  if (!fit) return undefined;
  const { across, along, width, length } = fit;
  const border = CARPET_BORDER[kind];

  const field = shared(library, `carpet field ${design}`, () => {
    const { surface, ...sheet } = carpetField(design, library.seed);
    return { sheet, material: wool(surface, 'Carpet field') };
  });
  const edge = shared(library, `carpet border ${design} ${kind}`, () => {
    const { strip: { surface, ...sheet }, corner } = carpetBorder(design, library.seed, kind);
    const strip = wool(surface, 'Carpet border');
    // The strip repeats along the border but not across it.
    for (const map of [strip.map!, strip.normalMap!]) map.wrapT = THREE.ClampToEdgeWrapping;
    return { sheet, strip, corner: wool(corner, 'Carpet corner') };
  });

  const tone = slowTone(seed, 0.72);
  const [middle, strips, corners] = [new Rectangles(tone), new Rectangles(tone), new Rectangles(tone)];
  fillWithVersions(middle, field.sheet, pickVersions(deriveSeed(seed, 'field'), across, along, FIELD_VERSIONS), across,
    { width: CARPET_FIELD, height: CARPET_FIELD }, border - width / 2, border - length / 2);
  const unit = CARPET_FIELD / 2;
  for (let side = 0; side < 4; side++) {
    const count = (side % 2 ? along : across) * 2;
    const [half, out] = [(count * unit) / 2, (side % 2 ? width : length) / 2];
    const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
    // Seen from this side: `right` along it from its middle and `up` from the carpet's outer edge.
    const place = (right: number, up: number) => [right * cos - (up - out) * sin, right * sin + (up - out) * cos] as const;
    pickVersions(deriveSeed(seed, `border ${side}`), count, 1, BORDER_VERSIONS).forEach((version, k) => {
      strips.add((u, w) => place(k * unit - half + u * unit, w * border), versionBox(edge.sheet, version));
    });
    corners.add((u, w) => place(u * border - half - border, w * border), [0, 0, 1, 1]);
  }

  const group = new THREE.Group();
  group.name = kind;
  for (const [face, material] of [[middle, field.material], [strips, edge.strip], [corners, edge.corner]] as const) {
    const mesh = new THREE.Mesh(face.build().rotateX(-Math.PI / 2).translate(0, CARPET_RAISE, 0), material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
