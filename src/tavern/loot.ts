// What the crew bring back, on the table: the same shapes that were taken in the castle, in the tavern's light.
import * as THREE from 'three';
import { isGreatPrize, THING_SIZES, type ThingKind } from '../play/carry';
import type { MaterialLibrary } from '../materials/library';
import { crown } from '../props/crown';
import { thingShape } from '../props/playThings';
import { metres } from '../scale';
import { PLAN, TABLE } from './places';

const [GILDING, VELVET] = [0xf0b040, 0x7a1626];
/** The great prize is in the middle of the sheet, clear of the candle, and the rest are round it: metres from there, and turned by so much. */
const PRIZE = { x: 0.02, z: 0.03, across: 0.24 };
/** The sheet's half sizes, in metres, and a little over: a book may lie across its edge. */
const SHEET = { across: PLAN.wide / 2 + 0.05, deep: PLAN.high / 2 + 0.05 };
/** Between two things, in metres. */
const APART = 0.012;

interface Size { readonly reach: number; readonly tall: number }

/** How far a shape reaches from its middle over the table, to its furthest corner, and how tall it is, in metres. */
function sizeOf(shape: THREE.BufferGeometry): Size {
  const at = shape.getAttribute('position');
  let [reach, tall] = [0, 0];
  for (let i = 0; i < at.count; i++) [reach, tall] = [Math.max(reach, Math.hypot(at.getX(i), at.getZ(i))), Math.max(tall, at.getY(i))];
  return { reach: reach / metres(1), tall: tall / metres(1) };
}

/**
 * Where things of these sizes each stand on the sheet, in metres from its middle: as near the great prize, which is in the
 * middle, as they fit, the largest first, and a tall one not before it, where it would hide it. One that no longer fits has no place.
 */
function placesFor(sizes: readonly Size[]): ({ x: number; z: number } | undefined)[] {
  const taken = [{ x: PRIZE.x, z: PRIZE.z, reach: PRIZE.across / 2 }];
  const places: ({ x: number; z: number } | undefined)[] = sizes.map(() => undefined);
  const order = sizes.map((size, i) => ({ i, ...size })).sort((a, b) => b.reach - a.reach || a.i - b.i);
  for (const { i, reach, tall } of order) {
    let best: { x: number; z: number; far: number } | undefined;
    for (let x = -SHEET.across + reach; x <= SHEET.across - reach; x += 0.01) {
      for (let z = -SHEET.deep + reach; z <= SHEET.deep - reach; z += 0.01) {
        const far = Math.hypot(x - PRIZE.x, z - PRIZE.z) + Math.max(0, z - PRIZE.z) * tall * 25;
        if (best && far >= best.far) continue;
        if (taken.every((other) => Math.hypot(x - other.x, z - other.z) >= reach + other.reach + APART)) best = { x, z, far };
      }
    }
    if (!best) continue;
    places[i] = { x: best.x, z: best.z };
    taken.push({ x: best.x, z: best.z, reach });
  }
  return places;
}

/** Over the table, on the sheet, in metres. */
const ON_SHEET = 0.006;

/** Puts things on the plan, in the tavern's metres. `lit` gives a material in its light. */
export function createLoot(kinds: readonly ThingKind[], lit: (look: THREE.MeshLambertMaterialParameters) => THREE.Material): THREE.Group {
  const group = new THREE.Group();
  group.position.set(PLAN.at[0], TABLE.top + ON_SHEET, PLAN.at[1]);
  const small = lit({ vertexColors: true });
  const scale = 1 / metres(1);
  const shapes = kinds.flatMap((kind) => (isGreatPrize(kind) ? [] : [thingShape(kind)]));
  const places = placesFor(shapes.map(sizeOf));
  shapes.forEach((shape, i) => {
    const place = places[i];
    if (!place) return shape.dispose();
    const thing = new THREE.Mesh(shape, small);
    thing.position.set(place.x, 0, place.z);
    // Put down, and not set out.
    thing.rotation.y = 0.35 + i * 0.9;
    thing.scale.setScalar(scale);
    group.add(thing);
  });
  const prize = kinds.find(isGreatPrize);
  if (prize && prize !== 'Crown') {
    const thing = new THREE.Mesh(thingShape(prize), small);
    thing.position.set(PRIZE.x, 0, PRIZE.z);
    thing.rotation.y = 0.35;
    // As large as it is, where the sheet has the space for it.
    thing.scale.setScalar(scale * Math.min(1, (metres(PRIZE.across) / 2) / THING_SIZES[prize].radius));
    group.add(thing);
  }
  if (prize === 'Crown') {
    const gold = lit({ color: GILDING, side: THREE.DoubleSide });
    // The castle's own crown, all of one gold: its textures would be made for this alone.
    const one = crown({ seed: 1, span: () => 1, get: () => gold } as unknown as MaterialLibrary, { diameter: metres(PRIZE.across), height: metres(PRIZE.across) });
    one.traverse((part) => {
      if (!(part instanceof THREE.Mesh) || part.material === gold) return;
      const { name, color } = part.material as THREE.MeshStandardMaterial;
      part.material = lit({ color: name === 'Velvet' ? VELVET : color.clone().multiplyScalar(1.8) });
    });
    one.position.set(PRIZE.x, 0, PRIZE.z);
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
