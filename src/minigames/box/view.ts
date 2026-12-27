// The drawing of the puzzle box: a leather-bound box on a block of stone, the bolts in the grooves of its lid, and what
// is in it. A rough one. It reads the run, and changes nothing in it. The lid is measured in its own squares.
import * as THREE from 'three';
import { brushedLines, polishedBall, POLISHES, type PolishName } from '../../materials/polishedMetal';
import { band, boxLine, cutMetal, jewel, nail, setting } from '../../props/lockWorks';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { ease } from '../crane';
import type { MinigameStage } from '../stage';
import type { BoxRun } from './box';
import { WIDE } from './lid';
import { BOX, OPENS, RIM, SQUARE, TOP } from './measures';
import type { BoxPlace } from './place';

export interface BoxView { draw(run: BoxRun, seconds: number): void; dispose(): void }

const HALF = WIDE / 2;
const rim = RIM / SQUARE;
/** How thick a bolt is, and how deep its groove. */
const [THICK, DEEP] = [0.42, BOX.deep / SQUARE];

export function createBoxView({ group, library }: MinigameStage, { at, away }: BoxPlace, run: BoxRun): BoxView {
  const { bolts } = run.lid;
  const rng = createRng(run.seed * 31 + run.round);
  const own = new THREE.Group();
  own.position.set(at.x, at.y, at.z);
  own.rotation.y = Math.atan2(-away.x, -away.z);
  group.add(own);
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T): T => { kept.push(one); return one; };
  const picture = (pixels: Uint8Array<ArrayBuffer>, isBall: boolean) => {
    const made = keep(new THREE.DataTexture(pixels, 128, 128));
    made.colorSpace = isBall ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    made.magFilter = THREE.LinearFilter;
    made.minFilter = THREE.LinearMipmapLinearFilter;
    made.generateMipmaps = true;
    if (!isBall) made.wrapS = made.wrapT = THREE.RepeatWrapping;
    made.needsUpdate = true;
    return made;
  };
  const lines = picture(brushedLines(run.seed), false);
  lines.repeat.set(0.4, 0.9);
  const balls = new Map<PolishName, THREE.Texture>();
  const polish = (name: PolishName, colour = 0xffffff) => {
    if (!balls.has(name)) balls.set(name, picture(polishedBall(POLISHES[name]), true));
    return keep(new THREE.MeshMatcapMaterial({ matcap: balls.get(name)!, map: lines, color: colour, fog: false }));
  };
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const made = new THREE.Mesh(keep(geometry), material);
    made.position.set(x, y, z);
    made.frustumCulled = false;
    to.add(made);
    return made;
  };

  // The block it stands on, and the box's own sides, open above.
  const side = (WIDE + rim * 2) * SQUARE;
  const stone = keep(library ? library.get('Carved stone').clone() : new THREE.MeshLambertMaterial({ color: 0xcfc6b4 }));
  mesh(new THREE.BoxGeometry(side * 1.12, BOX.block, side * 1.12), stone, own, 0, BOX.block / 2, 0);
  const leather = polish('leather');
  const wall = metres(0.035);
  for (const [x, z, w, d] of [[0, side / 2, side, wall], [0, -side / 2, side, wall], [side / 2, 0, wall, side], [-side / 2, 0, wall, side]]) mesh(new THREE.BoxGeometry(w, BOX.high, d), leather, own, x, BOX.block + BOX.high / 2 - BOX.deep, z);
  const velvet = keep(new THREE.MeshBasicMaterial({ color: 0x3d0d18, fog: false }));
  mesh(new THREE.PlaneGeometry(side, side).rotateX(-Math.PI / 2), velvet, own, 0, BOX.block + metres(0.05), 0);

  // What is in it: a great ruby in gold on a heap of coins, and the light of them.
  const gold = polish('brass');
  const coin = keep(new THREE.CylinderGeometry(metres(0.032), metres(0.032), metres(0.007), 14));
  const coins = new THREE.InstancedMesh(coin, gold, 130);
  coins.frustumCulled = false;
  own.add(coins);
  const [matrix, turn] = [new THREE.Matrix4(), new THREE.Quaternion()];
  for (let i = 0; i < coins.count; i++) {
    const [far, angle] = [Math.sqrt(rng()) * side * 0.42, rng() * 7];
    matrix.compose(new THREE.Vector3(Math.cos(angle) * far, BOX.block + metres(0.06) + metres(0.07) * (1 - (far / (side * 0.45)) ** 2) + rng() * metres(0.012), Math.sin(angle) * far), turn.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.9, 0, (rng() - 0.5) * 0.9)), new THREE.Vector3(1, 1, 1));
    coins.setMatrixAt(i, matrix);
  }
  const prize = new THREE.Group();
  prize.scale.setScalar(SQUARE);
  prize.rotation.x = -Math.PI / 2;
  own.add(prize);
  mesh(jewel(0.85), polish('ruby'), prize, 0, 0, 0.1);
  mesh(setting(0.9), gold, prize, 0, 0, 0.1);
  const glow = keep(new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const shine = mesh(new THREE.CircleGeometry(side * 0.62, 32).rotateX(-Math.PI / 2), glow, own, 0, BOX.block + BOX.high * 0.86, 0);

  // The lid, hinged at its far edge: x to the right, y away and z up, in squares from its middle.
  const hinge = new THREE.Group();
  hinge.position.set(0, TOP, -side / 2);
  own.add(hinge);
  const lid = new THREE.Group();
  lid.rotation.x = -Math.PI / 2;
  lid.position.z = side / 2;
  lid.scale.setScalar(SQUARE);
  hinge.add(lid);
  const [edge, end] = [HALF + rim, HALF];
  const { row } = bolts[0];
  // The rim, with a way out through it at the gold bolt's groove.
  const gap = [row - HALF + 0.06, row - HALF + 0.94];
  const frame = polish('iron', 0xd8c8b8);
  mesh(cutMetal([[[-edge, -edge], [edge, -edge], [edge, gap[0]], [end, gap[0]], [end, -end], [-end, -end], [-end, end], [end, end], [end, gap[1]], [edge, gap[1]], [edge, edge], [-edge, edge]]], THICK * 0.8 + DEEP, 0.05), frame, lid, 0, 0, -DEEP);
  mesh(new THREE.BoxGeometry(WIDE + rim * 1.6, WIDE + rim * 1.6, 0.06), polish('leather', 0xb8a898), lid, 0, 0, -DEEP);
  // The grooves: a pin's head at every crossing of the squares.
  for (let x = 1; x < WIDE; x++) for (let y = 1; y < WIDE; y++) mesh(nail(0.06), gold, lid, x - HALF, y - HALF, -DEEP + 0.03);
  const wayOut = keep(new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  for (const k of [0, 1, 2]) mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.2), new THREE.Vector2(0.17, 0), new THREE.Vector2(0, -0.2)])), wayOut, lid, end + 0.1 + k * 0.2, row - HALF + 0.5, -DEEP + 0.06);
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(nail(0.17), gold, lid, x * (end + rim / 2), y * (end + rim / 2), THICK * 0.75);

  const lights: THREE.Material[] = [];
  const pieces = bolts.map(({ long, isAcross }, k) => {
    const one = new THREE.Group();
    lid.add(one);
    const [w, h] = isAcross ? [long, 1] : [1, long];
    const line = boxLine(-w / 2 + 0.05, -h / 2 + 0.05, w / 2 - 0.05, h / 2 - 0.05, 0.14);
    const stuff = k === 0 ? polish('brass', 0xffffff) : isAcross ? polish('copper', 0xe0d0c8) : polish('steel', 0xb9c2cc);
    lights[k] = stuff;
    mesh(cutMetal([line], THICK, 0.09), stuff, one, 0, 0, -DEEP + 0.04);
    if (k === 0) {
      mesh(jewel(0.2), polish('ruby'), one, 0, 0, THICK - DEEP + 0.04);
      mesh(setting(0.22), gold, one, 0, 0, THICK - DEEP + 0.04);
    } else for (const by of [-1, 1]) mesh(nail(0.09), frame, one, isAcross ? by * (long / 2 - 0.35) : 0, isAcross ? 0 : by * (long / 2 - 0.35), THICK - DEEP + 0.03);
    return one;
  });
  // Round the bolt that is held or shown, and where one that is shown should go.
  const lit = keep(new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.9, fog: false }));
  const rings = [2, 3].map((long) => mesh(band(boxLine(-long / 2 + 0.03, -0.47, long / 2 - 0.03, 0.47, 0.14), 0.06, 0.02), lit, lid));
  const target = [2, 3].map((long) => mesh(band(boxLine(-long / 2 + 0.03, -0.47, long / 2 - 0.03, 0.47, 0.14), 0.09, 0.02), wayOut, lid));
  const lamp = new THREE.PointLight(0xffdcae, 0.35, 0, 2);
  lamp.position.set(-0.1, TOP + metres(0.9), 0.15);
  own.add(lamp);
  let clock = 0;

  /** The middle of a bolt with its place along its groove, on the lid. */
  const middle = (k: number, place: number): [number, number] => { const { long, isAcross, row: own } = bolts[k]; return isAcross ? [place + long / 2 - HALF, own + 0.5 - HALF] : [own + 0.5 - HALF, place + long / 2 - HALF]; };
  const surround = (which: THREE.Mesh[], k: number | undefined, place: number, high: number) => which.forEach((one, i) => {
    one.visible = k !== undefined && bolts[k].long === i + 2;
    if (k === undefined || !one.visible) return;
    const [x, y] = middle(k, place);
    one.position.set(x, y, high);
    one.rotation.z = bolts[k].isAcross ? 0 : Math.PI / 2;
  });

  return {
    draw(now, seconds) {
      clock += seconds;
      const since = now.since ?? -1;
      const knock = now.happenings.filter(({ kind }) => kind === 'knocks').at(-1);
      pieces.forEach((one, k) => {
        const [x, y] = middle(k, now.at[k]);
        // Once the gold one is out, the rest sink into their grooves, one after another.
        const back = k === 0 ? 0 : ease((since - OPENS.bolts - OPENS.each * (k - 1)) / 0.14);
        // One that is in the way of another shakes as it is knocked.
        const shakes = knock && knock.by === k ? 0.05 * Math.sin((now.time - knock.at) * 60) * Math.max(0, 1 - (now.time - knock.at) / 0.28) : 0;
        const isAcross = knock?.bolt !== undefined && bolts[knock.bolt].isAcross;
        one.position.set(x + (isAcross ? shakes : 0), y + (isAcross ? 0 : shakes), (now.held === k ? 0.05 : 0) - back * THICK * 0.7);
      });
      const marked = now.held ?? now.shown?.bolt ?? now.cursor;
      surround(rings, since < 0 ? marked : undefined, marked === undefined ? 0 : now.at[marked], THICK * 0.55);
      surround(target, now.shown && since < 0 ? now.shown.bolt : undefined, now.shown?.to ?? 0, -DEEP + 0.08);
      wayOut.opacity = 0.45 + 0.25 * Math.sin(clock * 4);
      const open = ease((since - OPENS.lid) / OPENS.swings);
      hinge.rotation.x = -open * 1.85;
      glow.opacity = open * (0.34 + 0.05 * Math.sin(clock * 5));
      shine.visible = coins.visible = prize.visible = open > 0;
      prize.position.y = BOX.block + metres(0.09) + metres(0.1) * open;
      prize.rotation.z = clock * 0.5;
    },
    dispose() {
      own.removeFromParent();
      for (const one of kept) one.dispose();
      coins.dispose();
    },
  };
}
