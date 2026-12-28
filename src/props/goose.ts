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

/** Her neck as she sits: from her breast to her head, with her head up, and laid back along her side to under her wing. */
const UP = [[0.27, 0.3, 0], [0.44, 0.46, 0], [0.43, 0.62, 0], [0.36, 0.75, 0], [0.41, 0.88, 0]] as const;
const UNDER = [[0.27, 0.3, 0], [0.4, 0.46, 0.05], [0.3, 0.6, 0.12], [0.1, 0.56, 0.2], [-0.08, 0.47, 0.22]] as const;

/** One who sits by the fire in a striped nightcap, which was an egg's: her head as far `up`, 0 to 1, from under her wing. Her eyes are open when it is past half way. */
export function sittingGoose(up: number): THREE.BufferGeometry {
  const { shapes: [body, , , ...wings] } = wholeGoose(1);
  const line = new THREE.CatmullRomCurve3(UP.map((high, k) => new THREE.Vector3(...high).lerp(new THREE.Vector3(...UNDER[k]), 1 - up)));
  const neck = new THREE.TubeGeometry(line, 14, 0.066, 10);
  const place = neck.getAttribute('position');
  // It is thickest where it comes out of the breast.
  for (let i = 0; i <= 14; i++) {
    const [middle, thick] = [line.getPointAt(i / 14), 1.9 - 0.9 * Math.min(1, i / 6)];
    for (let j = i * 11; j < (i + 1) * 11; j++) place.setXYZ(j, middle.x + (place.getX(j) - middle.x) * thick, middle.y + (place.getY(j) - middle.y) * thick, middle.z + (place.getZ(j) - middle.z) * thick);
  }
  neck.computeVertexNormals();
  // Her head looks on along her neck when it is down, and before her when it is up.
  const at = line.getPointAt(1);
  const looks = new THREE.Vector3(-0.8, -0.45, 0.1).lerp(new THREE.Vector3(1, -0.12, 0), up).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), looks);
  const onHead = (shape: THREE.BufferGeometry) => shape.applyQuaternion(turn).translate(at.x, at.y, at.z);
  const bill = new THREE.ConeGeometry(0.058, 0.24, 10).scale(1, 1, 0.8).rotateZ(-Math.PI / 2).translate(0.19, -0.02, 0);
  const cap = [[0.125, 0], [0.118, 0.06], [0.095, 0.13], [0.065, 0.2], [0.03, 0.27]];
  const parts = [
    coloured(body, (_x, y) => WHITE.clone().lerp(SHADE, Math.max(0, 0.35 - y) * 2.2)),
    ...wings.map((wing) => coloured(wing, (x) => (x < -0.42 ? TIP.clone().lerp(SHADE, 0.55) : SHADE))),
    // The wing that she has over her beak, laid back where it was as she looks up.
    coloured(new THREE.SphereGeometry(0.2, 18, 12).scale(1.3, 0.62, 0.2).rotateZ(0.2).rotateX(-0.35 * (1 - up)).translate(-0.26 + 0.12 * up, 0.42 - 0.07 * up, 0.33 - 0.12 * up), (x) => (x < -0.44 ? TIP.clone().lerp(SHADE, 0.55) : SHADE)),
    coloured(neck, () => WHITE),
    coloured(onHead(new THREE.SphereGeometry(0.105, 14, 10).scale(1.2, 0.98, 0.9)), () => WHITE), coloured(onHead(bill), () => BEAK),
    ...[1, -1].map((side) => coloured(onHead(new THREE.SphereGeometry(0.021, 8, 6).scale(1.3, up > 0.5 ? 1.3 : 0.25, 1).translate(0.045, 0.025, side * 0.09)), () => EYE)),
    ...cap.slice(1).map((ring, k) => coloured(onHead(new THREE.LatheGeometry([cap[k], ring].map(([r, h]) => new THREE.Vector2(r, h)), 12).rotateZ(0.35).translate(-0.02, 0.045, 0)), () => (k % 2 ? WHITE : SCARF))),
    coloured(onHead(new THREE.SphereGeometry(0.04, 8, 6).translate(-0.125, 0.31, 0)), () => WHITE),
  ];
  return mergeGeometries(parts).rotateY(Math.PI / 2);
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
