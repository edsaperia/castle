// The house's animal in stone in a spiral stair's niches (#213): the head of its guard, carved in the round from his model
// file as the house's statues are (`src/props/carved.ts`, `houseStatues.ts`), so that a castle has one kind of stone animal.
// Furnish says which niches have it (`Stone beast`, of its size); it is drawn once the guards' file is here, which the
// castle fetches for its guards, and until then the niche is empty.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Model } from '../../crew/storybook/readModel';
import { GUARD_MODELS } from '../../guards/storybook/houses';
import type { HouseName } from '../../houses';
import { carvedGuard, proud } from '../../props/carved';
import { lightByCorner } from '../castleLight';
import { feature } from '../feature';
import { lightAt } from './clatter';
import { HALF_WALL } from '../measures';
import { NICHE_BACK } from '../../nicheFitting';

/** Smooth white stone, as the niche round it is, a little warmer. */
const STONE = 0xd9d1c3;

/** His head by itself on a plinth, as large as goes in `room` (high, wide, deep), standing on the ground with its back at z = 0, looking along z. */
export function headIn(model: Model, house: HouseName, room: { high: number; wide: number; deep: number }): THREE.BufferGeometry {
  const { body, head } = carvedGuard(model, proud(house));
  body.dispose();
  head.rotateY(Math.PI).computeBoundingBox();
  const { min, max } = head.boundingBox!;
  const scale = Math.min((room.high - PLINTH.high) / (max.y - min.y), room.wide / (max.x - min.x), room.deep / (max.z - min.z));
  head.translate(-(min.x + max.x) / 2, -min.y, -min.z).scale(scale, scale, scale).translate(0, PLINTH.high, 0);
  // On a squared block of the same stone, wider than his head, against the niche's back.
  const [wide, deep] = [Math.min(room.wide, Math.max(PLINTH.least, (max.x - min.x) * scale * PLINTH.wider)), Math.min(room.deep, Math.max(PLINTH.least * 0.75, (max.z - min.z) * scale * PLINTH.deep))];
  const plinth = new THREE.BoxGeometry(wide, PLINTH.high, deep).translate(0, PLINTH.high / 2, deep / 2).deleteAttribute('uv').toNonIndexed();
  const whole = mergeGeometries([plinth, head])!;
  plinth.dispose();
  head.dispose();
  return whole;
}

/** The block under a head: so high, as wide and deep as these shares of the head, and no less than `least` wide. */
const PLINTH = { high: 0.05, wider: 1.25, deep: 0.8, least: 0.16 } as const;

/** How far a head may stand out of its niche: its snout over the steps, but not so far as to be in the way. */
export const HEAD_DEEP = HALF_WALL - NICHE_BACK + 0.1;

export const nicheHeads = feature({
  name: 'nicheHeads',

  view: ({ materials: { light } }) => ({ castle: { dressed } }) => {
    const { models, pieces } = dressed.furnishings;
    const own = pieces.filter(({ model }) => models[model].kind === 'Stone beast' && models[model].livery);
    const house = own.length ? models[own[0].model].livery! : undefined;
    const source = house && GUARD_MODELS[house];
    if (!source) return {};
    const object = new THREE.Group();
    object.name = 'Heads in the niches';
    const material = lightByCorner(new THREE.MeshLambertMaterial({ color: STONE }), light);
    const shapes: THREE.BufferGeometry[] = [];
    let isGone = false;
    const carve = (model: Model) => {
      const heads = new Map<number, THREE.BufferGeometry>();
      for (const { model: index, at: [x, y, z], facing, room } of own) {
        const { width, length } = models[index];
        if (!heads.has(index)) heads.set(index, headIn(model, house, { high: length, wide: width, deep: HEAD_DEEP }));
        // Each lit as its own stair is where it stands.
        const shape = heads.get(index)!.clone();
        const corner = lightAt(dressed, room ?? undefined, { x, y: z + length / 2, z: -y });
        shape.setAttribute('cornerLight', new THREE.BufferAttribute(Float32Array.from({ length: shape.getAttribute('position').count * 4 }, (_, i) => corner[i % 4]), 4));
        shapes.push(shape);
        const mesh = new THREE.Mesh(shape, material);
        mesh.receiveShadow = true;
        mesh.rotation.y = facing + Math.PI / 2;
        mesh.position.set(x, z, -y);
        mesh.userData.room = room;
        object.add(mesh);
      }
      for (const head of heads.values()) head.dispose();
    };
    if (source.model) carve(source.model);
    else void source.load().then((model) => { if (model && !isGone) carve(model); });
    return {
      object,
      showFor({ rooms }) { for (const mesh of object.children) mesh.visible = rooms.has(mesh.userData.room as string); },
      dispose() {
        isGone = true;
        for (const shape of shapes) shape.dispose();
        material.dispose();
      },
    };
  },
});
