// The drawing of the castle's flags, pennants and banners: those outside are two shapes however many they are, and each
// room's own are one more.
import * as THREE from 'three';
import { housesOf } from '../materials/flags';
import { texture } from '../materials/library';
import type { Surface } from '../materials/surface';
import { blowInWind, ClothMaker, createWind, type ClothLight } from '../props/cloths';
import { lightByCorner, type CastleLight } from './castleLight';
import type { CastleCloths, HungCloth } from './cloths';
import type { DressedCastle } from './dressCastle';

export interface ClothsView {
  /** To be drawn whenever the outside is. */
  outside: THREE.Object3D;
  /** To be drawn with their rooms, by room. */
  inRooms: ReadonlyMap<string, THREE.Object3D>;
  /** Moves them all: the time in seconds. */
  blow(seconds: number): void;
  dispose(): void;
}

/** The light in a room round a cloth, taken from the stone near it. */
function lightRound({ rooms, roomNumbers }: DressedCastle, room: string, { at: [x, y, z], height }: HungCloth): ClothLight {
  let [count, spill, sky] = [0, 0, 0];
  for (const { positions, light } of rooms.get(room) ?? []) {
    for (let i = 0; i < positions.length / 3; i++) {
      if (Math.hypot(positions[i * 3] - x, positions[i * 3 + 1] - z + height / 2, positions[i * 3 + 2] + y) > 1.6) continue;
      count++;
      spill += light[i * 4 + 2];
      sky += light[i * 4 + 3];
    }
  }
  const number = roomNumbers.get(room)!;
  return [number % 256, Math.floor(number / 256), count ? spill / count : 0, count ? sky / count : 60];
}

/** `sheet` is the `clothSheet` of the castle's seed. */
export function createClothsView(dressed: DressedCastle, { flown, hung, windWay }: CastleCloths, sheet: Surface, strength: number, light: CastleLight): ClothsView {
  const { seed } = dressed.plan;
  const houses = housesOf(seed);
  const map = texture(sheet.colour, sheet, true);
  const wind = createWind();
  wind.set(strength, windWay);
  const material = blowInWind(lightByCorner(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), light, false), wind);
  const meshOf = (maker: ClothMaker, name: string) => {
    const mesh = new THREE.Mesh(maker.build(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  };
  const place = ([x, y, z]: HungCloth['at']) => new THREE.Vector3(x, z, -y);

  const [flying, onWalls, overhead] = [new ClothMaker(), new ClothMaker(), new Map<string, ClothMaker>()];
  // Phases far from any pattern, so that no two neighbours move together.
  flown.forEach(({ at, ...cloth }, i) => flying.fly({ ...cloth, at: place(at), phase: i * 2.4 }));
  hung.forEach((cloth, i) => {
    const { room, at, facing, width, middles, house, cords } = cloth;
    const own = { at: place(at), facing: new THREE.Vector3(Math.cos(facing), 0, -Math.sin(facing)), width, middles, house, tail: houses[house].tail, phase: i * 2.4 };
    if (room === null) {
      onWalls.hang(own);
      return;
    }
    if (!overhead.has(room)) overhead.set(room, new ClothMaker());
    overhead.get(room)!.hang({ ...own, cords, light: lightRound(dressed, room, cloth) });
  });

  const outside = new THREE.Group();
  const banners = meshOf(onWalls, 'Banners');
  // Shadows are drawn once: a banner's hardly moves, but a flag's would be seen to stand still.
  banners.castShadow = true;
  outside.add(meshOf(flying, 'Flags and pennants'), banners);
  const inRooms = new Map([...overhead].map(([room, maker]) => [room, meshOf(maker, 'Banners overhead')] as const));
  return {
    outside, inRooms,
    blow: (seconds) => wind.blow(seconds),
    dispose() {
      outside.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      for (const mesh of inRooms.values()) mesh.geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
