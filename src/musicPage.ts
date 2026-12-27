// The page to choose the game's music on: three themes to play, whose players can be taken out and put back, and each
// player alone. Opening `music.html#nimble-fingers` shows that theme; nothing plays before a tap.
import { BAND } from './music/band';
import { perform } from './music/perform';
import { createMusicPlayer } from './music/player';
import { soloFor } from './music/solos';
import { secondsIn, stepsPerBar, type InstrumentName, type Theme } from './music/theme';
import { THEMES } from './music/themes';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
};

const player = createMusicPlayer();
let seed = 1;
/** What is on: a theme or a player alone, and how its own part of the page shows it. */
let on: { id: string; theme: Theme; show: (state: 'getting ready' | 'playing' | 'stopped') => void } | undefined;

function toggle(theme: Theme, once: boolean, show: (state: 'getting ready' | 'playing' | 'stopped') => void): void {
  if (on?.id === theme.id) return player.stop();
  on?.show('stopped');
  // A player taken out of a theme is still heard alone.
  for (const { name } of BAND) player.setPart(name, once || !out.has(name));
  on = { id: theme.id, theme, show };
  player.play(perform(theme, seed), once);
}
player.onChange = (state) => {
  const was = on;
  if (state === 'stopped') on = undefined;
  was?.show(state);
};

const out = new Set<InstrumentName>();
const bars: { theme: Theme; progress: HTMLProgressElement; now: HTMLElement }[] = [];
for (const theme of THEMES) {
  const card = make('article', 'theme');
  card.id = theme.id;
  const play = make('button', 'play', 'Play');
  const now = make('span', 'now', `${Math.round(secondsIn(theme))} s, ${theme.mode}`);
  now.role = 'status';
  const progress = make('progress');
  progress.max = secondsIn(theme);
  progress.value = 0;
  progress.ariaLabel = 'How far through';
  const players = make('div', 'players');
  for (const { name } of BAND.filter((own) => theme.sections.some(({ parts }) => parts[own.name]))) {
    const chip = make('button', '', name);
    chip.ariaPressed = 'true';
    chip.dataset.player = name;
    chip.addEventListener('click', () => {
      if (out.has(name)) out.delete(name); else out.add(name);
      document.querySelectorAll<HTMLElement>(`[data-player="${name}"]`).forEach((other) => { other.ariaPressed = String(!out.has(name)); });
      player.setPart(name, !out.has(name));
    });
    players.append(chip);
  }
  play.addEventListener('click', () => toggle(theme, false, (state) => {
    card.classList.toggle('on', state !== 'stopped');
    play.textContent = state === 'stopped' ? 'Play' : 'Stop';
    if (state === 'getting ready') now.textContent = 'Tuning up…';
    if (state === 'stopped') now.textContent = `${Math.round(secondsIn(theme))} s, ${theme.mode}`;
  }));
  const [title, about] = [make('h3', '', theme.name), make('p', '', theme.about)];
  card.append(title, about, play, now, progress, players);
  find('#themes').append(card);
  bars.push({ theme, progress, now });
}

for (const { name, about } of BAND) {
  const item = make('li');
  const play = make('button', '', 'Play');
  play.ariaLabel = `Play the ${name}`;
  const words = make('div', '', about);
  words.prepend(make('strong', '', name));
  play.addEventListener('click', () => toggle(soloFor(name), true, (state) => { play.textContent = state === 'stopped' ? 'Play' : 'Stop'; }));
  item.append(play, words);
  find('#band').append(item);
}

function follow(): void {
  const at = player.position();
  const bar = bars.find(({ theme }) => theme.id === on?.id);
  if (bar && at !== undefined) {
    bar.progress.value = at;
    let left = (at * bar.theme.stepsPerMinute) / 60 / stepsPerBar(bar.theme);
    const section = bar.theme.sections.find((own) => (left -= own.bars) < 0) ?? bar.theme.sections.at(-1)!;
    if (bar.now.textContent !== section.name) bar.now.textContent = section.name;
  }
  requestAnimationFrame(follow);
}
follow();

const volume = find<HTMLInputElement>('#volume');
volume.addEventListener('input', () => player.setVolume(volume.valueAsNumber));
player.setVolume(volume.valueAsNumber);

function setSeed(next: number): void {
  seed = Math.max(1, next);
  find('#seed').textContent = String(seed);
  const theme = THEMES.find(({ id }) => id === on?.id);
  if (theme) player.play(perform(theme, seed));
}
find('#before').addEventListener('click', () => setSeed(seed - 1));
find('#after').addEventListener('click', () => setSeed(seed + 1));
