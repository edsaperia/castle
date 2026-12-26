import { SKETCHES, type Sketch } from './architecture/sketches';
import { createSketchView } from './render/sketchView';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const caption = find('#caption');
const controls = find('#sketches');
const coverButton = find<HTMLButtonElement>('#cover');
const view = createSketchView(find<HTMLCanvasElement>('#view'), () => ({
  top: caption.getBoundingClientRect().bottom,
  bottom: window.innerHeight - controls.getBoundingClientRect().top,
}));

let covered = true;

const buttons = SKETCHES.map((sketch) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = sketch.name;
  // The address names the sketch, so that a link opens it.
  button.addEventListener('click', () => { history.replaceState(null, '', `#${sketch.id}`); show(sketch); });
  controls.append(button);
  return button;
});

function showCover() {
  coverButton.setAttribute('aria-pressed', String(covered));
}

function show(sketch: Sketch) {
  find('#name').textContent = sketch.name;
  find('#fit').textContent = sketch.fit;
  coverButton.hidden = !sketch.cover;
  coverButton.textContent = sketch.cover?.name ?? '';
  covered = sketch.cover?.on ?? true;
  showCover();
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(SKETCHES[i] === sketch)));
  buttons[SKETCHES.indexOf(sketch)].scrollIntoView({ inline: 'center', block: 'nearest' });
  view.show(sketch, covered);
}

coverButton.addEventListener('click', () => {
  covered = !covered;
  showCover();
  view.setCovered(covered);
});

const showAddressed = () => show(SKETCHES.find(({ id }) => `#${id}` === location.hash) ?? SKETCHES[0]);
window.addEventListener('hashchange', showAddressed);
showAddressed();
