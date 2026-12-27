// Draws the globes that somebody has brushed past (src/clatter/globes.ts), turning: a thin ball over the one that is drawn
// with the room's furniture. There is nothing to draw, nor any picture painted, until the first is touched.
import * as THREE from 'three';
import { GLOBE, globesInPlay, type GlobeNow } from '../../clatter/globes';
import { globePicture } from '../../materials/furniture';
import { lightByCorner } from '../castleLight';
import { feature, type InSight } from '../feature';
import { lightAt } from './clatter';

/** As `globeOnStand` has it: how far its poles lean, and which way. */
const LEANS = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 5, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.41)));
/** Over the one beneath by so much, and well inside its ring of brass. */
const OVER = 1.012;
const UP = new THREE.Vector3(0, 1, 0);

export const globes = feature({
  name: 'globes',

  view: ({ materials: { library, light } }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Globes that turn';
    const meshes = new Map<GlobeNow['spot'], THREE.Mesh>();
    let material: THREE.MeshLambertMaterial | undefined;
    let inSight: InSight | undefined;
    const ball = new THREE.Sphere(new THREE.Vector3(), GLOBE.radius * OVER);
    const [stand, turn] = [new THREE.Quaternion(), new THREE.Quaternion()];

    function paint(): THREE.MeshLambertMaterial {
      const { colour, width, height } = globePicture(library.seed);
      const map = new THREE.DataTexture(colour, width, height);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.magFilter = map.minFilter = THREE.LinearFilter;
      map.needsUpdate = true;
      return lightByCorner(new THREE.MeshLambertMaterial({ map }), light);
    }
    function make({ spot }: GlobeNow): THREE.Mesh {
      const shape = new THREE.SphereGeometry(GLOBE.radius * OVER, 22, 14);
      const count = shape.getAttribute('position').count;
      const corner = lightAt(dressed, spot.room, { x: spot.x, y: spot.y + GLOBE.up, z: spot.z });
      shape.setAttribute('cornerLight', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => corner[i % 4]), 4));
      const mesh = new THREE.Mesh(shape, material ??= paint());
      mesh.position.set(spot.x, spot.y + GLOBE.up, spot.z);
      // Without this the sun would light it through the walls.
      mesh.receiveShadow = true;
      object.add(mesh);
      meshes.set(spot, mesh);
      return mesh;
    }
    return {
      object,
      showFor(seen) { inSight = { ...seen }; },
      move() {
        for (const now of globesInPlay(dressed)?.turned ?? []) {
          const mesh = meshes.get(now.spot) ?? make(now);
          mesh.visible = !inSight || inSight.sees(now.spot.room, ball.set(mesh.position, ball.radius));
          mesh.quaternion.copy(stand.setFromAxisAngle(UP, now.spot.turned)).multiply(LEANS).multiply(turn.setFromAxisAngle(UP, now.turn));
        }
      },
      dispose() {
        for (const mesh of meshes.values()) mesh.geometry.dispose();
        material?.map?.dispose();
        material?.dispose();
      },
    };
  },
});
