// A drawbridge that moves: planks on three beams, hinged at the foot of its arch, and two chains from its far end up into the
// stone beside the arch. It lies along -z from the origin when it is down, and stands up before the arch when it is not. Half of
// a high bridge is the same, but hangs down from its hinge when it is not to be crossed, and then the lanterns on its posts burn,
// for nobody to walk into the gap.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { lantern } from './candles';
import { chain, LINK } from './chain';
import { metres } from '../scale';
import { box, Parts } from './parts';

export interface DrawbridgeShape { readonly halfWidth: number; readonly long: number; /** How high its planks are when it is down. */ readonly deck: number; /** Where each chain goes into the stone: so far aside, and so high. */ readonly chains: { readonly aside: number; readonly high: number };
  /** Half of a bridge that is let down, and hangs from its hinge, between two posts of its own that its chains go to. */
  readonly hangs?: true }
/** How far it is turned up, in radians: a little less than upright, for its chains to have hold of it. */
const UP = 1.5;
const GAP = 0.012;
/** A post of one that hangs. */
const POST = 0.13;
/** Its lanterns: as the gate's, larger, to be told from the far roofs; and it burns while the bridge is no nearer up than this. */
const LAMP = { height: metres(0.95), projection: metres(0.42), aside: 0.05, flame: metres(0.36), foot: metres(1.35), burns: 0.5, /** Its glow, to a candle's. */ glows: 2.4 } as const;

export interface Drawbridge { readonly object: THREE.Group; /** From 0, up, to 1, down. */ show(down: number): void }

export function drawbridge(library: MaterialLibrary, { halfWidth: half, long, deck, chains, hangs }: DrawbridgeShape): Drawbridge {
  const parts = new Parts(library);
  const planks = Math.round(long / 0.19);
  for (let i = 0; i < planks; i++) parts.add('Rough timber', box(half * 2, 0.05, long / planks - GAP, 0, -0.025, -((i + 0.5) * long) / planks));
  for (const x of [-half + 0.12, 0, half - 0.12]) parts.add('Rough timber', box(0.12, 0.12, long - 0.03, x, -0.11, -long / 2));
  for (const z of [0.35, long - 0.12]) parts.add('Wrought iron', box(half * 2 + 0.02, 0.063, 0.07, 0, -0.022, -z));
  for (const side of [-1, 1]) parts.add('Wrought iron', new THREE.TorusGeometry(0.05, 0.012, 5, 10).rotateY(Math.PI / 2).translate(side * (half - 0.05), 0.045, -long + 0.12));
  const leaf = parts.build('Leaf');
  leaf.position.y = deck;
  const object = new THREE.Group();
  object.name = 'Drawbridge';
  object.add(leaf);
  const flames: THREE.Object3D[] = [];
  if (hangs) {
    const posts = new Parts(library);
    for (const side of [-1, 1]) {
      posts.add('Rough timber', box(POST, chains.high + 0.16, POST, side * chains.aside, (chains.high + 0.16) / 2, POST / 2 + 0.01));
      posts.add('Wrought iron', box(POST + 0.02, 0.05, POST + 0.02, side * chains.aside, chains.high + 0.02, POST / 2 + 0.01));
    }
    object.add(posts.build('Posts'));
    for (const side of [-1, 1]) {
      // Out over the gap, where there is never a wall, and to the far side of its chain.
      const lamp = lantern(library, LAMP);
      lamp.position.set(side * (chains.aside + LAMP.aside), LAMP.foot, 0.01);
      lamp.rotation.y = Math.PI;
      // The castle's lamps light its stone by themselves, and a lamp more would cost every material in sight.
      lamp.remove(...lamp.children.filter((one) => one instanceof THREE.Light));
      flames.push(...lamp.children.filter(({ name }) => name === 'Flame'));
      for (const { children: [, glow] } of flames.slice(-1)) glow.scale.multiplyScalar(LAMP.glows);
      object.add(lamp);
    }
  }
  // From the leaf's end, as many links as reach the stone.
  const most = Math.hypot(long, chains.high) * 1.05;
  const hung = [-1, 1].map((side) => {
    const own = chain(library.get('Wrought iron'), new THREE.Vector3(), new THREE.Vector3(most, 0, 0));
    object.add(own.object);
    return { side, mesh: own.object as THREE.Mesh, into: new THREE.Vector3(side * chains.aside, chains.high, -0.05) };
  });
  const [end, way, X] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(1, 0, 0)];
  const each = hung[0].mesh.geometry.index!.count / Math.round(most / LINK.pitch);
  function show(down: number) {
    const angle = (1 - down) * (hangs ? -UP : UP);
    for (const one of flames) one.visible = down < LAMP.burns;
    leaf.rotation.x = angle;
    for (const { side, mesh, into } of hung) {
      end.set(side * (half - 0.05), 0.06, -long + 0.12).applyAxisAngle(X, angle);
      end.y += deck;
      way.copy(into).sub(end);
      mesh.position.copy(end);
      mesh.geometry.setDrawRange(0, each * Math.max(1, Math.ceil(way.length() / LINK.pitch)));
      mesh.quaternion.setFromUnitVectors(X, way.normalize());
    }
  }
  show(1);
  return { object, show };
}
