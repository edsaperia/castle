// The mouseholes at the foot of most rooms' walls (docs/WALLS.md). They come after the furniture and the doors, and keep clear
// of both. The eyes that open in one (`holeEyes.ts`) are drawn here: there is nothing to draw until the first do.
import * as THREE from 'three';
import { metres } from '../../scale';
import { feature } from '../feature';
import { HOLE_EYES, holeEyesInPlay, type HoleNow } from '../holeEyes';
import { makeMouseholes, type Mouseholes } from '../mouseholes';

declare module '../feature' {
  interface Made { mouseholes: Mouseholes }
}

const EYE = { radius: metres(0.036), apart: metres(0.062) } as const;

export const mouseholes = feature({
  name: 'mouseholes',
  make: makeMouseholes,

  view: () => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Eyes in mouseholes';
    const pairs = new Map<HoleNow['spot'], THREE.Group>();
    let kinds: { geometry: THREE.BufferGeometry; material: THREE.Material }[] | undefined;
    // Eyes shine by themselves in the dark: an amber ball, its dark middle, and a light in it.
    const make = () => {
      const flat = (radius: number, x: number, y: number, z: number) => new THREE.CircleGeometry(radius, 14).translate(x, y, z);
      kinds = ([[0xffc04a, EYE.radius, 0, 0], [0x0c0806, EYE.radius * 0.52, 0, 1], [0xffffff, EYE.radius * 0.18, 0.25, 2]] as const).map(([color, radius, aside, over]) => ({
        geometry: flat(radius, EYE.radius * aside, EYE.radius * aside, metres(0.012 + 0.003 * over)), material: new THREE.MeshBasicMaterial({ color }),
      }));
      return kinds;
    };
    function pairAt(spot: HoleNow['spot']): THREE.Group {
      const pair = new THREE.Group();
      for (const side of [-1, 1]) {
        const eye = new THREE.Group();
        eye.position.x = side * EYE.apart;
        for (const { geometry, material } of kinds ?? make()) eye.add(new THREE.Mesh(geometry, material));
        pair.add(eye);
      }
      pair.position.set(spot.x, spot.y + HOLE_EYES.up, spot.z);
      pair.rotation.y = Math.atan2(spot.out[0], spot.out[1]);
      object.add(pair);
      pairs.set(spot, pair);
      return pair;
    }
    return {
      object,
      move() {
        const open = holeEyesInPlay(dressed)?.open ?? [];
        for (const [spot, pair] of pairs) pair.visible = open.some((one) => one.spot === spot);
        for (const now of open) {
          const pair = pairs.get(now.spot) ?? pairAt(now.spot);
          for (const eye of pair.children) eye.scale.y = Math.max(0.05, now.open);
        }
      },
      dispose() {
        for (const { geometry, material } of kinds ?? []) {
          geometry.dispose();
          material.dispose();
        }
      },
    };
  },
});
