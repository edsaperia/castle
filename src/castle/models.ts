// The castle's furnishings as the props make them, taken apart into plain data: shapes, and the pictures on them. It does
// the slow painting, so it runs on another thread.
import * as THREE from 'three';
import { stairRunner } from '../props/stairRunner';
import { nicheThing } from '../props/nicheThings';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SMALL_BED, type FurnitureKind } from '../furnitureFitting';
import type { MaterialLibrary } from '../materials/library';
import { suitOfArmour, wallArms, weaponRack } from '../props/arms';
import { bookshelf } from '../props/bookshelves';
import { carpet } from '../props/carpets';
import { altar, font, FRONTALS, pew, pulpit, tomb, type FrontalColour } from '../props/church';
import type { Contact } from '../props/contactShadow';
import { doorLeaf, ironGateLeaf, portcullis } from '../props/doors';
import { altarpiece } from '../props/altarpiece';
import { baluster, FROM_AFAR } from '../props/balusters';
import { banner, lectern, painting } from '../props/furnishings';
import { metres } from '../scale';
import { drawnCurtains } from '../props/curtains';
import { furniture } from '../props/furniture';
import { railingPost, railings, stoneBay } from '../props/railings';
import { FINE_WORK } from '../props/sheetWork';
import { cushion } from '../props/cushion';
import { honeyPots } from '../props/honeyPots';
import { nightLight } from '../props/nightLight';
import { bootRack } from '../props/bootRack';
import { slippers } from '../props/slippers';
import { banquetTable, chair, sheetedPiece } from '../props/tables';
import { wallTapestry } from '../props/wallTapestry';
import type { Model } from './furnish';
import { cellBars, roomBoards } from '../props/dungeon';
import { wayThrough } from './measures';
import { packGeometry, type PackedGeometry } from './packed';

/** A picture from a prop's material. */
export interface PropPicture {
  width: number;
  height: number;
  pixels: Uint8Array<ArrayBuffer>;
  /** Which way each pixel faces, for cloth whose weave shows. */
  facing: Uint8Array<ArrayBuffer> | null;
  /** Whether it repeats across, and up. */
  wraps: readonly [boolean, boolean];
  isTwoSided: boolean;
}

export interface PackedModel {
  pieces: {
    /** One of the materials of the library, or the key of a picture; null for small things of plain colours, which have them at their corners. */
    material: string | null;
    geometry: PackedGeometry;
    /** Only worth drawing close by. */
    isSmall: boolean;
    /** Drawn in place of the rest where it is far off. */
    isFar?: boolean;
  }[];
  /** Where it touches the wall or floor it is on, if it is flat, for its shadow there. */
  contact?: Contact;
  /** Where its flames stand, and how high they are. */
  flames: { at: [number, number, number]; height: number }[];
}

export interface PackedModels { models: PackedModel[]; pictures: Map<string, PropPicture> }

const painted = (kind: Model['kind']) => kind === 'Portrait painting' || kind === 'Landscape painting';
/** Each is as large as its model says, so whatever is asked for fits. */
function build(library: MaterialLibrary, { kind, width, length, version, design, door, railing, arms, furniture: made, painting: choice, house, livery, yarn, ware, breakfasts, isLeft, isPutUp, isSmall, isEmpty, stair }: Model): THREE.Group | undefined {
  // A hair more than its size, so that rounding never makes it fit one unit fewer.
  const [w, l] = [width + 1e-3, length + 1e-3];
  if (made && isSmall) {
    const [by, small] = [SMALL_BED, 1 / SMALL_BED];
    const bed = furniture(library, kind as FurnitureKind, { width: w * small, depth: made.depth * small + 1e-3, height: l * small }, { ...made, isLamp: false });
    bed?.children.forEach((part) => (part as THREE.Mesh).geometry.scale(by, by, by));
    return bed;
  }
  if (isPutUp && (made || painted(kind))) return sheetedPiece(library, width, made?.depth ?? metres(0.1), length);
  if (made) return furniture(library, kind as FurnitureKind, { width: w, depth: made.depth + 1e-3, height: l }, { ...made, isLamp: false });
  if (arms) {
    const { display } = arms;
    if (display) return wallArms(library, { width: w, height: l }, display, arms);
    return kind === 'Weapon rack' ? weaponRack(library, { width: w, height: l }, { ...arms, ...(isEmpty && { isEmpty }) }) : suitOfArmour(library, arms);
  }
  if (railing) {
    const { kind: part, hasBase, way } = railing;
    if (part === 'baluster') return baluster(library, length);
    return part === 'post' ? railingPost(library) : part === 'stone' ? stoneBay(library, width) : railings(library, width, way ? { hasBase, way } : { hasBase, tall: length });
  }
  if (door) {
    const { way, hand, isRaised } = door;
    if (door.kind === 'portcullis') return portcullis(library, way, { isRaised });
    const leaf = door.kind === 'door' ? doorLeaf(library, way, door) : ironGateLeaf(library, way, door);
    // A leaf is made from its hinges, and placed by its middle.
    leaf?.children.forEach((part) => (part as THREE.Mesh).geometry.translate(((hand === 'left' ? -1 : 1) * width) / 2, 0, 0));
    return leaf;
  }
  switch (kind) {
    // A square rug is in an octagon, whose piers leave no room for a fringe at its corners.
    case 'Niche candle': case 'Oil lamp': case 'Carved head': case 'Jug': return nicheThing(library, kind);
    case 'Stair runner': return stair ? stairRunner(library, { ...stair, ...(livery && { livery }), ...(yarn && { yarn }) }) : undefined;
    case 'Large rug': case 'Runner': return carpet(library, { width: w, length: l }, { isFringed: length > width + 1e-6, kind, design: (['Medallion', 'Floral'] as const)[version], seed: version + 1, ...(livery && { livery }), ...(yarn && { yarn }) });
    case 'Trestle table': return banquetTable(library, { width: 1.4, length: l + 0.8 }, { isLamp: false, seed: version + 1, breakfasts, isLeft, isPutUp, isHumble: ware === 'humble' });
    case 'Tapestry': return wallTapestry(library, { width: w, height: l }, { design, seed: version + 1, ...(house && { house }), ...(livery && { livery }), ...(yarn && { yarn }) });
    case 'Bookshelf': return bookshelf(library, { width: w, height: l }, { kind: 'Leather books', seed: version + 1 });
    case 'Landscape painting': return painting(library, { subject: 'landscape', width, height: length, seed: version + 1, ...(choice && { choice }) });
    case 'Portrait painting': return painting(library, { subject: 'portrait', width, height: length, seed: version + 1, ...(choice && { choice }) });
    // Fitted to its own size, so the largest that fits is the one asked for.
    case 'Altarpiece': return altarpiece(library, { width: w, height: l }, { seed: version + 1 });
    case 'Banner': return banner(library, { width, height: length, seed: version + 1, ...(livery && { livery: { house: livery, form: version } }) });
    case 'Lectern': return lectern(library);
    case 'Altar': return altar(library, { colour: (Object.keys(FRONTALS) as FrontalColour[])[version % 4], seed: library.seed + version });
    case 'Pew': return pew(library, { width: w });
    case 'Pulpit': return pulpit(library);
    case 'Font': return font(library);
    case 'Tomb': return tomb(library);
    // Every way with bars springs from the same height.
    case 'Room boards': return roomBoards(library, { ...wayThrough(width > 1 ? 'greatGrille' : 'grille', 1), width, top: length });
    case 'Cell bars': return cellBars(library, { ...wayThrough(width > 1 ? 'greatGrille' : 'grille', 1), width, top: length });
    case 'Cushion': return cushion(library, width, length);
    case 'Honey pots': return honeyPots(library, version, isEmpty);
    case 'Night light': return nightLight(library);
    case 'Boot rack': return bootRack(library, version);
    case 'Slippers': return slippers(library, version);
    case 'Drawn curtains': return drawnCurtains(library, { width: w / metres(1), height: l / metres(1) }, ware);
    case 'Oak chair': case 'High-backed chair': return chair(library, { isHigh: kind === 'High-backed chair', isPutUp });
    default: return undefined;
  }
}

/** The colour of a small thing: its picture's mean, as light. */
function meanColour({ map, color }: THREE.MeshStandardMaterial): THREE.Color {
  if (!map) return color.clone();
  const { data } = map.image as { data: Uint8Array };
  const sum = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < data.length; i += 4 * 37) {
    for (let c = 0; c < 3; c++) sum[c] += (data[i + c] / 255) ** 2.2;
    count++;
  }
  return new THREE.Color(...(sum.map((value) => value / count) as [number, number, number])).multiply(color);
}

/** Materials of the library that are drawn with their own pictures. Anything else without one of its own is a small plain thing. */
const TEXTURED = new Set(['Rough timber', 'Carved stone', 'Tapestry']);

export function createModelMaker(library: MaterialLibrary): (models: readonly Model[]) => PackedModels {
  const keys = new Map<THREE.Material, string>();
  const colours = new Map<THREE.Material, THREE.Color>();
  return (models) => {
    const pictures = new Map<string, PropPicture>();
    const pack = (model: Model): PackedModel => {
      const prop = build(library, model);
      const packed: PackedModel = { pieces: [], flames: [] };
      if (!prop) return packed;
      packed.contact = prop.userData.contact as Contact | undefined;
      const small: THREE.BufferGeometry[] = [];
      for (const child of prop.children) {
        if (child.name === 'Flame') packed.flames.push({ at: child.position.toArray(), height: child.children[0].scale.y });
        if (!(child instanceof THREE.Mesh)) continue;
        const material = child.material as THREE.MeshStandardMaterial;
        const geometry = child.geometry as THREE.BufferGeometry;
        if (material.map && library.get('Gilding') !== material && library.get('Wrought iron') !== material) {
          if (TEXTURED.has(material.name)) {
            packed.pieces.push({ material: material.name, geometry: packGeometry(geometry), isSmall: false, ...(child.name === FROM_AFAR && { isFar: true }) });
            continue;
          }
          if (!keys.has(material)) keys.set(material, `${material.name || model.kind} ${keys.size}`);
          const key = keys.get(material)!;
          if (!pictures.has(key)) {
            const { data, width, height } = material.map.image as { data: Uint8Array; width: number; height: number };
            const isWoven = /Carpet|Tapestry/.test(material.name);
            pictures.set(key, {
              width, height, pixels: data.slice(), facing: isWoven && material.normalMap ? (material.normalMap.image as { data: Uint8Array }).data.slice() as Uint8Array<ArrayBuffer> : null,
              wraps: [material.map.wrapS === THREE.RepeatWrapping, material.map.wrapT === THREE.RepeatWrapping], isTwoSided: material.side === THREE.DoubleSide,
            } as PropPicture);
          }
          packed.pieces.push({ material: key, geometry: packGeometry(geometry), isSmall: child.name === FINE_WORK });
          continue;
        }
        if (!colours.has(material)) colours.set(material, meanColour(material));
        const { r, g, b } = colours.get(material)!;
        const plain = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        plain.deleteAttribute('uv');
        const count = plain.getAttribute('position').count;
        plain.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [r, g, b][i % 3]), 3));
        small.push(plain);
      }
      // A picture's frame, a banner's pole and a chair's knobs show from afar; what is on a table does not.
      if (small.length) packed.pieces.push({ material: null, geometry: packGeometry(mergeGeometries(small)), isSmall: model.kind === 'Trestle table' });
      prop.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      return packed;
    };
    return { models: models.map(pack), pictures };
  };
}
