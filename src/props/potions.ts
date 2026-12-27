// Six bottles that nobody takes for one another, by shape as well as by what is in them, for the recipe
// (`src/minigames/recipe/`). Only shapes: each stands about its own middle, a unit and three quarters high, y up.
import * as THREE from 'three';

type Profile = readonly (readonly [radius: number, height: number])[];
/** What is in each, and the line round it from the foot to the lip. */
export const POTIONS: readonly { readonly name: string; readonly colour: number; readonly glass: Profile }[] = [
  { name: 'crimson', colour: 0xd0202c, glass: [[0, -0.85], [0.34, -0.85], [0.52, -0.6], [0.55, -0.35], [0.46, -0.05], [0.2, 0.15], [0.14, 0.3], [0.14, 0.58]] },
  { name: 'emerald', colour: 0x1f9d4d, glass: [[0, -0.85], [0.4, -0.85], [0.42, -0.8], [0.42, 0.12], [0.36, 0.24], [0.16, 0.32], [0.15, 0.58]] },
  { name: 'violet', colour: 0x8a3fc4, glass: [[0, -0.85], [0.56, -0.85], [0.58, -0.78], [0.13, 0.3], [0.13, 0.58]] },
  { name: 'amber', colour: 0xf08a1d, glass: [[0, -0.85], [0.2, -0.85], [0.3, -0.72], [0.46, -0.05], [0.48, 0.12], [0.36, 0.3], [0.16, 0.36], [0.16, 0.58]] },
  { name: 'milk', colour: 0xf4efe2, glass: [[0, -0.85], [0.36, -0.85], [0.42, -0.68], [0.36, -0.48], [0.24, -0.38], [0.4, -0.18], [0.42, 0], [0.32, 0.2], [0.14, 0.3], [0.14, 0.58]] },
  { name: 'ink', colour: 0x45435a, glass: [[0, -0.85], [0.22, -0.85], [0.24, -0.8], [0.24, 0.3], [0.15, 0.4], [0.15, 0.58]] },
];

export const potion = ({ glass }: { readonly glass: Profile }): THREE.BufferGeometry => new THREE.LatheGeometry(glass.map(([x, y]) => new THREE.Vector2(x, y)), 22);
/** Its cork, and the collar under it. */
export const cork = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.15, 0.12, 0.3, 12).translate(0, 0.7, 0);
export const collar = (): THREE.BufferGeometry => new THREE.TorusGeometry(0.16, 0.045, 7, 18).rotateX(Math.PI / 2).translate(0, 0.52, 0);

/** An iron pot seen from above: its wall, which is round, with a thick lip; z up, its foot on 0. */
export const pot = (size: number, deep: number): THREE.BufferGeometry => new THREE.LatheGeometry([[size * 0.55, 0], [size * 0.92, deep * 0.35], [size * 0.9, deep * 0.85], [size, deep], [size * 0.96, deep * 1.08], [size * 0.84, deep], [size * 0.8, deep * 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 36).rotateX(Math.PI / 2);
