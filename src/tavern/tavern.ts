// The tavern, whole: the room, the crew, the plan and the air, a camera that breathes, and the finish over it. A page gives it
// a canvas and tells it what to show (docs/TAVERN.md).
import * as THREE from 'three';
import type { Blueprint } from '../castle/blueprint';
import type { Sitter } from './crewAtTable';
import { createTavernCrew } from './crew';
import { createFinish } from './finish';
import { flicker, type Strengths } from './lights';
import { CAMERA, LOOK_AT, PLAN, TABLE, type Place } from './places';
import { createPlanSheet } from './planSheet';
import { openRoom } from './room';
import { createAir } from './smoke';

/** What the camera is on. */
export type View = 'all' | 'plan' | 'over the plan' | Sitter;

export interface Tavern {
  /** Shows a castle's blueprint, drawn afresh, or a blank sheet. */
  showPlan(blueprint: Blueprint | undefined, isAtOnce?: boolean): void;
  /** Moves the camera, slowly, to somebody or something. */
  look(at: View): void;
  /** They turn to whoever speaks. */
  speak(who: Sitter | undefined): void;
  /** Blows the candle out, or lights it. */
  light(isLit: boolean): void;
  /** Lets time pass without drawing. */
  pass(seconds: number): void;
  /** Lets time pass, and draws. */
  draw(seconds: number): void;
  /** What a picture takes: triangles and draws. */
  readonly effort: { triangles: number; draws: number };
  readonly time: number;
  /** The crew, posed, as triangles in metres, for the scripts that make the pictures. */
  posed(): number[];
  dispose(): void;
}

/** How much of the scene is always seen, in metres at the table: across and up. */
const [ACROSS, UP] = [3.25, 2.12];
/** The slow move in as the scene opens: from how much further off, and how many seconds. */
const OPENING = { from: 1.09, seconds: 14 };

export async function createTavern(canvas: HTMLCanvasElement, seed = 1): Promise<Tavern> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  const sheet = createPlanSheet();
  const room = await openRoom(sheet.texture);
  const [crew, air, finish] = [createTavernCrew(room, seed), createAir(seed), createFinish()];
  const scene = new THREE.Scene();
  scene.add(room.object, crew.object, air.object);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  let [time, lit, size] = [0, 1, ''];
  let isLit = true;
  let view: View = 'all';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const [eye, target] = [new THREE.Vector3(...CAMERA), new THREE.Vector3(...LOOK_AT)];
  /** How large a part of the scene is seen, beside the whole of it. */
  let close = still.matches ? 1 : OPENING.from;

  /** Where a view is seen from, what it looks at, and how much of the scene it takes in. */
  function placed(at: View): { eye: THREE.Vector3; target: THREE.Vector3; close: number } {
    const [home, middle] = [new THREE.Vector3(...CAMERA), new THREE.Vector3(...LOOK_AT)];
    if (at === 'all') return { eye: home, target: middle, close: 1 };
    // Straight down on it, till it fills the picture: the way out of the tavern. Nothing stands or hangs over it.
    if (at === 'over the plan') return { eye: new THREE.Vector3(PLAN.at[0], TABLE.top + 1.1, PLAN.at[1] + 0.25), target: new THREE.Vector3(PLAN.at[0], TABLE.top, PLAN.at[1]), close: 0.62 };
    const on = at === 'plan' ? new THREE.Vector3(PLAN.at[0], TABLE.top + 0.1, PLAN.at[1]) : crew.headOf(at).add(new THREE.Vector3(0, -0.12, 0));
    // Nearer, but never far from where the pictures were made, or they would tear.
    return { eye: home.lerp(on, 0.13), target: on, close: at === 'plan' ? 0.55 : 0.5 };
  }

  let strengths: Strengths = flicker(0);
  function pass(seconds: number) {
    time += seconds;
    // A candle blown out goes at once; one that is lit takes.
    lit += ((isLit ? 1 : 0) - lit) * (1 - Math.exp(-seconds * (isLit ? 2.5 : 14)));
    const burning = flicker(time);
    strengths = { ...burning, candle: burning.candle * lit };

    const goal = placed(view);
    const share = 1 - Math.exp(-seconds * (view === 'all' ? 1.1 : 1.3));
    eye.lerp(goal.eye, share);
    target.lerp(goal.target, share);
    close += (goal.close - close) * (1 - Math.exp(-seconds * (time < OPENING.seconds && view === 'all' ? 3 / OPENING.seconds : 1.3)));
    // It breathes, as somebody does who holds still, unless the device asks for less motion.
    const much = still.matches ? 0 : 1;
    const sway: Place = [much * (0.035 * Math.sin(time * 0.23) + 0.012 * Math.sin(time * 0.61)), much * 0.02 * Math.sin(time * 0.31 + 1), much * 0.03 * Math.sin(time * 0.17)];
    camera.position.set(eye.x + sway[0], eye.y + sway[1], eye.z + sway[2]);
    camera.lookAt(target.x + sway[0] * 0.3, target.y + sway[1] * 0.3, target.z);
    sheet.advance(seconds);
    room.light(strengths);
    crew.advance(time, seconds, strengths, camera.position);
    air.advance(time, strengths, camera.position);
  }

  const effort = { triangles: 0, draws: 0 };
  return {
    effort,
    get time() { return time; },
    showPlan: (blueprint, isAtOnce) => sheet.draw(blueprint, isAtOnce),
    look(at) { view = at; },
    speak: (who) => crew.speak(who, time),
    light(on) { isLit = on; },
    pass,
    draw(seconds) {
      pass(seconds);
      const wanted = [canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 1.75)] as const;
      if (size !== wanted.join()) {
        size = wanted.join();
        renderer.setPixelRatio(wanted[2]);
        renderer.setSize(wanted[0], wanted[1], false);
        finish.setSize(canvas.width, canvas.height);
      }
      camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const far = new THREE.Vector3(...CAMERA).distanceTo(new THREE.Vector3(...LOOK_AT));
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((Math.max(UP, ACROSS / camera.aspect) / 2 / far) * close));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      renderer.info.reset();
      crew.castShadows(renderer);
      renderer.setClearColor(0x000000, 1);
      renderer.setRenderTarget(finish.target);
      renderer.render(scene, camera);
      finish.draw(renderer, 1.2);
      [effort.triangles, effort.draws] = [renderer.info.render.triangles, renderer.info.render.calls];
    },
    posed: () => crew.posed(),
    dispose() {
      for (const one of [room, crew, air, finish, sheet]) one.dispose();
      renderer.dispose();
    },
  };
}
