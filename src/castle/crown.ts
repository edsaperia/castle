// The great prize on its stand, in the middle of the top room: the crown, in the one castle that has it.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import type { GreatPrize } from '../play/carry';
import { crown, crownPedestal } from '../props/crown';
import { orreryParts } from '../props/lootThings';
import { thingShape } from '../props/playThings';
import { HOOK_UP, OUT, PAW, WIRE } from '../minigames/paw/measures';
import { bentWire, onWire } from '../minigames/paw/wire';
import { ARMS, armTo, chairBack, crookedWire, hangingBell, hangingCrown } from '../props/crookedHook';
import { AFTER_GLOW, lootMaterial } from './lootGlow';
import { metres } from '../scale';
import { CROWN_UP, type CrownHook } from './crownHook';
import { BELL_HUNG } from '../props/crookedHook';

/** How a great prize hangs from a crooked hook, if it does: Foxhall's crown, from the chair of whoever sleeps there; or Belfry Crag's bell, from the bar that he sleeps on. */
export type Hangs = 'hung' | 'from a bar';
/** Where the great prize is, on its floor. */
export type PrizePlace = readonly [x: number, y: number, z: number, how?: Hangs];
/** And the foot of it over that floor. */
export const prizeUp = (place: PrizePlace): number => (place[3] === 'hung' ? CROWN_UP : place[3] ? BELL_UP : STAND.height);

/** The bell's foot, as it hangs in the hook's first dip. */
const BELL_UP = HOOK_UP - metres(0.04) - BELL_HUNG.link - BELL_HUNG.height;

export const STAND = { radius: 0.21, height: 0.5 };
export const CROWN = { diameter: 0.22, height: 0.22 };

/** The space the stand and what is on it take, as the player meets it: an eight-sided block. */
export function prizeStand([x, y, z]: PrizePlace): THREE.BufferGeometry {
  const height = STAND.height + CROWN.height;
  return new THREE.CylinderGeometry(STAND.radius, STAND.radius, height, 8).translate(x, z + height / 2, -y);
}

/** The orrery is still turning, each planet at its own pace, as it was when it was left. Nothing else a castle has moves of itself, so its places are worked out here. */
export function turnPrize(prize: THREE.Object3D, seconds: number): void {
  if (!prize.visible) return;
  for (const part of prize.children) {
    const { rounds } = part.userData as { rounds?: number };
    if (!rounds) continue;
    part.rotation.y = -(((seconds * rounds) / 60) % 1) * Math.PI * 2;
    part.updateMatrix();
    part.updateMatrixWorld(true);
  }
}

export function standingPrize(library: MaterialLibrary, [x, y, z]: PrizePlace, kind: GreatPrize): THREE.Group {
  const group = new THREE.Group();
  const prize = kind === 'Crown' ? crown(library, CROWN) : new THREE.Group();
  const material = lootMaterial();
  if (kind === 'Orrery') prize.add(...orreryParts().map(({ shape, rounds }) => Object.assign(new THREE.Mesh(shape, material), { userData: { rounds } })));
  else if (kind !== 'Crown') prize.add(new THREE.Mesh(thingShape(kind), material));
  // Over its own glow.
  prize.traverse((one) => { one.renderOrder = AFTER_GLOW; });
  prize.name = 'Great prize';
  prize.position.y = STAND.height;
  group.add(crownPedestal(library, STAND), prize);
  group.position.set(x, z, -y);
  return group;
}

/** The hook is crooked for this castle by the round that its heist plays there: Foxhall's is the hardest. */
export const HOOK_ROUNDS = { hung: 3, 'from a bar': 2 } as const satisfies Record<Hangs, number>;

/** Hung from a crooked hook, that grows out of the chair of whoever sleeps before it, or comes down from his bar. */
export function hungPrize(library: MaterialLibrary, { at: [x, y], out: [ox, oy], base }: CrownHook, seed: number, how: Hangs = 'hung'): THREE.Group {
  const group = new THREE.Group();
  const hook = new THREE.Group();
  hook.name = 'Crooked hook';
  const own = bentWire(HOOK_ROUNDS[how], seed);
  const { points } = own;
  const steel = new THREE.MeshStandardMaterial({ color: 0xc4ccd6, roughness: 0.35, metalness: 0.7, name: 'Steel' });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0a94a, roughness: 0.35, metalness: 0.7, name: 'Gold' });
  const wire = new THREE.Mesh(crookedWire(points, WIRE), steel);
  wire.position.set(0, HOOK_UP, OUT.hook);
  const root = new THREE.Vector3(points[0].x, points[0].y + HOOK_UP, OUT.hook);
  const arm = new THREE.Mesh(armTo(root, new THREE.Vector3(...ARMS[how])), steel);
  // In its first dip.
  const hung = onWire(own, own.dips[0]);
  const { gap } = PAW[HOOK_ROUNDS[how]];
  const prize = new THREE.Group();
  prize.name = 'Great prize';
  prize.position.set(hung.x, HOOK_UP + hung.y - gap, OUT.hook);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(gap * 1.13 + WIRE / 2, gap * 0.13, 8, 30), gold);
  ring.rotation.y = 0.78;
  prize.add(ring, how === 'hung' ? hangingCrown(library, gap) : hangingBell(gap));
  hook.add(wire, arm, prize);
  if (how === 'hung') group.add(chairBack(library));
  group.add(hook);
  group.position.set(x, base, -y);
  group.rotation.y = Math.atan2(ox, -oy);
  return group;
}
