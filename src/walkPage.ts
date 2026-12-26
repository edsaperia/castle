import { createControls } from './player/controls';
import { createWalk, type Walk } from './player/walk';
import { createPracticeGround } from './walk/practiceGround';
import { createWalkView } from './walk/walkView';

const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = element<HTMLCanvasElement>('#view');
const seedLabel = element<HTMLOutputElement>('#seed');
const fullScreen = element<HTMLButtonElement>('#full-screen');

const view = createWalkView(canvas);
const controls = createControls(canvas, element('#move-stick'), element('#look-stick'));

/** The seed is kept in the address (`walk.html?seed=12`), as on the terrain page. */
const asked = Number.parseInt(new URLSearchParams(location.search).get('seed') ?? '', 10);
let seed = Number.isFinite(asked) ? asked : 1;
let walk: Walk | undefined;
let startAgain = () => {};

function build() {
  walk = undefined;
  seedLabel.textContent = `Seed ${seed}`;
  document.body.classList.add('making');
  // Two frames, so that the notice is on the screen before the work holds the page up.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const ground = createPracticeGround(seed);
    view.show(ground);
    startAgain = () => { walk = createWalk(ground.level, ground.start); };
    startAgain();
    document.body.classList.remove('making');
  }));
}

/** Buttons give the keyboard back to the walk, or the space bar and Enter would press them again. */
const onPress = (button: HTMLButtonElement, act: () => void) => button.addEventListener('click', () => {
  button.blur();
  act();
});
onPress(element('#start-again'), () => startAgain());
onPress(element('#new-seed'), () => {
  seed = Math.floor(Math.random() * 1_000_000);
  history.replaceState(null, '', `?seed=${seed}`);
  build();
});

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
    view.draw(walk.view(), seconds);
    // Where the player is, for the browser checks to steer by.
    const { x, y, z, yaw } = walk.player;
    canvas.dataset.player = [x, y, z, yaw].map((value) => value.toFixed(3)).join(' ');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
build();
