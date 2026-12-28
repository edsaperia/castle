// A white goose of a house that is out on the water, made of the copper goose's shapes (`copperWork.ts`): swimming, and with
// her neck out before her in the air, and one wing that is spread. Coloured by corner, with no texture, for she is only ever
// seen from far off. She looks along -z, as everybody here does at a yaw of 0, and her place is on the water's surface.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wholeGoose } from './copperWork';

const [WHITE, SHADE, BEAK, EYE, SCARF, TIP] = ['#f4f1e8', '#d9d6cf', '#ef8b22', '#1b1a1d', '#b3262e', '#5a5860'].map((colour) => new THREE.Color(colour));
/** What of her is under the water, as a share of her height. */
const SITS = 0.1;
/** Where her neck comes out of her breast, and how far it goes down in the air, in radians. */
const [NECK, OUT] = [[0.27, 0.32], 0.85] as const;

/** One shape in a colour, or shaded from one to another by a place's own share. */
function coloured(shape: THREE.BufferGeometry, colour: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry {
  const own = shape.index ? shape.toNonIndexed() : shape;
  own.deleteAttribute('uv');
  const place = own.getAttribute('position');
  own.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: place.count }, (_, i) => colour(place.getX(i), place.getY(i), place.getZ(i)).toArray()).flat(), 3));
  return own;
}

/** A goose 1 high from her breast's foot to the top of her head. */
export function whiteGoose(isFlying: boolean): THREE.BufferGeometry {
  const { shapes: [body, neck, head, ...wings], polished, eyes } = wholeGoose(1);
  // The head keeps level at the end of the neck.
  const turned = (shape: THREE.BufferGeometry, isHead: boolean) => {
    if (!isFlying) return shape;
    if (isHead) shape.translate(-0.42, -0.88, 0).rotateZ(OUT).translate(0.42, 0.88, 0);
    return shape.translate(-NECK[0], -NECK[1], 0).rotateZ(-OUT).translate(NECK[0], NECK[1], 0);
  };
  const scarf = new THREE.TorusGeometry(0.095, 0.036, 6, 14).rotateX(Math.PI / 2).rotateZ(-0.5).translate(0.42, 0.5, 0);
  const white = () => WHITE;
  const parts = [
    coloured(body, (_x, y) => WHITE.clone().lerp(SHADE, Math.max(0, 0.35 - y) * 2.2)),
    ...wings.map((wing) => coloured(wing, (x) => (x < -0.42 ? TIP.clone().lerp(SHADE, 0.55) : SHADE))),
    coloured(turned(neck, false), white), coloured(turned(head, true), white), coloured(turned(scarf, false), () => SCARF),
    ...polished.map((shape) => coloured(turned(shape, true), () => BEAK)),
    ...eyes.map((shape) => coloured(turned(shape, true), () => EYE)),
  ];
  return mergeGeometries(parts).translate(0, -SITS, 0).rotateY(Math.PI / 2);
}

/** Her right wing spread out, from the shoulder, which is at the origin; the left is its mirror image. */
export function gooseWing(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.14);
  shape.quadraticCurveTo(0.42, 0.24, 0.92, 0.02);
  shape.quadraticCurveTo(0.7, -0.12, 0.5, -0.17);
  shape.quadraticCurveTo(0.22, -0.26, 0, -0.24);
  shape.closePath();
  return coloured(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2), (x) => (x > 0.72 ? TIP : WHITE));
}
/** Her shoulders are here, to each side, over the water. */
export const SHOULDER = { aside: 0.2, up: 0.36 } as const;

/** What she leaves on the water behind her: two lines that part, `1` long, thinnest at their ends. */
export function gooseWake(): THREE.BufferGeometry {
  const line = (side: number) => [[0.12 * side, 0, 0.1], [0.62 * side, 0, 1], [0.28 * side, 0, 0.1]];
  const places = [1, -1].flatMap((side) => line(side)).flat();
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(places, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3));
}
