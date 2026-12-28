// The drawing of the trap floor: what Mouse puts on the castle's own flagstones, which are chalk and pegs; the shade on
// those that nobody has listened at; the ones that have tipped; the pouch and the lever. The stones themselves are the
// castle's (`src/castle/slabs.ts`), and stay as they are. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { setLid } from '../../castle/lid';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { heardAt } from './floor';
import { LOCKS, STONE } from './measures';
import { stoneAt, type TrapPlace } from './place';
import type { TrapRun } from './trap';

export interface TrapView { /** `off` is how far the room's lid is off; `peg` and `pouch` are places on the floor. */ draw(run: TrapRun, seconds: number, off: number, peg: { x: number; z: number } | undefined, pouch: { x: number; y: number; z: number; size: number } | undefined): void; dispose(): void }

const [KNEE, KEPT, OVER] = [metres(0.45), metres(2.2), metres(8)];
const THICK = metres(0.09);
/** So high over the stones lies what is only seen on them. */
const OVER_STONE = metres(0.012);
/** What is laid over a stone, as light or shade: nothing over one that is known. */
const SHADES = { unknown: 0x1c140c, locked: 0xffc23d, held: 0xffa21f, shown: 0xffe08a } as const;
const [SHADE, PEG] = [0.58, 0xc23b2b];
/** As those who have played the classic know them, but for chalk on pale stone. */
const NUMBERS = ['#2f63b8', '#2f7d3c', '#c0352b', '#5b3590', '#8a4a1d', '#1f7f86', '#3a3a3a', '#777777'];

function numberPicture(number: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const pen = canvas.getContext('2d')!;
  pen.font = 'bold 78px Georgia, serif';
  [pen.textAlign, pen.textBaseline, pen.fillStyle] = ['center', 'middle', NUMBERS[number - 1]];
  // A pale edge, to be read over Mouse as well.
  [pen.strokeStyle, pen.lineWidth, pen.lineJoin] = ['#f2ead8', 9, 'round'];
  pen.strokeText(String(number), 48, 53);
  pen.fillText(String(number), 48, 53);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

export function createTrapView({ group, carried, library }: MinigameStage, place: TrapPlace, run: TrapRun): TrapView {
  const { ground, board } = place;
  const { floor } = run;
  const own = new THREE.Group();
  group.add(own);
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T): T => { kept.push(one); return one; };
  const add = <T extends THREE.Object3D>(one: T): T => { one.frustumCulled = false; own.add(one); return one; };
  const turn = Math.atan2(-ground.right.z, ground.right.x);
  const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  const stones = [...board.open.keys()].filter((stone) => board.open[stone]);
  const at = (stone: number) => stoneAt(ground, stone % board.wide, Math.floor(stone / board.wide));

  const stuff = keep(library ? library.get('Carved stone').clone() : new THREE.MeshLambertMaterial());
  lightByCarried(stuff, carried);
  const plain = keep(lightByCarried(new THREE.MeshLambertMaterial(), carried));
  const many = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => { const mesh = keep(new THREE.InstancedMesh(keep(geometry), material, Math.max(1, count))); mesh.count = 0; return add(mesh); };
  const square = () => new THREE.PlaneGeometry(STONE * 0.95, STONE * 0.95).rotateX(-Math.PI / 2);
  const shade = keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const shades = many(square(), shade, stones.length);
  shades.setColorAt(0, new THREE.Color());
  // Where one has tipped: the dark under it, and the stone itself on its edge.
  const holes = many(square(), keep(new THREE.MeshBasicMaterial({ color: 0x050403 })), stones.length);
  const tips = many(new THREE.BoxGeometry(STONE * 0.94, THICK, STONE * 0.94).translate(0, -THICK / 2, 0), stuff, stones.length);
  const numbers = NUMBERS.map((_, k) => many(new THREE.PlaneGeometry(STONE * 0.72, STONE * 0.72).rotateX(-Math.PI / 2), keep(new THREE.MeshBasicMaterial({ map: keep(numberPicture(k + 1)), transparent: true, depthWrite: false, depthTest: false })), stones.length));
  // Over Mouse too, who else stands before what is to be read.
  for (const mesh of numbers) mesh.renderOrder = 5;
  const [pole, flag] = [new THREE.CylinderGeometry(STONE * 0.05, STONE * 0.05, STONE * 0.7, 6).translate(0, STONE * 0.35, 0), new THREE.ConeGeometry(STONE * 0.2, STONE * 0.34, 4).rotateZ(-Math.PI / 2).translate(STONE * 0.19, STONE * 0.56, 0)];
  const red = keep(new THREE.MeshLambertMaterial({ color: PEG, emissive: 0x5a120c }));
  const pegs = [many(pole, plain, stones.length + 8), many(flag, red, stones.length + 8)];
  const ring = add(new THREE.Mesh(keep(new THREE.RingGeometry(STONE * 0.42, STONE * 0.56, 28).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, depthTest: false }))));
  const frame = add(new THREE.Mesh(keep(new THREE.RingGeometry(STONE * 0.6, STONE * 0.7, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false }))));
  const glow = keep(new THREE.MeshLambertMaterial({ color: 0x8a5a34, emissive: 0x3a2412 }));
  const pouch = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(STONE * 0.62, STONE * 0.5, STONE * 0.22, 12)), glow));
  const lamp = add(new THREE.PointLight(0xffdcae, 1.6 * (board.wide / 9) ** 2, 0, 2));
  const middle = stoneAt(ground, (board.wide - 1) / 2, (board.high - 1) / 2);
  lamp.position.set(middle.x, middle.y + 1.7 * (board.wide / 9), middle.z);
  const under = add(new THREE.Mesh(keep(new THREE.CircleGeometry(metres(60), 32).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0x16130f }))));
  under.position.set(middle.x, ground.origin.y - metres(0.3), middle.z);
  // An iron arm with a red knob, in a block of stone.
  const iron = keep(lightByCarried(new THREE.MeshLambertMaterial({ color: 0x4a4b50 }), carried));
  const block = add(new THREE.Mesh(keep(new THREE.BoxGeometry(metres(0.5), metres(0.36), metres(0.8)).translate(0, metres(0.18), 0)), plain));
  const lever = add(new THREE.Group());
  lever.add(new THREE.Mesh(keep(new THREE.BoxGeometry(metres(0.12), metres(1.15), metres(0.12)).translate(0, metres(0.57), 0)), iron), new THREE.Mesh(keep(new THREE.SphereGeometry(metres(0.17), 14, 10).translate(0, metres(1.2), 0)), red));
  const [matrix, spot, lie, size, colour, tilt] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Color(), new THREE.Quaternion()];
  let clock = 0;

  return {
    draw(now, seconds, off, carriedPeg, pouchAt) {
      clock += seconds;
      const half = STONE / 2;
      setLid(off <= 0 ? undefined : {
        origin: ground.origin, right: ground.right, away: ground.away, room: ground.extent,
        board: { left: -half - metres(0.3), right: (board.wide - 1) * STONE + half + metres(0.3), near: -half - metres(1), far: (board.high - 1) * STONE + half + metres(0.1) },
        knee: OVER + (KNEE - OVER) * off, walls: OVER + (KEPT - OVER) * off,
      });
      const lockedNow = new Set(now.happenings.filter(({ kind }) => kind === 'locks').map(({ stone }) => stone));
      const counts = NUMBERS.map(() => 0);
      let [shaded, tippedOver, peg] = [0, 0, 0];
      shade.opacity = SHADE * off;
      const putPeg = (x: number, y: number, z: number, k = 1) => { matrix.compose(spot.set(x, y, z), upright, size.setScalar(k)); for (const mesh of pegs) mesh.setMatrixAt(peg, matrix); peg++; size.setScalar(1); };
      for (const stone of stones) {
        const { x, y, z } = at(stone);
        const since = now.time - (now.chalked.get(stone) ?? Infinity);
        const isKnown = since >= 0;
        const tipped = now.tipped.get(stone);
        const isLocked = lockedNow.has(stone);
        const isDown = tipped !== undefined && !isLocked;
        const top = y + OVER_STONE;
        if (isDown) {
          const k = tippedOver++;
          holes.setMatrixAt(k, matrix.compose(spot.set(x, top, z), upright, size));
          tilt.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.min(1.25, (now.time - tipped) * 7));
          tips.setMatrixAt(k, matrix.compose(spot.set(x, top, z), lie.copy(upright).multiply(tilt), size));
        }
        const isShown = stone === now.shown;
        const seenAs = isLocked ? SHADES.locked : isShown ? SHADES.shown : now.waiting.includes(stone) || now.held?.stone === stone ? SHADES.held : isKnown || isDown ? undefined : SHADES.unknown;
        if (seenAs !== undefined) {
          shades.setMatrixAt(shaded, matrix.compose(spot.set(x, top, z), upright, size));
          shades.setColorAt(shaded++, colour.setHex(seenAs).multiplyScalar(isShown ? 0.85 + 0.15 * Math.sin(clock * 6) : 1));
        }
        const number = isKnown ? heardAt(floor, stone) : 0;
        if (number) {
          const pop = Math.min(1, since * 9);
          numbers[number - 1].setMatrixAt(counts[number - 1]++, matrix.compose(spot.set(x, top + OVER_STONE, z), upright, size.setScalar(0.6 + 0.4 * pop)));
          size.setScalar(1);
        }
        if (now.pegs.has(stone)) putPeg(x, top, z);
      }
      if (carriedPeg) putPeg(carriedPeg.x, ground.origin.y + metres(0.2), carriedPeg.z, 1.25);
      pouch.visible = pouchAt !== undefined;
      glow.emissive.setHex(now.isPegging ? 0x9a5a1c : 0x3a2412);
      if (pouchAt) {
        const { x, y, z, size: k } = pouchAt;
        pouch.position.set(x, y, z);
        pouch.scale.setScalar(k);
        for (const [dx, dz] of [[-0.2, 0.1], [0.12, -0.15], [0.2, 0.2]]) putPeg(x + dx * STONE * k, y + (now.isPegging ? STONE * 0.12 * k : 0), z + dz * STONE * k, (now.isPegging ? 1.25 : 0.95) * k);
      }
      shades.count = shaded;
      holes.count = tips.count = tippedOver;
      for (const mesh of pegs) mesh.count = peg;
      numbers.forEach((mesh, k) => { (mesh.material as THREE.Material).depthTest = off < 1 || now.since !== undefined; mesh.count = counts[k]; mesh.instanceMatrix.needsUpdate = true; });
      for (const mesh of [shades, holes, tips, ...pegs]) mesh.instanceMatrix.needsUpdate = true;
      shades.instanceColor!.needsUpdate = true;
      ring.visible = now.held !== undefined && now.held.share > 0.25;
      if (now.held) { const { x, y, z } = at(now.held.stone); ring.position.set(x, y + 0.01, z); ring.scale.setScalar(1.6 - 0.6 * now.held.share); }
      frame.visible = now.cursor !== undefined;
      if (now.cursor !== undefined) { const { x, y, z } = at(now.cursor); frame.position.set(x, y + 0.012, z); frame.rotation.y = turn; }
      const pulled = now.since === undefined ? 0 : Math.min(1, Math.max(0, (now.since - LOCKS.lever) * 5));
      const by = stoneAt(ground, board.wide - 0.1, floor.lever);
      block.position.set(by.x, by.y, by.z);
      block.quaternion.copy(upright);
      lever.position.set(by.x, by.y + metres(0.1), by.z);
      lever.quaternion.copy(upright).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.6 - 1.2 * pulled));
    },
    dispose() {
      setLid(undefined);
      own.removeFromParent();
      for (const one of kept) one.dispose();
    },
  };
}
