// A house's own animal in stone (docs/CLATTER.md, *Under the sky*): its guard, as his model file has him, in one pose of
// one of his clips, without what he carries. Nothing more is fetched for it, for the castle has that file for its guards.
// Weathered, with moss by the season.
import * as THREE from 'three';
import { newStance, sampleClip, type Model } from '../crew/storybook/readModel';
import type { HouseName } from '../houses';
import { hash01 } from '../materials/noise';
import { metres } from '../scale';
import type { Season } from '../sky/settings';

/** What he has in his paws and on his belt: thin things, that stone could not have. */
const CARRIED = ['halberd', 'lantern', 'treat', 'keys'];
/** What goes with his head, if that comes off. */
const HEAD = ['head', 'helmet', 'earL', 'earR', 'tipL', 'tipR'];

export interface Pose { readonly clip: string; readonly at: number; /** Where a limb points in place of what the clip has, by its bone: his right, up and behind him. */ readonly aims?: Readonly<Record<string, readonly [number, number, number]>>; /** What he keeps of what he carries. */ readonly keeps?: readonly string[] }

/** Whose bellies are so round that a paw on the breast has to reach out for it. */
const STOUT: ReadonlySet<HouseName> = new Set(['crumb', 'dangle', 'honk', 'hoot']);
/** As statues of the great stand: one paw on the hip, and the other in his doublet. */
export const proud = (house: HouseName): Pose => ({
  clip: 'stand', at: 0,
  aims: { armL: [-0.75, -0.6, 0.25], foreL: [0.7, -0.55, -0.45], ...(STOUT.has(house) ? { armR: [0.6, -0.65, -0.55], foreR: [-0.85, 0.2, -0.5] } : { armR: [0.45, -0.85, -0.2], foreR: [-0.75, 0.35, -0.5] }) },
});
/** At what he can't leave off: the biscuit, the nap upside down, the scent on the floor. */
export const atHisHabit: Pose = { clip: 'habit', at: 0.5, keeps: ['treat'] };

/** Him standing on the ground at the origin, facing -z, in grid units: his body, and his head by itself. */
export function carvedGuard(model: Model, { clip, at, aims = {}, keeps = [] }: Pose): { body: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const stance = newStance(model);
  sampleClip(model, model.clips[clip], at, stance);
  const wholes: THREE.Matrix4[] = [];
  const rests: THREE.Vector3[] = [];
  model.bones.forEach(({ name, parent, at: own }, i) => {
    const turn = new THREE.Quaternion().fromArray(stance.turns, i * 4);
    const aim = aims[name];
    const child = aim && model.bones.find((one) => one.parent === i);
    if (child) {
      const above = new THREE.Quaternion().setFromRotationMatrix(wholes[parent]).invert();
      turn.copy(above.multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...child.at).normalize(), new THREE.Vector3(...aim).normalize())));
    }
    const place = new THREE.Vector3(...own);
    if (parent < 0) place.add(new THREE.Vector3().fromArray(stance.move));
    const matrix = new THREE.Matrix4().compose(place, turn, new THREE.Vector3(1, 1, 1));
    wholes.push(parent < 0 ? matrix : matrix.premultiply(wholes[parent]));
    rests.push(parent < 0 ? new THREE.Vector3(...own) : new THREE.Vector3(...own).add(rests[parent]));
  });
  const moves = wholes.map((whole, i) => whole.clone().multiply(new THREE.Matrix4().makeTranslation(rests[i].clone().negate())));
  const [place, sum, corner] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const placeOf = (v: number) => {
    place.fromArray(model.places, v * 3);
    sum.set(0, 0, 0);
    let all = 0;
    for (let k = 0; k < 4; k++) {
      const weight = model.weights[v * 4 + k] / 255;
      if (weight) { sum.addScaledVector(corner.copy(place).applyMatrix4(moves[model.joints[v * 4 + k]]), weight); all += weight; }
    }
    return sum.multiplyScalar(metres(1) / all).clone();
  };
  const boneOf = (v: number) => { let best = 0; for (let k = 1; k < 4; k++) if (model.weights[v * 4 + k] > model.weights[v * 4 + best]) best = k; return model.bones[model.joints[v * 4 + best]].name; };
  const places = Array.from({ length: model.places.length / 3 }, (_, v) => placeOf(v));
  const bones = places.map((_, v) => boneOf(v));
  const parts = { body: [] as number[], head: [] as number[] };
  for (let t = 0; t < model.triangles.length; t += 3) {
    const three = [...model.triangles.subarray(t, t + 3)];
    const own = three.map((v) => bones[v]);
    if (own.some((bone) => CARRIED.includes(bone) && !keeps.includes(bone))) continue;
    parts[own.every((bone) => HEAD.includes(bone)) ? 'head' : 'body'].push(...three);
  }
  const shapeOf = (corners: number[]) => {
    const key = (v: number) => { const { x, y, z } = places[v]; return `${x.toFixed(4)} ${y.toFixed(4)} ${z.toFixed(4)}`; };
    const smooth = new Map<string, THREE.Vector3>();
    const flat: THREE.Vector3[] = [];
    for (let t = 0; t < corners.length; t += 3) {
      const [a, b, c] = corners.slice(t, t + 3).map((v) => places[v]);
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      for (const v of corners.slice(t, t + 3)) smooth.set(key(v), (smooth.get(key(v)) ?? new THREE.Vector3()).add(normal));
      flat.push(normal.normalize());
    }
    for (const one of smooth.values()) one.normalize();
    const [position, normals] = [new Float32Array(corners.length * 3), new Float32Array(corners.length * 3)];
    corners.forEach((v, i) => {
      places[v].toArray(position, i * 3);
      // Mostly smooth, as weathered stone is, and a little of the chisel left.
      flat[Math.floor(i / 3)].clone().multiplyScalar(0.3).addScaledVector(smooth.get(key(v))!, 0.7).normalize().toArray(normals, i * 3);
    });
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  };
  return { body: shapeOf(parts.body), head: shapeOf(parts.head) };
}

/** Marble that has stood outside, and what grows on it: more in spring and autumn, less in summer, and dark in winter. */
const [MARBLE, STREAK] = [new THREE.Color(0xd3cdc0), new THREE.Color(0x77736a)];
const MOSS: Readonly<Record<Season, readonly [colour: number, much: number]>> = { spring: [0x8fa052, 0.5], summer: [0x8c9560, 0.3], autumn: [0x8a8a45, 0.55], winter: [0x6f7752, 0.35] };

/** Colours a shape's corners as weathered stone: dark where rain doesn't wash it, and mossy in patches on what faces up, in the lower part most. `high` is how high the whole of it is. */
export function weathered(shape: THREE.BufferGeometry, season: Season, high: number): THREE.BufferGeometry {
  const [place, normal] = [shape.getAttribute('position'), shape.getAttribute('normal')];
  const [colours, colour, moss] = [new Float32Array(place.count * 3), new THREE.Color(), new THREE.Color(MOSS[season][0])];
  /** Patches a few centimetres across, the same for all corners at one place. */
  const patch = (x: number, y: number, z: number, size: number) => {
    const at = [x, y, z].map((one) => one / size);
    const [i, j, k] = at.map(Math.floor);
    const [u, v, w] = at.map((one) => { const t = one - Math.floor(one); return t * t * (3 - 2 * t); });
    let sum = 0;
    for (let corner = 0; corner < 8; corner++) {
      const [a, b, c] = [corner & 1, (corner >> 1) & 1, corner >> 2];
      sum += hash01((i + a) * 73 + (j + b) * 157 + (k + c) * 311, 17) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
    }
    return sum;
  };
  for (let i = 0; i < place.count; i++) {
    const [x, y, z, up] = [place.getX(i), place.getY(i), place.getZ(i), normal.getY(i)];
    const size = high * 0.12;
    colour.copy(MARBLE).lerp(STREAK, Math.min(1, Math.max(0, 0.18 - up * 0.5) + 1.3 * Math.max(0, patch(x, y * 0.35, z, size) - 0.45)));
    const grows = MOSS[season][1] * Math.max(0, up + 0.25) * Math.max(0, patch(x + 5, y, z + 9, size * 1.4) - 0.35) * 5 * (1.15 - 0.6 * Math.min(1, Math.max(0, y / high)));
    colour.lerp(moss, Math.min(0.8, grows)).toArray(colours, i * 3);
  }
  return shape.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
