// Draws a house's guards from their model file, as the crew are drawn: one skinned mesh and a shadow each. His helmet, his
// halberd and his lantern are on bones of their own in that mesh, so he can put them down, and a gaoler goes without the
// first. Until the file is here, or if it never comes, the plain guards are drawn.
import * as THREE from 'three';
import type { Animal } from '../../crew/animal';
import { shadowDisc } from '../../crew/figure';
import type { Pose } from '../../crew/motion';
import { createModelFigure } from '../../crew/storybook/modelFigure';
import type { Model } from '../../crew/storybook/readModel';
import { hangingBar } from '../../props/hangingBar';
import { mug } from '../../props/mug';
import { napkin } from '../../props/napkin';
import { nightcap } from '../../props/nightcap';
import { cheeseWedge, IN_A_PAW } from '../../props/spitWorks';
import type { HouseName } from '../../houses';
import type { Surface } from '../../materials/surface';
import { METRES_PER_UNIT, metres } from '../../scale';
import type { GuardBody } from '../guards';
import { createGuardsView, glowTexture, MARKS, markTexture, type GuardsView } from '../view';
import { createGuardActing, THINGS, type GuardActing, type Thing } from './acting';
import { GUARD_MODELS } from './houses';

/** How long a thing takes from his hand to where he puts it, and back. */
const HANDS_OVER = 0.16;
/** What his lantern lights of him. He has one only in the dark, where the sky's own light would leave him blue. */
const LANTERN_LIGHTS = 0.5;
/** The middle of the flame, under the bone that his hand has the ring by, in metres. */
const FLAME = -0.2;
const UPRIGHT = new THREE.Vector3(0, 1, 0);
const GONE = 1e-4;
/** How long his treat takes to come out. */
const COMES_OUT = 0.22;
/** A wedge of cheese is eaten down to this much of it in so many seconds. He makes that last. */
const [EATEN, EATS_IN] = [0.45, 40];

/** Which corners are of his lantern's glass, whose colour nothing else of the lantern comes near. */
function glassOf({ bones, triangles, joints, faces }: Model): Float32Array {
  const lantern = bones.findIndex(({ name }) => name === 'lantern');
  return Float32Array.from(triangles, (corner, i) => {
    const face = Math.floor(i / 3) * 4;
    return joints[corner * 4] === lantern && faces[face] > 235 && faces[face + 1] > 180 ? 1 : 0;
  });
}

/** One of them: his figure, and what he is doing. */
export interface HouseGuard {
  readonly object: THREE.Object3D;
  readonly acting: GuardActing;
  /** Lets time pass, and, if he can be seen, puts him where his body is, as lit as that place, from 0 to 1. */
  show(body: GuardBody, seconds: number, light: number, isSeen: boolean): void;
  /** Where a thing of his is now, in the drawing's coordinates, or his head. */
  at(bone: Thing | 'head', into: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

/** Swank's fur as his model file has it (`art/guards/houses.py`), and one of the family in the red that Fox has. */
const [SILVER, RED] = [[0x3b, 0x38, 0x46], [0xc8, 0x66, 0x2c]] as const;
/** A house's guard as one of its foxes with red fur: a cousin of ours, and no guard. */
export function inRed(model: Model): Model {
  const faces = model.faces.slice();
  for (let i = 0; i < faces.length; i += 4) if (SILVER.every((one, k) => Math.abs(faces[i + k] - one) < 12)) for (const k of [0, 1, 2]) faces[i + k] = RED[k];
  return { ...model, faces };
}

export function createHouseGuard(model: Model, nth = 0): HouseGuard {
  const byLantern = { value: 0 };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.byLantern = byLantern;
    shader.vertexShader = `attribute float shines;\nvarying float vShines;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vShines = shines;');
    shader.fragmentShader = `uniform float byLantern;\nvarying float vShines;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * byLantern + vec3(1.0, 0.62, 0.2) * vShines;');
  };
  material.customProgramCacheKey = () => 'guard by his lantern';
  const shadow = shadowDisc(metres(0.95));
  // He is moved by his clips alone, so nothing else of an animal is asked of him.
  const figure = createModelFigure({ name: 'guard', tailDroop: 0 } as Animal, model, material, shadow);
  const { bones } = figure;
  // Every guard drawn from this model has the one geometry.
  if (!figure.mesh.geometry.hasAttribute('shines')) figure.mesh.geometry.setAttribute('shines', new THREE.BufferAttribute(glassOf(model), 1));
  const acting = createGuardActing(model, nth);

  const rest = Object.fromEntries(model.bones.map(({ name, at }) => [name, at]));
  const things = THINGS.map((name) => ({ name, bone: bones[name], key: '', yaw: 0, way: 1, from: new THREE.Matrix4(), now: new THREE.Matrix4() }));
  const [held, wanted, toHand, turned] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const [p, q, s, p1, q1] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(), new THREE.Quaternion()];
  const one = new THREE.Vector3(1, 1, 1);
  let out = 0;
  /** Round his neck, on the bone of his chest: made the first time he has one. */
  let bib: THREE.Mesh | undefined;
  let cap: THREE.Mesh | undefined;
  /** And his cheese, for how long he has been at it. */
  let cheese: THREE.Mesh | undefined;
  let nibbled = 0;
  let cup: THREE.Mesh | undefined;

  /** Where a bone is from his feet, as his pose has it. */
  function placeOf(bone: THREE.Object3D, into: THREE.Matrix4) {
    into.identity();
    for (let on: THREE.Object3D | null = bone; on instanceof THREE.Bone; on = on.parent) {
      on.updateMatrix();
      into.premultiply(on.matrix);
    }
    return into;
  }

  /** What he has put down stays where it is, whatever he does; between that and his hand it goes over quickly. */
  function carry(seconds: number, { x, y, z, yaw, laidFrom }: GuardBody) {
    for (const thing of things) {
      const { name, bone } = thing;
      bone.position.fromArray(rest[name]);
      bone.scale.setScalar(1);
      const put = laidFrom ? model.clips['lays down'].puts[name]?.slice(2) : acting.put(name);
      const key = put?.join() ?? '';
      if (key !== thing.key) {
        thing.from.copy(thing.now);
        [thing.key, thing.yaw, thing.way] = [key, yaw, 0];
      }
      thing.way = Math.min(1, thing.way + seconds / HANDS_OVER);
      placeOf(bone.parent!, toHand);
      // On the floor, however he turns where he stands.
      if (put) wanted.compose(p.fromArray(put), q.fromArray(put, 3), one).premultiply(turned.makeRotationY((laidFrom?.yaw ?? thing.yaw) - yaw));
      if (put && laidFrom) {
        // From his feet, in metres and as he faces now, to where he stood then.
        const [dx, dz] = [(laidFrom.x - x) / metres(1), (laidFrom.z - z) / metres(1)];
        wanted.premultiply(turned.makeTranslation(dx * Math.cos(yaw) - dz * Math.sin(yaw), (laidFrom.y - y) / metres(1), dx * Math.sin(yaw) + dz * Math.cos(yaw)));
      }
      if (!put) wanted.multiplyMatrices(toHand, held.compose(bone.position, bone.quaternion, one));
      if (thing.way < 1) {
        const k = thing.way * thing.way * (3 - 2 * thing.way);
        thing.from.decompose(p, q, s);
        wanted.decompose(p1, q1, s);
        wanted.compose(p.lerp(p1, k), q.slerp(q1, k), one);
      }
      thing.now.copy(wanted);
      if (put || thing.way < 1) held.multiplyMatrices(toHand.invert(), wanted).decompose(bone.position, bone.quaternion, s);
    }
  }

  return {
    object: figure.object,
    acting,
    show(body, seconds, light, isSeen) {
      acting.tick(seconds, body);
      figure.object.visible = isSeen;
      if (!isSeen) return;
      figure.place(body.x, body.y, body.z, body.yaw);
      figure.apply({ performance: { ...acting.performance, of: {} } } as unknown as Pose);
      carry(seconds, body);
      if (body.tailAside && bones.tail0) bones.tail0.quaternion.premultiply(q.setFromAxisAngle(UPRIGHT, body.tailAside));
      if (body.isBareheaded) bones.helmet.scale.setScalar(GONE);
      if (body.isUnarmed) bones.halberd.scale.setScalar(GONE);
      if (!body.hasKeys) bones.keys.scale.setScalar(GONE);
      else bones.keys.scale.setScalar(1);
      if (!body.hasLantern) bones.lantern.scale.setScalar(GONE);
      if (body.hasNapkin && !bib) {
        bib = new THREE.Mesh(napkin(), material);
        bib.position.fromArray(rest.neck);
        bones.chest.add(bib);
      }
      if (bib) bib.visible = body.hasNapkin === true;
      if (body.hasNightcap && !cap) bones.head.add((cap = new THREE.Mesh(nightcap(), material)));
      if (cap) cap.visible = body.hasNightcap === true;
      // Out of a pocket.
      out = Math.max(0, Math.min(1, out + (acting.showsTreat ? seconds : -seconds) / COMES_OUT));
      bones.treat.scale.setScalar(body.hasCheese ? GONE : Math.max(GONE, out * (2 - out)));
      if (body.cup) bones.treat.scale.setScalar(GONE);
      material.color.setRGB(light, light * (body.hasLantern ? 0.96 : 1), light * (body.hasLantern ? 0.86 : 1));
      byLantern.value = body.hasLantern || body.isByCandle ? LANTERN_LIGHTS : 0;
      figure.object.updateMatrixWorld(true);
      if (body.hasCheese && !cheese) figure.object.add(cheese = new THREE.Mesh(cheeseWedge(), material));
      if (cheese) {
        cheese.visible = body.hasCheese === true;
        nibbled = !body.hasCheese ? 0 : acting.showsTreat ? nibbled + seconds : nibbled;
        // Between his two paws at his mouth, or till then in the right one.
        (acting.showsTreat ? bones.treat : figure.attach('handR')).getWorldPosition(p);
        cheese.position.copy(figure.object.worldToLocal(p));
        cheese.rotation.y = body.yaw;
        cheese.scale.setScalar(IN_A_PAW * (1 - (1 - EATEN) * Math.min(1, nibbled / EATS_IN)));
        cheese.updateMatrixWorld();
      }
      if (body.cup && !cup) {
        cup = new THREE.Mesh(mug(), material);
        cup.name = 'mug';
        figure.object.add(cup);
      }
      if (cup) {
        cup.visible = body.cup !== undefined;
        if (body.cup === 'on the floor') {
          // Where it rolled to, on its side, clear of him whichever way he goes down, in his lantern's light.
          cup.position.set(metres(-0.5), metres(0.075), metres(-0.84)).applyAxisAngle(UPRIGHT, body.yaw).add(p.set(body.x, body.y, body.z));
          cup.rotation.set(Math.PI / 2, 0, 0.7 - body.yaw);
        } else {
          const isUp = body.cup === 'in his paws' && acting.showsTreat;
          (isUp ? bones.treat : bones.keys).getWorldPosition(p);
          cup.position.copy(figure.object.worldToLocal(p));
          if (isUp) cup.quaternion.copy(figure.object.quaternion).invert().multiply(bones.treat.getWorldQuaternion(q));
          else cup.rotation.set(0, body.yaw, 0);
        }
        cup.updateMatrixWorld();
      }
      // Under him, wherever a movement has taken him from his place, as to a stool.
      bones.hips.getWorldPosition(p);
      shadow.position.set(p.x, shadow.position.y, p.z);
      shadow.updateMatrixWorld();
    },
    at: (bone, into) => bones[bone].getWorldPosition(into),
    dispose() {
      figure.dispose();
      bib?.geometry.dispose();
      cap?.geometry.dispose();
      cheese?.geometry.dispose();
      cup?.geometry.dispose();
      material.dispose();
    },
  };
}

/** The guards of a castle: its house's, or plain ones where it is nobody's, or its house has none yet. */
export function createHouseGuardsView(count: number, tabard: Surface, house: HouseName | undefined): GuardsView {
  const plain = createGuardsView(count, tabard);
  const source = house && GUARD_MODELS[house];
  if (!source) return plain;

  const object = new THREE.Group();
  object.name = `Guards of House ${house}`;
  object.add(plain.object);
  const glowing = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb54f, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const signs = MARKS.map(({ glyph, colour }) => new THREE.SpriteMaterial({ map: markTexture(glyph, colour), depthWrite: false, fog: false }));
  const made: { guard: HouseGuard; mark: THREE.Sprite; glow: THREE.Sprite }[] = [];
  const bars = new Map<number, THREE.Mesh>();
  const at = new THREE.Vector3();
  let isGone = false;
  let last: number | undefined;
  if (!source.model) void source.load();

  const hideFrom = (first: number) => {
    for (const { guard, mark, glow } of made.slice(first)) guard.object.visible = mark.visible = glow.visible = false;
    for (const [i, bar] of bars) if (i >= first) bar.visible = false;
  };
  return {
    object,
    show(bodies, isSeen, lightOf, camera, time) {
      const { model } = source;
      if (!model || isGone) return plain.show(bodies, isSeen, lightOf, camera, time);
      plain.hide();
      // After a wait, as in another tab, he goes on from where he was.
      const seconds = last === undefined ? 0 : Math.min(0.1, Math.max(0, time - last));
      last = time;
      bodies.forEach((body, i) => {
        if (!made[i]) {
          made[i] = { guard: createHouseGuard(model, i), mark: new THREE.Sprite(signs[0]), glow: new THREE.Sprite(glowing) };
          object.add(made[i].guard.object, made[i].mark, made[i].glow);
        }
        const { guard, mark, glow } = made[i];
        const seen = isSeen(body);
        // Only its place is asked for: it is there whether he hangs from it or not.
        if (body.bar) {
          if (!bars.has(i)) bars.set(i, object.add(hangingBar()).children.at(-1) as THREE.Mesh);
          const bar = bars.get(i)!;
          bar.position.set(body.bar.x, body.bar.y, body.bar.z);
          bar.rotation.y = body.bar.yaw;
          bar.visible = isSeen({ ...body, ...body.bar });
          (bar.material as THREE.MeshLambertMaterial).color.setScalar(lightOf({ ...body, ...body.bar }));
        }
        guard.show(body, seconds, lightOf(body), seen);
        const sign = MARKS.findIndex(({ states }) => states.includes(body.state));
        mark.visible = seen && sign >= 0;
        glow.visible = seen && body.hasLantern;
        if (mark.visible) {
          mark.material = signs[sign];
          guard.at('head', mark.position).y += metres(body.down > 0.5 ? 0.55 : 0.85);
          mark.scale.setScalar(0.16 * (body.state === 'chasing' ? 1 + 0.12 * Math.sin(time * 9) : 1));
        }
        if (glow.visible) {
          guard.at('lantern', at);
          glow.position.set(at.x, at.y + FLAME / METRES_PER_UNIT, at.z);
          glow.scale.setScalar(0.4 * (0.92 + 0.06 * Math.sin(time * 11 + i * 2) + 0.03 * Math.sin(time * 23)));
        }
      });
      hideFrom(bodies.length);
    },
    hide() {
      plain.hide();
      hideFrom(0);
      last = undefined;
    },
    dispose() {
      isGone = true;
      plain.dispose();
      for (const { guard } of made) guard.dispose();
      for (const bar of bars.values()) {
        bar.geometry.dispose();
        (bar.material as THREE.Material).dispose();
      }
      for (const material of [glowing, ...signs]) {
        material.map?.dispose();
        material.dispose();
      }
    },
  };
}
