import * as THREE from 'three';
import { fitBanner, fitFlag, fitPennant, fitStreamers, STREAMERS, type Wall } from '../fitting';
import { clothSheet, housesOf } from '../materials/flags';
import { texture, type MaterialLibrary } from '../materials/library';
import { blowInWind, ClothMaker, createWind } from './cloths';
import { shared } from './shared';

export interface ClothOptions {
  /** How hard the wind blows, 0 to 1, as `Sky.wind`. */
  wind?: number;
  /** Whose arms are on it, of the three houses that the library's seed gives. */
  house?: number;
}

/** One piece of cloth by itself, with its own wind. `userData.blow` moves it: call it with the time in seconds. */
function piece(library: MaterialLibrary, name: string, wind: number, add: (maker: ClothMaker) => void): THREE.Group {
  const map = shared(library, 'cloths', () => {
    const sheet = clothSheet(library.seed);
    return texture(sheet.colour, sheet, true);
  });
  const own = createWind();
  // To the right, and a little towards whoever is looking.
  own.set(wind, -0.3);
  const material = blowInWind(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), own);
  material.name = 'Cloth';
  const maker = new ClothMaker();
  add(maker);
  const mesh = new THREE.Mesh(maker.build(), material);
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = name;
  group.userData.blow = own.blow;
  group.add(mesh);
  return group;
}

/** The largest banner that fits a wall. Its back is at z = 0, for the wall, and the foot of its cloth at height 0. */
export function bannerOnWall(library: MaterialLibrary, wall: Wall, { wind = 0.4, house = 0 }: ClothOptions = {}): THREE.Group | undefined {
  const fit = fitBanner(wall);
  if (!fit) return undefined;
  const { tail } = housesOf(library.seed)[house];
  return piece(library, 'Banner', wind, (maker) => maker.hang({ ...fit, at: new THREE.Vector3(0, fit.height, 0), facing: new THREE.Vector3(0, 0, 1), house, tail, phase: 1 }));
}

/** The largest flag or pennant for a pole as high as the space, flying along x. Its pole's foot is at the left of the space. */
export function flagOnPole(library: MaterialLibrary, space: Wall, { kind = 'Flag', wind = 0.4, house = 0 }: ClothOptions & { kind?: 'Flag' | 'Pennant' } = {}): THREE.Group | undefined {
  const fit = (kind === 'Flag' ? fitFlag : fitPennant)(space);
  return fit && piece(library, kind, wind, (maker) => maker.fly({ ...fit, kind, at: new THREE.Vector3(-fit.width / 2, 0, 0), house, phase: 1 }));
}

/** Pennants on poles in a row, as along a wall-walk: the castle's own house and its guests' in turn. */
export function streamers(library: MaterialLibrary, space: Wall, { wind = 0.4 }: ClothOptions = {}): THREE.Group | undefined {
  const fit = fitStreamers(space);
  return fit && piece(library, 'Streamers', wind, (maker) => {
    for (let i = 0; i < fit.repeats; i++) {
      const at = new THREE.Vector3(i * (fit.width + STREAMERS.apart) - fit.row / 2, 0, 0);
      maker.fly({ kind: 'Pennant', at, pole: fit.pole, width: fit.width, height: fit.height, house: i % 2 ? 1 + ((i >> 1) % 2) : 0, phase: i * 2.4 });
    }
  });
}
