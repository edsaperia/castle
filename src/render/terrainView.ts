import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSky as createGameSky } from '../sky/sky';
import type { SiteKind } from '../recipe/recipe';
import { heightAt, positionOf, type Heightfield } from '../terrain/heightfield';
import type { Terrain } from '../terrain/terrain';
import { chooseViewpoint } from '../terrain/viewpoint';
import { distantHillsGeometry, distantSeaGeometry } from './distantHillsView';
import { groundCover, waterColour } from './terrainColours';

export const HORIZON = new THREE.Color(0xd5dfe6);
const ZENITH = new THREE.Color(0x6f9fcb);
const SUN = new THREE.Vector3(-0.62, 0.55, 0.42).normalize();
export const EARTH = 0x7a6a55;
const STONE = 0xb3aea4;
/** The first view: this far from the castle site, and this far above it. A crag is seen from lower, against the sky. */
const FIRST_VIEW: Record<SiteKind, { distance: number; above: number }> = {
  valley: { distance: 135, above: 44 },
  crag: { distance: 150, above: 16 },
  coast: { distance: 145, above: 36 },
  river: { distance: 120, above: 44 },
  gorge: { distance: 115, above: 48 },
};
/** The camera never comes closer than this to the ground under it. */
const CLEARANCE = 4;

export interface TerrainView {
  /** Draws a terrain. With `moveCamera`, the camera goes to a first view of it; otherwise it stays. */
  show(terrain: Terrain, moveCamera: boolean): void;
  showTrees(visible: boolean): void;
}

/** Plan y runs away from the viewer (three's -z), as on the grid page. */
const place = (x: number, y: number, height: number) => new THREE.Vector3(x, height, -y);

/**
 * Two triangles for each square of points that `wanted` accepts, split along the diagonal that is nearer to level:
 * the other one would give every steep bank a saw's teeth.
 */
function squares(size: number, heights: ArrayLike<number>, wanted: (i: number) => boolean): Uint32Array {
  const index: number[] = [];
  for (let row = 0; row < size - 1; row++) {
    for (let column = 0; column < size - 1; column++) {
      const i = row * size + column;
      if (!wanted(i)) continue;
      const [a, b, c, d] = [i, i + 1, i + size + 1, i + size];
      if (Math.abs(heights[a] - heights[c]) <= Math.abs(heights[b] - heights[d])) index.push(a, b, c, a, c, d);
      else index.push(a, b, d, b, c, d);
    }
  }
  return Uint32Array.from(index);
}

function sheet(field: Heightfield, heights: ArrayLike<number>, index: ArrayLike<number>): THREE.BufferGeometry {
  const { size, spacing } = field;
  const positions = new Float32Array(size * size * 3);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const i = row * size + column;
      positions[i * 3] = positionOf(field, column);
      positions[i * 3 + 1] = heights[i];
      positions[i * 3 + 2] = -positionOf(field, row);
    }
  }
  const normals = new Float32Array(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    const column = i % size;
    const dx = heights[column < size - 1 ? i + 1 : i] - heights[column > 0 ? i - 1 : i];
    const dy = heights[i + size < size * size ? i + size : i] - heights[i >= size ? i - size : i];
    const length = Math.hypot(dx, dy, 2 * spacing);
    normals.set([-dx / length, (2 * spacing) / length, dy / length], i * 3);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    .setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1));
}

export function groundGeometry(terrain: Terrain): THREE.BufferGeometry {
  const { field } = terrain;
  const { colours, grasses } = groundCover(terrain);
  return sheet(field, field.heights, squares(field.size, field.heights, () => true))
    .setAttribute('color', new THREE.BufferAttribute(colours, 3))
    .setAttribute('grasses', new THREE.BufferAttribute(grasses, 3, true));
}

/** The cut sides of the map, down to a flat bottom, so that it reads as a block of land from outside. */
export function sidesGeometry(field: Heightfield): THREE.BufferGeometry {
  const { size, heights } = field;
  const bottom = heights.reduce((a, b) => Math.min(a, b)) - 12;
  const rim: [number, number][] = [];
  for (let k = 0; k < size - 1; k++) rim.push([k, 0]);
  for (let k = 0; k < size - 1; k++) rim.push([size - 1, k]);
  for (let k = size - 1; k > 0; k--) rim.push([k, size - 1]);
  for (let k = size - 1; k > 0; k--) rim.push([0, k]);
  const positions: number[] = [];
  rim.forEach(([column, row], k) => {
    const [nextColumn, nextRow] = rim[(k + 1) % rim.length];
    const [x1, z1, h1] = [positionOf(field, column), -positionOf(field, row), heights[row * size + column]];
    const [x2, z2, h2] = [positionOf(field, nextColumn), -positionOf(field, nextRow), heights[nextRow * size + nextColumn]];
    positions.push(x1, bottom, z1, x2, bottom, z2, x2, h2, z2, x1, bottom, z1, x2, h2, z2, x1, h1, z1);
  });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Open sea is drawn in blocks this many squares across, where all of it is deeper than this. */
const SEA_BLOCK = 8;
const OPEN_SEA_DEPTH = 5;

/**
 * One sheet of water over every square that has any: lakes and sea flat, rivers following their beds. Deep water is
 * less clear. Open sea is flat and of nearly one colour, so a few large triangles do for a whole block of it.
 */
export function waterGeometry({ field, lakes, lakeOf, riverDepth, murk }: Terrain): THREE.BufferGeometry {
  const { size, heights } = field;
  const surface = new Float32Array(heights.length);
  const colours = new Float32Array(heights.length * 4);
  const isWet = (i: number) => lakeOf[i] >= 0 || riverDepth[i] > 0;
  for (let i = 0; i < heights.length; i++) {
    let depth = 0;
    if (lakeOf[i] >= 0) {
      surface[i] = lakes[lakeOf[i]].level;
      depth = surface[i] - heights[i];
    } else if (riverDepth[i] > 0) {
      surface[i] = heights[i] + riverDepth[i];
      depth = riverDepth[i];
    } else {
      // Dry ground beside water: the sheet runs on level into it, so the shore falls where the ground comes through.
      let [lake, sum, count] = [-1, 0, 0];
      const column = i % size;
      const row = (i - column) / size;
      for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
        for (let c = Math.max(0, column - 1); c <= Math.min(size - 1, column + 1); c++) {
          const beside = r * size + c;
          if (lakeOf[beside] >= 0) lake = lakeOf[beside];
          if (riverDepth[beside] === 0) continue;
          sum += heights[beside] + riverDepth[beside];
          count++;
        }
      }
      // A river on a slope can stand higher than the ground on its lower side: there it dips under.
      if (lake >= 0) surface[i] = lakes[lake].level;
      else if (count > 0) surface[i] = Math.min(sum / count, heights[i] - 0.05);
    }
    waterColour(depth + (murk?.[i] ?? 0), colours, i);
  }
  const isOpenSea = (i: number) => lakeOf[i] >= 0 && lakes[lakeOf[i]].isSea === true && lakes[lakeOf[i]].level - heights[i] > OPEN_SEA_DEPTH;
  const inBlock = new Uint8Array(heights.length);
  const corners: number[] = [];
  for (let row = 0; row + SEA_BLOCK < size; row += SEA_BLOCK) {
    for (let column = 0; column + SEA_BLOCK < size; column += SEA_BLOCK) {
      let open = true;
      for (let r = row; open && r <= row + SEA_BLOCK; r++) {
        for (let c = column; open && c <= column + SEA_BLOCK; c++) open = isOpenSea(r * size + c);
      }
      if (!open) continue;
      for (let r = row; r < row + SEA_BLOCK; r++) inBlock.fill(1, r * size + column, r * size + column + SEA_BLOCK);
      corners.push(row * size + column);
    }
  }
  // Each block is a fan round its middle. A side along another block is one edge; any other side has every point of
  // the finer squares beside it, or the sea bed would glint through hairline gaps there.
  const blocks: number[] = [];
  for (const corner of corners) {
    const middle = corner + (SEA_BLOCK / 2) * (size + 1);
    const [column, row] = [corner % size, Math.floor(corner / size)];
    const sides = [
      [corner, 1, row > 0 && inBlock[corner - size]],
      [corner + SEA_BLOCK, size, inBlock[corner + SEA_BLOCK]],
      [corner + SEA_BLOCK * (size + 1), -1, inBlock[corner + SEA_BLOCK * size]],
      [corner + SEA_BLOCK * size, -size, column > 0 && inBlock[corner - 1]],
    ] as const;
    for (const [from, step, besideBlock] of sides) {
      const stride = besideBlock ? SEA_BLOCK : 1;
      for (let k = 0; k < SEA_BLOCK; k += stride) blocks.push(middle, from + k * step, from + (k + stride) * step);
    }
  }
  const wetSquares = squares(size, heights, (i) => !inBlock[i] && (isWet(i) || isWet(i + 1) || isWet(i + size) || isWet(i + size + 1)));
  // The light falls on it as on level water everywhere, or its hidden edges would glint where they rise with the bank.
  const level = new Float32Array(heights.length * 3).map((_, k) => (k % 3 === 1 ? 1 : 0));
  return sheet(field, surface, [...wetSquares, ...blocks])
    .setAttribute('normal', new THREE.BufferAttribute(level, 3))
    .setAttribute('color', new THREE.BufferAttribute(colours, 4));
}

/** A cone on a stick, 1 high, with its foot at the origin. */
export function treeGeometry(): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(0.3, 0.86, 6, 1, true).translate(0, 0.57, 0).toNonIndexed();
  const stick = new THREE.CylinderGeometry(0.04, 0.05, 0.3, 4, 1, true).translate(0, 0.05, 0).toNonIndexed();
  const count = cone.attributes.position.count + stick.attributes.position.count;
  const joined = (name: 'position' | 'normal') => new THREE.Float32BufferAttribute(
    [...cone.attributes[name].array, ...stick.attributes[name].array], 3,
  );
  const colours = Array.from({ length: count }, (_, i) =>
    (i < cone.attributes.position.count ? [1, 1, 1] : [0.9, 0.55, 0.4])).flat();
  return new THREE.BufferGeometry()
    .setAttribute('position', joined('position'))
    .setAttribute('normal', joined('normal'))
    .setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
}

/** A ring on the ground round the castle site, and a few grey blocks where the castle will be. */
function siteMarker({ field, site }: Terrain): THREE.Group {
  const group = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: STONE });
  // Beside a channel they stand square to it.
  const turn = site.channel?.angle ?? 0;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const block = (across: number, along: number, width: number, depth: number, height: number) => {
    const [dx, dy] = [across * cos - along * sin, across * sin + along * cos];
    const ground = heightAt(field, site.x + dx, site.y + dy) - 1;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height + 1, depth), stone);
    mesh.position.copy(place(site.x + dx, site.y + dy, ground + (height + 1) / 2));
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) block(side * 13, end * 13, 5, 5, 10);
    // No wall stands in the water.
    if (!site.channel) block(side * 13, 0, 2, 22, 5);
    block(0, side * 13, 22, 2, 5);
  }
  if (site.channel) block(0, 13, 9, 9, 17);
  else block(0, 1, 9, 9, 17);

  const ring = new THREE.RingGeometry(site.radius - 0.5, site.radius, 96, 1);
  const points = ring.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const [x, y] = [site.x + points.getX(i), site.y + points.getY(i)];
    points.setXYZ(i, x, heightAt(field, x, y) + 0.25, -y);
  }
  group.add(new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xf3ead2 })));
  return group;
}

/**
 * Colours by point, with finer noise worked out for each pixel: grain in the colour, and roughness on steep ground. That
 * noise is slow, so it is left out where it would not show. `GROUND_BARE` can be defined as the share of the ground that
 * nothing covers.
 */
export function createGroundMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nvarying vec3 vUpright;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;\nvUpright = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        #ifndef GROUND_BARE
          #define GROUND_BARE 1.0
        #endif
        varying vec3 vPlace;
        varying vec3 vUpright;
        float scatter(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.zyx + 31.32);
          return fract((p.x + p.y) * p.z);
        }
        float grain(vec3 p) {
          vec3 c = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          vec2 o = vec2(0, 1);
          vec4 low = vec4(scatter(c), scatter(c + o.yxx), scatter(c + o.xxy), scatter(c + o.yxy));
          vec4 high = vec4(scatter(c + o.xyx), scatter(c + o.yyx), scatter(c + o.xyy), scatter(c + o.yyy));
          vec4 level = mix(low, high, f.y);
          vec2 line = mix(level.xz, level.yw, f.x);
          return mix(line.x, line.y, f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Drawn out upwards, as rock is by the water that runs down it.
        const vec3 rockGrain = vec3(0.6, 0.25, 0.6);
        // From far off, a pixel covers many grains: leave them out there, or they glitter.
        vec3 across = fwidth(vPlace);
        float grainClear = GROUND_BARE * (1.0 - smoothstep(0.4, 1.4, max(across.x, max(across.y, across.z))));
        bool isGrainy = grainClear > 0.02;
        float grainHere = 0.5, fineGrain = 0.5;
        if (isGrainy) {
          grainHere = grain(vPlace * rockGrain);
          fineGrain = grain(vPlace * 2.3);
        }
        diffuseColor.rgb *= 1.0 + ((grainHere - 0.5) * 0.3 + (fineGrain - 0.5) * 0.2) * grainClear
          + (grain(vPlace * 0.13) - 0.5) * 0.22;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (isGrainy) {
          float steepness = smoothstep(0.12, 0.45, 1.0 - normalize(vUpright).y);
          vec3 bump = vec3(grain(vPlace * rockGrain + vec3(0.3, 0, 0)), grain(vPlace * rockGrain + vec3(0, 0.3, 0)), grain(vPlace * rockGrain + vec3(0, 0, 0.3))) - grainHere;
          normal = normalize(normal - (viewMatrix * vec4(bump, 0)).xyz * (0.2 + 0.9 * steepness) * grainClear);
        }`);
  };
  return material;
}

/** A dome of sky, pale at the horizon. Below the horizon it stays pale, so the land's far edge fades into it. */
export function createSky(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { horizon: { value: HORIZON }, zenith: { value: ZENITH } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 way; uniform vec3 horizon; uniform vec3 zenith;
      void main() {
        gl_FragColor = vec4(mix(horizon, zenith, pow(clamp(normalize(way).y, 0.0, 1.0), 0.6)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), material);
}

/** `coveredBelow` says how many pixels at the bottom of the canvas are under the controls. */
export function createTerrainView(canvas: HTMLCanvasElement, coveredBelow: () => number): TerrainView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  // Nothing moves but the camera, so the shadows are drawn once for each terrain, not for each picture.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const sky = createSky();
  scene.add(sky);
  // As far as one sees on a clear day in the game's sky, in the colour of this page's own horizon.
  const { near, far } = createGameSky({ hour: 15, season: 'spring', weather: 'clear' }).fog;
  scene.fog = new THREE.Fog(HORIZON, near, far);
  scene.add(new THREE.HemisphereLight(0xdbe9f7, 0x8c8063, 1.7));
  const sun = new THREE.DirectionalLight(0xffecd0, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.8;
  scene.add(sun);

  // Only the water mirrors anything, and all it mirrors is the sky.
  const mirrored = new THREE.Scene();
  mirrored.add(createSky());
  const skyMirror = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0, 1, 2000).texture;

  const groundMaterial = createGroundMaterial();
  const waterMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, roughness: 0.3, metalness: 0, envMap: skyMirror, envMapIntensity: 1,
  });
  // The sun's own mirror image would be a glaring white disc on such smooth water: keep a hint of it.
  waterMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.08;',
    );
  };
  const treeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const treeShape = treeGeometry();

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 3000);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 25;
  controls.maxDistance = 260;

  let field: Heightfield | undefined;
  let trees: THREE.InstancedMesh | undefined;
  let treesVisible = true;
  let drawn: THREE.Object3D[] = [];

  function render() {
    if (!field) return;
    const { position } = camera;
    const edge = -positionOf(field, 0);
    // The hills beyond the map are only to be looked at: the camera stays over the map.
    position.x = THREE.MathUtils.clamp(position.x, -edge, edge);
    position.z = THREE.MathUtils.clamp(position.z, -edge, edge);
    position.y = Math.max(position.y, heightAt(field, position.x, -position.z) + CLEARANCE);
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    // The camera is centred on the part above the controls, and the picture carries on beneath them.
    const clearHeight = Math.max(clientHeight - coveredBelow(), clientHeight / 2);
    camera.aspect = clientWidth / clearHeight;
    camera.setViewOffset(clientWidth, clearHeight, 0, 0, clientWidth, clientHeight);
    render();
  }

  function createTrees({ trees: planted }: Terrain): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(treeShape, treeMaterial, planted.length);
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    planted.forEach((tree, i) => {
      // Any fixed scramble of the number does for the turn and the tint: they are looks, not data.
      const vary = (i * 0.618034) % 1;
      matrix.makeRotationY(vary * Math.PI).scale(new THREE.Vector3().setScalar(tree.height));
      matrix.setPosition(tree.x, tree.ground - 0.15, -tree.y);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setHSL(0.27 + vary * 0.07, 0.34, 0.2 + ((i * 0.7548) % 1) * 0.08));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = treesVisible;
    return mesh;
  }

  controls.addEventListener('change', render);
  new ResizeObserver(resize).observe(canvas);

  return {
    show(terrain, moveCamera) {
      for (const object of drawn) {
        scene.remove(object);
        object.traverse((part) => {
          if (part instanceof THREE.InstancedMesh) part.dispose();
          else if (part instanceof THREE.Mesh) part.geometry.dispose();
        });
      }
      field = terrain.field;
      const { site } = terrain;
      const ground = new THREE.Mesh(groundGeometry(terrain), groundMaterial);
      ground.castShadow = ground.receiveShadow = true;
      const water = new THREE.Mesh(waterGeometry(terrain), waterMaterial);
      water.receiveShadow = true;
      trees = createTrees(terrain);
      const distantHills = new THREE.Mesh(distantHillsGeometry(terrain), groundMaterial);
      const distantSea = new THREE.Mesh(distantSeaGeometry(terrain), waterMaterial);
      drawn = [ground, distantHills, water, distantSea, trees, siteMarker(terrain)];
      scene.add(...drawn);

      const reach = -positionOf(field, 0) * Math.SQRT2;
      sun.position.copy(SUN).multiplyScalar(500);
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach * 0.8, bottom: -reach * 0.8, near: 100, far: 900 });
      sun.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;

      controls.target.copy(place(site.x, site.y, site.height + 6));
      if (moveCamera) {
        const { distance, above } = FIRST_VIEW[terrain.siteKind];
        const from = chooseViewpoint(terrain, distance, above, { x: SUN.x, y: -SUN.z });
        camera.position.copy(place(from.x, from.y, from.height));
      }
      controls.update();
      resize();
    },
    showTrees(visible) {
      treesVisible = visible;
      if (trees) trees.visible = visible;
      renderer.shadowMap.needsUpdate = true;
      render();
    },
  };
}
