// What the crew bring back, on the table: the same shapes that were taken in the castle, in the tavern's light.
import * as THREE from 'three';
import type { ThingKind } from '../play/carry';
import type { MaterialLibrary } from '../materials/library';
import { crown } from '../props/crown';
import { thingShape } from '../props/playThings';
import { metres } from '../scale';
import { PLAN, TABLE } from './places';

const [GILDING, VELVET] = [0xf0b040, 0x7a1626];
/** The crown is in the middle of the sheet, clear of the candle, and the rest are round it: metres from there, and turned by so much. */
const CROWN = { x: 0.02, z: 0.03, across: 0.24 };
type Spot = readonly [x: number, z: number, turn: number];
/** Books take the most room, so they have places of their own. */
const BOOKS: readonly Spot[] = [[0.32, -0.11, 1.35], [-0.29, 0.18, 1.7]];
const SMALL: readonly Spot[] = [[-0.19, -0.1, 1.2], [0.21, 0.2, 0.2], [-0.03, 0.25, -0.7], [0.35, 0.12, 0.9]];
/** Over the table, on the sheet, in metres. */
const ON_SHEET = 0.006;

/** Puts things on the plan, in the tavern's metres. `lit` gives a material in its light. */
export function createLoot(kinds: readonly ThingKind[], lit: (look: THREE.MeshLambertMaterialParameters) => THREE.Material): THREE.Group {
  const group = new THREE.Group();
  group.position.set(PLAN.at[0], TABLE.top + ON_SHEET, PLAN.at[1]);
  const small = lit({ vertexColors: true });
  const scale = 1 / metres(1);
  for (const [those, spots] of [[kinds.filter((kind) => kind === 'Book'), BOOKS], [kinds.filter((kind) => kind !== 'Book' && kind !== 'Crown'), SMALL]] as const) {
    those.slice(0, spots.length).forEach((kind, i) => {
      const thing = new THREE.Mesh(thingShape(kind as Exclude<ThingKind, 'Crown'>), small);
      const [x, z, turn] = spots[i];
      thing.position.set(x, 0, z);
      thing.rotation.y = turn;
      thing.scale.setScalar(scale);
      group.add(thing);
    });
  }
  if (kinds.includes('Crown')) {
    const gold = lit({ color: GILDING, side: THREE.DoubleSide });
    // The castle's own crown, all of one gold: its textures would be made for this alone.
    const one = crown({ seed: 1, span: () => 1, get: () => gold } as unknown as MaterialLibrary, { diameter: metres(CROWN.across), height: metres(CROWN.across) });
    one.traverse((part) => {
      if (!(part instanceof THREE.Mesh) || part.material === gold) return;
      const { name, color } = part.material as THREE.MeshStandardMaterial;
      part.material = lit({ color: name === 'Velvet' ? VELVET : color.clone().multiplyScalar(1.8) });
    });
    one.position.set(CROWN.x, 0, CROWN.z);
    one.rotation.y = 0.35;
    one.scale.setScalar(scale);
    group.add(one);
  }
  return group;
}

/** Lets its shapes go; the materials are the crew's. */
export function disposeLoot(loot: THREE.Object3D) {
  loot.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
  loot.removeFromParent();
}
