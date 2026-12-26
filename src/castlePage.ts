import { createCastleView } from './castle/castleView';
import { createCastle, type Castle } from './castle/createCastle';
import { readAddress, skyOver } from './castle/address';
import { createControls } from './player/controls';
import { createWalk, type View, type Walk } from './player/walk';
import { createSky } from './sky/sky';

const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = element<HTMLCanvasElement>('#view');
const fullScreen = element<HTMLButtonElement>('#full-screen');
const making = element('#making');
const link = element<HTMLAnchorElement>('#this-castle');

const view = createCastleView(canvas);
const controls = createControls(canvas, element('#move-stick'), element('#look-stick'));
const asked = readAddress(location.search);

let castle: Castle | undefined;
let walk: Walk | undefined;
/** For the browser checks: somewhere else to draw from. */
let eye: View | undefined;

function build(seed: number) {
  walk = undefined;
  making.textContent = 'Building the castle…';
  document.body.classList.add('making');
  // Two frames, so that the notice is on the screen before the work holds the page up.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const began = performance.now();
    try {
      castle = createCastle(asked.recipe, seed);
    } catch (error) {
      making.textContent = `This castle cannot be made. ${(error as Error).message}`;
      return;
    }
    view.show(castle, createSky(skyOver(castle.plan.seed, asked.sky)));
    walk = createWalk(castle.level, castle.start);
    canvas.dataset.made = String(Math.round(performance.now() - began));
    const address = new URLSearchParams(location.search);
    address.set('seed', String(castle.plan.seed));
    link.href = `?${address}`;
    link.textContent = `Seed ${castle.plan.seed}`;
    document.body.classList.remove('making');
  }));
}

/** Buttons give the keyboard back to the walk, or the space bar and Enter would press them again. */
const onPress = (button: HTMLButtonElement, act: () => void) => button.addEventListener('click', () => {
  button.blur();
  act();
});
onPress(element('#start-again'), () => { if (castle) walk = createWalk(castle.level, castle.start); });
onPress(element('#new-castle'), () => build(Math.floor(Math.random() * 1_000_000)));

// iPhones have no full screen for a page, so there the button stays hidden.
fullScreen.hidden = !document.fullscreenEnabled;
onPress(fullScreen, async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  // Where the browser allows it, hold the page sideways. TypeScript's own list leaves `lock` out.
  await (screen.orientation as { lock?: (way: string) => Promise<void> } | undefined)?.lock?.('landscape').catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  fullScreen.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
});
document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('looking', document.pointerLockElement === canvas);
});

let before = performance.now();
function frame(now: number) {
  const seconds = Math.max(0, now - before) / 1000;
  before = now;
  if (walk) {
    const { left, up } = controls.takeLook(Math.min(seconds, 0.1));
    walk.look(left, up);
    walk.advance(seconds, controls.wish());
    view.draw(eye ?? walk.view(), seconds);
    // Where the player is and what the picture took, for the browser checks.
    const { x, y, z, yaw } = walk.player;
    canvas.dataset.player = [x, y, z, yaw].map((value) => value.toFixed(3)).join(' ');
    canvas.dataset.effort = JSON.stringify(view.effort);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
build(asked.seed ?? Math.floor(Math.random() * 1_000_000));

/** For the browser checks: looks from any place in the plan, x and y on the ground and z up. */
Object.assign(window, {
  castleChecks: {
    castle: () => castle,
    lookFrom(x: number, y: number, z: number, yaw: number, pitch: number) { eye = { x, y: z, z: -y, yaw, pitch }; },
  },
});
