// What is seen, heard and felt of the chapel's clouds: they light up when a hand points at them, and strike it at the trigger.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../rng';
import { METRES_PER_UNIT, metres } from '../scale';
import { effect, rateOf } from '../sounds/effects';
import { CLOUD_RADIUS, createClouds, type Cloud } from './clouds';

const LIGHTNING = 0xa9c8ff;
/** Seconds that a bolt is seen, and between one shape of it and the next. */
const BOLT = 0.4;
const RESHAPED = 0.07;
const STEPS = 14;

/** A clump of balls whose edges fade, so that together they look soft. */
function cloudGeometry(): THREE.BufferGeometry {
  const rng = createRng(5);
  const r = metres(CLOUD_RADIUS);
  return mergeGeometries(Array.from({ length: 11 }, (_, i) => {
    const size = r * (0.36 + 0.26 * rng());
    const round = (i / 11) * Math.PI * 2;
    const out = i < 3 ? 0.2 : 0.75;
    return new THREE.IcosahedronGeometry(size, 3).translate(Math.cos(round) * r * out, (rng() - 0.35) * r * 0.5, Math.sin(round) * r * out * 0.75);
  }));
}

const cloudMaterial = () => new THREE.ShaderMaterial({
  uniforms: { daylight: { value: 1 }, lit: { value: 0 }, there: { value: 0 }, glow: { value: new THREE.Color(LIGHTNING) } },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    varying vec3 facing, fromEye;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      facing = mat3(modelMatrix) * normal;
      fromEye = world.xyz - cameraPosition;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform float daylight, lit, there;
    uniform vec3 glow;
    varying vec3 facing, fromEye;
    void main() {
      vec3 n = normalize(facing);
      float square = max(dot(n, -normalize(fromEye)), 0.0);
      vec3 colour = mix(vec3(0.3, 0.32, 0.4), vec3(0.85, 0.85, 0.9), 0.5 + 0.5 * n.y) * daylight + glow * glow * lit * (1.5 + 3.0 * square);
      gl_FragColor = vec4(colour, there * (0.55 + 0.25 * min(lit, 1.0)) * square * square);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

interface Hand { pointer: THREE.Object3D; orb: THREE.Mesh; ray: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; charge: number; gamepad?: Gamepad }

export interface Storm {
  object: THREE.Object3D;
  /** Puts a spark in a hand, and lets its trigger call the lightning down. */
  arm(pointer: THREE.Object3D): void;
  /** Lets sound out. Call it as the player enters. */
  wake(): void;
  /** Moves everything on. `daylight` is how bright it is in here, from 0 to 1. */
  draw(seconds: number, daylight: number): void;
  clouds: readonly Cloud[];
}

export function createStorm(place: { across: number; long: number; low: number; high: number }): Storm {
  const object = new THREE.Group();
  const sky = createClouds(createRng(Date.now() % 1_000_000), place);
  const geometry = cloudGeometry();
  // All are in the picture from the start, though too small to see, so that no shader is built as the first one comes.
  const meshes = sky.clouds.map((_, i) => {
    const mesh = new THREE.Mesh(geometry, cloudMaterial());
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.rotation.y = i * 2;
    object.add(mesh);
    return mesh;
  });
  const lit = sky.clouds.map(() => 0);

  // It lights the whole chapel alike however far off, and is always there: another lamp would have every material built again.
  const flash = new THREE.PointLight(LIGHTNING, 0, 0, 0);
  object.add(flash);

  const rod = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2);
  const strands = ([[0.011, 1, 0xffffff], [0.04, 0.3, LIGHTNING]] as const).map(([radius, opacity, color]) => {
    const mesh = new THREE.InstancedMesh(rod, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), STEPS);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    object.add(mesh);
    return { mesh, radius: metres(radius), opacity };
  });

  let bolt: { from: THREE.Vector3; hand: Hand; age: number; shaped: number } | undefined;
  const corners = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3());
  const jags = corners.map(() => new THREE.Vector3());
  const [to, way, size, matrix, turn, ahead] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 0, 1)];

  function shapeBolt({ from, hand }: NonNullable<typeof bolt>) {
    hand.pointer.getWorldPosition(to);
    corners.forEach((corner, i) => corner.lerpVectors(from, to, i / STEPS).add(jags[i]));
    for (const { mesh, radius } of strands) {
      for (let i = 0; i < STEPS; i++) {
        way.subVectors(corners[i + 1], corners[i]);
        const length = way.length();
        // Thinner towards the hand, which is so near the eye.
        const thick = radius * (1 - 0.75 * (i / STEPS));
        turn.setFromUnitVectors(ahead, way.normalize());
        matrix.compose(to.addVectors(corners[i], corners[i + 1]).multiplyScalar(0.5), turn, size.set(thick, thick, length));
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function jag() {
    jags.forEach((by, i) => {
      // It leaves the cloud and meets the hand squarely, and strays most in between.
      const stray = metres(0.35) * Math.sin((i / STEPS) * Math.PI);
      by.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).multiplyScalar(stray);
    });
  }

  let audio: AudioContext | undefined;
  let thunder: AudioBuffer | undefined;
  function clap() {
    if (!audio || !thunder) return;
    const source = new AudioBufferSourceNode(audio, { buffer: thunder, playbackRate: 1.15 + Math.random() * 0.3 });
    source.connect(new GainNode(audio, { gain: 0.7 })).connect(audio.destination);
    source.start();
  }

  const hands: Hand[] = [];
  const from = new THREE.Vector3();
  const pointing = new THREE.Vector3();
  function pointedAt({ pointer }: Hand): Cloud | undefined {
    pointer.getWorldPosition(from).multiplyScalar(METRES_PER_UNIT);
    pointer.getWorldDirection(pointing).negate();
    return sky.pointedAt(from, pointing);
  }
  function strike(hand: Hand) {
    const cloud = pointedAt(hand);
    if (!cloud) return;
    sky.strike(cloud);
    lit[sky.clouds.indexOf(cloud)] = 2;
    const { x, y, z } = cloud.at;
    bolt = { from: new THREE.Vector3(x, y, z).multiplyScalar(metres(1)), hand, age: 0, shaped: 0 };
    jag();
    hand.charge = 1;
    clap();
    // Not every headset can do it, and the types leave out `pulse` where it may be missing.
    const buzz = (hand.gamepad as { hapticActuators?: { pulse?: (strength: number, ms: number) => Promise<unknown> }[] } | undefined)?.hapticActuators?.[0];
    buzz?.pulse?.(1, 250)?.catch(() => {});
  }

  return {
    object,
    clouds: sky.clouds,
    arm(pointer) {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 2), new THREE.MeshBasicMaterial({ color: LIGHTNING, toneMapped: false }));
      const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1.2)]), new THREE.LineBasicMaterial({ color: LIGHTNING, transparent: true, opacity: 0.25 }));
      pointer.add(orb, ray);
      const hand: Hand = { pointer, orb, ray, charge: 0 };
      hands.push(hand);
      const events = pointer as unknown as THREE.EventDispatcher<{ connected: { data: XRInputSource }; disconnected: object; selectstart: object }>;
      events.addEventListener('connected', ({ data }) => { hand.gamepad = data.gamepad; });
      events.addEventListener('disconnected', () => { hand.gamepad = undefined; });
      events.addEventListener('selectstart', () => strike(hand));
    },
    wake() {
      audio ??= new AudioContext();
      void audio.resume();
      if (thunder) return;
      const samples = effect('thunder', 0);
      thunder = audio.createBuffer(1, samples.length, rateOf('thunder'));
      thunder.getChannelData(0).set(samples);
    },
    draw(seconds, daylight) {
      sky.pass(seconds);
      const aimed = new Set<Cloud>();
      for (const hand of hands) {
        hand.charge = Math.max(0, hand.charge - seconds / 1.5);
        hand.orb.scale.setScalar(1 + 2.5 * hand.charge ** 2);
        const cloud = hand.gamepad && hand.pointer.visible ? pointedAt(hand) : undefined;
        if (cloud) aimed.add(cloud);
        hand.ray.material.opacity = cloud ? 0.8 : 0.25;
      }
      const now = performance.now() / 1000;
      sky.clouds.forEach((cloud, i) => {
        const mesh = meshes[i];
        const { uniforms } = mesh.material;
        lit[i] += ((aimed.has(cloud) ? 1 : 0) - lit[i]) * Math.min(1, seconds * 7);
        mesh.position.set(cloud.at.x, cloud.at.y + 0.08 * Math.sin(now * 0.7 + i * 2), cloud.at.z).multiplyScalar(metres(1));
        mesh.scale.setScalar(cloud.state === 'gone' ? 1e-4 : (0.5 + 0.5 * cloud.there) * (1 + 1.2 * Math.sqrt(cloud.puffed)));
        uniforms.there.value = cloud.state === 'gone' ? 0 : Math.max(cloud.there, 0) * (1 - cloud.puffed) ** 1.5;
        uniforms.lit.value = lit[i];
        uniforms.daylight.value = 0.12 + 0.6 * daylight;
      });
      if (bolt) {
        bolt.age += seconds;
        if (bolt.age - bolt.shaped > RESHAPED) {
          bolt.shaped = bolt.age;
          jag();
        }
        if (bolt.age >= BOLT) bolt = undefined;
        else shapeBolt(bolt);
      }
      // One flash that fades: never a flicker, for those whom flicker harms.
      const bright = bolt ? (1 - bolt.age / BOLT) ** 2 : 0;
      flash.intensity = 1.6 * bright;
      if (bolt) flash.position.copy(bolt.from);
      for (const { mesh, opacity } of strands) mesh.material.opacity = opacity * Math.sqrt(bright);
    },
  };
}
