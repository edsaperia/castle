// A sheet, not the game's: Mousehold's kitchen and its machine, for Ed to see before it is built (#263). Everything is in
// metres, x to the right, y up and the wall at z = 0. `window.show(view, state, seconds)` draws one picture.
import * as THREE from 'three';
import { createMaterialLibrary } from '../../src/materials/library';
import { furniture } from '../../src/props/furniture';
import { flames } from '../../src/props/fire';
import { wheel } from '../../src/props/lockWorks';
import { bell as bellShape } from '../../src/props/shotTargets';
import { createPolishes } from '../../src/minigames/polishes';
import { Joinery, furnitureMaterial, box, lathe } from '../../src/props/furnitureWork';
import { Parts } from '../../src/props/parts';
import { createFigure } from '../../src/crew/figure';
import { CREW } from '../../src/crew/crew';
import { createMotion } from '../../src/crew/motion';
import { metres } from '../../src/scale';

type State = 'going' | 'still' | 'broken';
const library = createMaterialLibrary(11);
const world = new THREE.Group();
world.scale.setScalar(1 / metres(1));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15100d);
/** What is made at the castle's own scale goes in here, and is shown in metres. */
const castleSized = world;
const room = new THREE.Group();
scene.add(room, castleSized);
const polish = createPolishes(3, (one) => one);
const plain = (colour: number, rough = 0.8) => new THREE.MeshStandardMaterial({ color: colour, roughness: rough });
const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  made.castShadow = made.receiveShadow = true;
  to.add(made);
  return made;
};
const m = metres;
/** Boxes of the castle's own stone and timber, given in metres. */
const parts = new Parts(library);
type Stone = Parameters<Parts['add']>[0];
const block = (name: Stone, w: number, h: number, d: number, x: number, y: number, z: number) => parts.add(name, new THREE.BoxGeometry(m(w), m(h), m(d)).translate(m(x), m(y), m(z)));

// The two rooms, one over the other, cut open.
const [LEFT, RIGHT, HIGH, SLAB, HALL] = [-5, 5, 4, 0.35, 4.4];
const WIDE = RIGHT - LEFT;
const holed = (w: number, h: number, holes: THREE.Path[], thick: number) => {
  const shape = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => new THREE.Vector2(m(x), m(y))));
  shape.holes.push(...holes);
  return new THREE.ExtrudeGeometry(shape, { depth: m(thick), bevelEnabled: false, curveSegments: 40 });
};
block('Ashlar wall', WIDE, HIGH, 0.3, 0, HIGH / 2, -0.15);
block('Flagstone floor', WIDE, 0.2, 5, 0, -0.1, 2.5);
block('Ashlar wall', WIDE, HALL, 0.3, 0, HIGH + SLAB + HALL / 2, -0.15);
for (const x of [LEFT - 0.2, RIGHT + 0.2]) block('Rubble wall', 0.4, HIGH + SLAB + HALL, 2.2, x, (HIGH + SLAB + HALL) / 2, 0.95);
// The floor between them, on its beams.
for (const [from, to] of [[LEFT, 2.62], [3.78, RIGHT]]) block('Flagstone floor', to - from, SLAB, 2, (from + to) / 2, HIGH + SLAB / 2, 1);
block('Flagstone floor', 1.16, SLAB, 1.05, 3.2, HIGH + SLAB / 2, 1.475);
for (const x of [-4.2, -2.8, 2.2, 4.4]) block('Rough timber', 0.22, 0.24, 2, x, HIGH - 0.12, 1);

// The hearth and the chimney breast over it, with a round hole where the fan is.
const BREAST = { wide: 3.7, deep: 1.05, opening: { wide: 2.9, high: 1.65 } };
const FAN = { x: -0.25, y: 2.9, r: 0.72 };
const mouth = new THREE.Path();
const [half, up] = [BREAST.opening.wide / 2, BREAST.opening.high];
mouth.moveTo(m(-half), m(0.001)).lineTo(m(half), m(0.001)).lineTo(m(half), m(up - 0.4)).quadraticCurveTo(m(half * 0.8), m(up + 0.02), m(0), m(up + 0.08)).quadraticCurveTo(m(-half * 0.8), m(up + 0.02), m(-half), m(up - 0.4));
const eye = new THREE.Path();
eye.absarc(m(FAN.x), m(FAN.y), m(FAN.r * 0.86), 0, Math.PI * 2, true);
parts.add('Carved stone', holed(BREAST.wide, HIGH, [mouth, eye], 0.22).translate(0, 0, m(BREAST.deep - 0.22)));
for (const side of [-1, 1]) block('Carved stone', 0.35, HIGH, BREAST.deep - 0.22, side * (BREAST.wide / 2 - 0.175), HIGH / 2, (BREAST.deep - 0.22) / 2);
block('Carved stone', BREAST.wide + 0.24, 0.14, 0.24, 0, 1.98, BREAST.deep + 0.02);
block('Flagstone floor', BREAST.wide + 0.5, 0.1, 1.75, 0, 0.05, 0.875);
// The hall's own fireplace on the same flue, and the chimney over it.
const hallHole = new THREE.Path();
hallHole.moveTo(m(-0.75), m(0.001)).lineTo(m(0.75), m(0.001)).lineTo(m(0.75), m(1.1)).quadraticCurveTo(m(0.6), m(1.45), m(0), m(1.5)).quadraticCurveTo(m(-0.6), m(1.45), m(-0.75), m(1.1));
parts.add('Carved stone', holed(2.3, HALL, [hallHole], 0.2).translate(0, m(HIGH + SLAB), m(0.45)));
for (const side of [-1, 1]) block('Carved stone', 0.3, HALL, 0.45, side * 1.0, HIGH + SLAB + HALL / 2, 0.225);
block('Carved stone', 2.6, 0.14, 0.3, 0, HIGH + SLAB + 1.75, 0.65);
const stone = parts.build('Kitchen');
stone.traverse((one) => { one.castShadow = one.receiveShadow = true; });
castleSized.add(stone);

const soot = plain(0x0d0a08, 1);
mesh(new THREE.BoxGeometry(3.0, 3.9, 0.04), soot, room, 0, 1.95, 0.03);
mesh(new THREE.BoxGeometry(1.7, 1.6, 0.04), soot, room, 0, HIGH + SLAB + 0.8, 0.03);

/** A fire in metres, whose flames move. */
const fire = (x: number, y: number, z: number, width: number, height: number) => {
  const own = flames({ width: m(width), depth: m(1.3), height: m(height) }, 5);
  own.position.set(m(x), m(y), m(z));
  castleSized.add(own);
  return own;
};
const work = new Joinery();
for (const [y, z, long] of [[0.24, 0.35, 1.9], [0.24, 0.55, 1.7], [0.24, 0.72, 1.95], [0.4, 0.45, 1.6], [0.4, 0.62, 1.5]]) work.solid('bark', new THREE.CylinderGeometry(0.1, 0.11, long, 8).rotateZ(Math.PI / 2).translate(0, y, z));
for (const x of [-0.8, 0.8]) work.solid('iron', box(0.05, 0.34, 0.05, x, 0.27, 0.95)).solid('iron', box(0.05, 0.05, 0.8, x, 0.14, 0.55));
const kitchenFire = fire(0, 0.4, 0.55, 2.0, 1.15);
const hallFire = fire(0, HIGH + SLAB + 0.12, 0.3, 1.0, 0.8);

// The machine. Everything on the breast turns about a peg that comes straight out of it, so that one sees it turn.
const FRONT = BREAST.deep;
const [brass, copper, steel, iron] = [polish('brass'), polish('copper'), polish('steel'), polish('iron')];
const TOOTH = 0.062;
const teethOf = (r: number) => Math.round((Math.PI * r) / TOOTH);
const cog = (r: number, material: THREE.Material, thick = 0.07) => new THREE.Mesh(wheel(teethOf(r), r + 0.028, thick), material);
const place = (one: THREE.Object3D, x: number, y: number, z: number, to: THREE.Object3D = room) => { one.position.set(x, y, z); one.traverse((o) => { o.castShadow = true; }); to.add(one); return one; };
const peg = (x: number, y: number, long = 0.3) => { mesh(new THREE.CylinderGeometry(0.05, 0.05, long, 12).rotateX(Math.PI / 2), iron, room, x, y, FRONT + long / 2 - 0.02); mesh(new THREE.SphereGeometry(0.075, 14, 8), brass, room, x, y, FRONT + long); };

// 1. The fan: a rim with teeth, and eight blades that lean.
const fan = new THREE.Group();
{
  const rimShape = new THREE.Mesh(wheel(teethOf(FAN.r), FAN.r + 0.028, 0.07), brass);
  const teeth = teethOf(FAN.r);
  const outer = Array.from({ length: teeth * 4 }, (_, k) => { const a = (k / (teeth * 4)) * Math.PI * 2; const r = k % 4 < 2 ? FAN.r + 0.03 : FAN.r - 0.045; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const ring = new THREE.Shape(outer);
  ring.holes.push(new THREE.Path().absarc(0, 0, FAN.r * 0.84, 0, Math.PI * 2, true) as THREE.Path);
  rimShape.geometry = new THREE.ExtrudeGeometry(ring, { depth: 0.07, bevelEnabled: false });
  fan.add(rimShape);
  for (let k = 0; k < 8; k++) {
    const leaf = new THREE.Shape([[0.1, -0.05], [FAN.r * 0.82, -0.17], [FAN.r * 0.85, 0.15], [0.1, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)));
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(leaf, { depth: 0.014, bevelEnabled: false }).rotateX(0.62), k % 2 ? copper : polish('copper', 0xffc8a0));
    blade.rotation.z = (k / 8) * Math.PI * 2;
    fan.add(blade);
  }
  fan.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 10), brass));
}
place(fan, FAN.x, FAN.y, FRONT + 0.02);

// 2. The cogs: a small one, and the great one that both ropes go from.
const A = { r: 0.24, x: FAN.x + Math.cos(-0.12) * (FAN.r + 0.24), y: FAN.y + Math.sin(-0.12) * (FAN.r + 0.24) };
const B = { r: 0.42, x: A.x + Math.cos(-0.62) * 0.66, y: A.y + Math.sin(-0.62) * 0.66 };
const small = cog(A.r, steel);
place(small, A.x, A.y, FRONT + 0.02);
peg(A.x, A.y, 0.16);
const great = cog(B.r, brass);
place(great, B.x, B.y, FRONT + 0.02);
peg(B.x, B.y, 0.36);
const DRUM = 0.15;
const drum = mesh(new THREE.CylinderGeometry(DRUM, DRUM, 0.16, 18).rotateX(Math.PI / 2), plain(0x7a5230), room, B.x, B.y, FRONT + 0.2);
drum.name = 'drum';

// 3. The chain down to the spit's wheel, and the crown wheel that turns the spit.
const SPIT = { y: 1.02, z: FRONT + 0.3 };
const W = { r: 0.3, x: BREAST.wide / 2 - 0.12, y: SPIT.y };
const wheelOf = cog(W.r, steel);
place(wheelOf, W.x, W.y, FRONT + 0.12);
peg(W.x, W.y, 0.3);
const links: { at: (t: number) => THREE.Vector3; mesh: THREE.Mesh; offset: number }[] = [];
/** A chain or a rope round two wheels: the two straight runs between them. */
const belt = (a: { x: number; y: number }, ra: number, b: { x: number; y: number }, rb: number, z: number, material: THREE.Material, isChain: boolean) => {
  const way = Math.atan2(b.y - a.y, b.x - a.x);
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  const lean = Math.asin((ra - rb) / far);
  for (const side of [-1, 1]) {
    const n = way + side * (Math.PI / 2 - lean);
    const [from, to] = [[a, ra], [b, rb]].map(([p, r]) => new THREE.Vector3((p as { x: number }).x + Math.cos(n) * (r as number), (p as { y: number }).y + Math.sin(n) * (r as number), z));
    const long = from.distanceTo(to);
    if (isChain) {
      const count = Math.round(long / 0.085);
      for (let k = 0; k < count; k++) {
        const link = mesh(new THREE.TorusGeometry(0.036, 0.011, 6, 10).scale(1.25, 0.8, 1), material, room);
        link.rotation.set(0, k % 2 ? Math.PI / 2 : 0, 0);
        link.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(to.y - from.y, to.x - from.x)));
        links.push({ mesh: link, offset: k / count, at: (t) => from.clone().lerp(to, side > 0 ? t : 1 - t) });
      }
    } else {
      const rope = mesh(new THREE.CylinderGeometry(0.02, 0.02, long, 7), material, room);
      rope.position.copy(from).lerp(to, 0.5);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    }
  }
};
belt(B, DRUM + 0.02, W, W.r * 0.62, FRONT + 0.3, iron, true);
mesh(new THREE.CylinderGeometry(W.r * 0.6, W.r * 0.6, 0.06, 20).rotateX(Math.PI / 2), iron, room, W.x, W.y, FRONT + 0.3);
const spit = new THREE.Group();
{
  spit.position.set(0, SPIT.y, SPIT.z + 0.06);
  const long = BREAST.wide - 0.75;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, long + 0.35, 10).rotateZ(Math.PI / 2), steel);
  spit.add(pole);
  const crown = new THREE.Mesh(wheel(12, 0.17, 0.06).rotateY(Math.PI / 2), brass);
  crown.position.x = long / 2 + 0.08;
  spit.add(crown);
  // All of this, for one small cheese.
  const cheese = new THREE.Group();
  const [rind, paste, dark] = [0xc9791a, 0xf0ad2c, 0xa8650f].map((colour) => new THREE.MeshLambertMaterial({ color: colour }));
  const wedge = new THREE.Shape([new THREE.Vector2(-0.25, -0.12), new THREE.Vector2(0.22, -0.12), new THREE.Vector2(0.22, 0.17)]);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(wedge, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }).translate(0, 0, -0.1), paste);
  cheese.add(body, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.31, 0.225).translate(0.235, 0.025, 0), rind));
  for (const [x, y, r] of [[-0.09, -0.06, 0.032], [0.03, -0.02, 0.045], [0.14, 0.07, 0.034], [0.13, -0.065, 0.028], [-0.01, -0.085, 0.02]]) for (const side of [-1, 1]) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r, 18), dark);
    hole.position.set(x, y, side * 0.1115);
    if (side < 0) hole.rotation.y = Math.PI;
    cheese.add(hole);
  }
  cheese.position.x = -0.1;
  spit.add(cheese);
}
spit.traverse((o) => { o.castShadow = true; });
room.add(spit);
for (const x of [-1.5, 1.42]) { work.solid('iron', box(0.05, SPIT.y, 0.05, x, SPIT.y / 2 + 0.05, SPIT.z + 0.06)); work.solid('iron', box(0.05, 0.05, 0.42, x, 0.12, SPIT.z + 0.06)); }
work.add('copper', lathe([[0, 0.02], [0.24, 0.03], [0.32, 0.1], [0.33, 0.11], [0.31, 0.11], [0.23, 0.045], [0, 0.035]], -0.1, 0.1, SPIT.z + 0.06, 20));

// 4. The dumb waiter: a rope from the great cog's drum to a drum of its own, a shaft of oak up into the hall, a carriage and its weight.
const LIFT = { x: 3.2, z: 0.48, wide: 1.0, deep: 0.8, low: 0.85, high: HIGH + SLAB + 0.85 };
const TOP = HIGH + SLAB + 2.35;
const P = { x: LIFT.x - 0.2, y: 3.45, r: 0.26 };
const winder = cog(P.r, brass);
place(winder, P.x, P.y, LIFT.z + 0.52);
mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 18).rotateX(Math.PI / 2), plain(0x7a5230), room, P.x, P.y, LIFT.z + 0.66);
mesh(new THREE.SphereGeometry(0.06, 14, 8), iron, room, P.x, P.y, LIFT.z + 0.76);
const hemp = plain(0xc4a067, 1);
belt(B, DRUM, P, 0.13, FRONT + 0.16, hemp, false);
for (const side of [-1, 1]) for (const z of [0.06, LIFT.deep + 0.06]) work.solid('oak', box(0.1, TOP, 0.1, LIFT.x + side * (LIFT.wide / 2 + 0.05), TOP / 2, z));
for (const y of [0.72, 2.25, HIGH - 0.16, HIGH + SLAB + 0.72, TOP]) { work.solid('oak', box(LIFT.wide + 0.3, 0.12, 0.09, LIFT.x, y, LIFT.deep + 0.07)); for (const side of [-1, 1]) work.solid('oak', box(0.09, 0.12, LIFT.deep, LIFT.x + side * (LIFT.wide / 2 + 0.05), y, LIFT.deep / 2)); }
for (const at of [0, HIGH + SLAB]) for (const side of [-1, 1]) work.solid('oak', box(LIFT.wide / 2 - 0.02, 0.62, 0.04, LIFT.x + side * LIFT.wide / 4, at + 0.36, LIFT.deep + 0.07));
const pulley = cog(0.2, steel);
place(pulley, LIFT.x, TOP - 0.02, LIFT.z + 0.1);
const carriage = new THREE.Group();
{
  const tray = new Joinery();
  tray.solid('walnut', box(0.86, 0.06, 0.66, 0, 0, 0));
  for (const x of [-0.41, 0.41]) tray.solid('walnut', box(0.05, 0.85, 0.06, x, 0.42, 0));
  tray.solid('walnut', box(0.87, 0.06, 0.08, 0, 0.86, 0));
  tray.add('pewter', lathe([[0, 0.03], [0.3, 0.03], [0.34, 0.06], [0.33, 0.07], [0, 0.05]], 0, 0, 0.05, 26));
  carriage.add(tray.build('Tray', furnitureMaterial(library)));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel);
  dome.position.set(0, 0.06, 0.05);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), brass);
  knob.position.set(0, 0.35, 0.05);
  carriage.add(dome, knob);
}
place(carriage, LIFT.x, LIFT.low, LIFT.z);
const liftRope = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 7).translate(0, -0.5, 0), hemp, room, LIFT.x, TOP, LIFT.z);
const weight = new THREE.Group();
weight.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 18), iron));
const weightRope = mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 7).translate(0, -0.5, 0), hemp, room, LIFT.x + 0.78, TOP, LIFT.z + 0.1);
place(weight, LIFT.x + 0.78, 3, LIFT.z + 0.1);
work.solid('oak', box(0.9, 0.09, 0.09, LIFT.x + 0.45, TOP + 0.1, LIFT.z + 0.1));

// 5. The bell in the hall, that the carriage strikes.
const bell = mesh(bellShape(metres(0.17)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }), castleSized, m(LIFT.x), m(TOP + 0.42), m(LIFT.deep + 0.1));
work.solid('iron', box(0.05, 0.05, 0.5, LIFT.x, TOP + 0.62, LIFT.deep - 0.1));

// The damper: a lever that shuts the flue.
const lever = new THREE.Group();
lever.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.05).translate(0, 0.32, 0), iron), new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10).translate(0, 0.72, 0), plain(0xb3261e, 0.45)), new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14).rotateX(Math.PI / 2), brass));
place(lever, -1.5, 2.35, FRONT + 0.08);

const fixed = work.build('Works', furnitureMaterial(library));
room.add(fixed);

// What a kitchen has already.
const put = (kind: Parameters<typeof furniture>[1], width: number, depth: number, x: number, z: number, turn = 0, y = 0) => {
  const own = furniture(library, kind, { width: m(width), depth: m(depth), height: m(3.4) } as Parameters<typeof furniture>[2], { isLamp: false });
  if (!own) { console.log(`no ${kind}`); return; }
  own.position.set(m(x), m(y), m(z));
  own.rotation.y = turn;
  castleSized.add(own);
};
put('Bread oven', 1.8, 1.4, -3.55, 0.02);
put('Work table', 2.4, 1.1, -2.7, 2.75, 0.12);
put('Dresser', 1.6, 0.6, -4.2, 3.2, Math.PI / 2);

/** Fox, for scale, as the game draws him. */
await CREW[0].model?.load();
const fox = createFigure(CREW[0]);
fox.object.traverse((one) => { one.castShadow = true; });
castleSized.add(fox.object);
fox.apply(createMotion(0, CREW[0].habits, 1).pose());
// The hall's table, laid for one very small dinner.
{
  const table = new Joinery();
  const y = HIGH + SLAB;
  table.solid('oak', box(2.2, 0.09, 0.8, -3.1, y + 0.86, 1.2));
  for (const x of [-4, -2.2]) table.solid('oak', box(0.12, 0.84, 0.6, x, y + 0.42, 1.2));
  table.add('pewter', lathe([[0, 0], [0.17, 0.01], [0.2, 0.04], [0, 0.02]], -3.1, y + 0.91, 1.25, 20)).add('pewter', lathe([[0.05, 0], [0.02, 0.03], [0.02, 0.12], [0.07, 0.16], [0.08, 0.26], [0, 0.18]], -2.65, y + 0.91, 1.15, 14));
  room.add(table.build('Table', furnitureMaterial(library)));
}

// Light: the fire's, the hall's, and little else.
scene.add(new THREE.HemisphereLight(0xc9d4e8, 0x5a4330, 0.75));
const hot = new THREE.PointLight(0xff9a48, 26, 11, 1.7);
hot.position.set(0, 0.75, 2.3);
const inFlue = new THREE.PointLight(0xff8a38, 7, 3.2, 1.8);
inFlue.position.set(FAN.x, 2.55, 0.5);
const inHall = new THREE.PointLight(0xffb060, 4, 8, 1.7);
inHall.position.set(0, HIGH + SLAB + 1, 1.4);
const lamp = new THREE.SpotLight(0xffe2b8, 85, 24, 0.75, 0.8, 1.8);
lamp.position.set(-3.5, 6.5, 9);
lamp.target.position.set(0.6, 2.6, 0.5);
lamp.castShadow = true;
lamp.shadow.mapSize.set(2048, 2048);
lamp.shadow.bias = -0.0006;
lamp.shadow.normalBias = 0.03;
scene.add(hot, inFlue, inHall, lamp, lamp.target);

// Smoke and heat, as soft puffs going up the flue.
const puffs = Array.from({ length: 14 }, (_, k) => {
  const own = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.12, depthWrite: false }));
  room.add(own);
  return { own, k };
});

const VIEWS = {
  section: { from: [0, 4.9, 18.5], to: [0, 4.2, 0], tall: 31, size: [1500, 1400], fox: [4.45, 1.6, 0.5] },
  room: { from: [-2.9, 1.75, 6.4], to: [0.75, 2.0, 0.4], tall: 47, size: [1600, 900], fox: [-2.0, 2.0, 2.2] },
  wall: { from: [1.0, 2.2, 7.6], to: [1.0, 2.0, 0], tall: 34, size: [1200, 860], fox: [-9, 1.7, 2.4] },
} as const;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);

/** How far the machine has gone after some seconds, by what it is doing. For one still picture the cheese is turned to be seen. */
function pose(state: State, seconds: number, isStill = true): void {
  const turned = state === 'going' ? seconds * 1.6 : state === 'broken' ? seconds * 2.6 : 0.4;
  const isBroken = state === 'broken';
  fan.rotation.z = turned;
  // The small cog is what is lost: then the fan runs free, and nothing after it goes.
  small.visible = !isBroken;
  const after = isBroken ? 0.3 : turned;
  small.rotation.z = -after * (FAN.r / A.r) + 0.05;
  great.rotation.z = drum.rotation.z = after * (FAN.r / B.r) + 0.07;
  wheelOf.rotation.z = great.rotation.z * 0.8;
  winder.rotation.z = great.rotation.z;
  spit.rotation.x = after * 1.2;
  if (isStill) spit.rotation.x = -0.16;
  for (const { mesh: link, at, offset } of links) link.position.copy(at((offset + after * 0.06) % 1));
  const isLit = state !== 'still';
  kitchenFire.visible = isLit;
  hot.intensity = isLit ? 11 : 0.8;
  inFlue.intensity = isLit ? 7 : 0;
  hot.color.setHex(isLit ? 0xff9a48 : 0xff5a28);
  lever.rotation.z = isLit ? 0.5 : -0.9;
  // Up in the first of two parts, and down in the other.
  const share = state === 'going' ? 0.5 - 0.5 * Math.cos(seconds * 0.7) : 0;
  const y = LIFT.low + (LIFT.high - LIFT.low) * share;
  carriage.position.y = y;
  liftRope.scale.y = TOP - y - 0.88;
  pulley.rotation.z = share * 12;
  const w = TOP - 0.6 - (LIFT.high - LIFT.low) * share;
  weight.position.y = w;
  weightRope.scale.y = TOP - w - 0.2;
  bell.rotation.z = share > 0.97 ? Math.sin(seconds * 14) * 0.4 : 0;
  for (const { own, k } of puffs) {
    const t = (k / puffs.length + seconds * 0.35) % 1;
    own.visible = isLit;
    own.position.set(FAN.x * t + Math.sin(k * 5 + t * 6) * 0.35 * (1 - t * 0.5), 1.3 + t * 2.5, 0.5);
    own.scale.setScalar(0.7 + t * 1.6);
  }
}

declare global { interface Window { show(view: keyof typeof VIEWS, state: State, seconds: number): readonly [number, number]; triangles(): number; spots(view: keyof typeof VIEWS): Record<string, number[]> } }
window.show = (view, state, seconds) => {
  const { from, to, tall, size, fox: at } = VIEWS[view];
  fox.place(m(at[0]), 0, m(at[1]), at[2]);
  pose(state, seconds);
  renderer.setPixelRatio(1);
  renderer.setSize(size[0], size[1]);
  const camera = new THREE.PerspectiveCamera(tall, size[0] / size[1], 0.1, 60);
  camera.position.set(...(from as unknown as [number, number, number]));
  camera.lookAt(...(to as unknown as [number, number, number]));
  renderer.render(scene, camera);
  return size;
};
window.spots = (view) => {
  const camera = new THREE.PerspectiveCamera(VIEWS[view].tall, VIEWS[view].size[0] / VIEWS[view].size[1], 0.1, 60);
  camera.position.set(...(VIEWS[view].from as unknown as [number, number, number]));
  camera.lookAt(...(VIEWS[view].to as unknown as [number, number, number]));
  camera.updateMatrixWorld();
  const places: Record<string, [number, number, number]> = { fire: [-0.75, 0.75, 1], fan: [FAN.x, FAN.y, FRONT], cogs: [A.x, A.y, FRONT], great: [B.x, B.y, FRONT], chain: [(B.x + W.x) / 2, 1.75, FRONT], cheese: [-0.1, SPIT.y, SPIT.z], waiter: [LIFT.x, 1.3, 0.8], bell: [LIFT.x, TOP + 0.3, 0.8], lever: [-1.5, 2.6, FRONT], weight: [LIFT.x + 0.78, 3, 0.6], hatch: [LIFT.x, HIGH + SLAB + 1.2, 0.8] };
  return Object.fromEntries(Object.entries(places).map(([name, at]) => { const p = new THREE.Vector3(...at).project(camera); return [name, [(p.x + 1) / 2 * VIEWS[view].size[0], (1 - p.y) / 2 * VIEWS[view].size[1]]]; }));
};
window.triangles = () => renderer.info.render.triangles;
document.body.dataset.ready = 'yes';
