import { readAddress, skyOver, writeAddress } from './castle/address';
import { createChooser } from './castle/chooser';
import { createCastleMaterials } from './castle/castleMaterials';
import { createCastleView, type CastleView } from './castle/castleView';
import { openCastle, type OpenCastle } from './castle/createCastle';
import { createModelStore, type ModelStore } from './castle/furnishingsView';
import { LIBRARY_SEED } from './castle/tasks';
import { createWorkshop } from './castle/workshop';
import { createMaterialLibrary } from './materials/library';
import { createControls } from './player/controls';
import { createWalk, type View, type Walk } from './player/walk';
import { createSky } from './sky/sky';

const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = element<HTMLCanvasElement>('#view');
const fullScreen = element<HTMLButtonElement>('#full-screen');
const making = element('#making');
const link = element<HTMLAnchorElement>('#this-castle');

const controls = createControls(canvas, element('#move-stick'), element('#look-stick'));
const asked = readAddress(location.search);
const workshop = createWorkshop();

const anySeed = () => Math.floor(Math.random() * 1_000_000);

let view: CastleView | undefined;
let castle: OpenCastle | undefined;
let walk: Walk | undefined;
let store: ModelStore | undefined;
let recipe = asked.recipe;
/** Counts the castles asked for, so that one asked for earlier never takes the place of a later one. */
let latest = 0;
/** For the browser checks: somewhere else to draw from. */
let eye: View | undefined;

const materials = workshop.make('materials', null)
  .then((pictures) => createCastleMaterials(createMaterialLibrary(LIBRARY_SEED, pictures)));

/** Makes a castle on the other threads. Until it is ready, the player walks on in the last one. */
async function build(seed: number) {
  const own = ++latest;
  const began = performance.now();
  making.textContent = 'Building the castle…';
  document.body.classList.toggle('walking', walk !== undefined);
  document.body.classList.add('making');
  // The panes of glass depend on the seed alone, so they can be painted while the castle is planned.
  void workshop.make('glass', { seed, tiles: [] });
  try {
    const land = workshop.make('land', { recipe, seed });
    // A recipe that is refused is refused by both, and it is enough to hear it once.
    land.catch(() => {});
    const stone = await workshop.make('stone', { recipe, seed });
    const glass = await workshop.make('glass', { seed: stone.plan.seed, tiles: stone.dressed.glass });
    if (own !== latest) return;
    const next = openCastle(stone, await land);
    view ??= createCastleView(canvas, await materials);
    await view.show(next, glass, createSky(skyOver(next.plan.seed, asked.sky)), () => own === latest);
    if (own !== latest) return;
    castle = next;
    walk = createWalk(castle.level, castle.start);
  } catch (error) {
    if (own !== latest) return;
    making.textContent = `This castle cannot be made. ${(error as Error).message}`;
    return;
  }
  canvas.dataset.made = String(Math.round(performance.now() - began));
  link.href = `?${writeAddress(location.search, recipe, castle.plan.seed)}`;
  link.textContent = `Seed ${castle.plan.seed}`;
  document.body.classList.remove('making');
  await furnish(castle, () => own === latest);
}

/** The furnishings come a little after the castle: they are inside, and the player starts outside. */
async function furnish(into: OpenCastle, isWanted: () => boolean) {
  store ??= createModelStore(await materials);
  const missing = store.missing(into.dressed.furnishings.models);
  if (missing.length) store.add(missing, await workshop.make('furnishings', missing));
  if (isWanted()) await view!.furnish(into, store);
  canvas.dataset.furnished = into.plan.seed.toString();
}

/** Buttons give the keyboard back to the walk, or the space bar and Enter would press them again. */
const onPress = (button: HTMLButtonElement, act: () => void) => button.addEventListener('click', () => {
  button.blur();
  act();
});
onPress(element('#start-again'), () => { if (castle) walk = createWalk(castle.level, castle.start); });
onPress(element('#new-castle'), () => build(anySeed()));
const chooser = createChooser(element<HTMLDialogElement>('#chooser'), (chosen) => {
  recipe = chosen;
  void build(anySeed());
});
onPress(element('#choose'), () => chooser.open(recipe));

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
  if (walk && view) {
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
build(asked.seed ?? anySeed());

/** For the browser checks: looks from any place in the plan, x and y on the ground and z up. */
Object.assign(window, {
  castleChecks: {
    castle: () => castle,
    lookFrom(x: number, y: number, z: number, yaw: number, pitch: number) { eye = { x, y: z, z: -y, yaw, pitch }; },
  },
});
