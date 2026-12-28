// The lid taken off a room, as off a doll's house, so that a floor in it can be seen whole from high above (Dog's push,
// docs/PUSH.md). Every material of the castle is given, once, a test that leaves out what the lid takes; while no lid is
// off, it leaves out nothing.
//
// Three things are left out, all only higher than a knee over the floor:
// - whatever stands between the eye and the board: what the line from the eye through it would go on to meet the floor
//   within the board (a pillar, a chandelier, the vault);
// - the front of the room, from its near wall to the board, as a doll's house's front comes away;
// - whatever is higher than the room's walls are kept, in its plan or nearer the eye: the vault, floors and roofs above.
// And, where it is asked for, whatever is further beyond the room's plan than so much, floors and all.
// So the far walls, what stands against them and the lamps' light stay, and it is still that room.
import * as THREE from 'three';

/** A lid off, in the drawing's coordinates. The rectangles are measured along `right` and `away` from `origin`. */
export interface Lid {
  readonly origin: { x: number; y: number; z: number };
  /** Level unit ways. */
  readonly right: { x: number; z: number };
  readonly away: { x: number; z: number };
  /** What is seen through: the board, with a little round it. */
  readonly board: { left: number; right: number; near: number; far: number };
  /** The room's own plan, with its walls. */
  readonly room: { left: number; right: number; near: number; far: number };
  /** Over the floor: nothing lower than `knee` goes, and in the room's plan everything higher than `walls`. */
  readonly knee: number;
  readonly walls: number;
  /** The front of the room goes from this high, if not from `knee`: lower, where what stands in the room is to be seen whole. */
  readonly front?: number;
  /** Nothing is seen of the castle further than this beyond the room's plan, if it is given: so that the rooms round about are not looked at. */
  readonly beyond?: number;
}

const uniforms = {
  lidOrigin: { value: new THREE.Vector4(0, 0, 0, 0) },
  lidAxes: { value: new THREE.Vector4(1, 0, 0, -1) },
  lidBoard: { value: new THREE.Vector4() },
  lidRoom: { value: new THREE.Vector4() },
  lidHeights: { value: new THREE.Vector4() },
};

/** Takes a lid off, or puts it back with `undefined`. */
export function setLid(lid: Lid | undefined): void {
  uniforms.lidOrigin.value.w = lid ? 1 : 0;
  if (!lid) return;
  const { origin, right, away, board, room } = lid;
  uniforms.lidOrigin.value.set(origin.x, origin.z, origin.y, 1);
  uniforms.lidAxes.value.set(right.x, right.z, away.x, away.z);
  uniforms.lidBoard.value.set(board.left, board.right, board.near, board.far);
  uniforms.lidRoom.value.set(room.left, room.right, room.near, room.far);
  uniforms.lidHeights.value.set(lid.knee, lid.walls, lid.front ?? lid.knee, lid.beyond ?? 1e4);
}

/** Whether a lid is off. */
export const isLidOff = (): boolean => uniforms.lidOrigin.value.w > 0;

const PARS = `
  uniform vec4 lidOrigin, lidAxes, lidBoard, lidRoom;
  uniform vec4 lidHeights;
  varying vec3 vLidPlace;
  bool lidTakes(vec3 place) {
    if (lidOrigin.w <= 0.0) return false;
    float above = place.y - lidOrigin.z;
    vec2 from = place.xz - lidOrigin.xy;
    vec2 on = vec2(dot(from, lidAxes.xy), dot(from, lidAxes.zw));
    if (max(max(lidRoom.x - on.x, on.x - lidRoom.y), max(lidRoom.z - on.y, on.y - lidRoom.w)) > lidHeights.w) return true;
    if (above < min(lidHeights.x, lidHeights.z)) return false;
    bool across = on.x > lidRoom.x && on.x < lidRoom.y;
    // Over the walls, in the room's plan or nearer the eye than it.
    if (above > lidHeights.y && across && on.y < lidRoom.w) return true;
    // The front of the room, from its near wall to the board.
    if (across && on.y > lidRoom.z && on.y < lidBoard.z) return above > lidHeights.z;
    if (above < lidHeights.x) return false;
    if (place.y >= cameraPosition.y) return false;
    vec2 meets = cameraPosition.xz + (place.xz - cameraPosition.xz) * (cameraPosition.y - lidOrigin.z) / (cameraPosition.y - place.y) - lidOrigin.xy;
    vec2 at = vec2(dot(meets, lidAxes.xy), dot(meets, lidAxes.zw));
    return at.x > lidBoard.x && at.x < lidBoard.y && at.y > lidBoard.z && at.y < lidBoard.w;
  }`;
/** Where a vertex is in the drawing, from where it is to the eye: the view's turn undone. */
const placeOf = (seen: string) => `vLidPlace = transpose(mat3(viewMatrix)) * (${seen}.xyz - viewMatrix[3].xyz);`;
const TEST = 'if (lidTakes(vLidPlace)) discard;';
/** Where a shader of its own puts a corner on the picture, from where it is to the eye, whatever it calls that. */
const OWN_PROJECTION = /(\n\s*)(gl_Position\s*=\s*projectionMatrix\s*\*\s*(\w+)\s*;)/;
const OWN_MAIN = /void\s+main\s*\(\s*\)\s*\{/;

const covered = new WeakSet<THREE.Material>();

/** Gives a material the lid's test, once; one whose shader it cannot find its way into is left as it is. */
function cover(material: THREE.Material): void {
  if (covered.has(material) || (material as THREE.RawShaderMaterial).isRawShaderMaterial) return;
  covered.add(material);
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    const isOwn = !shader.vertexShader.includes('#include <project_vertex>');
    if (isOwn ? !OWN_PROJECTION.test(shader.vertexShader) || !OWN_MAIN.test(shader.fragmentShader) : !shader.fragmentShader.includes('#include <clipping_planes_fragment>')) return;
    Object.assign(shader.uniforms, uniforms);
    if (isOwn) {
      shader.vertexShader = `varying vec3 vLidPlace;\n${shader.vertexShader.replace(OWN_PROJECTION, (_, gap: string, line: string, seen: string) => `${gap}${placeOf(seen)}${gap}${line}`)}`;
      shader.fragmentShader = `${PARS}\n${shader.fragmentShader.replace(OWN_MAIN, (main) => `${main}\n${TEST}`)}`;
    } else {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLidPlace;')
        .replace('#include <project_vertex>', `#include <project_vertex>\n${placeOf('mvPosition')}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${PARS}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${TEST}`);
    }
  };
  material.customProgramCacheKey = () => `${key} lid`;
}

/** Gives everything drawn under `object` the lid's test, but what is under `except`. */
export function coverWithLid(object: THREE.Object3D, except?: THREE.Object3D): void {
  const walk = (one: THREE.Object3D) => {
    if (one === except) return;
    const { material } = one as THREE.Mesh;
    if (material) for (const each of Array.isArray(material) ? material : [material]) cover(each);
    for (const child of one.children) walk(child);
  };
  walk(object);
}
