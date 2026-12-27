// The crew at the table as they are drawn: the game's own figures, in the tavern's light.
import * as THREE from 'three';
import type { Animal } from '../crew/animal';
import { animalNamed } from '../crew/crew';
import { createFigure, type Figure } from '../crew/figure';
import type { Limb, Pose } from '../crew/motion';
import type { ThingKind } from '../play/carry';
import { metres } from '../scale';
import { createRegards, faceOf, nodding, placeOf, SEAT_OF, sitting, SITTERS, type Mood, type Sitter } from './crewAtTable';
import { COLOURS, type Strengths } from './lights';
import { createLoot, disposeLoot } from './loot';
import { FIRE, MOON_GOES, TABLE, type Place } from './places';
import { TAVERNS } from './taverns';
import { SHADOW_FAR, SHADOW_REACH, SHADOWS, type Room } from './room';

/** Over the feet of a hanging bat, the ceiling it holds (src/crew/bat.ts), in metres. */
const CEILING = 1.85;

const LIT = `
  {
    vec3 facing = inverseTransformDirection(normal, viewMatrix);
    vec3 to = candleAt - vPlace;
    float far = length(to);
    // The table keeps the candle from what is under it.
    vec2 crosses = vPlace.xz + to.xz * clamp((${TABLE.top.toFixed(3)} - vPlace.y) / max(to.y, 1e-3), 0.0, 1.0);
    float over = vPlace.y > ${TABLE.top.toFixed(3)} ? 1.0 : smoothstep(${(TABLE.radius - 0.05).toFixed(3)}, ${(TABLE.radius + 0.1).toFixed(3)}, length(crosses));
    float candle = max(0.0, (dot(facing, to / far) + 0.18) / 1.18) / (0.3 * far * far + 0.55 * far) * over * candleReaches(vPlace, 0.012, 0.05);
    // A bright face keeps its colours, and is not the brightest thing there.
    candle *= 0.62;
    candle /= 1.0 + 0.75 * candle;
    vec3 toFire = fireAt - vPlace;
    float fire = max(0.0, (dot(facing, normalize(toFire)) + 0.25) / 1.25) / dot(toFire, toFire);
    // Whoever is nearer the window has a cold edge to them.
    float moon = pow(max(0.0, dot(facing, moonFrom)), 1.5) * (0.35 + 3.4 * (1.0 - smoothstep(-1.1, 0.4, vPlace.x)));
    // By the window an edge of cold light draws the back of whoever is there against the dark.
    float left = 1.0 - smoothstep(-0.95, -0.1, vPlace.x);
    float edge = pow(1.0 - abs(dot(facing, normalize(cameraPosition - vPlace))), 2.0) * smoothstep(-0.2, 0.7, dot(facing, vec3(-0.85, 0.5, -0.15)));
    moon += left * edge * 2.4;
    fire *= 1.0 + 0.9 * left;
    // What comes back from the table and the walls, warm and faint.
    float under = 0.5 - 0.5 * facing.y;
    float near = 1.0 / (1.0 + dot(vPlace.xz, vPlace.xz));
    vec3 light = candleColour * strengths.x * (candle + 0.05 * near + 0.09 * under * near * over) + fireColour * strengths.y * (fire * 3.6 + 0.03) + moonColour * strengths.z * (moon * 0.2 + 0.005 + 0.016 * left);
    // Darker towards the floor.
    light *= smoothstep(-0.25, 0.85, vPlace.y);
    reflectedLight.directDiffuse += diffuseColor.rgb * light;
  }`;

export interface TavernCrew {
  readonly object: THREE.Group;
  advance(time: number, seconds: number, strengths: Strengths, viewer: THREE.Vector3): void;
  /** Draws their shadows by the candle, for the room. */
  castShadows(renderer: THREE.WebGLRenderer): void;
  /** One of them is spoken to: they look up, and the others turn to them. */
  address(who: Sitter | undefined, time: number): void;
  /** How they take it: the loot on the table, or none. */
  feel(mood: Mood): void;
  /** Puts what they brought back on the plan. */
  showLoot(kinds: readonly ThingKind[]): void;
  /** Where the head of one who is there is, in metres. */
  headOf(who: Sitter): THREE.Vector3;
  /** All of them, posed, as triangles: for the scripts that make the pictures. */
  posed(): number[];
  dispose(): void;
}

interface Sat {
  readonly who: Sitter; readonly animal: Animal; readonly figure: Figure; readonly head: THREE.Object3D; readonly mesh: THREE.SkinnedMesh;
  readonly paws: readonly [Limb | undefined, Limb | undefined];
  look: { yaw: number; pitch: number };
}

/** The way an arm has to be for its paw to be as near a place as it can be, found by trying. */
function reachTo(figure: Figure, pose: Pose, side: 0 | 1, place: Place): Limb {
  const [goal, at] = [new THREE.Vector3(...place), new THREE.Vector3()];
  const hand = figure.attach(side === 0 ? 'handL' : 'handR');
  const miss = ([swing, spread, bend]: number[]) => {
    const arms: [Limb, Limb] = [...pose.arms];
    arms[side] = { swing, spread, bend };
    figure.apply({ ...pose, arms });
    // An elbow out to the side is a little worse than one that hangs.
    return hand.getWorldPosition(at).distanceTo(goal) + 0.015 * Math.abs(spread - 0.15);
  };
  let best = [1, 0.1, 0.8];
  let least = miss(best);
  for (let step = 0.5; step > 0.01; step *= 0.6) {
    for (let again = true; again;) {
      again = false;
      for (let k = 0; k < 3; k++) {
        for (const way of [-step, step]) {
          const next = [...best];
          next[k] += way;
          if (next[2] < 0 || next[2] > 2.4 || Math.abs(next[1]) > 1.2) continue;
          const found = miss(next);
          if (found < least - 1e-5) [best, least, again] = [next, found, true];
        }
      }
    }
  }
  return { swing: best[0], spread: best[1], bend: best[2] };
}

/** Rounds the figure's facets off, but for its sharpest edges: by candlelight a face is soft. */
function soften(geometry: THREE.BufferGeometry, crease = 0.95) {
  const [position, normal] = [geometry.getAttribute('position'), new THREE.Vector3()];
  const faces: THREE.Vector3[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const at = new Map<string, number[]>();
  for (let i = 0; i < position.count; i++) {
    if (i % 3 === 0) {
      a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, i + 1); c.fromBufferAttribute(position, i + 2);
      faces.push(new THREE.Vector3().crossVectors(b.sub(a), c.sub(a)));
    }
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 5000)).join();
    at.set(key, [...(at.get(key) ?? []), Math.floor(i / 3)]);
  }
  const units = faces.map((face) => face.clone().normalize());
  const out = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const own = Math.floor(i / 3);
    normal.set(0, 0, 0);
    for (const other of at.get([position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 5000)).join())!) if (units[other].dot(units[own]) > Math.cos(crease)) normal.add(faces[other]);
    normal.normalize().toArray(out, i * 3);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

/** Fetches the crew's model files. One that cannot be had is drawn plain. */
export const readyCrew = (present: readonly Sitter[] = SITTERS) => Promise.all(present.map((who) => animalNamed(who).model?.load()));

const REST = { left: 0, up: 0 };
/** The motion's own pose, of which nothing is kept. */
const NOBODYS = {} as Pose;

/** Whoever has no model file by now sits there plain: wait for `readyCrew` first. */
export function createTavernCrew(room: Pick<Room, 'shadow'>, seed: number, fire: Place = TAVERNS.corner.fire, present: readonly Sitter[] = SITTERS): TavernCrew {
  const object = new THREE.Group();
  // The figures are in grid units; the tavern is in metres.
  const people = new THREE.Group();
  people.scale.setScalar(1 / metres(1));
  object.add(people);

  const strengthsNow = { value: new THREE.Vector3(1, 1, 1) };
  const vector = (place: Place) => ({ value: new THREE.Vector3(...place) });
  const uniforms = {
    ...room.shadow, strengths: strengthsNow, fireAt: vector(FIRE), moonFrom: { value: new THREE.Vector3(...MOON_GOES).negate().normalize() },
    candleColour: vector(COLOURS.candle), fireColour: vector(fire), moonColour: vector(COLOURS.moon),
  };
  const materials: THREE.Material[] = [];
  const inThisLight = (look: THREE.MeshLambertMaterialParameters = { vertexColors: true, side: THREE.DoubleSide }) => {
    const material = new THREE.MeshLambertMaterial(look);
    materials.push(material);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\nuniform vec3 strengths, fireAt, moonFrom, candleColour, fireColour, moonColour;\n${SHADOWS}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIT}`);
    };
    return material;
  };
  // One for the plain ones, and one for each with a painted picture of its own.
  const plain = inThisLight();

  const pose = (who: Sitter, animal: Animal, time: number) => sitting(who, animal, time, mood);
  let mood: Mood = 'planning';
  let loot: THREE.Group | undefined;
  const sat: Sat[] = present.map((who) => {
    const named = animalNamed(who);
    const model = named.model?.model;
    // One whose file did not come stays plain, and is not changed at the table.
    const animal: Animal = model ? named : { ...named, model: undefined };
    const material = model ? inThisLight() : plain;
    const figure = createFigure(animal, material);
    const seat = SEAT_OF[who];
    const hips = model ? model.bones.find(({ name }) => name === 'root')!.at[1] : animal.bones.hips[1][1];
    const foot = seat.hangs ? seat.at[1] - CEILING : seat.at[1] - hips;
    // Its own soft shadow under the feet is for the open ground, so it is left far below.
    // The models' arms are shorter, so they sit nearer the edge.
    const ahead = !model || seat.hangs ? 0 : who === 'mouse' ? 0.1 : 0.06;
    figure.place(metres(seat.at[0] - ahead * Math.sin(seat.facing)), metres(foot), metres(seat.at[2] - ahead * Math.cos(seat.facing)), seat.facing, -100);
    people.add(figure.object);
    let mesh!: THREE.SkinnedMesh;
    figure.object.traverse((one) => { if (one instanceof THREE.SkinnedMesh) mesh = one; });
    if (!model) soften(mesh.geometry);

    object.updateMatrixWorld(true);
    const at = pose(who, animal, 0);
    const paws = seat.paws.map((place, side) => (place ? reachTo(figure, at, side as 0 | 1, place) : undefined)) as [Limb | undefined, Limb | undefined];
    return { who, animal, figure, head: figure.attach('head').parent!, mesh, paws, look: { yaw: 0, pitch: 0 } };
  });
  const regards = createRegards(seed, present);
  const heads = Object.fromEntries(SITTERS.map((who) => [who, [0, 1.2, 0] as Place])) as Record<Sitter, Place>;

  // Their distances from the candle, drawn as a fish's eye sees them from there.
  const shadows = new THREE.WebGLRenderTarget(768, 768, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  room.shadow.crewShadow.value = shadows.texture;
  const caster = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { candleAt: room.shadow.candleAt },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform vec3 candleAt;
      varying float vFar;
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec3 way = (modelMatrix * vec4(transformed, 1.0)).xyz - candleAt;
        vFar = length(way);
        way /= max(vFar, 1e-4);
        gl_Position = vec4(way.xy / (1.0 + max(-way.z, -0.9)) * ${SHADOW_REACH.toFixed(2)}, vFar / ${SHADOW_FAR.toFixed(1)} * 2.0 - 1.0, 1.0);
        if (way.z > 0.75) gl_Position = vec4(3.0, 3.0, 3.0, 1.0);
      }`,
    fragmentShader: `varying float vFar; void main() { gl_FragColor = vec4(vFar / ${SHADOW_FAR.toFixed(1)}, 0.0, 0.0, 1.0); }`,
  });
  const alone = new THREE.Scene();
  const nowhere = new THREE.Camera();
  const [inverse, goal] = [new THREE.Matrix4(), new THREE.Vector3()];
  const clamp = (value: number, most: number) => Math.min(most, Math.max(-most, value));

  return {
    object,
    advance(time, seconds, { candle, fire, moon }, viewer) {
      strengthsNow.value.set(candle, fire, moon);
      regards.advance(time);
      for (const one of sat) {
        const base = pose(one.who, one.animal, time);
        const posed: Pose = { ...base, arms: [one.paws[0] ?? base.arms[0], one.paws[1] ?? base.arms[1]] };
        // Its joints are all this pose's, and a face that acts is a performance with no clips; but one that hangs does so by its own clip.
        const hang = SEAT_OF[one.who].hangs ? one.animal.model?.model?.clips.hang : undefined;
        one.figure.apply(one.animal.model ? { ...posed, performance: {
          of: hang ? posed : NOBODYS, layers: hang ? [{ clips: [{ clip: 'hang', at: (time / hang.seconds) % 1, weight: 1 }], weight: 1, on: 'all' }] : [], offset: [0, 0, 0], tilt: { ahead: 0, left: 0 }, look: REST, aimUp: 0, bow: 0, inMouth: 0, tail: [REST, REST, REST], ears: REST, cape: REST, scarf: REST,
          face: faceOf(one.who, time, regards.addressed === one.who ? 'addressed' : mood),
        } } : posed);
        // Nobody brings a crossbow to the table.
        one.mesh.skeleton.getBoneByName('slung')?.scale.setScalar(1e-4);
        // The head is turned last, to what it looks at, from however its neck is.
        const neck = one.head.parent!;
        neck.updateWorldMatrix(true, false);
        const [x, y, z] = placeOf(regards.of(one.who).at, heads, viewer.toArray());
        goal.set(x, y, z).applyMatrix4(inverse.copy(neck.matrixWorld).invert()).sub(one.head.position);
        // The bat's long ears would sweep the table if it turned as far as the others.
        const wanted = { yaw: clamp(Math.atan2(-goal.x, -goal.z), one.who === 'bat' ? 0.7 : 1.15), pitch: clamp(Math.atan2(goal.y, Math.hypot(goal.x, goal.z)), 0.85) };
        // Quick at first and then slowly, as heads turn; the mouse's is the quickest.
        const share = 1 - Math.exp(-seconds * { fox: 3, mouse: 8, bat: 3.5, dachshund: 2.4 }[one.who]);
        one.look.yaw += (wanted.yaw - one.look.yaw) * share;
        one.look.pitch += (wanted.pitch - one.look.pitch) * share;
        const sunk = one.who === 'dachshund' ? nodding(time) : 0;
        one.head.rotation.set(one.look.pitch * (1 - sunk) - sunk, one.look.yaw * (1 - sunk), base.head.roll);
        one.head.updateWorldMatrix(false, true);
        heads[one.who] = one.head.localToWorld(goal.set(0, 0.15, -0.1)).toArray() as unknown as Place;
      }
    },
    castShadows(renderer) {
      const [before, parent] = [renderer.getRenderTarget(), object.parent];
      alone.add(object);
      alone.overrideMaterial = caster;
      renderer.setRenderTarget(shadows);
      renderer.setClearColor(0xffffff, 1);
      renderer.clear();
      renderer.render(alone, nowhere);
      renderer.setRenderTarget(before);
      parent?.add(object);
    },
    address: (who, time) => regards.address(who, time),
    feel(next) {
      mood = next;
      regards.feel(next);
    },
    showLoot(kinds) {
      if (loot) disposeLoot(loot);
      loot = kinds.length ? createLoot(kinds, inThisLight) : undefined;
      // With the crew, whose shadows the candle throws on the room.
      if (loot) object.add(loot);
    },
    headOf: (who) => new THREE.Vector3(...heads[who]),
    posed() {
      object.updateMatrixWorld(true);
      const corners: number[] = [];
      const corner = new THREE.Vector3();
      for (const { mesh } of sat) {
        const { index, attributes } = mesh.geometry;
        for (let i = 0; i < (index ?? attributes.position).count; i++) corners.push(...mesh.getVertexPosition(index ? index.getX(i) : i, corner).applyMatrix4(mesh.matrixWorld).toArray());
      }
      return corners;
    },
    dispose() {
      if (loot) disposeLoot(loot);
      for (const { figure } of sat) figure.dispose();
      for (const one of [...materials, caster, shadows]) one.dispose();
    },
  };
}
