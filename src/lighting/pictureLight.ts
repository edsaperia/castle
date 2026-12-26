import * as THREE from 'three';
import type { Colour } from '../sky/colour';
import type { WindowPane } from './shaft';

/** Where a window's light goes, as `shaftMatrix` gives it, and what light it is. */
interface Beam { matrix: THREE.Matrix4; travel: THREE.Vector3; length: number; colour: Colour; strength: number; pane: WindowPane }

export interface PictureLight {
  object: THREE.Object3D;
  show(beam: Beam | undefined): void;
  dispose(): void;
}

const OUTSIDE_IS_LIT = 'directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;';
const OUTSIDE_IS_DARK = 'directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : vec3( 0.0 );';

/**
 * Three.js lights the rest of a lamp's cone in plain white round its picture. A window lets no light through its wall,
 * so this makes that part dark. It changes only lamps that have a picture. Returns whether it is in place.
 */
export function darkenRoundPictures(): boolean {
  const chunks = THREE.ShaderChunk as Record<string, string>;
  chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(OUTSIDE_IS_LIT, OUTSIDE_IS_DARK);
  return chunks.lights_fragment_begin.includes(OUTSIDE_IS_DARK);
}
darkenRoundPictures();

/** How far off the lamp stands: so far that its light is as good as parallel, like the sun's. */
const FAR_OFF = 400;
/** The shadows start this far along the light, so that the glass, at 0, does not stand in its own light. */
const PAST_GLASS = 0.01;

/** A lamp that throws a window's picture into the room exactly along the sky's light, with shadows. */
export function createPictureLight(picture: THREE.Texture): PictureLight {
  const lamp = new THREE.SpotLight(0xffffff, 0, 0, 0.05, 0, 0);
  lamp.map = picture;
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 1024);
  lamp.shadow.bias = -0.003;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 2;
  const { camera, matrix: toPicture } = lamp.shadow;
  // The shadow's view is the shaft itself: across and up the pane, and along the light. Three.js would aim a square cone.
  const [projection, onlyView] = [new THREE.Matrix4(), new THREE.Matrix4()];
  lamp.shadow.updateMatrices = () => {
    camera.projectionMatrix.copy(projection);
    camera.projectionMatrixInverse.copy(projection).invert();
    lamp.shadow.getFrustum().setFromProjectionMatrix(onlyView);
  };
  const group = new THREE.Group();
  group.add(lamp, lamp.target);

  return {
    object: group,
    show(beam) {
      // Kept in the scene at no strength when there is no light: a change in the number of lamps rebuilds every material.
      lamp.intensity = beam?.strength ?? 0;
      if (!beam) return;
      const { matrix, travel, length, colour, pane } = beam;
      lamp.color.setHex(colour);
      const middle = new THREE.Vector3(0.5, 0.5, 0).applyMatrix4(matrix);
      lamp.target.position.copy(middle);
      lamp.position.copy(middle).addScaledVector(travel, -FAR_OFF);
      lamp.angle = Math.atan(Math.hypot(pane.width, pane.height) / FAR_OFF);
      // The wall the light lands on is within the view, so what is beyond it stays dark.
      const depth = length * 1.1 + 0.2;
      toPicture.makeScale(1, 1, 1 / depth).setPosition(0, 0, -PAST_GLASS / depth).multiply(matrix.clone().invert());
      camera.matrixWorldInverse.copy(matrix).invert();
      camera.matrixWorld.copy(matrix);
      projection.set(2, 0, 0, -1, 0, 2, 0, -1, 0, 0, 2 / depth, -1 - (2 * PAST_GLASS) / depth, 0, 0, 0, 1);
      onlyView.multiplyMatrices(projection, camera.matrixWorldInverse);
    },
    dispose() { lamp.dispose(); },
  };
}
