import * as THREE from 'three';
import { hash01, smoothstep } from '../materials/noise';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { at, ball, bar, box, Parts, post, turned } from './parts';

const WAX = new THREE.MeshStandardMaterial({ color: 0xf0e4c4, roughness: 0.6, emissive: 0x6b3510, emissiveIntensity: 0.5, name: 'Wax' });
const PINE = new THREE.MeshStandardMaterial({ color: 0xa67f50, roughness: 0.9, name: 'Pine' });
const CLAY = new THREE.MeshStandardMaterial({ color: 0x7d4c30, roughness: 0.8, name: 'Clay' });
const FLAME = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, name: 'Flame' });

/** A soft round spot of light, shared by every flame. */
const GLOW = (() => {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot((i % size) + 0.5 - size / 2, Math.floor(i / size) + 0.5 - size / 2) / (size / 2);
    const light = (1 - smoothstep(0, 1, r)) ** 2 * 255;
    pixels.set([light, light * 0.62, light * 0.26, 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, name: 'Glow' });
})();

/** A drop-shaped flame one unit tall, red at its foot and nearly white in its middle. */
const FLAME_SHAPE = (() => {
  const profile = [[0, 0], [0.13, 0.07], [0.19, 0.2], [0.17, 0.38], [0.1, 0.62], [0.035, 0.85], [0, 1]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 10);
  const position = geometry.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  const [foot, middle, tip] = [new THREE.Color(0xff6a1c), new THREE.Color(0xffe08a), new THREE.Color(0xff8c1e)];
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const colour = foot.clone().lerp(middle, smoothstep(0, 0.3, y)).lerp(tip, smoothstep(0.45, 1, y));
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
})();

/** A flame standing on a point, with a glow round it. */
export function flame(height: number, position: THREE.Vector3): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Flame';
  group.position.copy(position);
  const body = new THREE.Mesh(FLAME_SHAPE, FLAME);
  body.scale.setScalar(height);
  const glow = new THREE.Sprite(GLOW);
  glow.scale.setScalar(Math.min(height * 4.5, height * 1.5 + metres(0.3)));
  glow.position.y = height * 0.4;
  group.add(body, glow);
  return group;
}

/** The warm light of a prop's flames: one lamp for them all, to spare a phone. `reach` is how far it shows. */
export function flameLight(strength: number, reach: number, position: THREE.Vector3): THREE.PointLight {
  const light = new THREE.PointLight(0xffa860, strength, reach, 1.6);
  light.name = 'Flame light';
  light.userData.strength = strength;
  light.position.copy(position);
  return light;
}

/**
 * Makes every flame under `root` flicker. Call the result with the time in seconds before each picture.
 * A flame only ever shrinks from its full size, so a prop never grows past the size it was asked for.
 */
export function createFlicker(root: THREE.Object3D): (seconds: number) => void {
  const flames: THREE.Object3D[] = [];
  const fires: ((seconds: number) => void)[] = [];
  const lights: THREE.PointLight[] = [];
  root.traverse((object) => {
    if (object.name === 'Flame') flames.push(object);
    if (object.name === 'Fire') fires.push(object.userData.burn as (seconds: number) => void);
    if (object instanceof THREE.PointLight && object.name === 'Flame light') lights.push(object);
  });
  const waver = (seconds: number, k: number) => {
    const phase = hash01(k, 7) * 100;
    return 0.5 + 0.22 * Math.sin(seconds * 7.3 + phase) + 0.17 * Math.sin(seconds * 12.7 + phase * 2) + 0.11 * Math.sin(seconds * 23.9 + phase * 3);
  };
  return (seconds) => {
    flames.forEach((object, k) => {
      const w = waver(seconds, k);
      object.scale.set(0.88 + 0.12 * (1 - w), 0.8 + 0.2 * w, 0.88 + 0.12 * (1 - w));
    });
    for (const burn of fires) burn(seconds);
    lights.forEach((light, k) => { light.intensity = (light.userData.strength as number) * (0.82 + 0.3 * waver(seconds, k + 500)); });
  };
}

export const CANDLE = { radius: metres(0.018), height: metres(0.13), flame: metres(0.055), pan: metres(0.045) };

/** A candle in its drip pan. The pan's foot is at the point given. Returns where its flame stands. */
export function addCandle(parts: Parts, metal: 'Wrought iron' | 'Gilding', x: number, y: number, z: number, size: number, height: number): THREE.Vector3 {
  const { radius, pan } = CANDLE;
  const s = size;
  parts.add(metal, turned([[0, 0], [pan * 0.4 * s, 0], [pan * s, 0.02 * s], [pan * s, 0.026 * s], [radius * 1.5 * s, 0.014 * s], [radius * 1.4 * s, 0.04 * s], [0, 0.04 * s]], x, y, z, 12));
  parts.addWith(WAX, new THREE.CylinderGeometry(radius * 0.94 * s, radius * s, height, 10).translate(x, y + 0.03 * s + height / 2, z));
  return at(x, y + 0.03 * s + height, z);
}

export interface ChandelierSize {
  /** Across the iron ring, its widest part. */
  diameter: number;
  /** From the ceiling hook to the lowest point. */
  height: number;
  candles: number;
}

/** An iron ring of candles hung on chains. Its top, at height 0, goes on the ceiling. */
export function chandelier(library: MaterialLibrary, {
  diameter = metres(1.6), height = metres(1.5), candles = 8,
}: Partial<ChandelierSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const radius = diameter / 2;
  const scale = diameter / metres(1.6);
  const [bandHeight, bandDepth] = [metres(0.07) * scale, metres(0.02) * scale];
  const bossDrop = metres(0.12) * scale;
  const ringY = -height + bossDrop;
  // A flat band, wide enough outside the candles for their pans to stay within it.
  parts.add('Wrought iron', turned([
    [radius - bandDepth, 0], [radius, 0], [radius, bandHeight], [radius - bandDepth, bandHeight], [radius - bandDepth, 0],
  ], 0, ringY, 0, 48));
  const spokes = 4;
  for (let k = 0; k < spokes / 2; k++) {
    parts.add('Wrought iron', box(diameter - bandDepth, metres(0.025) * scale, metres(0.03) * scale, 0, ringY + bandHeight * 0.4).rotateY((k * 2 * Math.PI) / spokes));
  }
  parts.add('Wrought iron', turned([
    [0, 0], [0.018, 0.012], [0.03, 0.03], [0.012, 0.045], [0.04, 0.06], [0.04, 0.09], [0.015, 0.11], [0, 0.13],
  ].map(([r, h]) => [r * scale, h * scale] as const), 0, -height));

  // Chains rise from the ring to a hub, and one goes on to the ceiling.
  const hubY = ringY + (height - bossDrop) * 0.62;
  const link = metres(0.055) * scale;
  const chain = (from: THREE.Vector3, to: THREE.Vector3) => {
    const along = to.clone().sub(from);
    const count = Math.max(2, Math.round(along.length() / (link * 0.72)));
    const turn = new THREE.Quaternion().setFromUnitVectors(at(0, 1, 0), along.clone().normalize());
    const stretch = along.length() / count / (link * 0.72);
    for (let k = 0; k < count; k++) {
      const middle = from.clone().addScaledVector(along, (k + 0.5) / count);
      // Six-sided rings, stretched to ovals, each at right angles to the last.
      parts.add('Wrought iron', new THREE.TorusGeometry(link * 0.32, link * 0.085, 4, 6)
        .scale(0.75, 1.32 * stretch, 1).rotateY((k % 2) * (Math.PI / 2)).applyQuaternion(turn).translate(middle.x, middle.y, middle.z));
    }
  };
  for (let k = 0; k < spokes; k++) {
    const angle = (k * 2 * Math.PI) / spokes;
    chain(at(Math.cos(angle) * (radius - bandDepth), ringY + bandHeight, Math.sin(angle) * (radius - bandDepth)), at(0, hubY, 0));
  }
  parts.add('Wrought iron', new THREE.SphereGeometry(metres(0.035) * scale, 10, 8).translate(0, hubY, 0));
  chain(at(0, hubY, 0), at(0, -metres(0.05) * scale, 0));
  parts.add('Wrought iron', turned([[0, -0.03], [0.012, -0.03], [0.035, -0.008], [0.035, 0], [0, 0]].map(([r, h]) => [r * scale, h * scale] as const)));

  const reach = radius - CANDLE.pan * scale;
  const flames = Array.from({ length: candles }, (_, k) => {
    // Set between the chains.
    const angle = ((k + 0.5) / candles) * 2 * Math.PI;
    const tall = CANDLE.height * scale * (0.7 + 0.4 * hash01(k, library.seed));
    return addCandle(parts, 'Wrought iron', Math.cos(angle) * reach, ringY + bandHeight * 0.8, Math.sin(angle) * reach, scale, tall);
  });
  const group = parts.build('Chandelier');
  for (const position of flames) group.add(flame(CANDLE.flame * scale, position));
  group.add(flameLight(1.7, metres(12), at(0, ringY + metres(0.35), 0)));
  return group;
}

export interface CandelabrumSize {
  /** From the ground to the tip of the tallest flame. */
  height: number;
  /** Across the arms, to the outer edges of the drip pans. */
  width: number;
  /** An odd number: one in the middle and the rest in pairs. */
  candles: number;
}

function candelabrum(library: MaterialLibrary, name: string, metal: 'Wrought iron' | 'Gilding', { height, width, candles }: CandelabrumSize, light: number): THREE.Group {
  const parts = new Parts(library);
  const pairs = Math.floor(candles / 2);
  const s = Math.min(1.25, width / metres(0.42));
  const [pan, flameHeight] = [CANDLE.pan * s, CANDLE.flame * s];
  const candleHeight = Math.min(CANDLE.height * s, height * 0.3);
  const stemTop = height - flameHeight - candleHeight - 0.03 * s;
  const thick = Math.max(height * 0.011, metres(0.008));
  const foot = Math.min(width * 0.36, height * 0.3);
  // Three bent feet, or a round base for one that stands on a table.
  const isTall = height > metres(0.9);
  if (isTall) {
    for (let k = 0; k < 3; k++) {
      const angle = Math.PI / 2 + (k * 2 * Math.PI) / 3;
      const out = (r: number, y: number) => at(Math.cos(angle) * r, y, Math.sin(angle) * r);
      parts.add(metal, bar([out(0, height * 0.13), out(foot * 0.55, height * 0.1), out(foot * 0.85, thick * 1.6), out(foot - thick, thick)], thick));
      parts.add(metal, ball(thick * 1.7, Math.cos(angle) * (foot - thick), thick * 1.7, Math.sin(angle) * (foot - thick)));
    }
  } else {
    parts.add(metal, turned([[0, 0], [foot, 0], [foot, height * 0.03], [foot * 0.7, height * 0.07], [foot * 0.3, height * 0.12], [0, height * 0.16]], 0, 0, 0, 20));
  }
  const stemFoot = isTall ? height * 0.09 : height * 0.1;
  parts.add(metal, post(thick * 1.25, stemTop - stemFoot, 0, stemFoot, 0, thick));
  for (const where of isTall ? [0.16, 0.42, 0.68] : [0.35]) {
    parts.add(metal, turned([[0, -2.6], [1.3, -2.2], [2.6, 0], [1.3, 2.2], [0, 2.6]].map(([r, h]) => [r * thick, h * thick] as const), 0, height * where, 0, 10));
  }

  const flames = [addCandle(parts, metal, 0, stemTop, 0, s, candleHeight)];
  for (let k = 1; k <= pairs; k++) {
    const out = (width / 2 - pan) * (k / pairs);
    const lift = stemTop - (height - stemTop) * 0.45 - (k - 1) * (isTall ? height * 0.045 : height * 0.06);
    const spring = lift - Math.min(out * 0.9, height * 0.22);
    for (const side of [-1, 1]) {
      parts.add(metal, bar([at(0, spring, 0), at(side * out * 0.55, spring - out * 0.12, 0), at(side * out * 0.97, spring + (lift - spring) * 0.45, 0), at(side * out, lift + thick, 0)], thick * 0.8));
      flames.push(addCandle(parts, metal, side * out, lift, 0, s, candleHeight));
    }
  }
  const group = parts.build(name);
  for (const position of flames) group.add(flame(flameHeight, position));
  group.add(flameLight(light, metres(6), at(0, height, metres(0.12))));
  return group;
}

/** A tall iron candle stand on three feet, standing on the ground. */
export const floorCandelabrum = (library: MaterialLibrary, size: Partial<CandelabrumSize> = {}): THREE.Group =>
  candelabrum(library, 'Floor candelabrum', 'Wrought iron', { height: metres(1.7), width: metres(0.7), candles: 5, ...size }, 0.7);

/** What a poor house has in place of an iron candelabrum, and as high: a post of pine on three feet, a bar across it, and three tallow candles in clay dishes. */
export function tallowStand(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const [high, wide] = [metres(1.5), metres(0.5)];
  parts.addWith(PINE, box(metres(0.05), high, metres(0.05), 0, high / 2, 0));
  for (let k = 0; k < 3; k++) parts.addWith(PINE, box(metres(0.045), metres(0.045), metres(0.3)).rotateX(0.45).translate(0, metres(0.075), metres(0.13)).rotateY((k * 2 * Math.PI) / 3));
  parts.addWith(PINE, box(wide, metres(0.045), metres(0.06), 0, high - metres(0.1), 0));
  const flames = [-1, 0, 1].map((side) => {
    const [x, y] = [side * (wide / 2 - metres(0.05)), side ? high - metres(0.0775) : high];
    parts.addWith(CLAY, turned([[0, 0], [0.03, 0], [0.055, 0.022], [0.05, 0.024], [0, 0.012]].map(([r, h]) => [metres(r), metres(h)] as const), x, y, 0, 8));
    parts.addWith(WAX, new THREE.CylinderGeometry(CANDLE.radius * 0.8, CANDLE.radius, metres(0.1), 6).translate(x, y + metres(0.06), 0));
    return at(x, y + metres(0.11), 0);
  });
  const group = parts.build('Tallow stand');
  for (const place of flames) group.add(flame(CANDLE.flame, place));
  return group;
}

/** A gilded branched candlestick, standing on a table. */
export const tableCandelabrum = (library: MaterialLibrary, size: Partial<CandelabrumSize> = {}): THREE.Group =>
  candelabrum(library, 'Table candelabrum', 'Gilding', { height: metres(0.5), width: metres(0.36), candles: 3, ...size }, 0.35);

export interface WallTorchSize {
  /** From the shaft's foot to the tip of the flame. */
  height: number;
  /** How far it stands out from the wall. */
  projection: number;
}

/** A burning torch in an iron bracket. Its back is at z = 0, for the wall, and its foot at height 0. */
export function wallTorch(library: MaterialLibrary, {
  height = metres(0.75), projection = metres(0.28),
}: Partial<WallTorchSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const flameHeight = height * 0.38;
  const basket = Math.min(height * 0.075, projection * 0.4);
  const z = projection - basket;
  const top = height - flameHeight;
  const plate = height * 0.014;
  parts.add('Wrought iron', box(height * 0.09, height * 0.36, plate, 0, height * 0.3, plate / 2));
  for (const y of [height * 0.17, height * 0.43]) parts.add('Wrought iron', ball(height * 0.014, 0, y, plate));
  parts.add('Rough timber', post(height * 0.022, top - height * 0.05, 0, 0, z, height * 0.034));
  for (const y of [height * 0.18, height * 0.42]) {
    parts.add('Wrought iron', box(height * 0.025, height * 0.02, z, 0, y, z / 2));
    parts.add('Wrought iron', new THREE.TorusGeometry(height * 0.036, height * 0.009, 6, 16).rotateX(Math.PI / 2).translate(0, y, z));
  }
  // A basket of iron bars round the burning head.
  parts.add('Wrought iron', turned([[0, 0], [basket * 0.5, 0], [basket * 0.62, height * 0.03], [0, height * 0.03]], 0, top - height * 0.07, z, 12));
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * 2 * Math.PI;
    const out = (r: number, y: number) => at(Math.cos(angle) * r, y, z + Math.sin(angle) * r);
    const thin = height * 0.006;
    parts.add('Wrought iron', bar([out(basket * 0.5, top - height * 0.05), out(basket * 0.9, top), out(basket - thin, top + height * 0.05)], thin, 6));
  }
  const group = parts.build('Wall torch');
  group.add(flame(flameHeight, at(0, top, z)));
  group.add(flameLight(0.6, metres(8), at(0, top + flameHeight * 0.6, z + metres(0.45))));
  return group;
}

export interface LanternSize {
  /** Of its bracket, whose top is the highest of it. */
  height: number;
  /** From the wall to the middle of the lantern. */
  projection: number;
  /** How high the middle of its flame is over the bracket's foot. */
  flame: number;
}

/** The cage that hangs from the bracket: half its width, and how high its floor and the foot of its roof are. */
export const lanternCage = ({ height, projection, flame }: LanternSize) => ({ half: projection * 0.24, low: flame - height * 0.24, high: flame + height * 0.26 });

/** A square iron lantern with a candle in it, hung from a scrolled bracket. Its back is at z = 0, for the wall, and the bracket's foot at height 0. */
export function lantern(library: MaterialLibrary, { height = metres(0.72), projection = metres(0.6), flame: burns = metres(0.26) }: Partial<LanternSize> = {}): THREE.Group {
  const parts = new Parts(library);
  const iron = 'Wrought iron';
  const { half, low, high } = lanternCage({ height, projection, flame: burns });
  const thin = height * 0.016;
  const arm = height * 0.9;
  parts.add(iron, box(height * 0.13, height, thin, 0, height / 2, thin / 2));
  for (const y of [0.08, 0.92]) parts.add(iron, ball(height * 0.022, 0, height * y, height * 0.022));
  // The arm, its end curled up, and a scroll under it.
  parts.add(iron, bar([at(0, arm, thin * 2), at(0, arm, projection), at(0, arm + height * 0.05, projection * 1.14), at(0, arm + height * 0.1, projection * 1.06)], thin * 1.5));
  parts.add(iron, bar([at(0, height * 0.12, thin * 2), at(0, height * 0.3, projection * 0.3), at(0, height * 0.62, projection * 0.52), at(0, arm, projection * 0.62)], thin * 1.2));
  parts.add(iron, new THREE.TorusGeometry(height * 0.075, thin, 6, 16).rotateY(Math.PI / 2).translate(0, arm - height * 0.1, projection * 0.24));
  // Its roof, pierced at the top for the smoke, on a ring.
  const roof = height * 0.17;
  parts.add(iron, new THREE.TorusGeometry(height * 0.03, thin * 0.7, 6, 12).translate(0, high + roof + height * 0.03, projection));
  parts.add(iron, new THREE.CylinderGeometry(half * 0.22, half * 1.55, roof, 4).rotateY(Math.PI / 4).translate(0, high + roof / 2, projection));
  // Its floor, corner posts and a bar across each side.
  for (const [y, wide] of [[low, 2.2], [high, 2.1]]) parts.add(iron, box(half * wide, thin * 1.6, half * wide, 0, y, projection));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.add(iron, box(thin * 1.4, high - low, thin * 1.4, x * half * 0.94, (low + high) / 2, projection + z * half * 0.94));
  const flameHeight = (high - low) * 0.42;
  const foot = burns - flameHeight / 2;
  parts.addWith(WAX, new THREE.CylinderGeometry(half * 0.28, half * 0.3, foot - low, 10).translate(0, (foot + low) / 2, projection));
  const group = parts.build('Lantern');
  group.add(flame(flameHeight, at(0, foot, projection)));
  group.add(flameLight(0.6, metres(8), at(0, burns, projection + metres(0.3))));
  return group;
}
