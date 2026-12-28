// The tavern, whole: the room, the crew, the plan and the air, a camera that breathes, and the finish over it. A page gives it
// a canvas and tells it what to show (docs/TAVERN.md).
import { createSmuggled, disposeSmuggled } from './smuggled';
import * as THREE from 'three';
import type { Blueprint } from '../castle/blueprint';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { ThingKind } from '../play/carry';
import { SITTERS, type Sitter } from './crewAtTable';
import { createTavernCrew, readyCrew } from './crew';
import { createFinish } from './finish';
import { flicker, type Strengths } from './lights';
import { BACK_WALL, CAMERA, CANDLE, LOOK_AT, PLAN, TABLE, WINDOW, type Place } from './places';
import { createPlanSheet } from './planSheet';
import { openRoom } from './room';
import { createSkyline } from './skyline';
import { createAir } from './smoke';
import { ANY_TABLE, type Table } from './tables';
import { TAVERNS } from './taverns';

/** What the camera is on. */
export type View = 'all' | 'plan' | 'over the plan' | Sitter;
/** Things on the table and round it that the page puts words beside. */
export type Thing = 'window' | 'plan' | 'dice' | 'candle';

/** The way down to the plan, straight over it: how high the eye ends up, the metres of the table then in sight from the picture's foot to its top, and the seconds it takes. */
export const DIVE = { over: 1.1, tall: 0.6, seconds: 2.6 } as const;
const THINGS: Readonly<Record<Thing, Place>> = { window: [WINDOW.x, WINDOW.y, BACK_WALL], plan: [PLAN.at[0], TABLE.top, PLAN.at[1]], dice: [0.52, TABLE.top, 0.35], candle: CANDLE };

export interface Tavern {
  /** Shows a castle's blueprint, drawn afresh, or a blank sheet. */
  showPlan(blueprint: Blueprint | undefined, isAtOnce?: boolean): void;
  /** Has a castle stand on the hill in the window. */
  showInWindow(plan: FloorPlan): void;
  /** Moves the camera, slowly, to somebody or something. */
  look(at: View): void;
  /** Where something is on the picture, from its left and its top, as shares of it, when the camera is on everybody. */
  spot(thing: Thing): { x: number; y: number };
  /** One of them is spoken to: they look up, and the others turn to them. */
  address(who: Sitter | undefined): void;
  /** They are back: with so many things to put on the plan, or with nothing. Unless they are glad, as they are with anything at all or with a castle won, the candle burns low. The table stands to the left, for what is written on the right. */
  back(loot: readonly ThingKind[], isGlad?: boolean): void;
  /** They never left it: over the plan, which will not do, the candle lower than before. The table stands to the left, as when they are back. */
  stillThere(): void;
  /** Fox takes a new sheet, and lays it over the old one. */
  newSheet(): void;
  /** They sit down to plan, the table clear. */
  sitDown(): void;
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
/**
 * What stands at the room's ends is in the picture too, on any phone: it is this far across. An upright one in a browser, whose
 * bars take from its length, has a page 1.7 times as wide as high, and one held sideways 2.2. Then more is seen above and below, up to so much.
 */
const [ENDS, MOST_UP] = [4.6, 2.72];
/** How much of the scene is seen from the picture's foot to its top, by its shape: how many times as wide as high it is. */
export const seenUp = (aspect: number): number => Math.max(UP, ACROSS / aspect, Math.min(MOST_UP, ENDS / aspect));
/** How bright the candle is when they come back with nothing. */
const LOW = 0.5;
/** And how bright once it has burnt lower, over a plan that will not do. */
const LOWER = 0.72;
/** How far to the left the picture stands then, as a share of its width, where it is wider than it is tall. */
const ASIDE = 0.15;
/** From the camera to what it looks at, in metres. */
const FAR = new THREE.Vector3(...CAMERA).distanceTo(new THREE.Vector3(...LOOK_AT));
/** The slow move in as the scene opens: from how much further off, and how many seconds. */
const OPENING = { from: 1.09, seconds: 14 };

/** `table`: which tavern it is, and who is there. */
export async function createTavern(canvas: HTMLCanvasElement, seed = 1, { at: name, crew: present }: Pick<Table, 'at' | 'crew'> = ANY_TABLE): Promise<Tavern> {
  const own = TAVERNS[name];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  // A phone makes a castle beside this, and has little memory; under the brush nobody sees the difference.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  const sheet = createPlanSheet();
  const [room] = await Promise.all([openRoom(sheet.texture, name), readyCrew(present)]);
  const [crew, air, finish, skyline] = [createTavernCrew(room, seed, own.fire, present), createAir(seed, own.fire), createFinish(isPhone ? 2 : 4), createSkyline()];
  const scene = new THREE.Scene();
  scene.add(room.object, crew.object, air.object, skyline.object);
  // The long shot's pieces, standing about where a sharp player may see them (#276). With the crew, for the candle's shadows.
  const smuggled = createSmuggled(name, crew.lit);
  if (smuggled) crew.object.add(smuggled);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  let [time, lit, size] = [0, 1, ''];
  let isLit = true;
  let isLow = false;
  let burns = 1;
  let isAside = false;
  let view: View = 'all';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const [eye, target] = [new THREE.Vector3(...CAMERA), new THREE.Vector3(...LOOK_AT)];
  /** How large a part of the scene is seen, beside the whole of it. */
  let close = still.matches ? 1 : OPENING.from;

  /** Somebody who is not there is not looked for: the camera stays on the plan. */
  const seen = (at: View): View => (SITTERS.includes(at as Sitter) && !present.includes(at as Sitter) ? 'plan' : at);

  /** Where a view is seen from, what it looks at, and how much of the scene it takes in. */
  function placed(at: View): { eye: THREE.Vector3; target: THREE.Vector3; close: number } {
    const [home, middle] = [new THREE.Vector3(...CAMERA), new THREE.Vector3(...LOOK_AT)];
    if (at === 'all') return { eye: home, target: middle, close: 1 };
    // Nothing stands or hangs over it.
    if (at === 'over the plan') return { eye: new THREE.Vector3(PLAN.at[0], TABLE.top + DIVE.over, PLAN.at[1]), target: new THREE.Vector3(PLAN.at[0], TABLE.top, PLAN.at[1]), close: 1 };
    const on = at === 'plan' ? new THREE.Vector3(PLAN.at[0], TABLE.top + 0.2, PLAN.at[1]) : crew.headOf(at).add(new THREE.Vector3(0, -0.12, 0));
    // Nearer, but never far from where the pictures were made, or they would tear.
    return { eye: home.lerp(on, 0.13), target: on, close: at === 'plan' ? 0.78 : 0.5 };
  }

  /** The way down to the plan, since when and from where. */
  let dive: { began: number; eye: THREE.Vector3; target: THREE.Vector3 } | undefined;
  let down = 0;
  /** The way up on the sheet, for the plan to be upright on the picture at the end. */
  const turned = (PLAN.turn * Math.PI) / 180;
  const [upright, sheetUp] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(turned), 0, -Math.cos(turned))];

  let strengths: Strengths = flicker(0, own);
  function pass(seconds: number) {
    time += seconds;
    // A candle blown out goes at once; one that is lit takes.
    lit += ((isLit ? (isLow ? LOW : burns) : 0) - lit) * (1 - Math.exp(-seconds * (isLit ? 2.5 : 14)));
    const burning = flicker(time, own);
    strengths = { ...burning, candle: burning.candle * lit };

    const goal = placed(view);
    if (dive) {
      const t = Math.min(1, (time - dive.began) / DIVE.seconds);
      down = t * t * t * (t * (t * 6 - 15) + 10);
      eye.lerpVectors(dive.eye, goal.eye, down);
      target.lerpVectors(dive.target, goal.target, down);
    } else {
      const share = 1 - Math.exp(-seconds * (view === 'all' ? 1.1 : 1.3));
      eye.lerp(goal.eye, share);
      target.lerp(goal.target, share);
    }
    close += (goal.close - close) * (1 - Math.exp(-seconds * (time < OPENING.seconds && view === 'all' ? 3 / OPENING.seconds : 1.3)));
    // It breathes, as somebody does who holds still, unless the device asks for less motion.
    const much = still.matches ? 0 : 1 - down;
    const sway: Place = [much * (0.035 * Math.sin(time * 0.23) + 0.012 * Math.sin(time * 0.61)), much * 0.02 * Math.sin(time * 0.31 + 1), much * 0.03 * Math.sin(time * 0.17)];
    camera.position.set(eye.x + sway[0], eye.y + sway[1], eye.z + sway[2]);
    camera.up.copy(upright).lerp(sheetUp, down).normalize();
    camera.lookAt(target.x + sway[0] * 0.3, target.y + sway[1] * 0.3, target.z);
    sheet.advance(seconds);
    room.light(strengths);
    skyline.light(strengths.moon);
    crew.advance(time, seconds, strengths, camera.position);
    air.advance(time, strengths, camera.position);
  }

  /** The upright angle that shows so large a part of the whole scene, in degrees. */
  const fieldFor = (part: number) => THREE.MathUtils.radToDeg(2 * Math.atan((seenUp(camera.aspect) / 2 / FAR) * part));

  const effort = { triangles: 0, draws: 0 };
  return {
    effort,
    get time() { return time; },
    showInWindow: (plan) => skyline.show(plan),
    showPlan: (blueprint, isAtOnce) => sheet.draw(blueprint, isAtOnce),
    look(at) {
      if (at === 'over the plan' && !dive) dive = { began: time, eye: eye.clone(), target: target.clone() };
      else if (at !== 'over the plan') [dive, down] = [undefined, 0];
      view = seen(at);
    },
    spot(thing) {
      const home = new THREE.PerspectiveCamera(fieldFor(1), camera.aspect, 0.1, 60);
      home.position.set(...CAMERA);
      home.lookAt(...LOOK_AT);
      home.updateMatrixWorld();
      const { x, y } = new THREE.Vector3(...THINGS[thing]).project(home);
      return { x: x / 2 + 0.5, y: 0.5 - y / 2 };
    },
    address: (who) => crew.address(who, time),
    back(loot, isGlad = loot.length > 0) {
      [isLow, isAside] = [!isGlad, true];
      crew.feel(isLow ? 'sorry' : 'glad');
      crew.showLoot(loot);
    },
    stillThere() {
      [isLow, isAside, burns] = [false, true, LOWER];
      crew.feel('planning');
      crew.showLoot([]);
    },
    newSheet: () => sheet.layAnother(),
    sitDown() {
      [isLow, isAside] = [false, false];
      crew.feel('planning');
      crew.showLoot([]);
    },
    light(on) { isLit = on; },
    pass,
    draw(seconds) {
      pass(seconds);
      const wanted = [canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, isPhone ? 1.5 : 1.75)] as const;
      if (size !== wanted.join()) {
        size = wanted.join();
        renderer.setPixelRatio(wanted[2]);
        renderer.setSize(wanted[0], wanted[1], false);
        finish.setSize(canvas.width, canvas.height);
      }
      camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const over = THREE.MathUtils.radToDeg(2 * Math.atan(DIVE.tall / 2 / DIVE.over));
      camera.fov = THREE.MathUtils.lerp(fieldFor(close), over, down);
      const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
      if (isAside && wide > high) camera.setViewOffset(wide, high, wide * ASIDE, 0, wide, high);
      else camera.clearViewOffset();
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
      for (const one of [room, crew, air, finish, sheet, skyline]) one.dispose();
      if (smuggled) disposeSmuggled(smuggled);
      renderer.dispose();
      // A phone gives the memory back only once the graphics are let go.
      renderer.forceContextLoss();
    },
  };
}
