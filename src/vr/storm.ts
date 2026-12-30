// What is seen, heard and felt of the lightning: the left hand draws it out of a cloud, over a few seconds, and the right hand lets
// it go at whatever it points at.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../rng';
import { METRES_PER_UNIT, metres } from '../scale';
import { effect, rateOf } from '../sounds/effects';
import { CLOUD_RADIUS, createClouds, DRAINS, type Cloud, type Spot } from './clouds';
import { crack, CRACKLE_RATE, pouring } from './crackle';

/** A brilliant white, with only a breath of blue in the glow round it. */
const LIGHTNING = new THREE.Color(0xeef4ff);
/** Bolts to be let go for each cloud, and the most that are held. */
const BOLTS_IN_CLOUD = 3;
export const MOST_BOLTS = 9;
/** Seconds that a bolt let go is seen, and the least from one to the next: a light must never flash more than three times a second. */
const SHOT = 0.35;
const BETWEEN_SHOTS = 0.45;
/** How fast the light of a bolt falls off: a little slower than in life, or only the nearest stones would show it. */
const FALLS = 1.4;
/** Seconds between one shape of an arc and the next. */
const RESHAPED = 0.06;
/** Straight pieces in an arc, and the arcs there can be at once. */
const STEPS = 14;
const ARCS = { pouring: [0, 5], left: [5, 10], right: [10, 11], shot: [11, 13], struck: [13, 19] } as const;
const MOST_ARCS = 19;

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
  uniforms: { daylight: { value: 1 }, lit: { value: 0 }, there: { value: 0 }, glow: { value: LIGHTNING } },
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

interface Hand {
  pointer: THREE.Object3D;
  orb: THREE.Mesh;
  ray: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  side: XRHandedness;
  gamepad?: Gamepad;
}

/** Shapes that can linger at once, how many seconds one does, and how wide it is, in metres, where its arc is a plain one. */
const GHOSTS = 32;
const LINGERS = 1.6;
const GHOST_WIDTH = 0.1;

/** The afterimages of arcs: soft bands in the shape that each had, red to one side and blue to the other, that fade where they are. */
function createGhosts() {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const own = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(GHOSTS * STEPS * size), size);
  const [from, to, look] = [own(3), own(3), own(3)];
  geometry.setAttribute('from', from);
  geometry.setAttribute('to', to);
  // Half its width, how bright it was, and when it began.
  geometry.setAttribute('look', look);
  geometry.instanceCount = GHOSTS * STEPS;
  const material = new THREE.ShaderMaterial({
    uniforms: { now: { value: LINGERS * 2 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // The brighter of the two and not their sum, so that the pieces of a band do not show where they meet.
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    vertexShader: `
      attribute vec3 from, to, look;
      uniform float now;
      varying vec2 at;
      varying float bright, len;
      void main() {
        float age = now - look.z;
        bright = look.y * min(1.0, age / 0.05) * exp(-age / 0.75) * min(1.0, (${LINGERS.toFixed(2)} - age) / 0.5);
        if (age < 0.0 || bright <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 way = to - from;
        len = length(way);
        way /= max(len, 1e-5);
        vec3 across = cross(way, (from + to) * 0.5 - cameraPosition);
        across /= max(length(across), 1e-5);
        // Room round it for its soft edge.
        float room = look.x * 2.0;
        at = vec2(position.x * room, mix(-room, len + room, position.y)) / look.x;
        len /= look.x;
        gl_Position = projectionMatrix * viewMatrix * vec4(from + (across * at.x + way * at.y) * look.x, 1.0);
      }`,
    fragmentShader: `
      varying vec2 at;
      varying float bright, len;
      void main() {
        float past = at.y - clamp(at.y, 0.0, len);
        vec3 side = vec3(at.x - 0.25, at.x, at.x + 0.25);
        vec3 colour = exp(-(side * side + past * past) * 1.7) * vec3(0.95, 0.95, 1.0);
        gl_FragColor = vec4(colour * bright * (1.0 - smoothstep(1.4, 2.0, length(vec2(at.x, past)))), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  let next = 0;
  return {
    mesh,
    pass(seconds: number) { material.uniforms.now.value += seconds; },
    leave(corners: readonly THREE.Vector3[], { start, end }: Look, bright: number) {
      for (let i = 0; i < STEPS; i++) {
        const k = next * STEPS + i;
        from.setXYZ(k, ...corners[i].toArray());
        to.setXYZ(k, ...corners[i + 1].toArray());
        look.setXYZ(k, metres(GHOST_WIDTH) * Math.max(0.3, THREE.MathUtils.lerp(start, end, i / STEPS)), bright, material.uniforms.now.value);
      }
      for (const attribute of [from, to, look]) attribute.needsUpdate = true;
      next = (next + 1) % GHOSTS;
    },
  };
}

/** How one arc looks. The widths are at its start and its end, against a plain one of 1. */
interface Look { stray: number; bright: number; start: number; end: number }

/** Jagged arcs, all in two draws: a white core, and a glow round it. */
function createArcs() {
  const object = new THREE.Group();
  const rod = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2);
  const strands = ([[0.013, 1, new THREE.Color(1, 1, 1)], [0.045, 0.3, LIGHTNING]] as const).map(([radius, share, colour]) => {
    const mesh = new THREE.InstancedMesh(rod, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), MOST_ARCS * STEPS);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    for (let i = 0; i < mesh.count; i++) {
      mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
      mesh.setColorAt(i, colour);
    }
    object.add(mesh);
    return { mesh, radius: metres(radius), colour: colour.clone().multiplyScalar(share) };
  });
  const jags = Array.from({ length: MOST_ARCS }, () => ({ age: Math.random() * RESHAPED, by: Array.from({ length: STEPS + 1 }, () => new THREE.Vector3()) }));
  const corners = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3());
  const [way, middle, size, turn, ahead] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(0, 0, 1)];
  const [matrix, colour] = [new THREE.Matrix4(), new THREE.Color()];
  const ghosts = createGhosts();
  object.add(ghosts.mesh);
  const isShown = Array.from({ length: MOST_ARCS }, () => false);
  const wasShown = [...isShown];
  return {
    object,
    /** Which arcs have taken a new shape. */
    pass(seconds: number): boolean[] {
      ghosts.pass(seconds);
      isShown.forEach((shown, a) => { wasShown[a] = shown; });
      isShown.fill(false);
      return jags.map((jag) => {
        jag.age += seconds;
        if (jag.age < RESHAPED) return false;
        jag.age = Math.random() * RESHAPED * 0.4;
        jag.by.forEach((by) => by.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5));
        return true;
      });
    },
    /** `ghost` is how bright an afterimage this shape of it leaves, if any. */
    draw(a: number, from: THREE.Vector3, to: THREE.Vector3, look: Look, ghost = 0) {
      const { stray, bright, start, end } = look;
      isShown[a] = true;
      corners.forEach((corner, i) => corner.lerpVectors(from, to, i / STEPS).addScaledVector(jags[a].by[i], stray * Math.sin((i / STEPS) * Math.PI)));
      if (ghost) ghosts.leave(corners, look, ghost);
      for (const { mesh, radius, colour: full } of strands) {
        for (let i = 0; i < STEPS; i++) {
          way.subVectors(corners[i + 1], corners[i]);
          const length = way.length();
          turn.setFromUnitVectors(ahead, way.normalize());
          const thick = radius * THREE.MathUtils.lerp(start, end, i / STEPS);
          matrix.compose(middle.addVectors(corners[i], corners[i + 1]).multiplyScalar(0.5), turn, size.set(thick, thick, length));
          mesh.setMatrixAt(a * STEPS + i, matrix);
          mesh.setColorAt(a * STEPS + i, colour.copy(full).multiplyScalar(bright));
        }
      }
    },
    finish() {
      matrix.makeScale(0, 0, 0);
      for (const { mesh } of strands) {
        wasShown.forEach((was, a) => {
          if (was && !isShown[a]) for (let i = 0; i < STEPS; i++) mesh.setMatrixAt(a * STEPS + i, matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    },
  };
}

function createSounds() {
  let audio: AudioContext | undefined;
  let out: AudioNode | undefined;
  const sounds = new Map<'thunder' | 'pouring' | 'crack', AudioBuffer>();
  return {
    wake() {
      audio ??= new AudioContext();
      void audio.resume();
      if (out) return;
      out = new DynamicsCompressorNode(audio);
      out.connect(audio.destination);
      for (const [name, samples, rate] of [['thunder', effect('thunder', 0), rateOf('thunder')], ['pouring', pouring(DRAINS + 0.3), CRACKLE_RATE], ['crack', crack(), CRACKLE_RATE]] as const) {
        const buffer = audio.createBuffer(1, samples.length, rate);
        buffer.getChannelData(0).set(samples);
        sounds.set(name, buffer);
      }
    },
    play(name: 'thunder' | 'pouring' | 'crack', gain: number, playbackRate = 1) {
      const buffer = sounds.get(name);
      if (!audio || !out || !buffer) return;
      const source = new AudioBufferSourceNode(audio, { buffer, playbackRate });
      source.connect(new GainNode(audio, { gain })).connect(out);
      source.start();
    },
  };
}

export interface Storm {
  object: THREE.Object3D;
  /** Puts a spark in a hand, and lets its trigger work. */
  arm(pointer: THREE.Object3D): void;
  /** Lets sound out. Call it as the player enters. */
  wake(): void;
  /** Moves everything on. `daylight` is how bright it is in here, from 0 to 1, and `unit` how long Three.js takes a grid unit to be. */
  draw(seconds: number, daylight: number, unit: number): void;
  clouds: readonly Cloud[];
  /** How many bolts are held. */
  power(): number;
}

/** `solid` is what a bolt can strike. */
export function createStorm(placeOne: () => Spot | undefined, solid: THREE.Object3D[]): Storm {
  const object = new THREE.Group();
  const sky = createClouds(Math.random, placeOne);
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
  // The light of the bolts themselves, one lamp by the hand and one at the far end, strongest on what is near. They are always there:
  // another lamp would have every material built again.
  const [nearLamp, farLamp] = [0, 1].map(() => new THREE.PointLight(0xffffff, 0, 0, FALLS));
  const arcs = createArcs();
  object.add(nearLamp, farLamp, arcs.object);
  const sounds = createSounds();

  const hands: Hand[] = [];
  let power = 0;
  let pour: { cloud: Cloud; hand: Hand; sinceGhost: number; isOver: boolean } | undefined;
  let shot: { hand: Hand; at: THREE.Vector3; facing: THREE.Vector3; age: number; hasGhost: boolean } | undefined;
  let sinceBuzz = 0;
  const [palm, from, pointing, end] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  /** Where each arc leaves from or goes to, beside its middle: new each time that it takes a new shape. */
  const wander = Array.from({ length: MOST_ARCS }, () => new THREE.Vector3().randomDirection());
  const raycaster = new THREE.Raycaster();

  const aim = ({ pointer }: Hand) => {
    pointer.getWorldPosition(from);
    pointer.getWorldDirection(pointing).negate();
  };
  function pointedAt(hand: Hand): Cloud | undefined {
    aim(hand);
    return sky.pointedAt(from.multiplyScalar(METRES_PER_UNIT), pointing);
  }
  function buzz({ gamepad }: Hand, strength: number, ms: number) {
    // Not every headset can do it, and the types leave out `pulse` where it may be missing.
    const motor = (gamepad as { hapticActuators?: { pulse?: (strength: number, ms: number) => Promise<unknown> }[] } | undefined)?.hapticActuators?.[0];
    motor?.pulse?.(strength, ms)?.catch(() => {});
  }
  function absorb(hand: Hand) {
    const cloud = pour ? undefined : pointedAt(hand);
    if (!cloud) return;
    sky.drain(cloud);
    pour = { cloud, hand, sinceGhost: 0, isOver: false };
    sounds.play('pouring', 0.9);
    sounds.play('thunder', 0.5, 1.2);
  }
  function fire(hand: Hand) {
    if (shot && shot.age < BETWEEN_SHOTS) return;
    // The last of three thirds may come to a hair less than a whole.
    if (power < 0.99) {
      buzz(hand, 0.2, 40);
      return;
    }
    power = Math.max(0, power - 1);
    aim(hand);
    raycaster.set(from, pointing);
    const [hit] = raycaster.intersectObjects(solid, false);
    shot = {
      hand, age: 0, hasGhost: false,
      at: hit ? hit.point.clone() : from.clone().addScaledVector(pointing, metres(40)),
      facing: hit?.face ? hit.face.normal.clone() : pointing.clone().negate(),
    };
    sounds.play('crack', 1, 0.9 + Math.random() * 0.2);
    sounds.play('thunder', 0.8, 1.3 + Math.random() * 0.3);
    buzz(hand, 1, 200);
  }

  const each = ([first, last]: readonly [number, number], act: (a: number, k: number) => void) => {
    for (let a = first; a < last; a++) act(a, a - first);
  };
  function drawPour(poured: NonNullable<typeof pour>, seconds: number): number {
    const { cloud, hand } = poured;
    // The thickest arc leaves a shape of itself now and then, and all of them do as they end.
    const isLast = !poured.isOver && cloud.drained > 0.95;
    poured.isOver ||= isLast;
    poured.sinceGhost += seconds;
    const isDue = poured.sinceGhost > 0.16 && !poured.isOver;
    if (isDue) poured.sinceGhost = 0;
    const bright = Math.min(1, cloud.drained * 12, (1 - cloud.drained) * 6);
    hand.pointer.getWorldPosition(palm);
    const middle = meshes[sky.clouds.indexOf(cloud)].position;
    each(ARCS.pouring, (a, k) => {
      from.copy(middle).addScaledVector(wander[a], metres(CLOUD_RADIUS * 0.7));
      arcs.draw(a, from, palm, { stray: metres(k ? 1.6 : 0.8), bright: bright * (k ? 0.65 : 1), start: k ? 0.6 : 1.4, end: k ? 0.06 : 0.15 }, isLast ? 0.9 : isDue && !k ? 0.6 : 0);
    });
    each(ARCS.left, (a, k) => {
      end.copy(palm).addScaledVector(wander[a], metres(0.12 + 0.07 * k));
      arcs.draw(a, palm, end, { stray: metres(0.08), bright, start: 0.2, end: 0.05 });
    });
    return bright;
  }
  /** While any is held, a little of it plays round the hands. */
  function drawHeld(hand: Hand, a: number) {
    hand.pointer.getWorldPosition(palm);
    arcs.draw(a, palm, end.copy(palm).addScaledVector(wander[a], metres(0.05 + 0.1 * (power / MOST_BOLTS))), { stray: metres(0.04), bright: 0.8, start: 0.13, end: 0.04 });
  }
  function drawShot(fired: NonNullable<typeof shot>): number {
    const { hand, at, facing, age } = fired;
    const ghost = fired.hasGhost ? 0 : 1;
    fired.hasGhost = true;
    const bright = Math.max(0, 1 - age / SHOT) ** 1.5;
    hand.pointer.getWorldPosition(palm);
    const far = palm.distanceTo(at);
    each(ARCS.shot, (a, k) => arcs.draw(a, palm, at, { stray: Math.min(metres(1.4), far * 0.12) * (1 + k), bright: bright * (k ? 0.6 : 1), start: 0.15, end: k ? 1.2 : 2.5 }, ghost));
    each(ARCS.struck, (a) => {
      // Along the wall or floor that it struck, and a little off it.
      end.copy(wander[a]).addScaledVector(facing, -wander[a].dot(facing) * 0.8).multiplyScalar(metres(1.3)).add(at).addScaledVector(facing, metres(0.12));
      arcs.draw(a, at, end, { stray: metres(0.35), bright, start: 1.4, end: 0.2 }, ghost * 0.8);
    });
    return bright;
  }

  return {
    object,
    clouds: sky.clouds,
    power: () => power,
    arm(pointer) {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.012, 3), new THREE.MeshBasicMaterial({ color: LIGHTNING, toneMapped: false }));
      const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1.2)]), new THREE.LineBasicMaterial({ color: LIGHTNING, transparent: true, opacity: 0.25 }));
      pointer.add(orb, ray);
      const hand: Hand = { pointer, orb, ray, side: 'none' };
      hands.push(hand);
      const events = pointer as unknown as THREE.EventDispatcher<{ connected: { data: XRInputSource }; disconnected: object; selectstart: object }>;
      events.addEventListener('connected', ({ data }) => {
        hand.gamepad = data.gamepad;
        hand.side = data.handedness;
      });
      events.addEventListener('disconnected', () => { hand.gamepad = undefined; });
      events.addEventListener('selectstart', () => (hand.side === 'right' ? fire : absorb)(hand));
    },
    wake: sounds.wake,
    draw(seconds, daylight, unit) {
      sky.pass(seconds);
      arcs.pass(seconds).forEach((isNew, a) => { if (isNew) wander[a].randomDirection(); });
      let [near, far] = [0, 0];

      if (pour) {
        power = Math.min(MOST_BOLTS, power + (BOLTS_IN_CLOUD * seconds) / DRAINS);
        sinceBuzz += seconds;
        if (sinceBuzz > 0.1) {
          sinceBuzz = 0;
          buzz(pour.hand, 0.5 + 0.5 * Math.random(), 110);
        }
        if (pour.cloud.state === 'draining') {
          // Its light rises and holds: the arcs dance, but the room must not flicker, for those whom flicker harms.
          const bright = drawPour(pour, seconds);
          [near, far] = [2.5 * bright, 9 * bright];
          nearLamp.position.copy(palm).y += metres(0.4);
          farLamp.position.copy(meshes[sky.clouds.indexOf(pour.cloud)].position).y -= metres(CLOUD_RADIUS);
        } else pour = undefined;
      }
      if (shot) {
        shot.age += seconds;
        if (shot.age < SHOT) {
          const bright = drawShot(shot);
          // While both go on, each lamp goes to the brighter.
          if (6 * bright > near) {
            near = 6 * bright;
            nearLamp.position.copy(palm).y += metres(0.4);
          }
          if (22 * bright > far) {
            far = 22 * bright;
            farLamp.position.copy(shot.at).addScaledVector(shot.facing, metres(1.2));
          }
        } else shot = undefined;
      }
      nearLamp.intensity = near * unit ** FALLS;
      farLamp.intensity = far * unit ** FALLS;

      const aimed = new Set<Cloud>();
      for (const hand of hands) {
        const isHeld = hand.gamepad !== undefined && hand.pointer.visible;
        const isRight = hand.side === 'right';
        const isPouring = pour?.hand === hand;
        hand.orb.scale.setScalar(1 + 1.5 * (power / MOST_BOLTS) + (isPouring ? 0.5 : 0));
        const cloud = isHeld && !isRight && !pour ? pointedAt(hand) : undefined;
        if (cloud) aimed.add(cloud);
        hand.ray.material.opacity = cloud || (isRight && power >= 0.99) ? 0.8 : 0.2;
        if (isHeld && power >= 0.99 && !isPouring) drawHeld(hand, (isRight ? ARCS.right : ARCS.left)[0]);
      }
      arcs.finish();

      const now = performance.now() / 1000;
      sky.clouds.forEach((cloud, i) => {
        const mesh = meshes[i];
        const { uniforms } = mesh.material;
        const wanted = cloud.state === 'draining' ? 1.6 : aimed.has(cloud) ? 1 : 0;
        lit[i] += (wanted - lit[i]) * Math.min(1, seconds * 7);
        mesh.position.set(cloud.at.x, cloud.at.y + 0.12 * Math.sin(now * 0.7 + i * 2), cloud.at.z).multiplyScalar(metres(1));
        mesh.scale.setScalar(cloud.state === 'gone' ? 1e-4 : (0.5 + 0.5 * cloud.there) * (1 - 0.35 * cloud.drained) * (1 + 1.4 * Math.sqrt(cloud.puffed)));
        uniforms.there.value = cloud.state === 'gone' ? 0 : Math.max(cloud.there, 0) * (1 - cloud.puffed) ** 1.5;
        uniforms.lit.value = lit[i];
        uniforms.daylight.value = 0.12 + 0.6 * daylight;
      });
    },
  };
}
