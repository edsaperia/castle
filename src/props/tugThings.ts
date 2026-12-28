// The shapes of Dog's tug (docs/TUG.md): a link of the portcullis's chain, and a line on the floor. Each is one shape with its
// colours in its corners.
import * as THREE from 'three';
import { metres } from '../scale';
import { tinted } from './pushThings';

const IRON = 0x8d8a84;

/** A link of a chain that runs along z, about its own middle, for links that are `apart`. */
export const linkShape = (apart: number): THREE.BufferGeometry => tinted(new THREE.TorusGeometry(apart * 0.42, apart * 0.13, 5, 10).scale(0.72, 1.55, 1).rotateX(Math.PI / 2), IRON);

/** A strip on the floor, `long` across the way: a line to be pulled over. */
export const lineShape = (long: number): THREE.BufferGeometry => new THREE.PlaneGeometry(metres(0.12), long).rotateX(-Math.PI / 2);
