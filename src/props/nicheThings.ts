// What stands in a spiral stair's niche (#213), besides the house's beast in stone and its shield: a candle on an iron
// pan, a clay oil lamp, a small carved head and a clay jug. Each stands on its foot at height 0, its back to the niche's
// back at z = 0 and its front along +z, as anything against a wall does. The candle and the lamp burn: the light they
// give the steps is the castle's (`candles` in `src/castle/furnish.ts`); here are only their flames.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { NICHE_THING, type NicheThing } from '../nicheFitting';
import { metres } from '../scale';
import { addCandle, CANDLE, flame } from './candles';
import { at, ball, box, Parts, turned } from './parts';

/** Brown, so that no jug is a double of the silver there is to take (docs/FURNITURE.md, *No doubles*). */
const CLAY = new THREE.MeshStandardMaterial({ name: 'Clay', color: 0x7d4c30, roughness: 0.8 });

export function nicheThing(library: MaterialLibrary, kind: NicheThing): THREE.Group {
  const parts = new Parts(library);
  const z = NICHE_THING.out;
  const flames: THREE.Vector3[] = [];
  if (kind === 'Niche candle') {
    // A thick candle on a broad iron pan, burnt part of the way down.
    flames.push(addCandle(parts, 'Wrought iron', 0, 0, z, 1.6, NICHE_THING.candleFlame - 0.03 * 1.6));
  } else if (kind === 'Oil lamp') {
    // A shallow clay lamp, its spout towards the steps, on a small stone foot.
    // Its handle is behind it, so it stands a little further out.
    const z = NICHE_THING.out + metres(0.02);
    parts.add('Carved stone', turned([[0, 0], [0.05, 0], [0.05, 0.012], [0.03, 0.02], [0.03, 0.035], [0.045, 0.04], [0, 0.04]].map(([r, h]) => [metres(r), metres(h)] as const), 0, 0, z, 10));
    parts.addWith(CLAY, new THREE.SphereGeometry(metres(0.055), 10, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).rotateX(Math.PI).scale(1, 0.55, 1.25).translate(0, metres(0.07), z));
    parts.addWith(CLAY, new THREE.CylinderGeometry(metres(0.012), metres(0.016), metres(0.06), 8).rotateX(Math.PI / 2 - 0.25).translate(0, metres(0.072), z + metres(0.07)));
    parts.addWith(CLAY, new THREE.TorusGeometry(metres(0.022), metres(0.006), 5, 10, Math.PI).rotateY(Math.PI / 2).translate(0, metres(0.07), z - metres(0.065)));
    flames.push(at(0, NICHE_THING.lampFlame, z + metres(0.1)));
  } else if (kind === 'Carved head') {
    // A small head on a squared plinth, worn smooth: a face, a nose and a brow, and a fillet round the hair.
    const plinth = metres(0.1);
    parts.add('Carved stone', box(metres(0.16), plinth, metres(0.14), 0, plinth / 2, z));
    parts.add('Carved stone', turned([[0.045, 0], [0.04, 0.05], [0.06, 0.08], [0, 0.08]].map(([r, h]) => [metres(r), metres(h)] as const), 0, plinth, z, 12));
    const middle = plinth + metres(0.155);
    parts.add('Carved stone', ball(metres(0.075), 0, middle, z).scale(1, 1.25, 1.05).translate(0, -middle * 0.25, -z * 0.05));
    parts.add('Carved stone', box(metres(0.022), metres(0.05), metres(0.03), 0, middle - metres(0.012), z + metres(0.075)));
    parts.add('Carved stone', box(metres(0.1), metres(0.014), metres(0.03), 0, middle + metres(0.03), z + metres(0.062)));
    parts.add('Carved stone', new THREE.TorusGeometry(metres(0.076), metres(0.008), 5, 18).rotateX(Math.PI / 2 - 0.15).translate(0, middle + metres(0.06), z));
  } else {
    // A round-bellied clay jug with a lip and a handle.
    // Stood out a little further than the rest, for its handle is behind it.
    const r = metres(0.07);
    const out = z + r * 0.6;
    parts.addWith(CLAY, turned([[0, 0], [0.8, 0], [0.75, 0.2], [1, 0.9], [0.95, 1.5], [0.55, 2.2], [0.5, 2.7], [0.68, 3.1], [0.6, 3.1], [0.4, 2.7], [0, 2.5]].map(([a, h]) => [a * r, h * r] as const), 0, 0, out, 10));
    parts.addWith(CLAY, new THREE.TorusGeometry(r * 0.75, r * 0.13, 6, 14, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).rotateY(Math.PI / 2).translate(0, r * 1.75, out - r * 0.7));
  }
  const group = parts.build(kind);
  for (const place of flames) group.add(flame(CANDLE.flame * (kind === 'Oil lamp' ? 1.2 : 1.1), place));
  return group;
}
