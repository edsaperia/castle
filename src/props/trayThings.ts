// The shapes of Dog's tray (docs/TRAY.md): a round shield to ride on and the loot that rides with her. Each is one shape with
// its colours in its corners, standing on the origin.
import * as THREE from 'three';
import { metres } from '../scale';
import { joined, tinted } from './pushThings';

const GOLD = 0xe2b443;
const SILVER = 0xcfd6dc;
const RUBY = 0xb52a36;
const OAK = 0x7a5230;
const IRON = 0x4a4d50;

const lathe = (points: readonly (readonly [number, number])[], colour: number, round = 18) => tinted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(metres(x), metres(y))), round), colour);

/** A round shield lying on its face, a dish to sit in, with a painted cross and an iron rim. */
export const shieldShape = (): THREE.BufferGeometry => joined([
  lathe([[0, 0.02], [0.3, 0.04], [0.44, 0.1], [0.48, 0.15]], OAK, 24), lathe([[0.48, 0.15], [0.44, 0.08], [0.3, 0.01], [0, 0]], RUBY, 24),
  tinted(new THREE.TorusGeometry(metres(0.48), metres(0.025), 6, 28).rotateX(Math.PI / 2).translate(0, metres(0.15), 0), IRON),
  ...[0, Math.PI / 2].map((turn) => tinted(new THREE.BoxGeometry(metres(0.8), metres(0.02), metres(0.07)).translate(0, metres(0.05), 0).rotateY(turn), IRON)),
]);

/** The loot: a goblet, a candlestick, a bowl, a crowned box and a ewer, in the order they are piled. */
export const LOOT_SHAPES: readonly (() => THREE.BufferGeometry)[] = [
  () => joined([lathe([[0, 0], [0.07, 0.005], [0.02, 0.03], [0.018, 0.1]], GOLD), lathe([[0.018, 0.1], [0.07, 0.14], [0.08, 0.22], [0.07, 0.22], [0, 0.13]], GOLD)]),
  () => joined([lathe([[0, 0], [0.085, 0.01], [0.03, 0.04], [0.02, 0.24], [0.05, 0.27], [0, 0.27]], SILVER), lathe([[0, 0.27], [0.018, 0.27], [0.016, 0.35], [0, 0.36]], 0xf1e9d6)]),
  () => joined([lathe([[0, 0], [0.06, 0.005], [0.12, 0.06], [0.14, 0.1], [0.12, 0.1], [0, 0.03]], GOLD), ...[0, 2.1, 4.2].map((turn) => tinted(new THREE.SphereGeometry(metres(0.045), 8, 6).translate(metres(0.05) * Math.cos(turn), metres(0.09), metres(0.05) * Math.sin(turn)), turn > 2 ? RUBY : SILVER))]),
  () => joined([tinted(new THREE.BoxGeometry(metres(0.22), metres(0.13), metres(0.15)).translate(0, metres(0.065), 0), RUBY), tinted(new THREE.BoxGeometry(metres(0.235), metres(0.025), metres(0.165)).translate(0, metres(0.115), 0), GOLD), tinted(new THREE.BoxGeometry(metres(0.03), metres(0.14), metres(0.16)).translate(0, metres(0.07), 0), GOLD)]),
  () => joined([lathe([[0, 0], [0.06, 0.01], [0.04, 0.03], [0.095, 0.12], [0.05, 0.22], [0.065, 0.27], [0.05, 0.27]], SILVER), tinted(new THREE.TorusGeometry(metres(0.06), metres(0.012), 5, 12).translate(metres(0.1), metres(0.16), 0), SILVER)]),
];
