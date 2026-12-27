// The drawing of the glide: rings of fireflies, a few of them along the way between, those that come along behind, the open
// window with a light in it, the lantern that looks about, and wisps of mist going by. It reads the run, and changes
// nothing in it. All the fireflies are one draw.
import * as THREE from 'three';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { GlideRun } from './glide';
import { asideAt, beside, type OnWay } from './hoops';
import { LIGHT } from './measures';

export interface GlideView {
  /** Puts everything where the run has it, seen by a camera that looks along `yaw` and `pitch`. */
  draw(run: GlideRun, seconds: number, yaw: number, pitch: number): void;
  dispose(): void;
}

/** So many rings are drawn at once, of so many fireflies each; so many along the way; and so many that come along, at most. */
const RINGS = 4;
const EACH = 26;
const BETWEEN = 14;
const COME = { each: 7, most: 6 } as const;
const WISPS = 14;
/** A beam is drawn this many times as far as the way that it crosses. */
const REACHES = 1.7;
/** Beyond this, fireflies are drawn larger than they are, to be seen. */
const FAR = metres(26);
/** How long a ring takes to be gone once it is passed. */
const GOES = 0.55;
/** From so far off the spot shows where it will cross the next ring. */
const AIMS = metres(34);
const [GOLD, PALE, LOST, WHITE] = [0xffd45c, 0xffe9ae, 0x8fa4c4, 0xffffff].map((hex) => new THREE.Color(hex));

/** A picture made of a colour and a strength for each place, from -1 to 1 across and up. */
function painted(size: number, at: (x: number, y: number) => readonly [r: number, g: number, b: number, alpha: number]): THREE.DataTexture {
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) pixels.set(at(((i % size) + 0.5) / (size / 2) - 1, (Math.floor(i / size) + 0.5) / (size / 2) - 1).map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))), i * 4);
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
/** A firefly: a bright heart, gold round it, and a dark brown edge, which white stone and a bright sky need and the night hides. */
const firefly = () => painted(32, (x, y) => {
  const r = Math.hypot(x, y);
  const heart = Math.max(0, 1 - r / 0.42);
  const dark = Math.min(1, Math.max(0, (r - 0.4) / 0.25));
  return [1 - 0.72 * dark, 0.94 - 0.76 * dark, 0.62 + 0.38 * heart - 0.56 * dark, Math.max(0, 1 - r) ** 0.7 * (1 - 0.45 * dark)];
});
const softRound = () => painted(32, (x, y) => [1, 1, 1, Math.max(0, 1 - Math.hypot(x, y)) ** 2]);
/** The spot on the next ring: a dot in a circle, which no firefly has, with a dark edge. */
const spotLight = () => painted(64, (x, y) => {
  const r = Math.hypot(x, y);
  const band = (at: number, wide: number) => Math.max(0, 1 - Math.abs(r - at) / wide);
  const [bright, dark] = [Math.max(Math.min(1, band(0.72, 0.13) * 2), Math.min(1, Math.max(0, (0.26 - r) / 0.08))), Math.max(band(0.72, 0.27), Math.max(0, 1 - r / 0.42)) * 0.75];
  const tone = bright / Math.max(bright, dark, 1e-3);
  return [0.15 + 0.85 * tone, 0.1 + 0.9 * tone, 0.05 + 0.95 * tone, Math.max(bright, dark)];
});
/** A beam from its narrow foot, soft at its sides and fainter the further it goes. */
const lanternBeam = () => painted(64, (x, y) => {
  const up = (y + 1) / 2;
  const side = Math.abs(x) / (0.03 + 0.97 * up);
  return [1, 1, 1, Math.max(0, 1 - side * side) * (1 - up) ** 0.6 * (0.45 + 0.55 / (1 + 6 * up))];
});
/** The light in the window, in the shape of a pointed arch, brightest low in the middle. */
const windowLight = () => painted(64, (x, y) => {
  const foot = 0.12;
  // Two arcs, each about the other's foot, over upright sides.
  const isIn = y < foot ? Math.abs(x) < 0.97 : Math.hypot(Math.abs(x) + 0.97, ((y - foot) * 1.94 * 0.866) / (1 - foot)) < 1.94;
  const glow = Math.max(0.55, 1.05 - 0.35 * Math.hypot(x, y + 0.4));
  return [1 * glow + 0.05, 0.78 * glow, 0.42 * glow, isIn ? 1 : 0];
});

export function createGlideView({ group }: MinigameStage, run: GlideRun, isStill: boolean): GlideView {
  const { glide: { course, hoops, beams } } = run;
  const { window } = course;
  const own = new THREE.Group();
  own.name = 'Glide';
  group.add(own);
  const maps = { fly: firefly(), soft: softRound(), window: windowLight(), beam: lanternBeam(), spot: spotLight() };
  const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number, order = 0) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.setColorAt(0, new THREE.Color());
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    own.add(mesh);
    return mesh;
  };
  const clear = { transparent: true, depthWrite: false, fog: false } as const;
  const flies = instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: maps.fly, ...clear }), RINGS * EACH + BETWEEN + COME.each * COME.most, 4);
  // The thread of light that they fly on, on a darker one that shows it against white stone.
  const threads = instanced(new THREE.TorusGeometry(1, 0.013, 4, 40), new THREE.MeshBasicMaterial({ fog: false }), RINGS, 2);
  const darks = instanced(new THREE.TorusGeometry(1, 0.032, 4, 40), new THREE.MeshBasicMaterial({ color: 0x3a2408, opacity: 0.38, ...clear }), RINGS, 1);
  const wisps = instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: maps.soft, opacity: 0.16, side: THREE.DoubleSide, ...clear }), WISPS, 3);

  // The window, left open: its light over the glass, two leaves thrown back, and a glow to be seen from far off.
  const yawOut = Math.atan2(window.out[0], window.out[1]);
  const [wide, high] = [window.width, window.top - window.foot];
  const light = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ map: maps.window, alphaTest: 0.5, fog: false }));
  const leaf = new THREE.MeshLambertMaterial({ color: 0x5d4128, emissive: 0x2a1808 });
  const opened = new THREE.Group().add(light, ...[-1, 1].map((side) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(wide / 2, high * 0.72, 0.035).translate((-side * wide) / 4, -high * 0.12, 0), leaf);
    board.position.set((side * wide) / 2, 0, 0.04);
    board.rotation.y = side * 2.05;
    return board;
  }));
  opened.position.set(window.x + window.out[0] * OUT, window.y, window.z + window.out[1] * OUT);
  opened.rotation.y = yawOut;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: maps.soft, color: 0xffb347, opacity: 0.75, blending: THREE.AdditiveBlending, ...clear }));
  glow.renderOrder = 1;
  glow.position.copy(opened.position).add(new THREE.Vector3(window.out[0] * 0.12, 0, window.out[1] * 0.12));
  own.add(opened, glow);

  // A soft light behind the bat, so that it stands off a dark roof.
  const halo = new THREE.Mesh(glow.geometry, new THREE.MeshBasicMaterial({ map: maps.soft, color: 0xc4ccff, opacity: 0.4, ...clear }));
  own.add(halo);
  // It is seen through the bat, which is often before it.
  const spot = new THREE.Mesh(glow.geometry, new THREE.MeshBasicMaterial({ map: maps.spot, depthTest: false, ...clear }));
  spot.renderOrder = 6;
  own.add(spot);
  const beamLight = new THREE.MeshBasicMaterial({ map: maps.beam, color: 0xffcf7a, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...clear });
  // A sheet turned to the camera about its own length, along +y from the lantern.
  const sheet = new THREE.PlaneGeometry(LIGHT.wide * 2 * REACHES, 1).translate(0, 0.5, 0);
  const shafts = beams.map(({ from }) => {
    const shaft = new THREE.Mesh(sheet, beamLight);
    const lamp = new THREE.Mesh(glow.geometry, glow.material);
    shaft.position.set(from.x, from.y, from.z);
    lamp.position.copy(shaft.position);
    lamp.scale.setScalar(metres(2));
    own.add(shaft, lamp);
    return { shaft, lamp };
  });

  const [matrix, place, turn, size, euler, colour] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Euler(), new THREE.Color()];
  const [along, across, ahead, flat] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const rng = createRng(course.seed * 5 + 2);
  const drift = Array.from({ length: WISPS }, () => ({ s: rng() * 26, right: (rng() < 0.5 ? -1 : 1) * (1.6 + 3 * rng()), up: (rng() - 0.45) * 5 }));
  /** Where the bat has been, for what comes along behind it. */
  const track: { x: number; y: number; z: number }[] = [];
  let time = 0;
  let company = 0;
  const wentAt = new Map<number, number>();

  /** Along a ring, at an angle round it. */
  const onRing = (at: OnWay, angle: number, radius: number) => {
    const [sin, cos, tilt, stand] = [Math.sin(at.yaw), Math.cos(at.yaw), Math.sin(at.slope), Math.cos(at.slope)];
    const [right, up] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    return place.set(at.x + cos * right + sin * tilt * up, at.y + stand * up, at.z - sin * right + cos * tilt * up);
  };

  return {
    draw(now, seconds, yaw, pitch) {
      time += seconds;
      const { next, passed, s, streak } = now;
      for (const one of now.happenings) if (one.hoop !== undefined && !wentAt.has(one.hoop)) wentAt.set(one.hoop, one.at);
      const facing = new THREE.Quaternion().setFromEuler(euler.set(pitch, yaw, 0, 'YXZ'));
      ahead.set(0, 0, -1).applyQuaternion(facing);
      flies.count = threads.count = darks.count = wisps.count = 0;
      const fly = (big: number, tint: THREE.Color) => {
        flies.setColorAt(flies.count, tint);
        flies.setMatrixAt(flies.count++, matrix.compose(place, facing, size.setScalar(big)));
      };

      // The ring just passed as it goes, and those to come: the next in gold, the rest paler and thinner.
      const first = next > 0 && now.time - (wentAt.get(next - 1) ?? -9) < GOES ? next - 1 : next;
      for (let i = first; i < Math.min(hoops.length, first + RINGS); i++) {
        const hoop = hoops[i];
        const at = beside(course, hoop.s, asideAt(hoop, now.time), hoop.up);
        const gone = i < next ? Math.min(1, (now.time - wentAt.get(i)!) / GOES) : 0;
        const isLost = i < next && passed[i] === 'missed';
        const tint = isLost ? LOST : i <= next ? GOLD : PALE;
        const beat = i === next && !isStill ? 1 + 0.025 * Math.sin(time * 6) : 1;
        const radius = hoop.radius * beat * (isLost ? 1 - 0.3 * gone : 1 + (passed[i] === 'middle' ? 0.9 : 0.35) * gone);
        const thick = (1 - gone) * (i <= next ? 1.25 : 0.8);
        turn.setFromEuler(euler.set(at.slope, at.yaw, 0, 'YXZ'));
        place.set(at.x, at.y, at.z);
        // The thread's own thickness does not grow with the ring, near enough.
        matrix.compose(place, turn, size.set(radius, radius, Math.max(0.01, thick)));
        // Only the next has the thread, so that it is told at once from those behind it.
        if (gone < 0.15 && i <= next) {
          threads.setColorAt(threads.count, colour.copy(tint).multiplyScalar(i <= next ? 1 : 0.8));
          threads.setMatrixAt(threads.count++, matrix);
          darks.setMatrixAt(darks.count++, matrix);
        }
        const seen = Math.max(1, (hoop.s - s) / FAR);
        for (let k = 0; k < EACH; k++) {
          const angle = (k / EACH) * 2 * Math.PI + time * (k % 2 ? 0.5 : 0.32) * (isStill ? 0.3 : 1);
          onRing(at, angle, radius * (1 + 0.045 * Math.sin(time * 3 + k * 2.4)));
          const twinkle = 0.75 + 0.25 * Math.sin(time * 5 + k * 1.9);
          fly(metres(i <= next ? 0.52 : 0.42) * seen * twinkle * (1 - gone * 0.7), tint);
        }
      }
      // Where it is going to cross the next ring, on that ring: white, and gold once that is its middle.
      const { aim } = now;
      spot.visible = aim !== undefined && hoops[next].s - s < AIMS;
      if (aim && spot.visible) {
        const at = beside(course, hoops[next].s, aim.right, aim.up);
        spot.position.set(at.x, at.y, at.z);
        spot.quaternion.copy(facing);
        spot.scale.setScalar(metres(aim.isMiddle ? 1.15 : 0.95) * Math.max(1, (hoops[next].s - s) / (FAR * 0.6)));
        spot.material.color.copy(aim.isMiddle ? GOLD : WHITE);
      }
      // A few along the way to the next two rings, so that the way itself is seen.
      const until = hoops[Math.min(hoops.length - 1, next + 1)]?.s ?? course.length;
      const to = next >= hoops.length - 1 ? course.length : until;
      for (let k = 0; k < BETWEEN; k++) {
        const along = (Math.floor(s / 2.2) + 2 + k) * 2.2;
        if (along > to - 0.6) break;
        const at = beside(course, along, 0.12 * Math.sin(time * 1.7 + along), 0.12 * Math.cos(time * 1.3 + along));
        place.set(at.x, at.y, at.z);
        fly(metres(0.24), PALE);
      }
      // Those of the rings flown through come along behind, more with every one in a row.
      if (seconds > 0) {
        track.unshift({ ...now.at });
        if (track.length > 90) track.pop();
      }
      company += (Math.min(COME.most, streak) * COME.each - company) * (1 - Math.exp(-(streak > 0 ? 6 : 3) * seconds));
      if (now.doing === 'flies') {
        for (let k = 0; k < Math.round(company) && track.length > 8; k++) {
          const behind = track[Math.min(track.length - 1, 5 + Math.floor(k * 1.9))];
          const swirl = time * 5 + k * 2.4;
          const wide_ = 0.16 + 0.008 * k;
          place.set(behind.x + Math.cos(swirl) * wide_, behind.y + Math.sin(swirl) * wide_ + 0.05, behind.z + Math.sin(swirl * 0.7) * wide_);
          fly(metres(0.2) * (1 - (0.6 * k) / flies.instanceMatrix.count), GOLD);
        }
      }

      // Mist going by, which shows how fast it goes. Not for those who want less motion.
      if (!isStill && now.doing === 'flies') {
        for (const one of drift) {
          if (one.s < s - 3) Object.assign(one, { s: s + 16 + 10 * rng(), right: (rng() < 0.5 ? -1 : 1) * (1.6 + 3 * rng()), up: (rng() - 0.45) * 5 });
          const at = beside(course, one.s, one.right, one.up);
          place.set(at.x, at.y, at.z);
          turn.setFromEuler(euler.set(at.slope, at.yaw + Math.PI / 2, 0, 'YXZ'));
          wisps.setMatrixAt(wisps.count++, matrix.compose(place, turn, size.set(metres(1.5 + 3 * Math.max(0, now.pace - 0.8)), metres(0.09), 1)));
        }
      }
      for (const mesh of [flies, threads, darks, wisps]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }

      halo.quaternion.copy(facing);
      halo.position.set(now.at.x, now.at.y, now.at.z).addScaledVector(ahead, 0.55);
      halo.scale.setScalar(metres(3.4));
      halo.visible = now.doing === 'flies';
      glow.quaternion.copy(facing);
      const far = Math.max(0, course.length - s);
      // As large to the eye from far off as from near by, until it is close.
      glow.scale.setScalar(metres(4.4) * Math.min(3.2, 0.5 + far / 26) * (1 + 0.05 * Math.sin(time * 2.3)));
      // Through its light and in: it hides the glass until one is by it.
      light.visible = now.doing !== 'done';
      glow.visible = now.doing === 'flies';

      beams.forEach((beam, i) => {
        const { shaft, lamp } = shafts[i];
        const at = beside(course, beam.s, asideAt({ ...beam, right: 0 }, now.time), 0);
        along.set(at.x - beam.from.x, at.y - beam.from.y, at.z - beam.from.z);
        shaft.scale.set(1, along.length() * REACHES, 1);
        along.normalize();
        across.crossVectors(along, ahead).normalize();
        shaft.quaternion.setFromRotationMatrix(matrix.makeBasis(across, along, flat.crossVectors(across, along)));
        lamp.quaternion.copy(facing);
        shaft.visible = lamp.visible = Math.abs(beam.s - s) < 45 && s < beam.s + 4;
      });
    },
    dispose() {
      own.removeFromParent();
      const things = new Set<{ dispose(): void }>(Object.values(maps));
      own.traverse((one) => {
        if (!(one instanceof THREE.Mesh)) return;
        things.add(one.geometry).add(one.material as THREE.Material);
        if (one instanceof THREE.InstancedMesh) things.add(one);
      });
      for (const thing of things) thing.dispose();
    },
  };
}
/** How far out from the middle of the wall the window's light is: over its glass, within its frame. */
const OUT = 0.14;
