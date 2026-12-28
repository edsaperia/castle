// The crooked hook that Foxhall's crown hangs from (#407), and what it is fixed to: an arm from the tall back of a chair, whose
// sitter's every breath it goes with. Measured in grid units, with 0 on the floor by the wall behind the table, x to the right
// of whoever stands behind the sitter, and z out from the wall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialLibrary } from '../materials/library';
import { CROWN_HUNG } from '../minigames/paw/measures';
import { metres } from '../scale';
import { BELL_HUNG } from '../castle/crownHook';
import { lootMaterial } from '../castle/lootGlow';
import { crown } from './crown';
import { HANGING_BAR } from './hangingBar';
import { thingShape } from './playThings';
import { bar, box, Parts } from './parts';

/** The chair's back: its posts to either side of the sitter, how high, and how far out from the wall. */
export const CHAIR = { aside: metres(0.27), high: metres(1.06), out: metres(0.96) } as const;
/** Where the arm leaves its left post, over the floor. */
export const ARM_UP = metres(0.9);

/** How far out from the wall one hangs who sleeps over the bell, his face over the wire. */
export const BAR_OUT = metres(0.5);
/** And so much lower than anywhere else, for his face to be in the picture. */
export const BAR_LOWER = metres(0.28);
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
/** The keys' hook is twice as thick as the crown's: two new players took a thin one for a line in the air. */
export const BELT_WIRE = metres(0.02);
/** The dark edge round it, drawn from behind, so far out: it is seen before a pale wall and a pale tabard. */
export const EDGE = metres(0.007);
/** From where it begins, by the sleeper's side, to his belt: so far along, down, and in towards him. */
const TO_BELT = new THREE.Vector3(metres(0.41), metres(-0.205), metres(-0.1));
/** What the keys' hook is held by, from its first point: a strap of leather that goes down to the sleeper's belt, and the plates of brass at both its ends. */
export function beltHook(root: { readonly x: number; readonly y: number }): { strap: THREE.BufferGeometry; plates: THREE.BufferGeometry } {
  const long = TO_BELT.length();
  const strap = new THREE.BoxGeometry(long, metres(0.045), metres(0.014)).translate(long / 2, 0, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), TO_BELT.clone().normalize()));
  const plate = (at: THREE.Vector3, radius: number) => new THREE.CylinderGeometry(radius, radius, metres(0.03), 14).rotateX(Math.PI / 2).translate(at.x, at.y, at.z);
  const plates = mergeGeometries([plate(new THREE.Vector3(), metres(0.036)), plate(TO_BELT, metres(0.03))])!;
  for (const one of [strap, plates]) one.translate(root.x, root.y, -metres(0.014));
  return { strap, plates };
}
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
