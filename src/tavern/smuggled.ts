// The long shot's five pieces (#276) as they stand about the tavern beforehand, where a sharp player may see them and
// nobody says a word: a pair of skis, a lute, a bottle of wine, a coil of washing line and an umbrella. They are first in
// the harbour, which is told before Goosemere; after that they are the crew's own, and stand about in the inn, the lodge
// and the hotel too, never in the same places. In the lodge the skis are among other skis.
import * as THREE from 'three';
import { bottleShape, lineShape, luteShape, skisShape, umbrellaShape } from '../props/longShot';
import { metres } from '../scale';
import type { TavernName } from './taverns';

type Piece = 'skis' | 'lute' | 'bottle' | 'line' | 'umbrella';
/** Where a piece stands, in the tavern's metres (`places.ts`): its foot, and how far it is turned about the upright, in radians. */
interface Spot { readonly at: readonly [number, number, number]; readonly turn: number; /** Stood up on its edge, to hang on a wall. */ readonly isHung?: boolean }

const SHAPES: Readonly<Record<Piece, () => THREE.BufferGeometry>> = { skis: skisShape, lute: luteShape, bottle: bottleShape, line: lineShape, umbrella: umbrellaShape };

/** Where each piece stands in each tavern that has them, clear of what the room's picture has there. */
export const SMUGGLED: Readonly<Partial<Record<TavernName, Readonly<Record<Piece, Spot>>>>> = {
  harbour: {
    // Against the wall by the door, where nobody in a harbour has use for skis.
    skis: { at: [-2.05, 0, 0.1], turn: Math.PI / 2 },
    // Propped by the crate in the corner, its belly to the room.
    lute: { at: [2.0, 0, -0.15], turn: -0.6 },
    // On the table by Fox's paw, a hand's breadth off the plan, where its pawns and lines come later.
    bottle: { at: [-0.66, 0.74, 0.3], turn: 0 },
    // Hung on the wall by the life ring, as if it were the harbour's own.
    line: { at: [-2.0, 1.1, -1.78], turn: 0, isHung: true },
    // Leaning beside the lute.
    umbrella: { at: [2.45, 0, -0.45], turn: 0.3 },
  },
  inn: {
    // By the hearth, among the pans.
    skis: { at: [2.4, 0, -1.35], turn: -0.5 },
    // In the corner that the fire does not reach.
    lute: { at: [-2.05, 0, -0.35], turn: 0.6 },
    // Among the innkeeper's own, on the mantel.
    bottle: { at: [1.62, 1.12, -1.55], turn: 0 },
    line: { at: [-2.35, 1.2, -1.72], turn: 0, isHung: true },
    // Drying before the fire.
    umbrella: { at: [1.55, 0, -1.0], turn: 0.3 },
  },
  lodge: {
    // Beside the lodge's own pair, which are crossed on the wall: here nobody would look twice.
    skis: { at: [2.45, 0, -1.6], turn: -0.2 },
    // Before the logs.
    lute: { at: [1.72, 0, -0.95], turn: -0.4 },
    // Behind the candle, among the supper.
    bottle: { at: [-0.28, 0.74, -0.52], turn: 0 },
    line: { at: [1.28, 1.15, -1.75], turn: 0, isHung: true },
    umbrella: { at: [-2.1, 0, -0.55], turn: 0.3 },
  },
  hotel: {
    // Against the white panels, as if a porter had only just put them down.
    skis: { at: [-2.0, 0, -1.3], turn: 0.6 },
    // Under the palm.
    lute: { at: [1.75, 0, -1.3], turn: -0.5 },
    // On the cloth's near edge, by Fox's glass, where it is before nobody's face: in the ice bucket it stood before Bat's.
    bottle: { at: [-0.51, 0.8, 0.54], turn: 0 },
    line: { at: [2.3, 1.5, -1.7], turn: 0, isHung: true },
    umbrella: { at: [-2.35, 0, -0.7], turn: 0.3 },
  },
};

/** The pieces in a tavern that has them, each in the tavern's light; nothing in one that has not. */
export function createSmuggled(tavern: TavernName, lit: (look: THREE.MeshLambertMaterialParameters) => THREE.Material): THREE.Group | undefined {
  const spots = SMUGGLED[tavern];
  if (!spots) return undefined;
  const group = new THREE.Group();
  group.name = 'the long shot, in pieces';
  const material = lit({ vertexColors: true });
  // The shapes are in grid units; the tavern is in metres.
  const scale = 1 / metres(1);
  for (const [piece, { at, turn, isHung }] of Object.entries(spots) as [Piece, Spot][]) {
    const mesh = new THREE.Mesh(SHAPES[piece](), material);
    mesh.name = piece;
    mesh.scale.setScalar(scale);
    mesh.position.set(...at);
    mesh.rotation.set(isHung ? Math.PI / 2 : 0, turn, 0, 'YXZ');
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

export function disposeSmuggled(group: THREE.Group): void {
  for (const child of group.children) (child as THREE.Mesh).geometry.dispose();
}
