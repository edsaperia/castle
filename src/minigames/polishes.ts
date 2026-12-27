// Polished metal, leather and stones as Three.js materials, for what a minigame shows close to (`materials/polishedMetal.ts`).
import * as THREE from 'three';
import { brushedLines, polishedBall, POLISHES, type PolishName } from '../materials/polishedMetal';

/** Gives each by its name and a colour laid over it. `keep` is told of all that is to be disposed of. */
export function createPolishes(seed: number, keep: <T extends { dispose(): void }>(one: T) => T): (name: PolishName, colour?: number) => THREE.MeshMatcapMaterial {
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
  const lines = picture(brushedLines(seed), false);
  lines.repeat.set(0.4, 0.9);
  const balls = new Map<PolishName, THREE.Texture>();
  return (name, colour = 0xffffff) => {
    if (!balls.has(name)) balls.set(name, picture(polishedBall(POLISHES[name]), true));
    return keep(new THREE.MeshMatcapMaterial({ matcap: balls.get(name)!, map: lines, color: colour, fog: false }));
  };
}
