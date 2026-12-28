// The drawing of the bank shot: the shields, the ropes with their sacks (seen through the walls as gold lines, for they are
// round a corner), the bells, the dotted line, and the bolt. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { add as plus, type Vec } from '../../play/vec';
import { boltShape } from '../../props/playThings';
import { SHIELDS } from '../../armsFitting';
import { wallArms } from '../../props/arms';
import { bell } from '../../props/bell';
import { cord, laidRope, sack } from '../../props/shotTargets';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { BankRun } from './bank';
import { BELL, SACK_FALLS, SHIELD_OUT } from './measures';
import type { Bank } from './place';
import { facing, placeOn, type Wide } from './path';

export interface BankView {
  draw(run: BankRun, seconds: number): void;
  /** As it hangs with nobody playing: which of the sacks are down. */
  idle(isDown: readonly boolean[]): void;
  dispose(): void;
}

const [Y, Z] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const DOTS = 90;
const DOT_EVERY = metres(0.28);

/** A sack that has fallen lies so high, its neck. */
const LIES = metres(0.62);
/** And so much of its rope is left over it. */
const CUT_TO = 0.4;

export function createBankView({ group, carried, library, armsOf, litAt }: MinigameStage, bank: Bank): BankView {
  const own = new THREE.Group();
  group.add(own);
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T) => { made.push(one); return one; };
  const add = <T extends THREE.Object3D>(one: T, to: THREE.Object3D = own) => {
    one.frustumCulled = false;
    to.add(one);
    return one;
  };
  const seen = keep(lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7a6238 }), carried));
  const steel = keep(lightByCarried(new THREE.MeshLambertMaterial({ color: 0xb9c4cf, emissive: 0x4a5560 }), carried));
  const rim = keep(lightByCarried(new THREE.MeshLambertMaterial({ color: 0xc99a3a, emissive: 0x5a4010 }), carried));
  const iron = keep(lightByCarried(new THREE.MeshLambertMaterial({ color: 0x3a3a40 }), carried));
  const through = () => keep(new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false }));

  const shields = bank.shields.map((shield) => {
    const { at, size, out } = shield;
    const whole = add(new THREE.Group());
    whole.position.set(at.x, at.y, at.z);
    // One of the castle's own round shields, with its house's arms on it.
    const { width, height } = SHIELDS['Round shield'];
    const arms = library && armsOf !== undefined && wallArms(library, { width: 1, height: 1 }, { kind: 'Shield', shield: 'Round shield' }, { seed: armsOf });
    if (arms) {
      const grown = (size * 2) / width;
      arms.scale.setScalar(grown);
      arms.position.set(0, (-height / 2) * grown, 0);
      arms.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        keep(part.geometry as THREE.BufferGeometry);
        const painted = keep((part.material as THREE.MeshStandardMaterial).clone());
        // It is what the eye is to find, in a room by one torch too.
        Object.assign(painted, { emissive: new THREE.Color(0xffffff), emissiveMap: painted.map, emissiveIntensity: 0.22 });
        part.material = litAt ? litAt(painted, bank.room, at) : lightByCarried(painted, carried);
        part.frustumCulled = false;
      });
      whole.add(arms);
    } else add(new THREE.Mesh(keep(new THREE.CylinderGeometry(size, size, metres(0.03), 28).rotateX(Math.PI / 2)), steel), whole);
    add(new THREE.Mesh(keep(new THREE.TorusGeometry(size * 0.96, metres(0.028), 6, 28)), rim), whole);
    const arm = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.03), metres(0.03), SHIELD_OUT, 6).rotateX(Math.PI / 2)), iron));
    arm.position.set(at.x - (out.x * SHIELD_OUT) / 2, at.y, at.z - (out.z * SHIELD_OUT) / 2);
    arm.quaternion.setFromUnitVectors(Z, new THREE.Vector3(out.x, 0, out.z));
    return whole;
  });
  const plain = keep(cord());
  const ropes = bank.ropes.map((rope) => {
    const line = add(new THREE.Mesh(keep(laidRope(rope.top - rope.foot)), seen));
    const load = add(new THREE.Mesh(keep(sack()), seen));
    const [ghost, ghostLoad] = [add(new THREE.Mesh(plain, through())), add(new THREE.Mesh(load.geometry, through()))];
    for (const one of [line, ghost]) {
      one.position.set(rope.x, rope.top + metres(0.02), rope.z);
      if (one === ghost) one.scale.set(1.8, rope.top - rope.foot, 1.8);
    }
    ghost.renderOrder = ghostLoad.renderOrder = 5;
    return { line, load, ghost, ghostLoad };
  });
  const bells = bank.bells.map((at) => {
    const one = add(new THREE.Mesh(keep(bell(BELL)), seen));
    one.position.set(at.x, at.y, at.z);
    const chain = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.012), metres(0.012), metres(3), 5).translate(0, metres(1.5) + BELL, 0)), iron));
    chain.position.copy(one.position);
    return one;
  });
  const dots = add(new THREE.InstancedMesh(keep(new THREE.SphereGeometry(metres(0.035), 6, 5)), keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false })), DOTS));
  dots.setColorAt(0, new THREE.Color(1, 1, 1));
  dots.renderOrder = 7;
  // The same dots, fainter, where a wall is before them.
  const behind = add(new THREE.InstancedMesh(dots.geometry, keep(new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, fog: false })), DOTS));
  behind.instanceMatrix = dots.instanceMatrix;
  behind.renderOrder = 6;
  const bolts = add(new THREE.InstancedMesh(keep(boltShape().scale(2, 2, 1.6)), seen, 24));
  const trail = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.012), metres(0.002), 1, 5).translate(0, -0.5, 0)), keep(new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.5, depthWrite: false, fog: false }))));
  const flash = add(new THREE.Mesh(keep(new THREE.IcosahedronGeometry(metres(0.05), 0)), keep(new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false, fog: false }))));

  // How far the line goes by a rope: a bar from the one to the other, which is seen through the stone as they are; and the last bolt's, fainter.
  const gap = (opacity: number) => {
    const material = keep(new THREE.MeshBasicMaterial({ color: 0xff4a2e, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false }));
    const bar = add(new THREE.Mesh(barShape, material));
    const ends = [0, 1].map(() => add(new THREE.Mesh(dots.geometry, material)));
    for (const one of [bar, ...ends]) one.renderOrder = 8;
    return {
      material,
      put(wide: Wide | undefined, thick: number) {
        bar.visible = ends[0].visible = ends[1].visible = wide !== undefined;
        if (!wide) return;
        const { at, to, off } = wide;
        bar.position.set(at.x, at.y, at.z);
        bar.quaternion.setFromUnitVectors(Y, new THREE.Vector3(to.x - at.x, to.y - at.y, to.z - at.z).normalize());
        bar.scale.set(thick, Math.max(off, 0.001), thick);
        ends[0].position.set(at.x, at.y, at.z);
        ends[1].position.set(to.x, to.y, to.z);
        for (const one of ends) one.scale.setScalar(thick * 1.6);
      },
    };
  };
  const barShape = keep(new THREE.CylinderGeometry(metres(0.02), metres(0.02), 1, 6).translate(0, 0.5, 0));
  const [nowWide, lastWide] = [gap(0.95), gap(0.55)];
  const [far, close] = [new THREE.Color(0xff4a2e), new THREE.Color(0xffc94d)];

  const [matrix, turn, size, spare, white] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(), new THREE.Color()];
  const put = ({ x, y, z }: Vec) => spare.set(x, y, z);
  let time = 0;

  return {
    draw(now, seconds) {
      time += seconds;
      bank.shields.forEach((shield, i) => {
        const face = facing(shield, now.turning);
        shields[i].quaternion.setFromUnitVectors(Z, put(face));
      });
      const isAiming = now.line !== undefined;
      bank.ropes.forEach((rope, i) => {
        const { line, load, ghost, ghostLoad } = ropes[i];
        const cut = now.cutAt[i];
        const since = cut === undefined ? -1 : now.time - cut;
        const drop = since < 0 ? 0 : SACK_FALLS * since * since;
        load.position.set(rope.x, Math.max(rope.floor + LIES, rope.foot - drop), rope.z);
        ghostLoad.position.copy(load.position);
        line.scale.y = since >= 0 ? CUT_TO : 1;
        ghost.visible = ghostLoad.visible = isAiming && since < 0;
        // One that would be cut lights up.
        const isOn = now.isOnRope === i;
        for (const one of [ghost, ghostLoad]) {
          (one.material as THREE.MeshBasicMaterial).opacity = isOn ? 0.95 : 0.5 + 0.12 * Math.sin(time * 3);
          (one.material as THREE.MeshBasicMaterial).color.setHex(isOn ? 0x7dff8a : 0xffc94d);
        }
        ghost.scale.x = ghost.scale.z = isOn ? 3 : 1.8;
      });
      bells.forEach((one, i) => {
        const rang = now.rangAt[i];
        const since = rang === undefined ? -1 : now.time - rang;
        one.rotation.z = since < 0 ? 0 : 0.7 * Math.sin(since * 14) * Math.exp(-since);
      });

      nowWide.put(now.wide, 1.8);
      if (now.wide) nowWide.material.color.copy(close).lerp(far, Math.min(1, now.wide.off / metres(1)));
      lastWide.put(isAiming ? now.wentWide : undefined, 1.8);

      // The dotted line: to the first shield, and only so far after it.
      dots.count = behind.count = 0;
      if (now.line) {
        const { legs, shown } = now.line;
        const first = legs[0].long;
        const end = Math.min(first + shown, legs.reduce((sum, { long }) => sum + long, 0));
        for (let far = metres(1.2) + ((time * 0.35) % DOT_EVERY); far < end && dots.count < DOTS; far += DOT_EVERY) {
          const at = placeOn(legs, far);
          const { x, y, z } = now.camera;
          if (Math.hypot(at.x - x, at.y - y, at.z - z) < metres(1.6)) continue;
          // It fades towards its end, after the bounce.
          const left = far < first ? 1 : 1 - (far - first) / Math.max(shown, 0.01);
          size.setScalar((far < first ? 0.75 : 0.55 + 0.75 * left) * (now.isHeld ? 1.15 : 1));
          dots.setColorAt(dots.count, now.isOnRope !== undefined ? white.setHex(0x9dffa6) : now.isOnShield ? white.setHex(0xffffff) : white.setHex(0x9aa4b2));
          dots.setMatrixAt(dots.count++, matrix.compose(put(at), turn.identity(), size));
        }
        dots.instanceMatrix.needsUpdate = true;
        behind.count = dots.count;
        if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
      }

      bolts.count = 0;
      const lay = (at: Vec, way: Vec) => {
        turn.setFromUnitVectors(Z, spare.set(-way.x, -way.y, -way.z));
        bolts.setMatrixAt(bolts.count++, matrix.compose(put(at), turn, size.set(1, 1, 1)));
      };
      for (const { at, way } of now.spent.slice(-20)) lay(at, way);
      const { flight } = now;
      trail.visible = flight !== undefined && flight.since === undefined;
      if (flight && flight.since === undefined) {
        let far = flight.gone;
        const leg = flight.legs.find((one) => far <= one.long || ((far -= one.long), false)) ?? flight.legs.at(-1)!;
        const at = plus(leg.from, leg.way, Math.min(far, leg.long));
        lay(at, leg.way);
        const back = Math.min(far, metres(0.9));
        trail.position.set(at.x, at.y, at.z);
        trail.quaternion.setFromUnitVectors(Y, put(leg.way));
        trail.scale.set(1, Math.max(back, 0.001), 1);
      }
      bolts.instanceMatrix.needsUpdate = true;
      const struck = now.happenings.filter(({ kind, at3 }) => at3 && kind !== 'missed').at(-1);
      const since = struck ? now.time - struck.at : 9;
      flash.visible = since < 0.3 && struck?.at3 !== undefined;
      if (struck?.at3) flash.position.copy(put(struck.at3));
      flash.scale.setScalar(0.4 + since * 6);
      (flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - since * 3);
    },
    idle(isDown) {
      bank.shields.forEach((shield, i) => { shields[i].quaternion.setFromUnitVectors(Z, put(facing(shield, 0))); });
      bank.ropes.forEach((rope, i) => {
        const { line, load, ghost, ghostLoad } = ropes[i];
        load.position.set(rope.x, isDown[i] ? rope.floor + LIES : rope.foot, rope.z);
        line.scale.y = isDown[i] ? CUT_TO : 1;
        ghost.visible = ghostLoad.visible = false;
      });
      for (const one of bells) one.rotation.z = 0;
      nowWide.put(undefined, 1);
      lastWide.put(undefined, 1);
      dots.count = behind.count = 0;
      trail.visible = flash.visible = false;
    },
    dispose() {
      own.removeFromParent();
      dots.dispose();
      behind.dispose();
      bolts.dispose();
      for (const one of made) one.dispose();
    },
  };
}
