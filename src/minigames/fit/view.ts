// The drawing of Mouse's lock (docs/MINIGAMES.md, *The lock*): the door that is shut, the lock's plate on it with its
// hollow, wheels, spring and bolt, the pieces on their leather, and Mouse's own paws at work. It reads the run, and
// changes nothing in it. All of the lock is measured in hands, on the front of the leaf, and turns with it.
import * as THREE from 'three';
import { brushedLines, polishedBall, POLISHES, type PolishName } from '../../materials/polishedMetal';
import { band, boxLine, bracer, coil, cutFlat, cutMetal, jewel, nail, screwHead, setting, sleeve, smallPaw, wheel } from '../../props/lockWorks';
import { createRng } from '../../rng';
import type { MinigameStage } from '../stage';
import { outlineOf, type At } from './cut';
import type { FitRun } from './fit';
import { EYE, FACE, HAND, LOCK_HEIGHT, OPENS, TRAY } from './measures';
import { leafAt, type LockedDoor } from './place';

/** `isClose` is whether the eye is where Mouse's own head is: its paws are only drawn then. */
export interface FitView { draw(run: FitRun, seconds: number, isClose: boolean): void; dispose(): void }

/** What the pieces are made of, in turn. */
const METALS: readonly PolishName[] = ['brass', 'steel', 'copper'];
/** How high things lie off the leaf: the leather, the hollow's floor, the plate's front, and a piece in the paws. */
const LIES = { leather: 0.02, floor: 0.03, held: 0.2 } as const;
const PIECE_THICK = 0.075;
/** The leather hangs from here, and is rolled up to it. */
const TRAY_TOP = TRAY.high + 0.05;
const TRAY_LOW = TRAY.low - 0.04;

export function createFitView(stage: MinigameStage, run: FitRun, locked: LockedDoor): FitView {
  const { puzzle: { hollow, pieces, seed, round }, square, corner } = run;
  const rng = createRng(seed * 23 + round);
  const pivot = new THREE.Group();
  stage.group.add(pivot);
  const leaf = locked.door && stage.leaf(locked.door, locked.before);
  if (leaf) pivot.add(leaf.object);
  const lock = new THREE.Group();
  lock.position.set((locked.isLeft ? 1 : -1) * locked.lockAt, LOCK_HEIGHT, locked.off);
  lock.scale.setScalar(HAND);
  pivot.add(lock);

  const pictures: THREE.Texture[] = [];
  const picture = (pixels: Uint8Array<ArrayBuffer>, size: number, isBall: boolean) => {
    const own = new THREE.DataTexture(pixels, size, size);
    own.colorSpace = isBall ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    own.magFilter = THREE.LinearFilter;
    own.minFilter = THREE.LinearMipmapLinearFilter;
    own.generateMipmaps = true;
    if (!isBall) own.wrapS = own.wrapT = THREE.RepeatWrapping;
    own.needsUpdate = true;
    pictures.push(own);
    return own;
  };
  const lines = picture(brushedLines(seed), 128, false);
  lines.repeat.set(1.1, 2.6);
  const materials = new Map<string, THREE.MeshMatcapMaterial>();
  const polish = (name: PolishName, isBrushed = false) => {
    const key = `${name} ${isBrushed}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshMatcapMaterial({ matcap: picture(polishedBall(POLISHES[name]), 128, true), fog: false, ...(isBrushed && { map: lines }) }));
    return materials.get(key)!;
  };
  const plain: THREE.Material[] = [];
  const see = (colour: number, opacity: number, isLight = false) => {
    const own = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog: false, ...(isLight && { blending: THREE.AdditiveBlending }) });
    plain.push(own);
    return own;
  };
  const add = <T extends THREE.Object3D>(one: T, to: THREE.Object3D, x = 0, y = 0, z = 0) => {
    one.position.set(x, y, z);
    one.frustumCulled = false;
    to.add(one);
    return one;
  };
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => add(new THREE.Mesh(geometry, material), to, x, y, z);

  // The hollow's line, in hands from the picture's middle.
  const onPlate = (line: readonly At[]): At[] => line.map(([x, y]) => [corner.x + x * square, corner.y + y * square]);
  const hollowLines = outlineOf(hollow)!.map(onPlate);
  const edge = (hollow.wide * square) / 2;
  const [low, high] = [corner.y, corner.y + hollow.high * square];
  const foot = low - 0.3;

  // The leather that Mouse's things are laid out on, pinned to the door at either side.
  const flaps = [-1, 1].map((side) => {
    const flap = add(new THREE.Group(), lock, 0, TRAY_TOP);
    const sheet = add(new THREE.Group(), flap, 0, -TRAY_TOP);
    const [from, to] = [side < 0 ? -TRAY.to - 0.05 : edge + TRAY.from - 0.03, side < 0 ? -edge - TRAY.from + 0.03 : TRAY.to + 0.05];
    mesh(cutMetal([boxLine(from, TRAY.low - 0.04, to, TRAY.high + 0.05, 0.09)], LIES.leather, 0.012), polish('leather', true), sheet);
    // Stitches along its edge.
    const line = boxLine(from + 0.045, TRAY.low, to - 0.045, TRAY.high + 0.01, 0.075);
    const stitches: THREE.Vector3[] = [];
    line.forEach(([x, y], i) => {
      const [nx, ny] = line[(i + 1) % line.length];
      const many = Math.max(1, Math.round(Math.hypot(nx - x, ny - y) / 0.052));
      for (let k = 0; k < many; k++) stitches.push(new THREE.Vector3(x + ((nx - x) * (k + 0.5)) / many, y + ((ny - y) * (k + 0.5)) / many, Math.atan2(ny - y, nx - x)));
    });
    const thread = add(new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0045, 0.022, 2, 5).rotateZ(Math.PI / 2), polish('fur'), stitches.length), sheet, 0, 0, LIES.leather);
    const [matrix, turn, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
    stitches.forEach(({ x, y, z }, i) => thread.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, 0), turn.setFromAxisAngle(new THREE.Vector3(0, 0, 1), z), size)));
    for (const [x, y] of [[from + 0.02, TRAY.low - 0.01], [to - 0.02, TRAY.low - 0.01], [from + 0.02, TRAY.high + 0.02], [to - 0.02, TRAY.high + 0.02]]) mesh(nail(0.03), polish('brass'), sheet, x, y, LIES.leather);
    // What is rolled up of it, thicker the more there is.
    const roll = mesh(new THREE.CylinderGeometry(1, 1, to - from, 16).rotateZ(Math.PI / 2), polish('leather', true), lock, (from + to) / 2);
    roll.visible = false;
    return { flap, roll };
  });

  // The plate, its hollow with dark works in the bottom of it, and the moulding round that.
  const works = add(new THREE.Group(), lock);
  const plate = [...[boxLine(-edge - 0.1, foot, edge + 0.1, high + 0.1, 0.07)], ...hollowLines.map((line) => [...line].reverse())];
  mesh(cutMetal(plate, FACE, 0.018), polish('iron', true), works);
  const floor = new THREE.MeshMatcapMaterial({ matcap: polish('iron').matcap, color: 0x4a4038, fog: false });
  plain.push(floor);
  mesh(new THREE.PlaneGeometry(edge * 2 + 0.1, high - low + 0.1), floor, works, 0, (low + high) / 2, 0.006);
  const dim = new THREE.MeshMatcapMaterial({ matcap: polish('brass').matcap, color: 0x57493a, fog: false });
  plain.push(dim);
  const turning: { wheel: THREE.Mesh; pace: number }[] = [];
  // Wheels that take each other round: each turns the other way from the last, and the slower the larger it is.
  const wheels: readonly (readonly [x: number, y: number, radius: number, way: 1 | -1])[] = [[-edge * 0.42, high - (high - low) * 0.4, edge * 0.5, 1], [edge * 0.33, low + (high - low) * 0.32, edge * 0.42, -1], [edge * 0.55, high - (high - low) * 0.22, edge * 0.26, 1], [-edge * 0.62, low + (high - low) * 0.18, edge * 0.24, -1]];
  for (const [x, y, radius, way] of wheels) turning.push({ wheel: mesh(wheel(Math.max(10, Math.round(radius * 52)), radius, 0.016), dim, works, x, y, way > 0 ? 0.01 : 0.018), pace: (way * 0.2) / radius });
  for (const line of hollowLines) mesh(band(line, 0.026, 0.016), polish('brass'), works, 0, 0, FACE - 0.004);
  for (const [x, y] of [[-edge - 0.05, high + 0.05], [edge + 0.05, high + 0.05], [-edge - 0.05, foot + 0.05], [edge + 0.05, foot + 0.05]]) mesh(screwHead(0.026), polish('steel'), works, x, y, FACE).rotation.z = rng() * 3;

  // The bolt under it, through its staples, with a spring behind that pushes it out, and two wheels by its tail.
  const { bolt: way } = locked;
  const boltAt = foot + 0.115;
  const bar = add(new THREE.Group(), works, 0, boltAt, FACE + 0.045);
  // Its end is through the keeper at the plate's edge, and out of it once it is drawn back.
  const shaft = edge + 0.11;
  mesh(cutMetal([boxLine(-shaft / 2, -0.055, shaft / 2, 0.055, 0.016)], 0.07, 0.012), polish('steel', true), bar, (way * shaft) / 2, 0, -0.035);
  mesh(new THREE.BoxGeometry(0.05, 0.15, 0.085), polish('brass'), bar, way * 0.02, 0, 0);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, edge, 10).rotateZ(Math.PI / 2), polish('steel'), bar, -way * edge * 0.5, 0, 0);
  mesh(cutMetal([boxLine(-0.03, -0.09, 0.03, 0.09, 0.02)], 0.05, 0.012), polish('iron'), works, way * edge * 0.4, boltAt, FACE + 0.06);
  mesh(cutMetal([boxLine(-0.055, -0.1, 0.055, 0.1, 0.025)], 0.06, 0.014), polish('brass'), works, way * (edge + 0.03), boltAt, FACE + 0.06);
  const stop = -way * edge * 0.62;
  mesh(new THREE.BoxGeometry(0.045, 0.17, 0.12), polish('iron'), works, stop, boltAt, FACE + 0.04);
  const spring = mesh(coil(7, 0.05, 0.0095), polish('copper'), works, stop, boltAt, FACE + 0.05);
  for (const [x, radius, turns] of [[-edge * 0.86, 0.1, 1], [-edge * 0.86 + 0.155, 0.062, -1]] as const) turning.push({ wheel: mesh(wheel(Math.round(radius * 130), radius, 0.03), polish('brass'), works, -way * x * -1, boltAt + 0.02, FACE + (turns > 0 ? 0 : 0.008)), pace: (turns * 0.2) / radius });

  // The pieces, each with its shadow under it, and a jewel or a screw where it is widest.
  const shade = see(0x000000, 0.42);
  const drawn = pieces.map(({ turned: [first], area }, i) => {
    const body = add(new THREE.Group(), lock);
    const turningPart = add(new THREE.Group(), body);
    const about = ([x, y]: At): At => [(x - first.wide / 2) * square, (y - first.high / 2) * square];
    const own = outlineOf(first)!.map((line) => line.map(about));
    mesh(cutMetal(own, PIECE_THICK, 0.017, 0.0045), polish(METALS[i % METALS.length], true), turningPart);
    const squares = first.quarters.filter(({ side }) => side === 0).filter(({ x, y }) => [1, 2, 3].every((side) => first.quarters.some((one) => one.x === x && one.y === y && one.side === side)));
    squares.sort((a, b) => Math.hypot(a.x + 0.5 - first.wide / 2, a.y + 0.5 - first.high / 2) - Math.hypot(b.x + 0.5 - first.wide / 2, b.y + 0.5 - first.high / 2));
    squares.slice(0, area > 3.5 ? 2 : 1).forEach(({ x, y }, k) => {
      const [px, py] = about([x + 0.5, y + 0.5]);
      if ((k + i) % 2 === 0) {
        mesh(setting(square * 0.17), polish(METALS[(i + 1) % METALS.length]), turningPart, px, py, PIECE_THICK);
        mesh(jewel(square * 0.155), polish('ruby'), turningPart, px, py, PIECE_THICK);
      } else mesh(screwHead(square * 0.16), polish(METALS[(i + 1) % METALS.length]), turningPart, px, py, PIECE_THICK).rotation.z = rng() * 3;
    });
    const shadow = mesh(cutFlat(own, -0.012), shade, lock);
    shadow.renderOrder = 1;
    return { body, turningPart, shadow, lift: 0, bounce: 0 };
  });

  // Where the piece in the paws goes, in the first round; and in all of them where it drops into, once it is near.
  const glowing = see(0xffb84d, 0, true);
  const glows = pieces.map(({ turned: [first] }) => {
    const one = mesh(cutFlat(outlineOf(first)!.map((line) => line.map(([x, y]): At => [(x - first.wide / 2) * square, (y - first.high / 2) * square])), 0.01), glowing, lock, 0, 0, LIES.floor + 0.02);
    one.visible = false;
    return one;
  });
  // A bright rim round a piece that will stay where it is if it is let go now.
  const rimmed = see(0xfff0c0, 0.85);
  const rims = pieces.map(({ turned: [first] }) => {
    const one = mesh(cutFlat(outlineOf(first)!.map((line) => line.map(([x, y]): At => [(x - first.wide / 2) * square, (y - first.high / 2) * square])), -0.018), rimmed, lock);
    one.visible = false;
    one.renderOrder = 2;
    return one;
  });
  // A light that runs out from the hollow as the last piece goes home.
  const flash = see(0xffdf9a, 0, true);
  mesh(cutFlat(hollowLines.filter((_, i) => i === 0)), flash, lock, 0, 0, FACE + 0.02).visible = true;

  const paw = smallPaw();
  const arms = [-1, 1].map((side) => {
    const hand = add(new THREE.Group(), lock);
    hand.scale.x = side < 0 ? 1 : -1;
    for (const [geometry, name] of [[paw.bare, 'paw'], [paw.fur, 'fur']] as const) mesh(geometry, polish(name), hand).material = polish(name).clone();
    hand.children.forEach((one) => { const { material } = one as THREE.Mesh<THREE.BufferGeometry, THREE.Material>; material.side = THREE.DoubleSide; plain.push(material); });
    const { plate, edge } = bracer();
    const wrist = mesh(edge, polish('edge'), lock);
    mesh(plate, polish('leather'), wrist);
    const arm = mesh(sleeve(), polish('sleeve'), lock);
    return { side, hand, wrist, arm, at: new THREE.Vector3(side * 0.34, -0.9, 0.2) };
  });

  let told = 0;
  let clock = 0;
  let worked = 0;
  let shiver = 0;
  const seen = new THREE.Vector3();
  const [up, along] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3()];

  return {
    draw(now, seconds, isClose) {
      clock += seconds;
      const { hinge: [x, y], facing } = leafAt(locked, now.door);
      pivot.position.set(x, locked.base, -y);
      pivot.rotation.y = facing + Math.PI / 2;
      // Wide open it is where the castle's own stands, which is seen from then on.
      if (leaf) leaf.object.visible = now.door < 1;
      for (const { number, kind, piece } of now.happenings) {
        if (number <= told) continue;
        told = number;
        if ((kind === 'home' || kind === 'helped') && piece !== undefined) [drawn[piece].bounce, shiver] = [1, 1];
        if (kind === 'clunk') shiver = 2;
      }
      shiver *= Math.exp(-3.2 * seconds);
      const isFull = now.took < now.time;
      const since = now.time - now.took;

      // The works take a step with each piece that goes home, and run round when they are all there.
      const wanted = now.homes * 0.55 + (isFull ? 9 * Math.min(1, since / (OPENS.bolt + OPENS.slides)) ** 2 : 0);
      worked += (wanted - worked) * (1 - Math.exp(-9 * seconds));
      for (const { wheel: one, pace } of turning) one.rotation.z = worked * pace * 3;
      const rolled = isFull ? Math.min(1, since / OPENS.rolls) : 0;
      for (const { flap, roll } of flaps) {
        flap.visible = rolled < 1;
        flap.scale.y = Math.max(0.001, 1 - rolled);
        roll.visible = rolled > 0 && since < OPENS.rolled;
        const size = 0.02 + 0.055 * Math.sqrt(rolled);
        roll.scale.set(1, size, size);
        // Rolled up, it is let drop into Mouse's sack.
        const drop = Math.max(0, since - OPENS.rolls);
        roll.position.y = TRAY_LOW + (TRAY_TOP - TRAY_LOW) * rolled - 14 * drop * drop;
        roll.position.z = LIES.leather + size;
        roll.rotation.x = -rolled * 9;
      }
      const back = now.bolt * edge * 0.5;
      const shake = shiver * Math.sin(clock * 71) * 0.006;
      bar.position.x = -way * back + shake * 1.6;
      const length = Math.abs(stop) - back;
      spring.scale.set(way * Math.max(0.05, length + shake * 2), 1, 1);
      spring.position.y = boltAt + shiver * Math.sin(clock * 55) * 0.007;
      works.position.y = isFull && now.bolt > 0.7 ? shake * 0.8 : 0;

      const carried = pieces.findIndex((_, i) => now.pieces[i].isHeld);
      now.pieces.forEach(({ at, short, turn, slot, isHeld }, i) => {
        const own = drawn[i];
        const isOver = now.over?.piece === i;
        own.lift += ((isHeld ? (isOver ? 0.45 : 1) : 0) - own.lift) * (1 - Math.exp(-18 * seconds));
        own.bounce *= Math.exp(-9 * seconds);
        const lies = slot ? LIES.floor + 0.012 : isHeld ? FACE + 0.02 : LIES.leather;
        // On its way between the two it goes over the edge, not through it.
        const isMoving = !isHeld && Math.abs(at.x) > edge - 0.05 && Math.abs(at.x) < edge + TRAY.from + 0.1 && !slot;
        const z = (isMoving ? FACE + 0.02 : lies) + own.lift * LIES.held + own.bounce * 0.035 * Math.abs(Math.sin(own.bounce * 8));
        // Nearer the eye it would be drawn further out than the finger is.
        const near = isHeld ? 1 - (z - FACE) / (EYE * now.back) : 1;
        own.body.position.set(at.x * near, at.y * near, z);
        own.turningPart.rotation.z = -(turn - short) * (Math.PI / 2);
        own.body.rotation.set(isHeld ? 0.05 * own.lift : 0, 0, 0);
        own.shadow.visible = !slot || own.bounce > 0.2;
        const off = 0.012 + own.lift * 0.05;
        const onto = isHeld && Math.abs(at.x) < edge + 0.1 ? FACE + 0.012 : LIES.leather + 0.004;
        own.shadow.position.set(at.x + off * 0.7, at.y - off * 1.3, onto);
        own.shadow.rotation.z = own.turningPart.rotation.z;
        rims[i].visible = isOver;
        rims[i].position.set(own.body.position.x, own.body.position.y, z + PIECE_THICK * 0.6);
        rims[i].rotation.z = own.turningPart.rotation.z;
      });

      // Where it drops into if it is let go now is lit, and brighter than where the first round says that it goes.
      const glow = now.lands ?? now.glow;
      glows.forEach((one, i) => { one.visible = glow?.piece === i; });
      if (glow) {
        const { wide, high: tall } = pieces[glow.piece].turned[glow.at.turn];
        glows[glow.piece].position.set(corner.x + (glow.at.x + wide / 2) * square, corner.y + (glow.at.y + tall / 2) * square, LIES.floor + 0.02);
        glows[glow.piece].rotation.z = -glow.at.turn * (Math.PI / 2);
        glowing.opacity = now.lands ? 0.85 : 0.42 + 0.18 * Math.sin(clock * 4.5);
      }
      flash.opacity = isFull ? 0.55 * Math.exp(-since * 3.2) * Math.min(1, since * 14) : 0;

      // The paws: at the foot of what they carry, or waiting low in the picture.
      for (const { side, hand, wrist, arm, at } of arms) {
        hand.visible = wrist.visible = arm.visible = isClose;
        const target = seen.set(side * (0.3 + 0.02 * Math.sin(clock * 1.3 + side)), -0.93 + 0.012 * Math.sin(clock * 2.1 + side), 0.22);
        if (carried >= 0 && now.pieces[carried]) {
          const { at: where, turn } = now.pieces[carried];
          const { wide, high: tall, quarters } = pieces[carried].turned[turn];
          // The lowest metal on its own side of the middle.
          const own = quarters.filter((one) => (one.x + 0.5 - wide / 2) * side >= (wide === 1 ? -1 : 0));
          const least = own.length ? own.reduce((a, b) => (b.y < a.y || (b.y === a.y && (b.x - a.x) * side > 0) ? b : a)) : undefined;
          const px = least ? where.x + (least.x + 0.5 + side * (wide === 1 ? 0.28 : 0.1) - wide / 2) * square : where.x;
          const py = least ? where.y + (least.y - tall / 2) * square : where.y;
          target.set(px, py + 0.075, FACE + LIES.held + PIECE_THICK + 0.03);
        } else if (isFull) target.set(side * (0.42 + 0.1 * now.bolt), -1.25, 0.3);
        else if (now.paws.isByKeys) target.set(now.paws.x + side * 0.11, now.paws.y + 0.03, FACE + 0.3);
        at.lerp(target, 1 - Math.exp(-(carried >= 0 || now.paws.isByKeys ? 30 : 7) * seconds));
        const elbow = along.set(at.x * 0.6 + side * 0.85, Math.min(-1.35, at.y - 0.6), 0.42);
        hand.position.copy(at);
        const lean = Math.atan2(at.x - elbow.x, at.y - elbow.y);
        hand.rotation.z = -lean * 0.8;
        // The wrist is a little way down the arm from the fingers.
        const joint = new THREE.Vector3(-Math.sin(lean * 0.8) * 0.2, -Math.cos(lean * 0.8) * 0.2, -0.02).add(at);
        const way2 = elbow.sub(joint);
        const long = way2.length();
        arm.position.copy(joint);
        arm.quaternion.setFromUnitVectors(up, way2.divideScalar(-long));
        arm.scale.set(1, long, 1);
        wrist.position.copy(joint);
        wrist.quaternion.copy(arm.quaternion);
      }
    },
    dispose() {
      pivot.removeFromParent();
      leaf?.dispose();
      lock.traverse((one) => {
        if (one instanceof THREE.Mesh) one.geometry.dispose();
        if (one instanceof THREE.InstancedMesh) one.dispose();
      });
      for (const one of [...materials.values(), ...plain, ...pictures]) one.dispose();
    },
  };
}
