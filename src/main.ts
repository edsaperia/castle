import { completeCells } from './grid/grid';
import { patternCuts, type Pattern } from './grid/patterns';
import { createGridView } from './render/gridView';

const buttons = document.querySelector<HTMLElement>('#controls')!;
const view = createGridView(
  document.querySelector<HTMLCanvasElement>('#view')!,
  () => window.innerHeight - buttons.getBoundingClientRect().top,
);
const seedLabel = document.querySelector<HTMLOutputElement>('#seed')!;
const patternButtons = document.querySelectorAll<HTMLButtonElement>('[data-pattern]');

let pattern: Pattern = 'classic';
let seed = 1;

function show() {
  view.show(completeCells(patternCuts(pattern, seed)));
  seedLabel.textContent = `Seed ${seed}`;
  for (const button of patternButtons) button.setAttribute('aria-pressed', String(button.dataset.pattern === pattern));
}

for (const button of patternButtons) {
  button.addEventListener('click', () => {
    pattern = button.dataset.pattern as Pattern;
    show();
  });
}

document.querySelector('#new-seed')!.addEventListener('click', () => {
  seed = Math.floor(Math.random() * 1_000_000);
  pattern = 'random';
  show();
});

show();
