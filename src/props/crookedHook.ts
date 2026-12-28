// The crooked hook that Foxhall's crown hangs from (#407), and what it is fixed to: an arm from the tall back of a chair, whose
// sitter's every breath it goes with. Measured in grid units, with 0 on the floor by the wall behind the table, x to the right
// of whoever stands behind the sitter, and z out from the wall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { lootMaterial } from '../castle/lootGlow';
import { crown } from './crown';
import { HANGING_BAR } from './hangingBar';
import { thingShape } from './playThings';
import { bar, box, Parts } from './parts';

/** The crown as it hangs, by the ring over its cross; its middle is so far behind the wire, which it hides none of. */
export const CROWN_HUNG = { diameter: metres(0.26), height: metres(0.24), link: metres(0.012), behind: metres(0.15) } as const;

/** The chair's back: its posts to either side of the sitter, how high, and how far out from the wall. */
export const CHAIR = { aside: metres(0.27), high: metres(1.06), out: metres(0.96) } as const;
/** Where the arm leaves its left post, over the floor. */
export const ARM_UP = metres(0.9);

/** How far out from the wall one hangs who sleeps over the bell, his face over the wire; and the bell as it hangs there, by the stone on top of its frame. */
export const BAR_OUT = metres(0.5);
/** And so much lower than anywhere else, for his face to be in the picture. */
export const BAR_LOWER = metres(0.28);
export const BELL_HUNG = { height: metres(0.415), link: metres(0.012), behind: metres(0.17) } as const;
/** What each hook's arm comes from: the left post of the chair, or that end of the bar. */
export const ARMS = { hung: [-CHAIR.aside, ARM_UP, CHAIR.out], 'from a bar': [metres(-HANGING_BAR.half + 0.08), metres(HANGING_BAR.high) - BAR_LOWER, BAR_OUT] } as const;

export function chairBack(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const { aside, high, out } = CHAIR;
  const thick = metres(0.055);
  for (const side of [-1, 1]) {
    parts.add('Rough timber', box(thick, high, thick, side * aside, high / 2, out));
    parts.add('Gilding', new THREE.SphereGeometry(thick * 0.8, 10, 8).translate(side * aside, high + thick * 0.5, out));
  }
  parts.add('Rough timber', box(aside * 2, metres(0.09), thick * 0.7, 0, high - metres(0.07), out));
  return parts.build('Chair back');
}

/** The wire, through its points, and the arm that it grows out of, from the chair's post to its first point, each in the hook's own plane: `up` over the floor and `out` from the wall. */
export function crookedWire(points: readonly { readonly x: number; readonly y: number }[], thick: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.filter((_, i) => i % 3 === 0 || i === points.length - 1).map(({ x, y }) => new THREE.Vector3(x, y, 0)));
  return new THREE.TubeGeometry(curve, 220, thick / 2, 7);
}
/** What the keys' hook grows out of, on a sleeper's belt: a boss, and a strap from there round to his back. */
export const beltHook = (root: { readonly x: number; readonly y: number }): THREE.BufferGeometry => mergeGeometries([
  new THREE.CylinderGeometry(metres(0.05), metres(0.06), metres(0.05), 12).rotateX(Math.PI / 2),
  new THREE.BoxGeometry(metres(0.36), metres(0.05), metres(0.012)).translate(metres(0.18), 0, 0).rotateY(0.75),
])!.translate(root.x, root.y, -metres(0.01));
export const armTo = (root: THREE.Vector3, post: THREE.Vector3): THREE.BufferGeometry => bar([post, new THREE.Vector3((post.x + root.x) / 2, Math.min(post.y, root.y) - metres(0.02), (post.z + root.z) / 2), root], metres(0.014), 12);

/** The crown on its ring, whose middle is at 0: it hangs behind the wire that goes through that. */
export function hangingCrown(library: MaterialLibrary, gap: number): THREE.Group {
  const head = crown(library, CROWN_HUNG);
  head.position.set(0, -gap - CROWN_HUNG.height - CROWN_HUNG.link, -CROWN_HUNG.behind);
  head.rotation.y = 0.3;
  return head;
}

/** The bell on its ring, as the crown is. */
export function hangingBell(gap: number): THREE.Group {
  const group = new THREE.Group();
  const material = lootMaterial();
  group.add(new THREE.Mesh(thingShape('Jewelled bell'), material));
  group.position.set(0, -gap - BELL_HUNG.height - BELL_HUNG.link, -BELL_HUNG.behind);
  group.rotation.y = 0.3;
  return group;
}
