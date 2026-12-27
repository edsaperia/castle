// The page to choose the game's music on: three themes to play whole, whose players can be taken out and put back, or as
// in the heist, with a slider from ahead of the plan to behind it and the crew's own tunes; and each player alone. Opening `music.html#nimble-fingers` shows that theme; nothing plays before a tap.
import { BAND } from './music/band';
import { perform } from './music/perform';
import { crewOf, performGame } from './music/game/atLevel';
import { gameProgramme, type GameProgramme } from './music/game/programme';
import { TENSIONS } from './music/game/tension';
import { CREW, GAME_MUSIC, type Crew } from './music/game/tunes';
import { lateness } from './heist/clock';
import { createMusicPlayer, roundAndRound, type Programme } from './music/player';
import { soloFor } from './music/solos';
import { barsIn, secondsIn, type InstrumentName, type Theme } from './music/theme';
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
type State = 'getting ready' | 'playing' | 'stopped';
/** What is on: a theme whole, a theme as in the heist, or a player alone, and how its own part of the page shows it. */
let on: { id: string; again(): Programme; show(state: State): void } | undefined;

function toggle(id: string, again: () => Programme, heard: (name: InstrumentName) => boolean, show: (state: State) => void): void {
  if (on?.id === id) return player.stop();
  on?.show('stopped');
  for (const { name } of BAND) player.setPart(name, heard(name));
  on = { id, again, show };
  player.play(again());
}
player.onChange = (state) => {
  const was = on;
  if (state === 'stopped') on = undefined;
  was?.show(state);
};

/** The heist's music that is on, told which level is heard. */
let game: { tell(which: number): void } | undefined;

/** The part of a theme's card that plays it as in the heist. */
function inTheHeist(theme: Theme): HTMLElement {
  const music = GAME_MUSIC.find((own) => own.theme === theme)!;
  const box = make('div', 'heist');
  const play = make('button', 'play', 'Play the heist');
  const now = make('span', 'now', 'It follows the plan');
  now.role = 'status';
  const label = make('label', 'behind');
  const words = make('output', '', 'on time');
  const slider = make('input');
  Object.assign(slider, { type: 'range', min: '-40', max: '35', step: '1', value: '0', ariaLabel: 'How far behind the plan' });
  label.append(make('span', '', 'Ahead'), slider, make('span', '', 'Behind'));
  const who = make('div', 'who');
  const crew = crewOf(music);
  let chosen: readonly Crew[] = ['fox', 'mouse'];
  let programme: GameProgramme | undefined;
  const heard = (name: InstrumentName) => crew.every((own) => CREW[own].plays !== name || chosen.includes(own));
  const choices: [string, readonly Crew[]][] = [...crew.map((own): [string, Crew[]] => [CREW[own].name, [own]]), ['Fox and mouse', ['fox', 'mouse']], ...(crew.length > 2 ? [['All four', crew] as [string, Crew[]]] : [])];
  for (const [text, tunes] of choices) {
    const button = make('button', '', text);
    button.ariaPressed = String(text === 'Fox and mouse');
    button.addEventListener('click', () => {
      chosen = tunes;
      for (const other of who.children) other.ariaPressed = String(other === button);
      if (programme) for (const { plays } of Object.values(CREW)) player.setPart(plays, heard(plays), true);
    });
    who.append(button);
  }
  slider.addEventListener('input', () => {
    words.textContent = lateness(slider.valueAsNumber);
    programme?.setBehind(slider.valueAsNumber);
  });
  play.addEventListener('click', () => toggle(`${theme.id}-heist`, () => (programme = gameProgramme(performGame(music, seed), slider.valueAsNumber)), heard, (state) => {
    play.textContent = state === 'stopped' ? 'Play the heist' : 'Stop';
    if (state === 'stopped') {
      programme = game = undefined;
      now.textContent = 'It follows the plan';
      return;
    }
    if (state === 'getting ready') now.textContent = 'Tuning up…';
    game = { tell: (which) => {
      const text = TENSIONS[which]?.name ?? 'It all falls down';
      if (now.textContent !== text) now.textContent = text;
    } };
  }));
  box.append(play, now, label, words, who);
  return box;
}

const out = new Set<InstrumentName>();
const bars: { theme: Theme; progress: HTMLProgressElement; now: HTMLElement }[] = [];
for (const theme of THEMES) {
  const card = make('article', 'theme');
  card.id = theme.id;
  const play = make('button', 'play', 'Play it whole');
  const now = make('span', 'now', `${Math.round(secondsIn(theme))} s, ${theme.mode}`);
  now.role = 'status';
  const progress = make('progress');
  progress.max = 1;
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
  play.addEventListener('click', () => toggle(theme.id, () => roundAndRound(perform(theme, seed)), (name) => !out.has(name), (state) => {
    card.classList.toggle('on', state !== 'stopped');
    play.textContent = state === 'stopped' ? 'Play it whole' : 'Stop';
    if (state === 'getting ready') now.textContent = 'Tuning up…';
    if (state === 'stopped') now.textContent = `${Math.round(secondsIn(theme))} s, ${theme.mode}`;
  }));
  const [title, about] = [make('h3', '', theme.name), make('p', '', theme.about)];
  card.append(title, about, play, now, progress, players, inTheHeist(theme));
  find('#themes').append(card);
  bars.push({ theme, progress, now });
}

for (const { name, about } of BAND) {
  const item = make('li');
  const play = make('button', '', 'Play');
  play.ariaLabel = `Play the ${name}`;
  const words = make('div', '', about);
  words.prepend(make('strong', '', name));
  play.addEventListener('click', () => toggle(name, () => roundAndRound(perform(soloFor(name), seed), true), () => true, (state) => { play.textContent = state === 'stopped' ? 'Play' : 'Stop'; }));
  item.append(play, words);
  find('#band').append(item);
}

function follow(): void {
  const at = player.position();
  const bar = bars.find(({ theme }) => theme.id === on?.id);
  if (at && bar) {
    bar.progress.value = (at.bar + at.through) / barsIn(bar.theme);
    let left = at.bar;
    const section = bar.theme.sections.find((own) => (left -= own.bars) < 0) ?? bar.theme.sections.at(-1)!;
    if (bar.now.textContent !== section.name) bar.now.textContent = section.name;
  }
  if (at) game?.tell(at.which);
  requestAnimationFrame(follow);
}

const volume = find<HTMLInputElement>('#volume');
volume.addEventListener('input', () => player.setVolume(volume.valueAsNumber));
player.setVolume(volume.valueAsNumber);

function setSeed(next: number): void {
  seed = Math.max(1, next);
  find('#seed').textContent = String(seed);
  if (on && !BAND.some(({ name }) => name === on?.id)) player.play(on.again());
}
find('#before').addEventListener('click', () => setSeed(seed - 1));
find('#after').addEventListener('click', () => setSeed(seed + 1));
follow();
