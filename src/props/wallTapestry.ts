import * as THREE from 'three';
import { fitTapestry, TAPESTRY, TAPESTRY_DESIGNS, TAPESTRY_UNIT, type TapestryDesign, type Wall } from '../fitting';
import { housesOf, liveryArms } from '../materials/flags';
import { redye } from '../materials/livery';
import { clothDyesOf, isLoose, looseBorder, looseField, UNDYED } from '../materials/yarn';
import type { Yarn } from '../castle/means';
import type { HouseName } from '../houses';
import { BORDER_VERSIONS, carpetBorder, dyesOf, type CarpetDesign } from '../materials/carpets';
import { surfaceMaterial, withColours, type MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { pickVersions, versionBox } from '../materials/sheet';
import { pick, type Colour, type Surface } from '../materials/surface';
import { TAPESTRY_VERSIONS, tapestryField } from '../materials/tapestries';
import { createRng } from '../rng';
import { metres } from '../scale';
import type { Contact } from './contactShadow';
import { ball, box, Parts } from './parts';
import { shared } from './shared';
import { Rectangles, slowTone } from './versionedFace';

/** Which carpet's border goes round each design. */
const BORDER_OF: Record<TapestryDesign, CarpetDesign> = { Millefleur: 'Floral', 'Hunting scenes': 'Floral', 'Castle scenes': 'Lattice', Heraldic: 'Heraldic', Gardens: 'Lattice', 'Arms and supporters': 'Heraldic' };

export interface TapestryOptions {
  design?: TapestryDesign;
  seed?: number;
  /** How far its rod stands out from the wall. */
  depth?: number;
  /** The arms on an 'Arms and supporters' tapestry: the castle's seed and which of its houses. The library's own house if none. */
  house?: { seed: number; house: number };
  /** Whose castle it is in. A tapestry that tells no story is dyed in that house's livery, border and all (#213). */
  livery?: HouseName;
  /** What its wool is like, by what the house can afford. Undyed, it is plain stripes, whatever its design. */
  yarn?: Yarn;
}

/** Tapestries that tell no story, which are livery; the rest keep their own dyes (#213). */
const LIVERIED: ReadonlySet<TapestryDesign> = new Set(['Millefleur', 'Heraldic', 'Arms and supporters']);

function cloth(surface: Surface, name: string): THREE.MeshStandardMaterial {
  const material = surfaceMaterial(surface);
  Object.assign(material, { name, vertexColors: true, side: THREE.DoubleSide });
  return material;
}

const LOOPS = new THREE.MeshStandardMaterial({ name: 'Loops', color: 0x9a8262, roughness: 1 });
/** The cloth and its lining are this thick, and it hangs this much lower between two loops than at them. */
const [THICK, SAG] = [metres(0.022), metres(0.03)];

function hemMaterial([r, g, b]: Colour): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(0.5), roughness: 1, side: THREE.DoubleSide, vertexColors: true });
  material.name = 'Tapestry hem';
  return material;
}

/** A ribbon down both sides of a cloth and along its foot, `THICK` deep towards the wall (`userData.back`), to be hung with it. */
function hemOf(wide: number, high: number): THREE.BufferGeometry {
  const step = 0.04;
  const [down, along] = [Math.ceil(high / step), Math.ceil(wide / step)];
  const line = [
    ...Array.from({ length: down }, (_, k) => [-wide / 2, high * (1 - k / down)]),
    ...Array.from({ length: along }, (_, k) => [wide * (k / along - 0.5), 0]),
    ...Array.from({ length: down + 1 }, (_, k) => [wide / 2, (high * k) / down]),
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(line.flatMap(([x, y]) => [x, y, 0, x, y, 0]), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(line.length * 6), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(line.length * 4), 2));
  // Darker at the back.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(line.flatMap(() => [1, 1, 1, 0.45, 0.45, 0.45]), 3));
  geometry.userData.back = line.flatMap(() => [0, THICK]);
  return geometry.setIndex(line.slice(1).flatMap((_, k) => [k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2]));
}

/**
 * A tapestry hung from a rod: the largest of whole repeats that fits a wall; nothing if none does. Its back is at z = 0,
 * for the wall, and its foot at height 0.
 */
export function wallTapestry(library: MaterialLibrary, wall: Wall, options: TapestryOptions = {}): THREE.Group | undefined {
  const { seed = library.seed, depth = metres(0.12) } = options;
  // Whatever fits, if the design is left open: a narrow wall has no room for a scene.
  const open = TAPESTRY_DESIGNS.filter((design) => fitTapestry(wall, design));
  const design = options.design ?? pick(open, createRng(deriveSeed(seed, 'tapestry design'))());
  const fit = design && fitTapestry(wall, design);
  if (!fit) return undefined;
  const { across, up, width, height } = fit;
  const { border, rod, above } = TAPESTRY;
  const unit = TAPESTRY_UNIT[design];

  // Only the arms tapestry is a house's own.
  const house = design === 'Arms and supporters' ? options.house ?? { seed: library.seed, house: 0 } : undefined;
  const { yarn } = options;
  const loose = isLoose(yarn);
  const livery = options.livery && !loose && LIVERIED.has(design) ? options.livery : undefined;
  const isDyed = !loose && (livery ?? yarn) !== undefined;
  const dyes = clothDyesOf(library.seed, livery, yarn);
  const inDyes = `${livery ?? 'its own'}${yarn ? ` ${yarn}` : ''}`;
  const houseKey = house ? ` ${house.seed}/${house.house}` : '';
  const plainField = () => shared(library, loose ? 'tapestry field loose' : `tapestry field ${design}${houseKey}`, () => {
    const { surface, ...sheet } = loose ? looseField(library.seed) : tapestryField(design, library.seed, house && housesOf(house.seed)[house.house]);
    return { sheet, surface, material: cloth(surface, 'Tapestry field') };
  });
  const plainEdge = shared(library, loose ? 'tapestry border loose' : `tapestry border ${BORDER_OF[design]}`, () => {
    const { strip: { surface, ...sheet }, corner } = loose ? looseBorder(library.seed, 'Runner') : carpetBorder(BORDER_OF[design], library.seed, 'Runner');
    const strip = cloth(surface, 'Tapestry border');
    for (const map of [strip.map!, strip.normalMap!]) map.wrapT = THREE.ClampToEdgeWrapping;
    return { sheet, strip, corner: cloth(corner, 'Tapestry corner'), hem: hemMaterial(loose ? UNDYED.brown : dyesOf(library.seed).figure), surfaces: { strip: surface, corner } };
  });
  // Painted once in the library's dyes, and dyed again for each house that asks (#213). The arms tapestry's arms are the
  // house's already: only its border and hem are dyed.
  const dyed = (material: THREE.MeshStandardMaterial, surface: Surface) => (isDyed ? withColours(material, redye({ ...surface, colour: surface.colour.slice() }, dyesOf(library.seed), dyes).colour, surface) : material);
  // A heraldic tapestry is painted afresh for a house, with its beast on the shields, on the thread that makes the
  // furnishings while the castle is already walked in (#213); a millefleur is only dyed.
  const field = livery && design === 'Heraldic'
    ? shared(library, `tapestry field Heraldic in ${inDyes}`, () => {
      const { surface, ...sheet } = tapestryField('Heraldic', library.seed, liveryArms(livery, 2), dyes);
      return { sheet, material: cloth(surface, 'Tapestry field') };
    })
    : isDyed && design !== 'Arms and supporters'
      ? shared(library, `tapestry field ${design}${houseKey} ${inDyes}`, () => ({ sheet: plainField().sheet, material: dyed(plainField().material, plainField().surface) }))
      : plainField();
  const edge = isDyed ? shared(library, `tapestry border ${BORDER_OF[design]} ${inDyes}`, () => ({
    sheet: plainEdge.sheet, strip: dyed(plainEdge.strip, plainEdge.surfaces.strip), corner: dyed(plainEdge.corner, plainEdge.surfaces.corner), hem: hemMaterial(dyes.figure),
  })) : plainEdge;

  const [wide, high] = [width - rod * 2, height - above];
  const tone = slowTone(seed, 0.78);
  const [middle, strips, corners] = [new Rectangles(tone), new Rectangles(tone), new Rectangles(tone)];
  /** Adds a unit in narrow upright slices, so that the cloth can fold between them. */
  const slices = 0.04;
  const add = (face: Rectangles, place: (u: number, w: number) => readonly [number, number], [left, bottom, w, h]: readonly [number, number, number, number], long: number, isAcross: boolean) => {
    const count = Math.max(1, Math.round(long / slices));
    for (let k = 0; k < count; k++) {
      const [from, size] = [k / count, 1 / count];
      if (isAcross) face.add((u, v) => place(from + u * size, v), [left + from * w, bottom, size * w, h]);
      else face.add((u, v) => place(u, from + v * size), [left, bottom + from * h, w, size * h]);
    }
  };
  pickVersions(deriveSeed(seed, 'field'), across, up, TAPESTRY_VERSIONS).forEach((version, k) => {
    const [x, y] = [border - wide / 2 + (k % across) * unit, border + Math.floor(k / across) * unit];
    add(middle, (u, w) => [x + u * unit, y + w * unit], versionBox(field.sheet, version), unit, true);
  });
  const step = 0.2;
  for (let side = 0; side < 4; side++) {
    const isLevel = side % 2 === 0;
    const count = Math.round((isLevel ? wide - border * 2 : high - border * 2) / step);
    const [half, out] = [(count * step) / 2, (isLevel ? high : wide) / 2];
    const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
    const place = (right: number, inward: number) => [right * cos - (inward - out) * sin, high / 2 + right * sin + (inward - out) * cos] as const;
    pickVersions(deriveSeed(seed, `border ${side}`), count, 1, BORDER_VERSIONS).forEach((version, k) => {
      add(strips, (u, w) => place(k * step - half + u * step, w * border), versionBox(edge.sheet, version), isLevel ? step : border, isLevel);
    });
    add(corners, (u, w) => place(u * border - half - border, w * border), [0, 0, 1, 1], border, isLevel);
  }

  // One loop to each border unit.
  const loops = Math.round((wide - border * 2) / step);
  // The cloth hangs in shallow folds, deepest at its foot. Everything is moved by one rule, so nothing comes apart.
  const rng = createRng(deriveSeed(seed, 'folds'));
  const waves = [[5.5, 0.55], [9.5, 0.45]].map(([often, share]) => ({ often: often * (0.85 + rng() * 0.3), share, turn: rng() * 6 }));
  const deepest = depth * 0.34;
  /** Between its loops the cloth sags a little from its rod, and that is gone a short way down. */
  const loopAt = (x: number) => 0.5 - 0.5 * Math.cos((x / step + loops / 2) * 2 * Math.PI);
  const hang = (geometry: THREE.BufferGeometry) => {
    const [position, normal, colour] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getAttribute('color')];
    for (let i = 0; i < position.count; i++) {
      const [x, y] = [position.getX(i), position.getY(i)];
      const deep = deepest * (0.25 + 0.75 * (1 - y / high));
      let [z, slope] = [0, 0];
      for (const { often, share, turn } of waves) {
        z += Math.sin(x * often + turn) * share * deep;
        slope += Math.cos(x * often + turn) * share * deep * often;
      }
      const back = geometry.userData.back?.[i] as number | undefined;
      position.setXYZ(i, x, y - SAG * loopAt(x) * Math.max(0, 1 - (high - y) / 0.25) ** 2, depth * 0.55 + z - (back ?? 0));
      // The hollows of the folds, nearest the wall, get less light than the ridges.
      const light = 0.84 + 0.24 * Math.max(-1, Math.min(1, z / deep));
      for (let c = 0; c < 3; c++) colour.setComponent(i, c, Math.min(1, colour.getComponent(i, c) * light));
      const facing = new THREE.Vector3(-slope, 0, 1).normalize();
      normal.setXYZ(i, facing.x, facing.y, facing.z);
    }
    return geometry;
  };

  const parts = new Parts(library);
  const thick = metres(0.018);
  const rodY = height - metres(0.045);
  parts.add('Rough timber', new THREE.CylinderGeometry(thick, thick, width - metres(0.05), 10), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, rodY, depth * 0.55));
  for (const way of [-1, 1]) {
    parts.add(loose || yarn === 'close' ? 'Rough timber' : 'Gilding', ball(metres(0.035), way * (width / 2 - metres(0.035)), rodY, depth * 0.55));
    parts.add('Wrought iron', box(metres(0.02), metres(0.02), depth * 0.55, way * (wide / 2 + metres(0.02)), rodY, depth * 0.275));
  }
  // Loops of cloth over the rod, one to each border unit.
  const from = high - metres(0.01);
  const tall = rodY + thick * 1.3 - from;
  for (let k = 0; k <= loops; k++) {
    const loop = box(metres(0.07), tall, thick * 2.7, (k - loops / 2) * step, from + tall / 2, depth * 0.55);
    // Of its own yarn, where there is no dyed cloth in the house.
    if (loose) parts.addWith(LOOPS, loop);
    else parts.add('Tapestry', loop);
  }
  const group = parts.build('Tapestry');
  group.userData.contact = { on: 'wall', width: wide, height: high, middle: [0, high / 2], spread: depth * 1.5 } satisfies Contact;
  for (const [face, material] of [[middle, field.material], [strips, edge.strip], [corners, edge.corner]] as const) {
    const mesh = new THREE.Mesh(hang(face.build()), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Its hem: the thickness of the cloth, seen along its sides and its foot.
  const hem = new THREE.Mesh(hang(hemOf(wide, high)), edge.hem);
  hem.receiveShadow = true;
  group.add(hem);
  return group;
}
