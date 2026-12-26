import * as THREE from 'three';

/** Draws any number of scenes with one renderer, copying each picture to a canvas of its own. */
export interface Stage {
  readonly renderer: THREE.WebGLRenderer;
  /** Fits the canvas's pixels to its size on the page, and returns its shape: width over height. */
  fit(canvas: HTMLCanvasElement): number;
  draw(scene: THREE.Scene, camera: THREE.Camera, canvas: HTMLCanvasElement): void;
}

export function createStage(): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  // Nothing that casts a shadow moves, so shadows are drawn only when asked for.
  renderer.shadowMap.autoUpdate = false;
  const size = new THREE.Vector2();
  return {
    renderer,
    fit(canvas) {
      const scale = Math.min(window.devicePixelRatio, 2);
      const [width, height] = [Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      renderer.getSize(size);
      if (size.x < width || size.y < height) renderer.setSize(Math.max(size.x, width), Math.max(size.y, height), false);
      return width / Math.max(height, 1);
    },
    draw(scene, camera, canvas) {
      const { width, height } = canvas;
      if (!width || !height) return;
      renderer.setViewport(0, 0, width, height);
      renderer.setScissor(0, 0, width, height);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      const context = canvas.getContext('2d')!;
      context.clearRect(0, 0, width, height);
      context.drawImage(renderer.domElement, 0, renderer.domElement.height - height, width, height, 0, 0, width, height);
    },
  };
}
