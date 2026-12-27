import { createFloorPlan, NoFloorPlan } from './floorplan/createFloorPlan';
import { findCrossings } from './floorplan/crossings';
import type { FloorPlan, RoomKind } from './floorplan/floorPlan';
import { DEFAULT_RECIPE, readRecipe, type CurtainWall, type RecipeRequest, type RoomSizes, type SiteKind, type Symmetry, type SymmetryDegree, type Walkways } from './recipe/recipe';
import { ROOM_COLOURS } from './render/floorPlanBlocks';
import { siteEdge } from './floorplan/siteEdge';
import { focusesOf } from './render/floorPlanFocus';
import { createFloorPlanView, ROUTE_COLOURS } from './render/floorPlanView';
import { generateTerrain } from './terrain/terrain';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const floors = find<HTMLInputElement>('#floors');
const rooms = find<HTMLInputElement>('#rooms');
const paths = find<HTMLInputElement>('#paths');
const symmetry = find<HTMLSelectElement>('#symmetry');
const degree = find<HTMLSelectElement>('#degree');
const wall = find<HTMLSelectElement>('#wall');
const site = find<HTMLSelectElement>('#site');
const sizes = find<HTMLSelectElement>('#sizes');
const arches = find<HTMLInputElement>('#arches');
const towers = find<HTMLInputElement>('#towers');
const rise = find<HTMLInputElement>('#rise');
const wells = find<HTMLInputElement>('#wells');
const descents = find<HTMLInputElement>('#descents');
const scales = find<HTMLSelectElement>('#scales');
const magic = find<HTMLSelectElement>('#magic');
const walkways = find<HTMLSelectElement>('#walkways');
const cloisters = find<HTMLInputElement>('#cloisters');
const below = find<HTMLInputElement>('#below');
const seed = find<HTMLInputElement>('#seed');
const look = find<HTMLSelectElement>('#look');
let shownPlan: FloorPlan | null = null;
const form = find<HTMLFormElement>('#recipe');
const panel = find<HTMLDetailsElement>('#panel');
const summary = find('#summary');
const legend = find('#legend');
const shown = find<HTMLInputElement>('#shown');
const shownFloors = find('#shown-floors');

const view = createFloorPlanView(find<HTMLCanvasElement>('#view'), () => ({
  // On a small screen the open panel lies over the castle, rather than squeezing it.
  right: panel.open && window.innerWidth >= 900 ? window.innerWidth - panel.getBoundingClientRect().left : 0,
  bottom: window.innerHeight - find('#controls').getBoundingClientRect().top,
}));

const KIND_NAMES: Partial<Record<RoomKind | 'solid', string>> = {
  gateHall: 'Gate hall',
  topRoom: 'Top room, with the crown',
  destinationRoom: 'Destination room',
  greatHall: 'Great hall',
  chamber: 'Chamber',
  towerRoom: 'Tower room',
  corridor: 'Corridor',
  bridge: 'Bridge',
  wallWalk: 'Wall-walk',
  stairTower: 'Stair',
  stairwell: 'Open stairwell',
  courtyard: 'Courtyard',
  cloister: 'Cloister',
  crypt: 'Crypt',
  cellar: 'Cellar',
  storeRoom: 'Store room',
  solid: 'Solid wall',
};

const css = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`;

function row(colour: number, words: string, isLine = false): HTMLLIElement {
  const swatch = document.createElement('i');
  swatch.style.setProperty('--colour', css(colour));
  swatch.classList.toggle('line', isLine);
  const item = document.createElement('li');
  item.append(swatch, words);
  return item;
}

const WALKWAY_NAMES = { gallery: ['gallery', 'galleries'], balcony: ['balcony', 'balconies'], outsideStair: ['stair up a court’s wall', 'stairs up courts’ walls'] } as const;

function describe(plan: FloorPlan): string {
  const count = plan.routes.length;
  const places = new Set(findCrossings(plan).map(({ floor, cell }) => `${floor}/${cell}`)).size;
  const routes = count === 1 ? '1 route from the gate to the crown.' : `${count} separate routes from the gate to the crown.`;
  const crossings = places === 0 ? '' : places === 1 ? ' They pass over each other in 1 place.' : ` They pass over each other in ${places} places.`;
  const down = plan.routes.flatMap((route) => route.filter(({ floor }, i) => i > 0 && floor < route[i - 1].floor)).length;
  const descending = down === 0 ? '' : ` ${count === 1 ? 'It goes' : 'They go'} down a floor in ${down === 1 ? '1 place' : `${down} places`} on the way.`;
  const crossed = plan.channel ? ` It stands across a ${plan.channel.kind}, with ${plan.channel.keepOnBridge ? 'its keep on a great bridge' : 'its gate on one bank and its keep on the other'}.` : '';
  const several = (number: number, one: string, more: string) => (number === 0 ? [] : [number === 1 ? `1 ${one}` : `${number} ${more}`]);
  const grand = [
    ...several(plan.arches.length, 'great arch', 'great arches'), ...several(plan.towers.length, 'great tower', 'great towers'),
    ...several(plan.stairwells.length, 'open stairwell', 'open stairwells'),
    ...(['gallery', 'balcony', 'outsideStair'] as const).flatMap((kind) => several(plan.walkways.filter((walkway) => walkway.kind === kind).length, WALKWAY_NAMES[kind][0], WALKWAY_NAMES[kind][1])),
    ...several(plan.cloisters.length, 'cloister', 'cloisters'),
    ...several(plan.rooms.filter(({ kind }) => kind === 'crypt' || kind === 'cellar' || kind === 'storeRoom').length, 'room below ground', 'rooms below ground'),
    ...several(plan.underground?.sunkenHalls.length ?? 0, 'sunken hall', 'sunken halls'), ...several(plan.underground?.lightWells.length ?? 0, 'light well', 'light wells'),
  ];
  return `${plan.rooms.length} rooms and corridors. ${routes}${crossings}${descending}${crossed}${grand.length > 0 ? ` It has ${grand.join(', ')}.` : ''}`;
}

function showFloors() {
  const [highest, all] = [shown.valueAsNumber, Number(shown.max)];
  shownFloors.textContent = highest < 1 ? (highest === 0 ? '1 below' : '2 below') : highest === all ? `All ${all}` : highest === 1 ? 'Floor 1' : `1 to ${highest}`;
  view.showFloors(highest);
}

let lastEdge: { key: string; edge: number[] } | null = null;

/** The edge of the site on the terrain that this seed makes. */
function edgeOf(siteKind: SiteKind, seed: number): number[] {
  const key = `${siteKind} ${seed}`;
  if (lastEdge?.key !== key) lastEdge = { key, edge: siteEdge(generateTerrain({ seed, siteKind })) };
  return lastEdge.edge;
}

function show() {
  // Without symmetry there is nothing for it to hold for.
  degree.disabled = symmetry.value === 'none';
  // An empty box reads as NaN, which the recipe refuses.
  const request: RecipeRequest = {
    floors: floors.valueAsNumber,
    otherDestinationRooms: rooms.valueAsNumber,
    pathsToTopRoom: paths.valueAsNumber,
    symmetry: symmetry.value as Symmetry,
    symmetryDegree: degree.value as SymmetryDegree,
    curtainWall: wall.value as CurtainWall,
    siteKind: site.value as SiteKind,
    roomSizes: sizes.value as RoomSizes,
    greatArches: arches.valueAsNumber,
    greatTowers: towers.valueAsNumber,
    towerRise: rise.valueAsNumber,
    stairwells: wells.valueAsNumber,
    descents: descents.valueAsNumber,
    scales: Number(scales.value),
    magic: Number(magic.value),
    walkways: walkways.value as Walkways,
    cloisters: cloisters.valueAsNumber,
    floorsBelow: below.valueAsNumber,
  };
  const reading = readRecipe(request);
  const refusals = reading.ok ? [] : reading.refusals;
  if (!Number.isInteger(seed.valueAsNumber)) refusals.push('The seed must be a whole number.');
  let plan: FloorPlan | null = null;
  try {
    if (reading.ok && refusals.length === 0) {
      const { curtainWall, siteKind } = reading.recipe;
      plan = createFloorPlan(reading.recipe, seed.valueAsNumber, { edge: curtainWall === 'irregular' ? edgeOf(siteKind, seed.valueAsNumber) : undefined });
    }
  } catch (error) {
    if (!(error instanceof NoFloorPlan)) throw error;
    refusals.push(error.message);
  }
  summary.classList.toggle('refused', plan === null);
  if (!plan) {
    // The last castle stays in view behind the reason.
    summary.textContent = `This castle cannot be made. ${refusals.join(' ')}`;
    return;
  }
  summary.textContent = describe(plan);
  const wasAll = shown.max === '' || shown.value === shown.max;
  // Great towers go on over the castle's own floors.
  shown.max = String(plan.floors.length);
  shown.min = String(plan.underground?.lowest ?? 1);
  if (wasAll) shown.value = shown.max;
  const kinds = new Set<string>(plan.rooms.map(({ kind }) => (kind === 'straightStair' ? 'stairTower' : kind)));
  legend.replaceChildren(
    ...plan.routes.map((_, i) => row(ROUTE_COLOURS[i], `Route ${i + 1}`, true)),
    ...(Object.entries(KIND_NAMES) as [RoomKind | 'solid', string][])
      .filter(([kind]) => kind === 'solid' || kinds.has(kind))
      .map(([kind, name]) => row(ROOM_COLOURS[kind], name)),
  );
  shownPlan = plan;
  const wasLooking = look.value;
  look.replaceChildren(...['The whole castle', ...focusesOf(plan).map(({ name }) => name)].map((name) => new Option(name, name)));
  // The same thing of the next castle, if it has one.
  look.value = [...look.options].some(({ value }) => value === wasLooking) ? wasLooking : 'The whole castle';
  find('#look-field').hidden = look.options.length < 2;
  showLook();
}

function showLook() {
  if (!shownPlan) return;
  view.show(shownPlan, focusesOf(shownPlan).find(({ name }) => name === look.value) ?? null);
  showFloors();
}

floors.valueAsNumber = DEFAULT_RECIPE.floors;
rooms.valueAsNumber = DEFAULT_RECIPE.otherDestinationRooms;
paths.valueAsNumber = DEFAULT_RECIPE.pathsToTopRoom;
symmetry.value = DEFAULT_RECIPE.symmetry;
degree.value = DEFAULT_RECIPE.symmetryDegree;
wall.value = DEFAULT_RECIPE.curtainWall;
site.value = DEFAULT_RECIPE.siteKind;
sizes.value = DEFAULT_RECIPE.roomSizes;
arches.valueAsNumber = DEFAULT_RECIPE.greatArches;
towers.valueAsNumber = DEFAULT_RECIPE.greatTowers;
rise.valueAsNumber = DEFAULT_RECIPE.towerRise;
wells.valueAsNumber = DEFAULT_RECIPE.stairwells;
descents.valueAsNumber = DEFAULT_RECIPE.descents;
scales.value = String(DEFAULT_RECIPE.scales);
magic.value = String(DEFAULT_RECIPE.magic);
walkways.value = DEFAULT_RECIPE.walkways;
cloisters.valueAsNumber = DEFAULT_RECIPE.cloisters;
below.valueAsNumber = DEFAULT_RECIPE.floorsBelow;
// `floorplan.html?seed=12` opens a given seed.
const asked = Number(new URLSearchParams(location.search).get('seed') ?? 1);
seed.valueAsNumber = Number.isInteger(asked) ? asked : 1;
panel.open = window.innerWidth >= 900 && window.innerHeight >= 600;

look.addEventListener('change', showLook);
form.addEventListener('input', show);
form.addEventListener('submit', (event) => event.preventDefault());
// The buttons may step past what can be made, so that the page says why it cannot.
for (const button of form.querySelectorAll<HTMLButtonElement>('[data-step]')) {
  button.addEventListener('click', () => {
    const input = button.parentElement!.querySelector('input')!;
    input.valueAsNumber = (input.valueAsNumber || 0) + Number(button.dataset.step);
    show();
  });
}
find('#new-seed').addEventListener('click', () => {
  seed.valueAsNumber = Math.floor(Math.random() * 1_000_000);
  show();
});
shown.addEventListener('input', showFloors);

show();
