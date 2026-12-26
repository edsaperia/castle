import * as THREE from 'three';
import { MATERIAL_NAMES, type MaterialLibrary } from '../materials/library';
import { disposeProp, propBounds } from '../props/parts';
import { pointedWindow, roseWindow, traceriedWindow } from '../props/windows';
import type { Stage } from './stage';

interface Swatch {
  name: string;
  make(library: MaterialLibrary): THREE.Object3D;
  /** The way it faces at a time in seconds. */
  turn(seconds: number): number;
}

/** A material on a cube. Each face shows one whole repeat. */
const cube = (material: THREE.Material): THREE.Object3D => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);

/** A prop moved and scaled to fill the same space as a cube. */
function fitted(prop: THREE.Object3D): THREE.Object3D {
  const bounds = propBounds(prop);
  const size = bounds.getSize(new THREE.Vector3());
  prop.position.copy(bounds.getCenter(new THREE.Vector3())).negate();
  const holder = new THREE.Group().add(prop);
  holder.scale.setScalar(1.45 / Math.max(size.x, size.y));
  return holder;
}

const spin = (seconds: number) => 0.6 + seconds * 0.25;
// A window swings from side to side, so that it never shows only its edge.
const swing = (seconds: number) => Math.sin(seconds * 0.45 + 0.6) * 0.65;

const SWATCHES: readonly Swatch[] = [
  ...MATERIAL_NAMES.map((name) => ({ name, make: (library: MaterialLibrary) => cube(library.get(name)), turn: spin })),
  { name: 'Stained glass, pointed window', make: (library) => fitted(pointedWindow(library)), turn: swing },
  { name: 'Stained glass, traceried window', make: (library) => fitted(traceriedWindow(library)), turn: swing },
  { name: 'Stained glass, rose window', make: (library) => fitted(roseWindow(library)), turn: swing },
];

export interface SwatchGrid {
  /** Remakes every swatch, a few milliseconds' work at a time. `pause` waits between them, and says whether to go on. */
  show(library: MaterialLibrary, pause: () => Promise<boolean>): Promise<void>;
  draw(seconds: number): void;
}

export function createSwatchGrid(container: HTMLElement, stage: Stage): SwatchGrid {
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff0da, 3.4);
  key.position.set(-2.5, 3, 3);
  const rim = new THREE.DirectionalLight(0xa9a6ff, 1.6);
  rim.position.set(3, 1, -1);
  scene.add(key, rim, new THREE.HemisphereLight(0xe6e4ff, 0x5a5048, 1.3));
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  camera.position.set(0, 1.25, 3.5);
  camera.lookAt(0, 0, 0);

  const visible = new Set<Element>();
  const watcher = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) visible[isIntersecting ? 'add' : 'delete'](target);
  });
  const entries = SWATCHES.map((swatch) => {
    const canvas = document.createElement('canvas');
    const caption = document.createElement('figcaption');
    caption.textContent = swatch.name;
    const figure = document.createElement('figure');
    figure.append(canvas, caption);
    container.append(figure);
    watcher.observe(canvas);
    return { swatch, canvas, object: undefined as THREE.Object3D | undefined };
  });

  return {
    async show(library, pause) {
      for (const entry of entries) {
        if (!(await pause())) return;
        if (entry.object) disposeProp(entry.object);
        entry.object = entry.swatch.make(library);
      }
    },
    draw(seconds) {
      for (const { swatch, canvas, object } of entries) {
        if (!object || !visible.has(canvas)) continue;
        stage.fit(canvas);
        object.rotation.y = swatch.turn(seconds);
        scene.add(object);
        stage.draw(scene, camera, canvas);
        scene.remove(object);
      }
    },
  };
}
