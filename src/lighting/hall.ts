import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { ribVault } from '../architecture/vaults';
import { circle, pointedArch, slab } from '../props/arches';
import { altar } from '../props/church';
import { chandelier, floorCandelabrum, wallTorch } from '../props/candles';
import { contactShadowsIn } from '../props/contactShadow';
import { banner, lectern, painting, woodenDoor } from '../props/furnishings';
import { box, Parts } from '../props/parts';
import { pointedWindow, roseWindow, traceriedWindow } from '../props/windows';
import { metres } from '../scale';
import { roomSides } from './pools';
import { windowOfProp, type LightWindow, type SideStone } from './windowLights';

/** Inside: across from west to east, from north to south, and up. */
export const HALL = { width: metres(9), length: metres(13), height: metres(8) };
const WALL = metres(0.4);

interface Hole { along: number; sill: number; outline: THREE.Vector2[] }

/** A wall with openings, its inner face at z = 0. The openings are a little smaller than what fills them. */
function wall(width: number, holes: readonly Hole[]): THREE.BufferGeometry {
  const outline = [[-width / 2, 0], [width / 2, 0], [width / 2, HALL.height], [-width / 2, HALL.height]].map(([x, y]) => new THREE.Vector2(x, y));
  const cut = holes.map(({ along, sill, outline: hole }) => hole.map((p) => new THREE.Vector2(p.x * 0.96 + along, p.y * 0.98 + sill + 0.005)));
  return slab(outline, WALL, cut).translate(0, 0, -WALL);
}

export interface Hall {
  object: THREE.Group;
  windows: LightWindow[];
  stoneOf(side: LightWindow['sides'][number]): SideStone;
}

/**
 * A closed stone hall with windows to the south, west and east, so that some are lit at any hour the sun or moon is up. As a chapel it has a
 * vault, and an altar under the great window, with the floor left empty. */
export function buildHall(library: MaterialLibrary, { isChapel = false } = {}): Hall {
  const object = new THREE.Group();
  const { width, length, height } = HALL;
  const [west, east, north, south] = [-width / 2, width / 2, -length / 2, length / 2];
  const seed = (label: string) => deriveSeed(library.seed, label);
  const great = { width: metres(3.4), height: metres(5.4), sill: metres(1.4) };
  const lancet = { width: metres(1.3), height: metres(3.6), sill: metres(2.2) };
  const rose = { diameter: metres(2.2), sill: metres(4) };
  const [nearSouth, nearNorth, middle] = [south - metres(2.6), north + metres(2.6), 0];
  const pointed = { sill: lancet.sill, outline: pointedArch(lancet.width, lancet.height) };

  const shell = new Parts(library);
  shell.add('Flagstone floor', box(width, 0.01, length, 0, -0.005, 0));
  shell.add('Ashlar wall', wall(width + WALL * 2, [{ along: 0, sill: great.sill, outline: pointedArch(great.width, great.height) }]).rotateY(Math.PI).translate(0, 0, south));
  shell.add('Ashlar wall', wall(width + WALL * 2, []).translate(0, 0, north));
  // Along the west wall, seen from inside, x runs from south to north; along the east wall, from north to south.
  shell.add('Ashlar wall', wall(length, [
    { along: -nearSouth, ...pointed }, { along: -nearNorth, ...pointed },
    { along: -middle, sill: rose.sill, outline: circle(rose.diameter / 2, rose.diameter / 2) },
  ]).rotateY(Math.PI / 2).translate(west, 0, 0));
  shell.add('Ashlar wall', wall(length, [{ along: nearSouth, ...pointed }, { along: nearNorth, ...pointed }]).rotateY(-Math.PI / 2).translate(east, 0, 0));
  if (isChapel) {
    // Three bays, so that a rib comes down between one window and the next.
    const bay = length / 3;
    for (const middleOf of [-bay, 0, bay]) {
      const corners: [number, number][] = [[west, middleOf - bay / 2], [east, middleOf - bay / 2], [east, middleOf + bay / 2], [west, middleOf + bay / 2]];
      for (const { tone, geometry } of ribVault(corners, [0, middleOf], { base: 0, top: height })) {
        // The webs are made to be seen from over them, and here are only seen from under.
        if (tone === 'web') {
          geometry.index!.array.reverse();
          geometry.computeVertexNormals();
        }
        shell.add('Carved stone', geometry.rotateX(-Math.PI / 2));
      }
    }
  } else {
    shell.add('Rough timber', box(width, 0.02, length, 0, height + 0.01, 0));
    for (let k = 0; k < 5; k++) shell.add('Rough timber', box(width, metres(0.3), metres(0.26), 0, height - metres(0.15), north + ((k + 0.5) / 5) * length));
  }
  object.add(shell.build('Hall'));

  const place = (prop: THREE.Object3D, x: number, y: number, z: number, turn = 0) => {
    prop.position.set(x, y, z);
    prop.rotation.y = turn;
    object.add(prop);
    return prop;
  };
  const sides = roomSides([{ x: west, y: -south }, { x: east, y: -south }, { x: east, y: -north }, { x: west, y: -north }], 0, height);
  // Each window stands in the outer half of its wall.
  const back = WALL * 0.9;
  const glazed = (prop: THREE.Object3D, depth: number, isHero = false): LightWindow =>
    ({ ...windowOfProp(prop, back - depth * 0.35), sides, isHero });
  const lancetAt = (x: number, z: number, turn: number, name: string) => {
    const out = x < 0 ? -back : back;
    return glazed(place(pointedWindow(library, { width: lancet.width, height: lancet.height, seed: seed(name) }), x + out, lancet.sill, z, turn), metres(0.2));
  };
  const windows = [
    glazed(place(traceriedWindow(library, { width: great.width, height: great.height, seed: seed('great') }), 0, great.sill, south + back, Math.PI), metres(0.3), true),
    lancetAt(west, nearSouth, Math.PI / 2, 'south-west'),
    lancetAt(west, nearNorth, Math.PI / 2, 'north-west'),
    glazed(place(roseWindow(library, { diameter: rose.diameter, seed: seed('rose') }), west - back, rose.sill, middle, Math.PI / 2), metres(0.25)),
    lancetAt(east, nearSouth, -Math.PI / 2, 'south-east'),
    lancetAt(east, nearNorth, -Math.PI / 2, 'north-east'),
  ];

  place(chandelier(library), 0, height - metres(0.3), north + (isChapel ? length / 6 : metres(3.6)));
  place(floorCandelabrum(library), east - metres(1), 0, middle, -0.6);
  for (const z of [middle - metres(1.7), middle + metres(1.7)]) place(wallTorch(library), west, metres(1.8), z, Math.PI / 2);
  if (isChapel) place(altar(library), 0, 0, south, Math.PI);
  else place(lectern(library), metres(0.5), 0, middle + metres(1.8), Math.PI + 0.4);
  place(woodenDoor(library), 0, 0, north);
  for (const side of [-1, 1]) {
    place(banner(library, { seed: seed(`banner ${side}`) }), side * metres(2.6), metres(3), north);
    place(banner(library, { seed: seed(`south banner ${side}`) }), side * metres(3), metres(2.6), south, Math.PI);
  }
  if (!isChapel) place(painting(library, { subject: 'landscape', seed: seed('landscape') }), east, metres(1.8), middle, -Math.PI / 2);

  const shadows = contactShadowsIn(object);
  if (shadows) object.add(shadows);

  const stone = (name: 'Flagstone floor' | 'Ashlar wall'): SideStone => ({ map: library.get(name).map!, span: library.span(name) });
  return { object, windows, stoneOf: ({ facing }) => stone(facing.z > 0.5 ? 'Flagstone floor' : 'Ashlar wall') };
}
