// A castle of the campaign on the castle's page (`?castle=mousehold`): what is asked for and how hard it is come from the
// list, a try is at a new seed (but where the game is learnt, until it is won), and coming home adds the way back to the map.
import { INSTEAD_OF_THAT } from '../heist/scenes/wentWrong';
import { createHardness, type HardnessChoice } from '../heist/hardness';
import type { HeistPlay } from '../heist/play/heistPlay';
import type { Outcome } from '../tavern/narration';
import { castleNamed, learningTimes, type CampaignCastle } from './castles';
import { asksFirst, type UnderWay } from './leaveAsk';
import { mapFrom } from './links';
import { createRecord, type CampaignRecord } from './record';
import { setOutOf, verdictOn, type SetOut } from './verdict';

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
  /** The seed of the next try: a new one, `fresh`, but where the game is learnt, until it is won, the last one's. */
  seedFor(fresh: number): number;
  /** Whether the last try here that came home was blown: then the next begins inside. */
  wasBlown(): boolean;
  /** Whether the castle has been won before: then another try at it is its story told again. */
  isRetold(): boolean;
  /** Whether the heist that is over won the castle, by its verdict. Nothing is kept by asking. */
  isWon(): boolean;
  /** What came of it, whose stars are kept, for the map to show; and what can be done now. */
  home(told: Outcome, another: () => void): { told: Outcome; choices: { label: string; note?: string; choose(): void }[] };
}

/** The way back to the map in the cog's panel, before *New castle*. While a heist is under way it asks first (leaveAsk.ts). */
export function offerMap(panel: HTMLElement, underWay: UnderWay, go: (address: string) => void = (address) => location.assign(address)): void {
  const map = document.createElement('button');
  map.type = 'button';
  map.id = 'to-map';
  map.textContent = 'Back to the map';
  panel.querySelector('#new-castle')?.before(map);
  asksFirst(panel, map, underWay, () => go(mapFrom()));
}

/** Keeps each try at a castle that came home, at its seed, blown or not: each plan once however often it is asked of (`CampaignRecord.tried`). */
export function triesKept(record: Pick<CampaignRecord, 'tried'>, id: string): (plan: { readonly seed: number } | undefined, isBlown: boolean) => void {
  let kept: object | undefined;
  return (plan, isBlown) => {
    if (!plan || plan === kept) return;
    kept = plan;
    record.tried(id, plan.seed, isBlown);
  };
}

/** The seed of the next try at a castle: `fresh`, but where the game is learnt, until it is won once, the last try's, so that it is the same castle and plan and what was learnt helps (X238). */
export function seedOf(castle: Pick<CampaignCastle, 'id' | 'isLearnt'>, record: Pick<CampaignRecord, 'starsOf' | 'lastAt'>, fresh: number): number {
  const last = record.lastAt(castle.id);
  return castle.isLearnt && record.starsOf(castle.id) === 0 && last ? last.seed : fresh;
}

export function campaignHeist(search: string, store: Pick<Storage, 'getItem' | 'setItem'>, page: CampaignPage, go: (address: string) => void = (address) => location.assign(address)): CampaignHeist | undefined {
  const castle = castleNamed(new URLSearchParams(search).get('castle'));
  if (!castle) return undefined;
  const record = createRecord(store);
  // Its own, whatever was last chosen for free play, which is left as it is.
  const hardness = createHardness(undefined, () => learningTimes(castle, record.blownIn(castle.id)));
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

  const keepTry = triesKept(record, castle.id);
  const verdictNow = () => {
    const { plan, end, story } = page.heist();
    return plan && end ? verdictOn(setOut ?? setOutOf(plan), end, castle.frees && story?.freed) : undefined;
  };

  const isTheSameAgain = () => !Number.isNaN(seedOf(castle, record, NaN));

  return {
    castle, hardness, name: castle.name, toMap,
    seedFor: (fresh) => seedOf(castle, record, fresh),
    wasBlown: () => record.lastAt(castle.id)?.isBlown === true,
    isRetold: () => record.starsOf(castle.id) > 0,
    isWon: () => verdictNow()?.isWon ?? false,
    home(told, another) {
      const verdict = verdictNow();
      if (!verdict) return { told, choices: [{ label: 'Try again: another castle', choose: another }, { label: 'Back to the map', choose: toMap }] };
      const deeds = [...(told.deeds ?? []), ...(verdict.why ? [verdict.why] : [])];
      // Each try is kept: a blown one gives the castle where the game is learnt more time (`LEARNING`), and the next try there
      // begins inside, from the map too; and that castle is the same again until it is won (`seedFor`).
      keepTry(page.heist().plan, page.heist().end?.kind === 'blown');
      // A plan that was blown was never tried: no stars are lost by it.
      if (page.heist().end?.kind === 'blown') return { told: { ...told, deeds }, choices: [{ ...INSTEAD_OF_THAT, ...(isTheSameAgain() && { note: `Try ${castle.name} again` }), choose: another }, { label: 'Back to the map', choose: toMap }] };
      const had = record.starsOf(castle.id);
      const opened = record.won(castle.id, verdict.stars);
      const own = { ...told, words: `${castle.name} ${verdict.isWon ? 'is won' : 'is not won'}. ${told.words}`, ...(deeds.length ? { deeds } : {}) };
      const again = { label: verdict.isWon ? 'Once more' : 'Try again: another castle', choose: another };
      const back = { label: opened ? `On to ${opened.name}` : 'Back to the map', choose: () => go(verdict.isWon ? mapFrom(castle, had) : mapFrom()) };
      return { told: own, choices: verdict.isWon ? [back, again] : [again, back] };
    },
  };
}
