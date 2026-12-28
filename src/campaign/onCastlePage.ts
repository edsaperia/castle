// A castle of the campaign on the castle's page (`?castle=mousehold`): what is asked for and how hard it is come from the
// list, a try is always at a new seed, and coming home adds the way back to the map.
import { INSTEAD_OF_THAT } from '../heist/scenes/wentWrong';
import { createHardness, type HardnessChoice } from '../heist/hardness';
import type { HeistPlay } from '../heist/play';
import type { Outcome } from '../tavern/narration';
import { castleNamed, type CampaignCastle } from './castles';
import { mapFrom } from './links';
import { createRecord } from './record';
import { setOutOf, verdictOn, type SetOut } from './verdict';

/** What is lost by leaving the page now, if anything, and the way back to it from the cog's panel. */
export interface UnderWay {
  isRunning(): boolean;
  /** Closes the panel. */
  stay(): void;
}

/** Told to the cog's panel as it closes. */
export const PANEL_CLOSED = 'panel closed';

export interface CampaignPage {
  /** The cog's panel, which loses what would make another castle or the same one again, and gains the way to the map. */
  readonly panel: HTMLElement;
  readonly underWay: UnderWay;
  /** The heist being played: asked for when it is needed, for it is made after this. */
  heist(): Pick<HeistPlay, 'plan' | 'clock' | 'end'> & { /** Whether the friend locked up there is free, once a heist can spring one. */ readonly story: { readonly headline: string; readonly freed?: boolean } | undefined };
}

export interface CampaignHeist {
  readonly castle: CampaignCastle;
  readonly hardness: HardnessChoice;
  readonly name: string;
  toMap(): void;
  /** Whether the heist that is over won the castle, by its verdict. Nothing is kept by asking. */
  isWon(): boolean;
  /** What came of it, whose stars are kept, for the map to show; and what can be done now. */
  home(told: Outcome, another: () => void): { told: Outcome; choices: { label: string; note?: string; choose(): void }[] };
}

/** The way back to the map in the cog's panel, before *New castle*. While a heist is under way it asks first, for nothing of it is kept. */
export function offerMap(panel: HTMLElement, { isRunning, stay }: UnderWay, go: (address: string) => void = (address) => location.assign(address)): void {
  const map = document.createElement('button');
  map.type = 'button';
  map.id = 'to-map';
  map.textContent = 'Back to the map';
  const [ask, says, leave, back] = [document.createElement('div'), document.createElement('p'), document.createElement('button'), document.createElement('button')];
  ask.id = 'to-map-ask';
  says.textContent = 'The heist is not over. Leave now, and nothing is kept of it.';
  [leave.type, back.type] = ['button', 'button'];
  [leave.textContent, back.textContent] = ['Leave the heist', 'Stay'];
  const askFirst = (isAsked: boolean) => { [map.hidden, ask.hidden] = [isAsked, !isAsked]; };
  askFirst(false);
  map.addEventListener('click', () => {
    if (!isRunning()) return go(mapFrom());
    askFirst(true);
    back.focus();
  });
  leave.addEventListener('click', () => go(mapFrom()));
  back.addEventListener('click', () => {
    back.blur();
    stay();
  });
  panel.addEventListener(PANEL_CLOSED, () => askFirst(false));
  ask.append(says, back, leave);
  panel.querySelector('#new-castle')?.before(map, ask);
}

export function campaignHeist(search: string, store: Pick<Storage, 'getItem' | 'setItem'>, page: CampaignPage, go: (address: string) => void = (address) => location.assign(address)): CampaignHeist | undefined {
  const castle = castleNamed(new URLSearchParams(search).get('castle'));
  if (!castle) return undefined;
  const record = createRecord(store);
  // Its own, whatever was last chosen for free play, which is left as it is.
  const hardness = createHardness(undefined);
  hardness.set(castle.hardness);
  const toMap = () => go(mapFrom());

  offerMap(page.panel, page.underWay, go);
  // The same castle twice would be learnt by heart, and another kind of castle is for free play.
  for (const id of ['start-again', 'choose']) page.panel.querySelector<HTMLElement>(`#${id}`)?.toggleAttribute('hidden', true);

  // What the heist sets out for, while its plan is still whole: leaving early takes away the beats not done.
  let setOut: SetOut | undefined;
  addEventListener('castle opening', () => {
    const { plan, clock } = page.heist();
    if (plan && clock.state === 'waiting') setOut = setOutOf(plan);
  });

  const verdictNow = () => {
    const { plan, end, story } = page.heist();
    return plan && end ? verdictOn(setOut ?? setOutOf(plan), end, castle.frees && story?.freed) : undefined;
  };

  return {
    castle, hardness, name: castle.name, toMap,
    isWon: () => verdictNow()?.isWon ?? false,
    home(told, another) {
      const verdict = verdictNow();
      if (!verdict) return { told, choices: [{ label: 'Try again: another castle', choose: another }, { label: 'Back to the map', choose: toMap }] };
      const deeds = [...(told.deeds ?? []), ...(verdict.why ? [verdict.why] : [])];
      // A plan that was blown was never tried: no stars are lost by it.
      if (page.heist().end?.kind === 'blown') return { told: { ...told, deeds }, choices: [{ ...INSTEAD_OF_THAT, choose: another }, { label: 'Back to the map', choose: toMap }] };
      const had = record.starsOf(castle.id);
      const opened = record.won(castle.id, verdict.stars);
      const own = { ...told, words: `${castle.name} ${verdict.isWon ? 'is won' : 'is not won'}. ${told.words}`, ...(deeds.length ? { deeds } : {}) };
      const again = { label: verdict.isWon ? 'Once more' : 'Try again: another castle', choose: another };
      const back = { label: opened ? `On to ${opened.name}` : 'Back to the map', choose: () => go(verdict.isWon ? mapFrom(castle, had) : mapFrom()) };
      return { told: own, choices: verdict.isWon ? [back, again] : [again, back] };
    },
  };
}
