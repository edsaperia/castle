// The page that chooses a minigame, its round and its castle, and opens the castle's page to play it. What was chosen last
// is kept on the device.
import { ROUNDS } from './minigames/frame';
import { NAMED } from './minigames/names';

const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const form = element<HTMLFormElement>('#choose');
const [seed, time] = [element<HTMLInputElement>('#seed'), element<HTMLSelectElement>('#time')];
const KEPT = 'castle minigame chosen';

function choice(parent: HTMLElement, name: string, value: string, words: string, more?: string) {
  const label = document.createElement('label');
  label.className = 'choice';
  const input = Object.assign(document.createElement('input'), { type: 'radio', name, value });
  const says = document.createElement('span');
  says.textContent = words;
  if (more) says.append(Object.assign(document.createElement('small'), { textContent: more }));
  label.append(input, says);
  parent.append(label);
  return input;
}
const which = NAMED.map(({ name, label, words }) => choice(element('#which'), 'minigame', name, label, words));
const rounds = ROUNDS.map((round) => choice(element('#rounds'), 'round', String(round), String(round)));

const anySeed = () => String(Math.floor(Math.random() * 10_000));
function kept(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(KEPT) ?? '{}'); } catch { return {}; }
}
const last = kept();
(which.find(({ value }) => value === last.minigame) ?? which[0]).checked = true;
(rounds.find(({ value }) => value === last.round) ?? rounds[0]).checked = true;
seed.value = last.seed ?? anySeed();
if ([...time.options].some(({ value }) => value === last.time)) time.value = last.time;

element('#any').addEventListener('click', () => { seed.value = anySeed(); });
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const chosen: Record<string, string> = { minigame: String(data.get('minigame')), round: String(data.get('round')), seed: seed.value || anySeed(), time: time.value };
  try { localStorage.setItem(KEPT, JSON.stringify(chosen)); } catch { /* It is asked again next time. */ }
  if (!chosen.time) delete chosen.time;
  location.href = `./?${new URLSearchParams(chosen)}`;
});
