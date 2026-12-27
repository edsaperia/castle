// The drawing of the climb on its wall: the holds, what has become of them, the hold that the button goes to, the moment
// to leap, the rope, and crumbs of stone and leaves. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { BEAM_OUT, beamHold, crumb, ivyHold, knot, ledgeHold, looseHold, socketHold, stoneHold } from '../../props/climbingHolds';
import { hookShape, ropeShape } from '../../props/playThings';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { ClimbRun } from './climb';
import type { HoldKind } from './holds';
import { GUARD, PAWS_UP } from './measures';
import { clearanceAt, placeOn } from './wall';

export interface ClimbView {
  /** Puts everything where the run has it. `paws` is where the rope is held. */
  draw(run: ClimbRun, seconds: number, paws: { x: number; y: number; z: number }): void;
  dispose(): void;
}

type Shape = Exclude<HoldKind, 'top'> | 'socket';
const Y = new THREE.Vector3(0, 1, 0);
const CRUMBS = 48;

/** A soft ring, or a soft dark round, as a picture. */
function softPicture(of: 'ring' | 'round'): THREE.Texture {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const strength = of === 'ring' ? Math.max(0, 1 - Math.abs(r - 0.78) / 0.17) ** 1.3 + 0.22 * Math.max(0, 1 - r) : Math.max(0, 1 - r) ** 1.2;
      pixels.set([255, 255, 255, Math.round(255 * Math.min(1, strength))], (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createClimbView({ group, carried }: MinigameStage, run: ClimbRun): ClimbView {
  const { climb: { holds, wall } } = run;
  const own = new THREE.Group();
  group.add(own);
  // A little light of their own, so that a hold can be told from the wall on the darkest night.
  const lit = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: 0x3a2e1e }), carried);
  const [ring, round] = [softPicture('ring'), softPicture('round')];
  const shapes: Record<Shape, () => THREE.BufferGeometry> = { stone: stoneHold, ledge: ledgeHold, loose: looseHold, ivy: ivyHold, beam: beamHold, socket: socketHold };
  const meshes = new Map((Object.keys(shapes) as Shape[]).map((shape) => {
    const mesh = new THREE.InstancedMesh(shapes[shape](), lit, holds.length);
    mesh.receiveShadow = shape !== 'ivy';
    mesh.frustumCulled = false;
    own.add(mesh);
    return [shape, mesh] as const;
  }));
  /** A soft shade on the wall round each hold, so that it stands off white stone in any light. */
  const shades = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: round, color: 0x2b2118, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), holds.length);
  shades.frustumCulled = false;
  own.add(shades);

  /** Every hold that a leap goes to from here has a soft light behind it, so that nobody has to guess how far they can go. */
  const glints = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: round, color: 0xffc862, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 }), holds.length);
  glints.frustumCulled = false;
  own.add(glints);

  const sprite = (colour: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ring, color: colour, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    mesh.renderOrder = 5;
    mesh.visible = false;
    own.add(mesh);
    return mesh;
  };
  const [target, moment] = [sprite(0xffd873), sprite(0xffffff)];
  /** The guard's lantern on the wall over him: whoever moves in its light is heard. */
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: round, color: 0xffb24a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  glow.visible = false;
  own.add(glow);
  const rope = new THREE.Mesh(ropeShape().scale(2, 1, 2), lit);
  const hook = new THREE.Mesh(hookShape(), lit);
  const end = new THREE.Mesh(knot(), lit);
  for (const one of [rope, hook, end]) {
    one.frustumCulled = false;
    one.visible = false;
    own.add(one);
  }

  const crumbs = new THREE.InstancedMesh(crumb(), lit, CRUMBS);
  crumbs.frustumCulled = false;
  crumbs.setColorAt(0, new THREE.Color(1, 1, 1));
  own.add(crumbs);
  const flying: { at: THREE.Vector3; way: THREE.Vector3; size: number; left: number; colour: THREE.Color; spin: number }[] = [];
  const rng = createRng(5);

  const [matrix, place, turn, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  const euler = new THREE.Euler();
  const put = (u: number, v: number, off: number) => {
    const at = placeOn(wall, u, v, off);
    place.set(at.x, at.y, at.z);
    return at.yaw;
  };
  function scatter(u: number, v: number, off: number, count: number, colour: number, big = 1) {
    put(u, v, off);
    for (let i = 0; i < count; i++) {
      if (flying.length >= CRUMBS) flying.shift();
      flying.push({
        at: place.clone().add(new THREE.Vector3((rng() - 0.5) * 0.12, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.12)),
        way: new THREE.Vector3((rng() - 0.5) * 0.9, rng() * 0.7, (rng() - 0.5) * 0.9), size: (0.4 + rng() * 0.9) * big, left: 1.4,
        colour: new THREE.Color(colour), spin: rng() * 9,
      });
    }
  }
  let told = 0;
  let time = 0;
  /** How big the target's ring is drawn: it lands on each new hold. */
  let [shownTarget, landing] = [-1, 0];

  /** Where a stretched rope goes, from one place to another. */
  function stretch(from: THREE.Vector3, to: THREE.Vector3) {
    const along = to.clone().sub(from);
    rope.position.copy(from);
    rope.quaternion.setFromUnitVectors(Y, along.clone().normalize());
    rope.scale.set(1, along.length(), 1);
    rope.visible = true;
  }

  return {
    draw(now, seconds, paws) {
      time += seconds;
      const { doing, spot, happenings } = now;
      for (const one of happenings) {
        if (one.number <= told) continue;
        told = one.number;
        const out = metres(0.2) + clearanceAt(wall, spot.u, spot.v);
        if (one.kind === 'catch' || one.kind === 'spring') scatter(spot.u, spot.v, out, one.kind === 'spring' ? 7 : 3, one.kind === 'spring' ? 0xfff0c0 : 0xd8c39a, 0.6);
        // What the feet kicked loose falls a long way.
        if (one.kind === 'spring') scatter(spot.u, spot.v - PAWS_UP, out, 8, 0xc9b48c, 1.5);
        if (one.kind === 'crumbles') scatter(spot.u, spot.v, out, 12, 0x8a8478, 1.5);
        if (one.kind === 'tears') scatter(spot.u, spot.v, out, 14, 0x6b9444, 1);
        if (one.kind === 'lands') scatter(spot.u, spot.v - PAWS_UP, out, 9, 0xe0d0ad, 0.8);
      }

      for (const mesh of meshes.values()) mesh.count = 0;
      shades.count = glints.count = 0;
      holds.forEach(({ kind, u, v }, i) => {
        if (kind === 'top') return;
        const wear = now.wear(i);
        const isGone = kind === 'loose' && now.isGone(i);
        const mesh = meshes.get(isGone ? 'socket' : kind)!;
        const held = doing.kind === 'holds' && doing.hold === i;
        // A loose stone shakes and works its way out; ivy comes away from the wall with whoever holds it.
        const shake = kind === 'loose' && !isGone && wear > 0 ? wear * metres(0.03) * Math.sin(time * 61) : 0;
        const down = kind === 'ivy' && held ? v - spot.v : 0;
        const low = kind === 'ledge' ? PAWS_UP : 0;
        const yaw = put(u + shake, v - low - down, (kind === 'loose' ? wear * metres(0.08) : 0) + (kind === 'ivy' ? wear * metres(0.12) : 0));
        turn.setFromEuler(euler.set(0, yaw, (kind === 'loose' && !isGone ? wear * 0.25 : 0) + (i % 3 - 1) * 0.05 * (kind === 'stone' ? 1 : 0), 'YXZ'));
        const own = kind === 'stone' ? 0.92 + ((i * 7) % 5) * 0.05 : 1;
        mesh.setMatrixAt(mesh.count++, matrix.compose(place, turn, size.set(own, own, own)));
        const [wide, high] = kind === 'ledge' ? [1.7, 0.9] : kind === 'ivy' ? [1.3, 1.5] : [0.95, 0.8];
        put(u, v - low - metres(0.12), 0.006);
        shades.setMatrixAt(shades.count++, matrix.compose(place, turn.setFromEuler(euler.set(0, yaw, 0)), size.set(metres(wide), metres(high), 1)));
        put(u, v - low - metres(0.06), metres(0.05) + clearanceAt(wall, u, v));
        if (now.inReach(i)) glints.setMatrixAt(glints.count++, matrix.compose(place, turn, size.set(metres(wide * 1.5), metres(high * 1.7), 1)));
      });
      for (const mesh of [...meshes.values(), shades, glints]) mesh.instanceMatrix.needsUpdate = true;

      // The hold that the button goes to: gold for a leap, white and thin for one that only a clean spring reaches.
      const { aim } = now;
      target.visible = aim !== undefined;
      if (aim) {
        const { kind, u, v } = holds[aim.hold];
        if (aim.hold !== shownTarget) [shownTarget, landing] = [aim.hold, 1];
        landing *= Math.exp(-14 * seconds);
        target.rotation.y = put(u, kind === 'ledge' ? v - PAWS_UP + metres(0.1) : v, kind === 'beam' ? BEAM_OUT : metres(0.3));
        target.position.copy(place);
        target.scale.setScalar(metres(aim.needsSpring ? 0.62 : 0.8) * (1 + landing * 0.8 + 0.05 * Math.sin(time * 5)));
        const paint = target.material as THREE.MeshBasicMaterial;
        paint.color.setHex(aim.needsSpring ? 0xbfd9ff : 0xffd873);
        paint.opacity = aim.needsSpring ? 0.5 : 0.95;
      } else shownTarget = -1;

      // The moment to leap: a faint ring closes on the paws as they come to land, is bright for as long as a press is a
      // clean spring, and is gone when it is too late.
      moment.visible = now.moment !== undefined;
      if (now.moment) {
        const { closes, isNow } = now.moment;
        moment.rotation.y = put(spot.u, spot.v, metres(0.4) + clearanceAt(wall, spot.u, spot.v));
        moment.position.copy(place);
        moment.scale.setScalar(metres(0.85 + 1.7 * closes) * (isNow ? 1.08 : 1));
        const paint = moment.material as THREE.MeshBasicMaterial;
        paint.color.setHex(isNow ? 0xfff2b0 : 0xffffff);
        paint.opacity = isNow ? 1 : 0.3;
      }

      // The rope: to the beam, or let down from the top.
      rope.visible = hook.visible = end.visible = false;
      const from = new THREE.Vector3(paws.x, paws.y, paws.z);
      if (doing.kind === 'throws' || doing.kind === 'swings') {
        const beam = holds[doing.kind === 'throws' ? doing.to : doing.beam];
        put(beam.u, beam.v - metres(0.1), BEAM_OUT);
        const to = place.clone();
        if (doing.kind === 'throws') to.lerpVectors(from, place, Math.min(1, (now.time - doing.began) / doing.takes));
        stretch(from, to);
        hook.visible = true;
        hook.position.copy(to);
        hook.quaternion.setFromUnitVectors(Y, to.clone().sub(from).normalize());
      } else if (doing.kind === 'is pulled up') {
        const { top } = now.climb;
        put(top.u, top.v + metres(0.1), metres(0.1));
        stretch(from, place.clone());
        end.visible = true;
        end.position.copy(from);
      }

      const { guard } = now;
      glow.visible = guard !== undefined && guard.u > -metres(2) && guard.u < wall.width + metres(2);
      if (guard && glow.visible) {
        const u = Math.max(0, Math.min(wall.width, guard.u));
        glow.rotation.y = put(u, spot.v - metres(0.8), metres(0.05));
        glow.position.copy(place);
        // As wide as he hears, and brighter when he holds it up to look.
        glow.scale.set(GUARD.hears * 2.6, metres(7), 1);
        (glow.material as THREE.MeshBasicMaterial).opacity = (guard.isLooking ? 0.95 : 0.6) * (0.95 + 0.05 * Math.sin(time * 9));
      }

      crumbs.count = 0;
      for (const one of flying) {
        one.left -= seconds;
        one.way.y -= 4.9 * seconds;
        one.at.addScaledVector(one.way, seconds);
        if (one.left <= 0) continue;
        turn.setFromEuler(euler.set(one.spin + time * 7, one.spin, 0));
        crumbs.setColorAt(crumbs.count, one.colour);
        crumbs.setMatrixAt(crumbs.count++, matrix.compose(one.at, turn, size.setScalar(one.size * Math.min(1, one.left * 3))));
      }
      while (flying.length && flying[0].left <= 0) flying.shift();
      crumbs.instanceMatrix.needsUpdate = true;
      if (crumbs.instanceColor) crumbs.instanceColor.needsUpdate = true;
    },
    dispose() {
      own.removeFromParent();
      own.traverse((one) => {
        if (!(one instanceof THREE.Mesh)) return;
        one.geometry.dispose();
        if (one.material !== lit) (one.material as THREE.Material).dispose();
        if (one instanceof THREE.InstancedMesh) one.dispose();
      });
      lit.dispose();
      ring.dispose();
      round.dispose();
    },
  };
}
