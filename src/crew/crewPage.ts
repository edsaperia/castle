// The page that shows the crew side by side, turning, in any pose. What is chosen is kept in its address, so that a link
// opens the same: `#pose=Climbing&who=bat&turn=3.14&dark&still=1.5` (`turn` in radians, `still` stops the time there).
// `outfit=1` when the page is opened has them in that outfit.
import * as THREE from 'three';
import { createHouseGuard, type HouseGuard } from '../guards/storybook/view';
import { heldAt, HELMETS } from '../guards/storybook/holds';
import { GUARD_MODELS } from '../guards/storybook/houses';
import { HOUSE_NAMES, type HouseName } from '../houses';
import { clubShape, hookShape, ropeShape, thingShape } from '../props/playThings';
import { metres } from '../scale';
import type { Animal } from './animal';
import { CREW, wearOutfit } from './crew';
import { createFigure, type Figure } from './figure';
import { createMotion } from './motion';
import { OWN_OUTFIT, type Outfit } from './storybook/outfits';
import { BARS_AHEAD, BONKS_FROM, HUG_APART, tallerBy } from './storybook/together';
import { BONK_LANDS, BONKS_EVERY, SHOWINGS, SHOWN_TABLE, type Showing } from './showing';

/** What they wear, for as long as the page is open. */
const outfit = Math.min(5, Math.max(1, Math.round(Number(new URLSearchParams(location.hash.slice(1)).get('outfit')) || OWN_OUTFIT))) as Outfit;
wearOutfit(outfit);

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = find<HTMLCanvasElement>('#view');
const [poseMenu, whoMenu] = [find<HTMLSelectElement>('#pose'), find<HTMLSelectElement>('#who')];
const [turning, dark] = [find<HTMLButtonElement>('#turning'), find<HTMLButtonElement>('#dark')];
const isOn = (button: HTMLButtonElement) => button.getAttribute('aria-pressed') === 'true';
const setOn = (button: HTMLButtonElement, on: boolean) => button.setAttribute('aria-pressed', String(on));
for (const { name } of SHOWINGS) poseMenu.add(new Option(name));
for (const { name, label } of CREW) whoMenu.add(new Option(label, name));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const [DAY, SHAPES] = [new THREE.Color(0xc9c4b8), new THREE.Color(0xe9e4d8)];
scene.background = DAY;
scene.add(new THREE.HemisphereLight(0xf3f0ff, 0x8a7a66, 2.1));
const sun = new THREE.DirectionalLight(0xfff0d6, 2.4);
sun.position.set(-2, 3, 2.5);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);

const stone = new THREE.MeshLambertMaterial({ color: 0xd8d2c6 });
const iron = new THREE.MeshLambertMaterial({ color: 0x4a4a52 });
const shape = new THREE.MeshBasicMaterial({ color: 0x17141a });
const things = new THREE.MeshLambertMaterial({ vertexColors: true });

/** How far apart they stand, and how far off the floor a ceiling is over the feet, and a wall before the body's middle. */
const APART = metres(1.15);
/** How far apart pairs of them stand. */
const PAIRS_APART = metres(1.7);
const CEILING = metres(1.85);
const WALL = metres(0.25);
/** The step a motion is made in, whatever the pictures' pace. */
const STEP = 1 / 60;

interface Shown { readonly animal: Animal; readonly stand: THREE.Group; readonly figure: Figure; motion: ReturnType<typeof createMotion>; readonly set: THREE.Group; readonly thing: THREE.Object3D; /** Another of them, facing it, for what they do together. */ readonly friend?: Friend; readonly guard?: HouseGuard }
interface Friend { readonly animal: Animal; readonly figure: Figure; readonly motion: ReturnType<typeof createMotion> }
let shown: Shown[] = [];
let [time, turn] = [0, 0];
let still: number | undefined;
let drawnAt = 0;
const showing = (): Showing => SHOWINGS[Math.max(0, poseMenu.selectedIndex)];

/** The wall, ceiling or rope that goes with a pose, about an animal that faces -z. */
function setFor(kind: Showing['set'], up: number): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'wall') group.add(new THREE.Mesh(new THREE.BoxGeometry(metres(0.95), metres(2.6), metres(0.06)).translate(0, metres(1.3), -WALL - metres(0.03)), stone));
  const block = (wide: number, high: number, [from, to]: readonly [number, number], top: number) => group.add(new THREE.Mesh(new THREE.BoxGeometry(metres(wide), metres(high), metres(to - from)).translate(0, top - metres(high / 2), metres((from + to) / 2)), stone));
  if (kind === 'table') block(0.8, 0.04, [-0.75, -0.3], metres(SHOWN_TABLE));
  // As far from it as the fox's clips are made for (docs/CREW.md).
  if (kind === 'sill ahead') block(0.95, 1.8, [-0.7, -0.35], up + metres(0.9));
  if (kind === 'sill under') block(0.95, 1.4, [-0.1, 0.25], up);
  if (kind === 'crate') block(0.82, 0.82, [-1.41, -0.59], metres(0.82));
  if (kind === 'lock') { block(0.9, 1.9, [-0.48, -0.42], metres(1.9)); block(0.3, 0.3, [-0.42, -0.39], metres(1.17)); }
  if (kind === 'bars') for (let i = -3; i < 3; i++) group.add(new THREE.Mesh(new THREE.BoxGeometry(metres(0.036), metres(1.9), metres(0.036)).rotateY(Math.PI / 4).translate(metres((i + 0.5) * 0.1286), metres(0.95), metres(-BARS_AHEAD)), iron));
  if (kind === 'ceiling') group.add(new THREE.Mesh(new THREE.BoxGeometry(metres(0.95), metres(0.06), metres(0.95)).translate(0, up + CEILING + metres(0.03), 0), stone));
  if (kind === 'rope') {
    // It is drawn from the paws up, as the castle does.
    const [foot, length] = [up + metres(1.65), metres(0.95)];
    const [rope, hook] = [new THREE.Mesh(ropeShape(), things), new THREE.Mesh(hookShape(), things)];
    rope.position.y = foot;
    rope.scale.y = length;
    hook.position.y = foot + length;
    hook.rotation.x = Math.PI;
    group.add(rope, hook);
  }
  return group;
}

/** Whose guard it is that has them by the scruff: `&house=drool` in the address. */
let house: HouseName = 'crumb';
void GUARD_MODELS[house]?.load().then(() => { if (['guard', 'swung'].includes(showing().set ?? '')) setUp(); });

function setUp() {
  for (const { figure, stand, friend, guard } of shown) {
    figure.dispose();
    guard?.dispose();
    friend?.figure.dispose();
    scene.remove(stand);
  }
  const animals = CREW.filter(({ name }) => !whoMenu.value || name === whoMenu.value);
  const pose = showing();
  shown = animals.map((animal, i) => {
    const stand = new THREE.Group();
    stand.position.x = (i - (animals.length - 1) / 2) * (pose.set === 'friend' ? PAIRS_APART : APART);
    const figure = createFigure(animal);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(metres(0.5), metres(0.52), metres(0.06), 40).translate(0, metres(-0.03), 0), stone);
    const set = setFor(pose.set, pose.at(0).up ?? 0);
    const thing = new THREE.Mesh(pose.set === 'swung' ? clubShape(CREW.indexOf(animal) % 2 === 0 ? 'Candlestick' : 'Loaf') : thingShape('Candlestick'), things);
    thing.visible = pose.set === 'thing';
    stand.add(figure.object, floor, set, thing);
    scene.add(stand);
    if (pose.set === 'swung') {
      figure.attach('grip').add(thing);
    }
    const model = pose.set === 'guard' || pose.set === 'swung' ? GUARD_MODELS[house]?.model : undefined;
    if (model) {
      const guard = createHouseGuard(model);
      stand.add(guard.object);
      return { animal, stand, figure, motion: createMotion(0, animal.habits, i + 1), set, thing, guard };
    }
    if (pose.set === 'friend') {
      const other = CREW[(CREW.indexOf(animal) + 1) % CREW.length];
      const friend: Friend = { animal: other, figure: createFigure(other), motion: createMotion(Math.PI, other.habits, i + 11) };
      figure.object.position.z = metres(HUG_APART / 2);
      floor.scale.set(1.7, 1, 1.7);
      stand.add(friend.figure.object);
      return { animal, stand, figure, motion: createMotion(0, animal.habits, i + 1), set, thing, friend };
    }
    return { animal, stand, figure, motion: createMotion(0, animal.habits, i + 1), set, thing };
  });
  time = 0;
  pass(still ?? 1);
}

/** Lets time pass in every motion, a step at a time. */
function pass(seconds: number) {
  const pose = showing();
  for (let left = seconds; left > 1e-6; left -= STEP) {
    time += STEP;
    const { player, doing } = pose.at(time);
    for (const { animal, motion, friend } of shown) {
      const beside = friend ? { beside: tallerBy(animal.name, friend.animal.name) } : pose.set === 'swung' ? { strikesAt: HELMETS[house] } : undefined;
      motion.advance(player, STEP, undefined, { ...doing, ...beside });
      friend?.motion.advance({ ...player, yaw: Math.PI }, STEP, undefined, { ...doing, beside: tallerBy(friend.animal.name, animal.name) });
    }
  }
}

function draw(size?: readonly [number, number], nearer = 1) {
  const pose = showing();
  const up = pose.at(time).up ?? 0;
  const isDark = isOn(dark);
  scene.background = isDark ? SHAPES : DAY;
  for (const { animal, stand, figure, motion, thing, friend, guard } of shown) {
    stand.rotation.y = turn;
    const held = guard && pose.set === 'guard' && heldAt(house, animal.name, false);
    if (held) figure.place(metres(held.right), metres(held.up), -metres(held.ahead), 0, 0);
    else figure.place(0, up, 0, 0, 0);
    const into = time % BONKS_EVERY;
    const clip = held || into < BONK_LANDS ? 'holding' : into < BONK_LANDS + 1.3 ? 'fall' : 'asleep';
    guard?.show({ x: 0, y: 0, z: held ? 0 : -metres(BONKS_FROM), yaw: 0, state: 'patrolling', awareness: 0, stride: 0, speed: 0, down: 0, hasLantern: true, act: { clip } }, Math.max(0, time - drawnAt), 1, true);
    figure.apply(motion.pose());
    friend?.figure.place(0, up, -metres(HUG_APART / 2), Math.PI, 0);
    friend?.figure.apply(friend.motion.pose());
    for (const one of friend ? [figure, friend.figure] : [figure]) one.object.traverse((part) => { if (part instanceof THREE.SkinnedMesh && !(part.parent instanceof THREE.SkinnedMesh)) part.material = isDark ? shape : one.material; });
    // What it has thrown is gone.
    if (pose.set === 'swung') thing.visible = true;
    if (pose.set === 'thing' || pose.set === 'table' || pose.set === 'underneath') { const { doing, holds } = pose.at(time); thing.visible = doing?.isCarrying === true || holds === true; }
    if (thing.visible && pose.set !== 'swung') {
      const isUnder = pose.set === 'underneath';
      const { x, y, z } = isUnder ? figure.feetAt() : figure.pawsAt();
      stand.worldToLocal(thing.position.set(x, y - metres(isUnder ? 0.24 : pose.set === 'table' ? 0.05 : 0.125), z));
    }
  }
  drawnAt = time;
  const [width, height] = size ?? [canvas.clientWidth, canvas.clientHeight];
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // As near as shows them all, with the menus under them; narrow, they stand further off.
  const isHigh = pose.set === 'rope';
  const isRaised = up > 0 || pose.set !== undefined || pose.name === 'Jumping';
  const [across, tall] = [metres(1.1) + (pose.set === 'friend' ? PAIRS_APART : APART) * (shown.length - 1), metres(isHigh ? 3.7 : isRaised ? 3 : shown.length > 1 ? 2.25 : 2.2)];
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const away = Math.max(tall / 2 / half, across / 2 / (half * camera.aspect)) + metres(0.6);
  const middle = metres(isHigh ? 1.6 : isRaised ? 1.25 : shown.length > 1 ? 0.85 : 0.9);
  // For a film of its face, it looks close at its head.
  if (nearer > 1) {
    // Its muzzle is some way under the top of its head.
    const face = shown[0].figure.attach('head').getWorldPosition(new THREE.Vector3()).y - metres(0.3);
    camera.position.set(0, face + (away / nearer) * 0.06, away / nearer);
    camera.lookAt(0, face, 0);
  } else {
    camera.position.set(0, middle + away * 0.12, away);
    camera.lookAt(0, middle, 0);
  }
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

/** Keeps the choices in the address. */
const remember = () => {
  const said = new URLSearchParams({ ...(outfit !== OWN_OUTFIT && { outfit: String(outfit) }), pose: poseMenu.value, ...(whoMenu.value && { who: whoMenu.value }), ...(isOn(dark) && { dark: '' }), ...(!isOn(turning) && { turn: turn.toFixed(2) }) });
  history.replaceState(null, '', `#${said}`);
};
function addressed() {
  const said = new URLSearchParams(location.hash.slice(1));
  poseMenu.selectedIndex = Math.max(0, SHOWINGS.findIndex(({ name }) => name === said.get('pose')));
  whoMenu.value = CREW.find(({ name }) => name === said.get('who'))?.name ?? '';
  setOn(dark, said.has('dark'));
  const guards = HOUSE_NAMES.find((name) => name === said.get('house') && GUARD_MODELS[name]);
  if (guards && guards !== house) {
    house = guards;
    void GUARD_MODELS[house]!.load().then(() => { if (['guard', 'swung'].includes(showing().set ?? '')) setUp(); });
  }
  const [asked, stop] = [Number(said.get('turn') ?? NaN), Number(said.get('still') ?? NaN)];
  setOn(turning, !Number.isFinite(asked));
  // To begin with, three-quarters on, facing the camera.
  turn = Number.isFinite(asked) ? asked : Math.PI + 0.5;
  still = Number.isFinite(stop) ? Math.min(60, Math.max(0, stop)) : undefined;
  setUp();
}

find('#controls').addEventListener('submit', (event) => event.preventDefault());
for (const menu of [poseMenu, whoMenu]) menu.addEventListener('change', () => { still = undefined; setUp(); remember(); });
for (const button of [turning, dark]) button.addEventListener('click', () => { setOn(button, !isOn(button)); remember(); });
canvas.addEventListener('pointerdown', (event) => canvas.setPointerCapture(event.pointerId));
canvas.addEventListener('pointermove', (event) => {
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  turn += event.movementX * 0.01;
  setOn(turning, false);
});
canvas.addEventListener('pointerup', remember);
window.addEventListener('hashchange', addressed);
addressed();

/** For making film strips (test/browser/crewFilm.ts): so many pictures of a pose, a step apart, side by side, as a PNG in words. */
interface Film { readonly pose: string; readonly who: string; readonly turn: number; readonly from: number; readonly step: number; readonly frames: number; readonly size: readonly [number, number]; readonly nearer?: number }
let isFilming = false;
Object.assign(window, {
  crewFilm(films: readonly Film[]): string {
    isFilming = true;
    const strip = document.createElement('canvas');
    strip.width = Math.max(...films.map(({ frames, size }) => frames * size[0]));
    strip.height = films.reduce((sum, { size }) => sum + size[1], 0);
    const page = strip.getContext('2d')!;
    let top = 0;
    renderer.setPixelRatio(1);
    for (const { pose, who, turn: turned, from, step, frames, size, nearer } of films) {
      poseMenu.selectedIndex = SHOWINGS.findIndex(({ name }) => name === pose);
      whoMenu.value = who;
      [turn, still] = [turned, from];
      setUp();
      for (let i = 0; i < frames; i++) {
        if (i > 0) pass(step);
        draw(size, nearer);
        page.drawImage(canvas, i * size[0], top);
      }
      page.fillStyle = '#33302a';
      page.font = '13px sans-serif';
      page.fillText(`${pose}, every ${step.toFixed(2)} s`, 6, top + 15);
      top += size[1];
    }
    return strip.toDataURL('image/png');
  },
});

let before = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  if (isFilming) return;
  // After a pause, such as another tab, it goes on from where it was.
  const seconds = Math.min(0.1, Math.max(0, now - before) / 1000);
  before = now;
  if (still === undefined) pass(seconds);
  if (isOn(turning)) turn += seconds * 0.6;
  draw();
  document.documentElement.dataset.models = shown.every(({ animal: { model }, friend }) => [model, friend?.animal.model].every((one) => !one || one.model)) ? 'here' : 'coming';
  document.documentElement.dataset.shown = `${showing().name}, ${shown.map(({ animal }) => animal.name).join(' ')}`;
}
requestAnimationFrame(frame);
