// The tavern on a page of its own. Its address can name the castle, as the castle's page does (`?seed=12`), and for pictures:
// `still=20` stops the time there, `view=mouse` puts the camera on somebody, `candle=out`, and `drawn` has the plan done. `castle=mousehold` is the table for that castle; `at=barn`, `crew=fox,mouse` and `outfit=1` change it.
import { readAddress } from '../castle/address';
import { blueprintOf } from '../castle/blueprint';
import { settle } from '../castle/wish';
import { createWorkshop } from '../castle/workshop';
import { createHeistMusic } from '../music/heistMusic';
import { createMusicPlayer } from '../music/player';
import { deviceStore } from '../player/settings';
import { createSpeaker, wakeOnTouch } from '../sounds/speaker';
import { createTavernAir } from '../sounds/tavernAir';
import type { ThingKind } from '../play/carry';
import { createWorldSounds } from '../sounds/world';
import { wearOutfit } from '../crew/crew';
import type { Outfit } from '../crew/storybook/outfits';
import { SITTERS, type Sitter } from './crewAtTable';
import { createTavern, type View } from './tavern';
import { keepTable } from './files';
import { homeAt, tableAt, wordsFor, type Table } from './tables';
import { TAVERN_NAMES } from './taverns';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const [canvas, note] = [find<HTMLCanvasElement>('#view'), find('#note')];
const address = new URLSearchParams(location.search);
const asked = readAddress(location.search);
const workshop = createWorkshop();

const tell = (error: unknown) => {
  console.error(error);
  note.textContent = `The tavern cannot be shown. ${(error as Error).message}`;
  note.hidden = false;
};

const given = tableAt(address.get('castle'));
const table: Table = {
  ...given, at: TAVERN_NAMES.find((name) => name === address.get('at')) ?? given.at,
  crew: address.has('crew') ? SITTERS.filter((who) => address.get('crew')!.split(',').includes(who)) : given.crew,
  outfit: address.has('outfit') ? Math.min(5, Math.max(1, Math.round(Number(address.get('outfit')) || 2))) as Outfit : given.outfit,
};

async function open() {
  wearOutfit(table.outfit);
  const crew = address.has('back') ? homeAt(table, address.get('back') !== '') : table.crew;
  canvas.setAttribute('aria-label', wordsFor({ at: table.at, crew }));
  const tavern = await createTavern(canvas, 1, { at: table.at, crew });
  keepTable(table);
  Object.assign(window, { tavern });
  const still = address.has('still') ? Number(address.get('still')) : undefined;
  let castles = 0;
  async function plan(seed: number) {
    const own = ++castles;
    tavern.showPlan(undefined);
    const planned = await workshop.make('plan', { recipe: settle(asked.recipe, seed), seed, isHeist: true });
    if (own !== castles) return;
    tavern.showPlan(blueprintOf(planned), address.has('drawn'));
    tavern.showInWindow(planned);
    canvas.dataset.seed = String(planned.seed);
  }
  const planned = plan(asked.seed ?? Math.floor(Math.random() * 1_000_000));
  if (address.has('view')) tavern.look(address.get('view') as View);
  if (address.get('candle') === 'out') tavern.light(false);
  if (address.has('speaker')) tavern.address(address.get('speaker') as Sitter);
  if (address.has('back')) tavern.back((address.get('back')!.split(',').filter(Boolean)) as ThingKind[]);

  if (still !== undefined) {
    await planned;
    for (let time = 0; time < still; time += 0.1) tavern.pass(0.1);
    const draw = () => tavern.draw(0);
    draw();
    addEventListener('resize', draw);
    canvas.dataset.shown = 'still';
    return;
  }
  planned.catch(tell);
  // The band in the corner, from the first tap.
  const speaker = createSpeaker({ onSilent: 'quiet' });
  const [air, sounds] = [createTavernAir(speaker), createWorldSounds(deviceStore, speaker)];
  sounds.onVolume((volume) => air.setVolume(volume));
  const music = createHeistMusic(deviceStore, createMusicPlayer({ speaker }), air);
  wakeOnTouch(speaker, () => music.settings.isOn || sounds.settings.isOn);
  music.opening.tavern();
  Object.assign(window, { music });
  let before = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    // Thirty pictures a second are enough by candlelight, and leave a phone its time and its battery.
    if (now - before < 1000 / 31 - 4) return;
    // After a pause, such as another tab, it goes on from where it was.
    const seconds = Math.min(0.1, Math.max(0, now - before) / 1000);
    before = now;
    tavern.draw(seconds);
    canvas.dataset.shown = 'moving';
  };
  requestAnimationFrame(frame);
}
open().catch(tell);
