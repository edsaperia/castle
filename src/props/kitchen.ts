// What a kitchen has: a great hearth with its spit and cauldron, a bread oven, a work table, pans, and a water butt.
import * as THREE from 'three';
import { SPIT } from '../spitMeasures';
import { ball, box, Joinery, lathe, rod, type Order } from './furnitureWork';

/** A pan seen from the front, hanging by its handle: its bowl round and its handle up. */
function hangingPan(work: Joinery, x: number, top: number, z: number, radius: number): void {
  work.add('copper', new THREE.CylinderGeometry(radius, radius * 0.86, 0.07, 14, 1, true).rotateX(Math.PI / 2).translate(x, top - 0.2 - radius, z + 0.035));
  work.add('copper', new THREE.CircleGeometry(radius, 14).translate(x, top - 0.2 - radius, z + 0.069));
  work.solid('iron', box(0.022, 0.21, 0.012, x, top - 0.105, z + 0.03));
}

export function kitchenHearth(order: Order): Joinery {
  if (order.design === 'Great spit') return greatHearth(order);
  const { width, depth, height } = order;
  const work = new Joinery();
  const [jamb, deep, lintel] = [0.32, depth - 0.25, 1.42];
  const inside = width - jamb * 2;
  // Jambs, a lintel over them and a hood that slopes back to the wall.
  for (const side of [-1, 1]) {
    work.solid('stone', box(jamb, lintel, deep, side * (width - jamb) / 2, lintel / 2, deep / 2));
    work.solid('stone', box(jamb + 0.04, 0.1, deep + 0.03, side * (width - jamb - 0.04) / 2, lintel - 0.05, (deep + 0.03) / 2));
  }
  work.solid('stone', box(width, 0.24, deep + 0.03, 0, lintel + 0.12, (deep + 0.03) / 2));
  work.tapered('stone', [width - 0.06, deep - 0.02], [width * 0.5, 0.34], lintel + 0.24, height);
  // The hearth stone, and the back, black with smoke.
  work.solid('stone', box(width, 0.07, depth, 0, 0.035, depth / 2));
  work.solid('soot', box(inside, lintel - 0.07, 0.03, 0, 0.07 + (lintel - 0.07) / 2, 0.015)).solid('soot', box(inside, 0.03, deep - 0.05, 0, lintel - 0.015, (deep - 0.05) / 2));
  // Logs across two irons, with the fire over them.
  const middle = deep * 0.48;
  for (const side of [-1, 1]) work.solid('iron', box(0.03, 0.24, 0.03, side * inside * 0.3, 0.19, middle + 0.2)).solid('iron', box(0.03, 0.03, 0.44, side * inside * 0.3, 0.13, middle));
  work.solid('soot', box(inside * 0.8, 0.05, 0.4, 0, 0.09, middle));
  for (const [y, z, long] of [[0.19, -0.12, 0.76], [0.19, 0.02, 0.7], [0.19, 0.14, 0.78], [0.3, -0.05, 0.62], [0.3, 0.08, 0.56]] as const) {
    work.solid('bark', new THREE.CylinderGeometry(0.06, 0.065, inside * long, 7).rotateZ(Math.PI / 2).translate(0.02 * (z * 10), y, middle + z));
  }
  work.fire(-inside * 0.34, inside * 0.34, 0.27, middle, 0.42);
  // A cauldron on its chain, to one side.
  const [cx, cy] = [-inside * 0.27, 0.62];
  work.add('iron', lathe([[0, 0], [0.12, 0.02], [0.2, 0.12], [0.19, 0.25], [0.15, 0.31], [0.175, 0.34], [0.145, 0.33], [0, 0.29]], cx, cy, middle, 12));
  work.add('iron', new THREE.TorusGeometry(0.15, 0.008, 4, 12, Math.PI).translate(cx, cy + 0.33, middle)).add('iron', rod(0.01, cy + 0.47, lintel, { x: cx, z: middle }));
  // A spit before the fire, on two irons that lean on the jambs, with a joint of meat on it.
  const [spit, at] = [0.78, deep - 0.06];
  work.add('iron', new THREE.CylinderGeometry(0.011, 0.011, inside - 0.02, 6).rotateZ(Math.PI / 2).translate(0, spit, at));
  for (const side of [-1, 1]) work.solid('iron', box(0.025, spit + 0.03, 0.025, side * (inside / 2 - 0.05), (spit + 0.03) / 2, at - 0.018));
  work.add('meat', new THREE.SphereGeometry(0.5, 10, 7).scale(0.4, 0.23, 0.23).translate(inside * 0.16, spit, at)).add('ivory', new THREE.CylinderGeometry(0.015, 0.02, 0.1, 6).rotateZ(Math.PI / 2).translate(inside * 0.16 + 0.23, spit + 0.03, at));
  // On the lintel's ledge, a few pots.
  for (const [share, stuff] of [[-0.36, 'china'], [0.36, 'copper'], [0.25, 'china']] as const) work.add(stuff, lathe([[0.045, 0], [0.06, 0.03], [0.045, 0.1], [0.055, 0.13], [0, 0.12]], width * share, lintel + 0.24, deep - 0.05, 8), true);
  return work;
}

/** The hearth of a great spit (docs/MACHINES.md): a chimney breast up to the ceiling, the same on both sides, for the machine's wheels to go on. */
function greatHearth({ width, height }: Order): Joinery {
  const work = new Joinery();
  const { front, spit } = SPIT;
  const [jamb, lintel, thick] = [0.3, 1.62, 0.2];
  const inside = width - jamb * 2;
  const mouth = new THREE.Shape([[-width / 2, 0], [-inside / 2, 0], [-inside / 2, lintel - 0.38]].map(([x, y]) => new THREE.Vector2(x, y)));
  // A low arch over the fire, in the front of the breast.
  mouth.quadraticCurveTo(-inside * 0.4, lintel - 0.02, 0, lintel).quadraticCurveTo(inside * 0.4, lintel - 0.02, inside / 2, lintel - 0.38);
  mouth.lineTo(inside / 2, 0).lineTo(width / 2, 0).lineTo(width / 2, height).lineTo(-width / 2, height).closePath();
  work.solid('stone', new THREE.ExtrudeGeometry(mouth, { depth: thick, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, front - thick));
  for (const side of [-1, 1]) work.solid('stone', box(jamb, height, front - thick, side * (width - jamb) / 2, height / 2, (front - thick) / 2));
  work.solid('stone', box(width + 0.06, 0.1, 0.14, 0, 1.86, front + 0.02));
  work.solid('stone', box(width, 0.08, 1.36, 0, 0.04, 0.68));
  work.solid('soot', box(inside, lintel + 0.1, 0.03, 0, lintel / 2 + 0.05, 0.015)).solid('soot', box(inside, 0.03, front - thick, 0, lintel + 0.12, (front - thick) / 2));
  // Large logs across two irons.
  const middle = 0.5;
  for (const side of [-1, 1]) work.solid('iron', box(0.04, 0.32, 0.04, side * inside * 0.3, 0.24, middle + 0.34)).solid('iron', box(0.04, 0.04, 0.68, side * inside * 0.3, 0.16, middle));
  work.solid('soot', box(inside * 0.85, 0.05, 0.6, 0, 0.1, middle));
  for (const [y, z, long] of [[0.25, -0.2, 0.8], [0.25, 0, 0.74], [0.25, 0.2, 0.84], [0.41, -0.1, 0.68], [0.41, 0.1, 0.62]] as const) work.solid('bark', new THREE.CylinderGeometry(0.09, 0.1, inside * long, 8).rotateZ(Math.PI / 2).translate(0.1 * z, y, middle + z));
  work.fire(-inside * 0.36, inside * 0.36, 0.4, middle, 0.75);
  // What the spit lies on, and a wide pan for what little drips.
  for (const side of [-1, 1]) work.solid('iron', box(0.045, spit.up - 0.06, 0.045, side * (spit.long / 2 - 0.1), (spit.up + 0.06) / 2, spit.out)).solid('iron', box(0.045, 0.045, 0.24, side * (spit.long / 2 - 0.1), 0.1, spit.out));
  work.add('copper', lathe([[0, 0.02], [0.24, 0.03], [0.31, 0.09], [0.32, 0.1], [0.3, 0.1], [0.23, 0.045], [0, 0.035]], 0, 0.08, spit.out - 0.22, 18));
  return work;
}

export function breadOven({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  const [bench, deep] = [0.82, depth - 0.17];
  work.solid('stone', box(width, bench - 0.06, deep, 0, (bench - 0.06) / 2, deep / 2)).solid('stone', box(width, 0.06, deep + 0.05, 0, bench - 0.03, (deep + 0.05) / 2));
  // An arch under it, for the wood it burns.
  work.solid('soot', box(width * 0.5, 0.46, 0.02, 0, 0.27, deep));
  for (let k = 0; k < 6; k++) work.picture('cut wood', new THREE.CircleGeometry(0.075, 9).translate(((k % 3) - 1) * 0.17 + (k > 2 ? 0.05 : 0), 0.13 + (k > 2 ? 0.15 : 0), deep + 0.014));
  // The dome, and the flue at its back.
  const rise = height - bench - 0.32;
  work.add('stone', new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(width * 0.46, rise, deep * 0.44).translate(0, bench, deep * 0.46));
  work.solid('stone', box(0.4, height - bench, 0.3, 0, (height + bench) / 2, 0.15));
  // Its mouth: a stone front, dark within, with the iron door set beside it.
  const front = deep - 0.06;
  work.solid('stone', box(0.62, 0.52, 0.3, 0, bench + 0.26, front - 0.15));
  work.solid('soot', box(0.4, 0.26, 0.02, 0, bench + 0.15, front)).picture('soot', new THREE.CircleGeometry(0.2, 12, 0, Math.PI).translate(0, bench + 0.28, front + 0.0105));
  work.solid('iron', box(0.42, 0.42, 0.02).rotateX(-0.16).translate(width / 2 - 0.23, bench + 0.21, front - 0.06)).add('iron', new THREE.TorusGeometry(0.05, 0.008, 4, 10).translate(width / 2 - 0.23, bench + 0.24, front - 0.03));
  // Loaves cooling, and the long peel that lifts them leaning by.
  for (const [x, z] of [[-width / 2 + 0.16, front - 0.1], [-width / 2 + 0.3, front - 0.02], [-width / 2 + 0.18, front - 0.28]] as const) work.add('bread', new THREE.SphereGeometry(0.5, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.2, 0.17, 0.17).translate(x, bench, z));
  const peel = new Joinery();
  peel.solid(timber, box(0.035, 1.35, 0.025, 0, 0.675)).solid(timber, box(0.24, 0.32, 0.016, 0, 1.5));
  return work.take(peel, new THREE.Matrix4().makeRotationX(-0.09).setPosition(-width / 2 + 0.14, 0, depth - 0.015)) as Joinery;
}

export function workTable({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [z, top] = [depth / 2, 0.84];
  work.legs(timber, width - 0.1, depth - 0.1, top - 0.07, z, 0.1, 0);
  work.solid(timber, box(width, 0.07, depth, 0, top - 0.035, z)).solid(timber, box(width - 0.18, 0.12, depth - 0.2, 0, top - 0.13, z));
  // A shelf under it, with pots and a crate.
  work.solid(timber, box(width - 0.12, 0.03, depth - 0.14, 0, 0.2, z));
  for (const share of [-0.32, -0.1]) work.add('iron', lathe([[0.1, 0], [0.16, 0.06], [0.16, 0.2], [0.14, 0.22], [0.13, 0.2], [0, 0.18]], width * share, 0.215, z, 10));
  work.crate(width * 0.26, 0.215, z, 0.44, 0.24, 0.36, timber, 'onion');
  const bowl = (x: number, along: number, radius: number, full: 'linen' | 'water' | 'cabbage') => {
    work.add('china', lathe([[radius * 0.4, 0], [radius * 0.85, radius * 0.4], [radius, radius * 0.7], [radius * 0.92, radius * 0.68], [radius * 0.8, radius * 0.5]], x, top, z + along, 12));
    work.level(full, new THREE.CircleGeometry(radius * 0.82, 12).rotateX(-Math.PI / 2).translate(x, top + radius * 0.52, z + along));
  };
  // A wide crock with spoons standing in it. No jug: the ewer to take stands here (docs/FURNITURE.md, *No doubles*).
  const crock = [width * 0.44 - 0.03, z - 0.2] as const;
  work.add('china', lathe([[0.075, 0], [0.105, 0.03], [0.1, 0.09], [0.108, 0.12], [0.095, 0.12], [0.09, 0.09], [0, 0.085]], crock[0], top, crock[1], 12));
  for (const [way, high] of [[0.4, 1], [2.4, 0.9], [4.6, 0.82]] as const) {
    const spoon = new Joinery();
    const long = (height - top - 0.05) * high;
    spoon.add(timber, rod(0.008, 0, long)).add(timber, ball(0.026, 0, long, 0, 7).scale(1, 1, 0.5));
    work.take(spoon, new THREE.Matrix4().makeRotationZ(-0.2).premultiply(new THREE.Matrix4().makeRotationY(way)).setPosition(crock[0], top + 0.045, crock[1]));
  }
  if (design === 'Vegetables') {
    for (const [x, along] of [[-0.36, 0.12], [-0.27, -0.14], [-0.2, 0.16]] as const) work.add('cabbage', ball(0.095, width * x, top + 0.085, z + along, 9));
    // A board with a knife and carrots on it.
    work.solid('walnut', box(0.42, 0.025, 0.28, width * 0.05, top + 0.0125, z + 0.1));
    for (let k = 0; k < 4; k++) work.add('onion', new THREE.ConeGeometry(0.02, 0.19, 6).rotateZ(Math.PI / 2 + k * 0.1).translate(width * 0.05 - 0.04, top + 0.045, z + 0.03 + k * 0.045));
    work.solid('pewter', box(0.2, 0.006, 0.035, width * 0.05 + 0.1, top + 0.028, z + 0.19)).solid('ebony', box(0.1, 0.018, 0.022, width * 0.05 + 0.24, top + 0.03, z + 0.19));
    for (let k = 0; k < 5; k++) work.add('onion', ball(0.042, width * 0.24 + (k % 3) * 0.085, top + 0.038, z - 0.18 + Math.floor(k / 3) * 0.085, 7));
    bowl(width * 0.32, 0.16, 0.15, 'cabbage');
    return work;
  }
  // Flour strewn, dough in a trough, a rolling pin and loaves.
  work.level('linen', new THREE.CircleGeometry(0.26, 14).rotateX(-Math.PI / 2).scale(1.4, 1, 1).translate(0, top + 0.003, z + 0.08));
  work.add('ivory', new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.3, 0.14, 0.24).translate(-0.08, top + 0.004, z + 0.08));
  work.add('oak', new THREE.CylinderGeometry(0.032, 0.032, 0.34, 9).rotateZ(Math.PI / 2).rotateY(0.35).translate(0.24, top + 0.034, z + 0.18));
  bowl(-width * 0.24, -0.16, 0.17, 'linen');
  for (let k = 0; k < 4; k++) work.add('bread', new THREE.SphereGeometry(0.5, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.28, 0.2, 0.17).rotateY(0.3 * k).translate(-width * 0.4 + (k % 2) * 0.2, top, z + (k > 1 ? 0.17 : -0.02)));
  bowl(width * 0.28, 0.1, 0.13, 'water');
  return work;
}

export function panRack({ width, depth, height, design, timber }: Order): Joinery {
  const work = new Joinery();
  // A low bench with crocks on it, under a board with a shelf and a rail of hooks.
  const [bench, board] = [0.62, height - 0.12];
  work.legs(timber, width, depth, bench - 0.04, depth / 2, 0.06, 0).solid(timber, box(width, 0.045, depth, 0, bench - 0.0225, depth / 2)).solid(timber, box(width - 0.08, 0.025, depth - 0.08, 0, 0.16, depth / 2));
  work.solid(timber, box(width - 0.02, 0.09, 0.03, 0, board - 0.12, 0.015)).solid(timber, box(width, 0.03, 0.22, 0, board, 0.11));
  for (const side of [-1, 1]) work.solid(timber, box(0.03, 0.17, 0.17, side * (width / 2 - 0.05), board - 0.1, 0.085));
  work.solid('iron', new THREE.CylinderGeometry(0.009, 0.009, width - 0.1, 6).rotateZ(Math.PI / 2).translate(0, board - 0.16, 0.12));
  const count = Math.round(width / 0.27);
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) / count - 0.5) * (width - 0.12);
    // Crockery on the shelf.
    const pot = k % 3;
    work.add(pot === 1 ? 'pewter' : 'china', lathe([[0.05, 0], [0.075, 0.03], [pot === 2 ? 0.09 : 0.07, 0.07], [0.05, 0.095], [0.06, 0.105], [0, 0.09]], x, board + 0.015, 0.11, 9));
    if (design === 'Copper pans') {
      hangingPan(work, x, board - 0.16, 0.09, 0.075 + 0.028 * ((k * 2) % 3));
      continue;
    }
    if (k % 2) {
      // Herbs drying, head down.
      work.add('herbs', new THREE.ConeGeometry(0.085, 0.36, 8, 1, false).translate(x, board - 0.36, 0.12)).add('rope', rod(0.014, board - 0.24, board - 0.15, { x, z: 0.12 }));
      continue;
    }
    // A string of onions.
    work.add('rope', rod(0.012, board - 0.62, board - 0.15, { x, z: 0.12 }));
    for (let n = 0; n < 8; n++) work.add('onion', ball(0.043, x + Math.cos(n * 2.2) * 0.045, board - 0.26 - n * 0.047, 0.12 + Math.sin(n * 2.2) * 0.045, 5));
  }
  // On the bench: crocks. Under it: baskets and a pail.
  for (const [share, high, wide] of [[-0.34, 0.26, 0.135], [0.02, 0.2, 0.14], [0.34, 0.24, 0.13]] as const) {
    work.add('china', lathe([[wide * 0.7, 0], [wide, high * 0.3], [wide * 0.95, high * 0.7], [wide * 0.7, high * 0.9], [wide * 0.78, high]], width * share, bench, depth * 0.52, 11));
    work.add('oak', new THREE.CylinderGeometry(wide * 0.72, wide * 0.72, 0.025, 11).translate(width * share, bench + high - 0.005, depth * 0.52));
  }
  for (const side of [-1, 1]) work.add('sacking', lathe([[0.13, 0], [0.19, 0.12], [0.18, 0.22], [0.165, 0.2], [0, 0.17]], side * width * 0.26, 0.175, depth / 2, 11));
  return work;
}

export function waterButt({ width, depth, height, timber }: Order): Joinery {
  const work = new Joinery();
  work.barrel(0, 0, depth / 2, width / 2, height - 0.07, timber, undefined, 'water');
  // A ladle over its rim.
  const ladle = new Joinery();
  ladle.solid('iron', box(0.02, 0.4, 0.012, 0, 0.2)).add('iron', new THREE.SphereGeometry(0.055, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.02, 0.05));
  return work.take(ladle, new THREE.Matrix4().makeRotationZ(-0.5).setPosition(0.08, height - 0.357, depth / 2 + 0.02)) as Joinery;
}
