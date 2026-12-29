import * as THREE from 'three';
import { CARPET_BORDER, CARPET_FIELD, fitCarpet, type CarpetKind, type Floor } from '../fitting';
import { BORDER_VERSIONS, CARPET_DESIGNS, carpetBorder, carpetField, dyesOf, FIELD_VERSIONS, type CarpetDesign } from '../materials/carpets';
import { surfaceMaterial, withColours, type MaterialLibrary } from '../materials/library';
import { redye } from '../materials/livery';
import { clothDyesOf, isLoose, looseBorder, looseField, UNDYED } from '../materials/yarn';
import type { Yarn } from '../castle/means';
import type { HouseName } from '../houses';
import { deriveSeed } from '../materials/noise';
import { pickVersions, versionBox } from '../materials/sheet';
import { pick, type Surface } from '../materials/surface';
import { createRng } from '../rng';
import { metres } from '../scale';
import { carpetEdge, FRINGE } from './carpetEdge';
import type { Contact } from './contactShadow';
import { shared } from './shared';
import { fillWithVersions, Rectangles, slowTone } from './versionedFace';

/**
 * How thick a carpet is: 2 cm, a deep pile, so that it is seen to lie on the floor. `src/lighting/` lays pools of light a
 * little higher (`POOL_LIFT`), so that they fall on the carpet and not under it.
 */
export const CARPET_RAISE = metres(0.02);
/** How far a carpet's contact shadow spreads over the floor. */
const SHADOW = metres(0.1);

export interface CarpetOptions {
  kind?: CarpetKind;
  design?: CarpetDesign;
  seed?: number;
  /** A fringe at each end, which lies 0.04 past its length. Left out, it has one if the floor is long enough. */
  isFringed?: boolean;
  /** Whose castle it is in: its wool dyed in that house's livery (#213). Left out, the library's own dyes. */
  livery?: HouseName;
  /** What its wool is like, by what the house can afford. Left out, the livery's own clear dyes. */
  yarn?: Yarn;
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

  const { livery, yarn } = options;
  const loose = isLoose(yarn);
  const [fieldName, edgeName] = loose ? [`loose ${design === 'Medallion' ? 'striped' : 'plain'}`, 'loose'] : [design, design];
  const plainField = shared(library, `carpet field ${fieldName}`, () => {
    const { surface, ...sheet } = loose ? looseField(library.seed, design !== 'Medallion') : carpetField(design, library.seed);
    return { sheet, surface, material: wool(surface, 'Carpet field') };
  });
  const plainEdge = shared(library, `carpet border ${edgeName} ${kind}`, () => {
    const { strip: { surface, ...sheet }, corner } = loose ? looseBorder(library.seed, kind) : carpetBorder(design, library.seed, kind);
    const strip = wool(surface, 'Carpet border');
    // The strip repeats along the border but not across it.
    for (const map of [strip.map!, strip.normalMap!]) map.wrapT = THREE.ClampToEdgeWrapping;
    return { sheet, strip, corner: wool(corner, 'Carpet corner'), surfaces: { strip: surface, corner } };
  });
  // Painted once in the library's dyes, and dyed again for each house that asks (#213).
  const isDyed = livery !== undefined && !loose;
  const dyes = clothDyesOf(library.seed, livery, yarn);
  const inDyes = `${livery}${yarn ? ` ${yarn}` : ''}`;
  const dyed = (material: THREE.MeshStandardMaterial, surface: Surface) => (withColours(material, redye({ ...surface, colour: surface.colour.slice() }, dyesOf(library.seed), dyes).colour, surface));
  const field = isDyed ? shared(library, `carpet field ${design} ${inDyes}`, () => ({ sheet: plainField.sheet, material: dyed(plainField.material, plainField.surface) })) : plainField;
  const edge = isDyed ? shared(library, `carpet border ${design} ${kind} ${inDyes}`, () => ({
    sheet: plainEdge.sheet, strip: dyed(plainEdge.strip, plainEdge.surfaces.strip), corner: dyed(plainEdge.corner, plainEdge.surfaces.corner),
  })) : plainEdge;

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
  const { isFringed = floor.length - length >= FRINGE.long * 2 } = options;
  const binding = shared(library, `carpet edge${livery || yarn ? ` ${inDyes}` : ''}`, () => {
    const [r, g, b] = loose ? UNDYED.cream : dyes.figure;
    const material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(loose ? 0.75 : 0.42), roughness: 1 });
    material.name = 'Carpet edge';
    return material;
  });
  const edging = new THREE.Mesh(carpetEdge(width, length, CARPET_RAISE, isFringed), binding);
  edging.receiveShadow = true;
  group.add(edging);
  group.userData.contact = { on: 'floor', width, height: length, middle: [0, 0], spread: SHADOW } satisfies Contact;
  return group;
}
