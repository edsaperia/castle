// The change from one scene of a heist to the next, played on the castle's page: what the scene was for is seen to be
// done, the plan on the tavern's table shows how far they have got, and then it is down into the drawing and in to whoever
// is next (Ed, 2026-12-27: "they should be a bit more cinematic, and they give the player a chance to breathe and
// reorient"; "The scene cuts could go via the blueprint, which is kind of a progress bar?"). The heist's clock stands still
// meanwhile. The page asks it each picture where the camera is, where the player is, and what the paws do.
import { isWorn } from '../../play/carry';
import type { Board } from '../telling/board';
import type { Doing } from '../../crew/acts';
import { mixLimb } from '../../crew/acts';
import type { Limb, Pose } from '../../crew/motion';
import type { FollowView } from '../../player/followCamera';
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import { phonePage } from '../../player/drawnPage';
import { STAND_STILL, type Player } from '../../player/movement';
import type { View, Walk } from '../../player/walk';
import { metres } from '../../scale';
import type { ThingKind } from '../../play/carry';
import type { CrewName } from '../ask';
import type { CutKind } from '../cuts';
import type { Carried, ThingToTake } from '../live';
import { tallerBy } from '../../crew/storybook/together';
import { GREETS, type Freed } from '../friend';
import type { GuardBody } from '../../guards/guards';
import { byTheCollar, type Collar } from './collar';
import type { Escape, Escapes } from './escapes';
import { labelOf } from '../crewNames';
import type { Answer } from '../offering';
import { canAnswer, wayMeant, type Asks } from './offerButtons';
import { createPlanView, type Inked } from './planView';
import type { Progress } from './progress';
import type { ChestAt } from '../chestBy';
import { climbOut, comesOutOf } from '../climbOut';
import { downTheTower, type Tower } from './bellTower';
import { shotOfThing, type LootShot, type Seen } from './lootShots';
import { clearTo, closingShot, ease, openingShot, shotOfTwo, type Shot } from './shots';
import { createPlanClock, FREED, paceOf, RUBS_FOR, timelineOf, toRead, TOLD, type Part, type PlanClock, type Timeline } from './timeline';

/** A change, as the heist asks for it. */
export interface Change {
  readonly from: CrewName;
  /** Whoever is next; nobody, at the end of a heist. */
  readonly to?: CrewName;
  /** Who gets away now, each with the best of what they carry. Those with no way out in this castle's shots are left out. */
  readonly escapes?: readonly { readonly who: CrewName; readonly load?: ThingToTake; readonly words: string }[];
  /** How the picture goes over to the plan, and from the castle to whoever is next. */
  readonly kind: CutKind;
  readonly side: 'left' | 'right';
  readonly isLate: boolean;
  /** How many changes there have been in this heist before it. */
  readonly before?: number;
  /** Its end has been seen already; and the offer between rounds, after which the same one goes on. */
  readonly isSeen?: boolean;
  readonly isOffer?: boolean;
  /** The offer is answered on the plan, by a press: what its two buttons say. It is held until then. */
  readonly asks?: Asks;
  /** The first of the way is told as the picture opens on them, and not again what the scene is for, which was told on the plan. */
  readonly tellsTheWay?: boolean;
  /** Whoever is next begins in the sky, by a flight of their own. */
  readonly isFlown?: boolean;
  /** Whoever is next goes on at once where this one left off: a cut to them, and no plan. */
  readonly isStraightOn?: boolean;
  /** Whoever is next is in this chest as they are found, and climbs out of it to where they begin. */
  readonly climbsOutOf?: ChestAt;
  /** What the scene was for, if that is a thing: it is taken now, and seen to be. */
  readonly thing?: ThingToTake;
  /** Or if it is a friend, who comes out now. */
  readonly friend?: Freed;
  /** The next scene is for the bell tower: it is seen first, from under the bells as they are struck, down to what is to be had there. */
  readonly tower?: Tower;
  /** Before an offer: the best that the next round has, where it stands, and what is said of it. */
  readonly stake?: { readonly seen: Seen; readonly kind?: ThingKind; readonly turn?: number; readonly words: string; readonly isPrize: boolean };
  /** Something is taken by one who goes straight on: that is seen, and nothing else. */
  readonly isTake?: boolean;
  /** And kept in their paws after, to be walked out with. */
  readonly isKept?: boolean;
  /** Where the game is learnt: the thing that is taken stays in the paws, with its line, until a press (#161). */
  readonly holds?: boolean;
  /** Said as their face is seen, where nothing is taken then. */
  readonly says?: string;
  /** In the middle of a scene: nobody has got anywhere, but the plan has another line now, and goes on with whoever it is. */
  readonly isBend?: boolean;
  /** The plan is blown: a guard has whoever ran by the collar, and there the picture stops, and stays. */
  readonly isStopped?: boolean;
  readonly progress: Progress;
  /** And what lies on the plan, with what is told of the next scene as it is drawn there: a step for each of `phrases`. */
  readonly board: Board;
  /** What the narrator says: of the scene just done, and of the next. */
  readonly words: readonly [done: string, next: string];
  /** The second of them as it is told, a phrase at a time (../telling/). */
  readonly phrases?: readonly string[];
}

/** The narrator's line, for whoever speaks it: `hold` has the plan stay for at least so many seconds from its beginning. */
export interface Says { readonly words: string; readonly to?: CrewName; hold(seconds: number): void }

export interface ScenesPage {
  /** The pictures of the table that the plan lies on, of the tavern they set out from; else the smoky corner's. */
  readonly table?: { readonly slant: string; readonly above: string };
  level(): Level | undefined;
  /** How large a thing is, and what stands about it, for a shot of it. */
  aboutThing?(kind: ThingKind, at: Seen['at'], turn?: number): Pick<Seen, 'size' | 'around'>;
  /** Where the paws are, as drawn. */
  paws(): { x: number; y: number; z: number };
  /** How the arms must be for the paws to be on a thing, for somebody who stands and faces so. */
  reach(player: Player, facing: number, at: { x: number; y: number; z: number }, lean: number): readonly [Limb, Limb];
  /** Whether whoever is played has a movement of this name (src/crew/storybook/), which only the storybook ones have. */
  can(movement: string): boolean;
  /** Where a crown sits on the head, as drawn. */
  head(): { x: number; y: number; z: number; turn: number };
  /** How each of the crew gets away in this castle, as far as they have been found. */
  escapes(): Escapes | undefined;
  /** The player is one of the crew, there, for the length of a shot. */
  become(who: CrewName, at: { x: number; y: number; z: number; yaw: number }): void;
  /** A cart or a hole in the ground, at a place, or neither. */
  prop(kind: Escape['prop'], at?: { x: number; y: number; z: number; yaw: number; pitch: number; count?: number }): void;
  /** The great bell is struck, if the castle's clock has one. */
  strikes(): void;
  /** A guard of the castle's own, as he is now, or none. */
  guard(body: GuardBody | undefined): void;
  /** The picture stops: nothing more of the castle is drawn, or heard. */
  stops(): void;
  /** The player becomes the next of the crew, unseen under the plan. */
  goOn(): void;
  /** Whether the next scene's minigame is still being placed: then the plan stays for it, but for no more than `PLACING_WAIT`. */
  isPlacing?(): boolean;
  /** The picture opens on whoever goes on, and the first of their way is to be told. */
  opens(): void;
  /** The offer is answered. Whether this change goes on: else another begins at once. */
  answer(way: Answer): boolean;
  /** It is over, and the heist goes on; or it is the end of the heist, whose plan stays on the picture until `stop`. */
  over(isEnd: boolean): void;
}

/** Another of the crew in a scene, who walks and acts in it. */
export interface Cast { readonly who: CrewName; readonly at: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }; readonly vx: number; readonly vz: number; readonly doing: Doing }

export interface Scenes {
  readonly isPlaying: boolean;
  /** The picture has stopped, and is to stay as it is. */
  readonly isStopped: boolean;
  /** What part of the change is shown, for the page and the checks. */
  readonly part: Part | undefined;
  /** The body is posed as this picture has it: a crown goes on that head, and not where the head was in the picture before. */
  posed(): void;
  begin(change: Change, from: View, player: Player, facing: number): void;
  /** Somebody else in the picture, who moves in it: in place of where the heist has them. */
  readonly cast: Cast | undefined;
  /** Lets time pass, and moves the player's body while it is acted. */
  advance(seconds: number, walk: () => Walk): void;
  /** Where the camera was over the castle, once a change has ended there. */
  readonly over: FollowView | undefined;
  readonly doing: Doing;
  readonly facing: number | undefined;
  /** The pose, with what the scene has its arms and head do. */
  pose(own: Pose): Partial<Pose> | undefined;
  view(own: FollowView): FollowView;
  /** Where the little light they carry is held, to be seen by: before the face, from the camera's side. */
  light(seen: View, body: View): View;
  /** The picture just drawn is to be copied, and gone from by this transition; asked once each time. */
  takeCut(): { readonly kind: CutKind; readonly name: string; readonly side: 'left' | 'right' } | undefined;
  /** Straight to the end of it; or where it asks something, to that. */
  skip(): void;
  /** The offer is on the plan, and waits for a press; and that press, for the checks. */
  readonly isAsking: boolean;
  answer(way: Answer): void;
  /** Says a line over the castle's picture for so long, outside a change: the first goal, in the air. */
  tell(words: string, who: CrewName, seconds: number, isAloud?: boolean): void;
  stop(): void;
  /** For the checks: puts it on to a time, and never back, for whoever is next is played by then. */
  seek(time: number): void;
  readonly time: number;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** The blueprint is turned an eighth from the plan (src/castle/blueprint.ts). */
const EIGHTH = Math.PI / 4;

/** Their own movement for it, in seconds from when they stand at the table: the paws close on it, it is put away, it is gone; and all of it, after so long to step up. */
const OWN = { taken: 0.55, held: 1.65, gone: 0.42, all: 3.1, steps: 0.55 } as const;
/** How far before each of them the thing is in that, and the heights of table that it is made for, in metres. */
const REACHES: Readonly<Record<CrewName, number>> = { fox: metres(0.53), mouse: metres(0.39), bat: metres(0.45), dachshund: metres(0.53) };
const TABLES = [0.5, 1] as const;
/** Got to a place with nothing to take: a look about, and the next one is waved on. */
const LOOKS = 0.55;
/** Taking the thing without that, in seconds from the beginning: the paws out, on it, up with it before the chin, a look at it, and away. */
const TAKING = { reaches: [0.4, 0.95], lifts: [1, 1.45], away: [2.2, 2.65], crowns: [1.75, 2.3], all: 2.9 } as const;
/** The crown is smaller on a head than on its stand: as the prototypes have it. */
export const WORN = 0.4;
/** How a thing is held to be looked at, and how it is put away, under the cloak. */
const HELD: readonly [Limb, Limb] = [{ swing: 1.25, spread: 0.0, bend: 1.05 }, { swing: 1.25, spread: 0.0, bend: 1.05 }];
const AWAY: readonly [Limb, Limb] = [{ swing: 0.15, spread: 0.15, bend: 0.5 }, { swing: -0.7, spread: 0.35, bend: 1.5 }];
const CROWNING: Limb = { swing: 2.6, spread: 0.1, bend: 0.9 };
/** How far ahead of the paws a thing is held, clear of the muzzle. */
export const AHEAD: Readonly<Record<CrewName, number>> = { fox: metres(0.06), mouse: metres(0.06), bat: metres(0.06), dachshund: metres(0.16) };
/** How near one stands to a thing to take it, the nearest first, and the body's own half width with a little over. */
const [ARMS, BODY] = [[0.4, 0.48, 0.58, 0.7, 0.85].map(metres), 0.14];
/** Up to it at a walk, in grid units a second, but never for longer than this. */
const [STEPS, LONGEST] = [0.75, 0.85];
/** A friend let out, in seconds: the other steps back, they come out, and they greet each other, and speak. */
const GREETING = { back: [0.1, 0.9], comes: [0.6, 2], greets: 2.1 } as const;
/** A press sooner than this is a thumb still walking, in seconds. */
const TOO_SOON = 1;
const DRAWN = 2.2;
/** After a phrase of what is to come, before the next, in seconds. */
const BREATH = 0.15;
/** Under a change: that it can be hurried, and, where a thing taken is held in sight, that it waits for a press. */
const [SKIP, GO_ON] = ['Press to skip', 'Press to go on'];
/** The longest that the plan stays for a minigame still being placed for the scene after it, in seconds (#267). */
export const PLACING_WAIT = 3;
/** The paw inks the one of an offer's ways that is chosen in this, in seconds. */
const INKING = 1.15;
/** From one who is away to the next: each of a film's ways in turn. */
const AWAYS: readonly CutKind[] = ['iris', 'wipe', 'straight', 'wipe'];
/** How long what is told on the plan besides takes. */
const toldIn = ({ isGiving, sprung, caught }: Progress): number => (caught?.isNew ? TOLD.leadsOff : sprung || isGiving ? TOLD.gives : 0);
/** And how long the line that was planned is rubbed out for, after a scene that went another way. */
const rubsFor = ({ bend }: Progress): number => (bend && !bend.isMidway ? RUBS_FOR : 0);
/** The share of its taking at which a thing is said to be ours. */
const SAID_AT = 0.36;
/** The picture has stood still for so long, in seconds, before anything is said. */
const SILENT = 0.55;
/** How much nearer the roofs it comes, once the lines are the real castle's. */
const NEARER = 0.22;
const within = ([from, to]: readonly [number, number], x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

export function createScenes(page: ScenesPage, canvas: HTMLCanvasElement, body: HTMLElement = document.body): Scenes {
  let answered: Answer | undefined;
  const planView = createPlanView(canvas, page.table, (way) => { if (isReady()) answered = way; });
  const says = document.createElement('p');
  says.id = 'heist-says';
  says.setAttribute('role', 'status');
  says.hidden = true;
  const skipWords = document.createElement('p');
  skipWords.id = 'heist-skip';
  skipWords.textContent = SKIP;
  skipWords.hidden = true;
  body.append(says, skipWords);

  let change: Change | undefined;
  let timeline: Timeline | undefined;
  let time = 0;
  let part: Part | undefined;
  /** Which piece of the timeline is shown, and the escape it is, if it is one. */
  let index = 0;
  let escape: Escape | undefined;
  /** At the end of a heist, the finished plan is held until the tavern is there. */
  let isHeldAtEnd = false;
  /** A thing taken is held in sight until a press, and that press has come. */
  let isLetGo = false;
  /** The offer has still to be answered; and whether the change that begins follows on from an answer, with the plan there already. */
  let isToAnswer = false;
  let isHurried = false;
  /** Which of its buttons has been pressed, if one was before it could be had. */
  let meant: Answer | undefined;
  /** Since when it could be answered, and since when it has been, in seconds of the change that go on while the plan is held. */
  let [heldFor, inking, shownFor] = [0, 0, 0];
  /** How long the plan has stayed for a minigame still being placed, in seconds. */
  let waited = 0;
  let chose: Answer | undefined;
  let followsAnswer = false;
  let left: FollowView | undefined;
  /** The picture as it was when a change began, until that is copied; and the end of one that is blown. */
  let before: View | undefined;
  let collar: Collar | undefined;
  let tower: Shot | undefined;
  let stake: LootShot | undefined;
  /** The player and the camera as they were, where one stands to take the thing, and which way that faces. */
  let start: { player: Player; facing: number } | undefined;
  let stand: { x: number; z: number; yaw: number } | undefined;
  /** The arms out to the thing, how far between the ways of holding them, and the thing's place beside the paws as they take it. */
  let arms: readonly [Limb, Limb] | undefined;
  let holding: { out: number; up: number; away: number; on?: number } = { out: 0, up: 0, away: 0 };
  /** Whether it is taken by their own movement; and the table's height over their feet, in metres. */
  let own: { readonly table: number } | undefined;
  let grip: { x: number; y: number; z: number } | undefined;
  let cast: Cast | undefined;
  let closing: Shot | undefined;
  let opening: Shot | undefined;
  let cut: ReturnType<Scenes['takeCut']>;
  let isGoneOn = false;
  let doing: Doing = {};
  let facing: number | undefined;
  /** The player, as they are now: whoever is next, once the plan is shown. */
  let here: Player | undefined;
  /** The plan's own clock, in this change. */
  let clock: PlanClock | undefined;
  /** Which phrase of what is to come is told, since when, for how long it is said, or read, and how far it has been drawn. */
  let phrase = { nth: -1, since: 0, lasts: 0, drawn: 0 };
  /** The time on the plan, in seconds, while it is there; and whether what is to come is told by now. */
  const planTime = () => time - timeline!.startOf(index);
  const isTelling = () => clock !== undefined && planTime() >= clock.begins;

  /** The words are gone: told to the window too, for a narrator who holds other lines back for them. */
  const hush = () => { says.hidden = true; globalThis.dispatchEvent?.(new CustomEvent<Says>('heist-says', { detail: { words: '', hold() {} } })); };
  const say = (words: string, who = change?.to) => {
    if (says.hidden ? !words : says.textContent === words) return;
    if (!words) return hush();
    says.textContent = words;
    says.hidden = false;
    if (!change) return;
    const began = time;
    const own = change;
    const detail: Says = { words, to: who, hold: (seconds) => {
      if (change !== own || !timeline || part !== 'plan') return;
      const till = began - timeline.startOf(index) + seconds + BREATH;
      if (own.phrases && isTelling()) {
        // Said out, with a breath after it.
        phrase = { ...phrase, lasts: Math.max(drawnIn(own, phrase.nth), seconds + BREATH) };
        stayFor(own);
      } else {
        if (isTelling()) clock!.staysTill(Math.max(clock!.seconds, till)); else clock!.hears(till);
        timeline = timed(own);
      }
    } };
    globalThis.dispatchEvent?.(new CustomEvent<Says>('heist-says', { detail }));
  };

  /** A phrase with a line drawn as it is said takes at least so long, in seconds, however few its words; and each is there to be read, where nobody says it. */
  const drawnIn = ({ board: { steps } }: Change, nth: number) => (steps[nth] && steps[nth].line.length + steps[nth].side.length > 0 ? DRAWN : 0);
  const readIn = (own: Change, nth: number) => Math.max(drawnIn(own, nth), toRead(own.phrases![nth]));
  /** The plan stays until the last phrase has been told: as long as this one takes, and time to read the rest. */
  function stayFor(own: Change) {
    clock!.staysTill(phrase.since - timeline!.startOf(index) + phrase.lasts + own.phrases!.reduce((sum, _, nth) => sum + (nth > phrase.nth ? readIn(own, nth) : 0), 0));
    timeline = timed(own);
  }
  /** What is to come, a phrase after another. */
  function tellOn(own: Change) {
    const { phrases } = own;
    if (!phrases?.length) return say(own.words[1]);
    if (phrase.nth >= 0 && (time < phrase.since + phrase.lasts || phrase.nth >= phrases.length - 1)) return;
    const nth = phrase.nth + 1;
    phrase = { nth, since: time, lasts: readIn(own, nth), drawn: 0 };
    stayFor(own);
    say(phrases[nth]);
  }

  const carry = (to: Carried | undefined) => { if (change?.thing) change.thing.carried = to; };
  /** The escapes that this castle has shots of. */
  const shotsOf = (own: Change) => (own.escapes ?? []).flatMap(({ who, load, words }) => { const shot = page.escapes()?.[who]; return shot ? [{ shot, load, words }] : []; });
  let shots: ReturnType<typeof shotsOf> = [];
  /** Asked of the device each time, for it can be changed. */
  const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stakeSeen = ({ seen, kind, turn }: NonNullable<Change['stake']>): Seen => ({ ...seen, ...(kind && page.aboutThing?.(kind, seen.at, turn)) });
  const timed = (own: Change) => timelineOf({ hasThing: own.thing !== undefined, hasFriend: own.friend !== undefined, isLate: own.isLate, before: own.before ?? 0, isSeen: own.isSeen ?? false, isOffer: own.isOffer ?? false, hasStake: own.stake !== undefined, isAnswered: followsAnswer, isStill: isStill(), isBend: own.isBend ?? false, isStopped: own.isStopped ?? false, isTake: own.isTake ?? false, hasBells: own.tower !== undefined, isFlown: own.isFlown ?? false, isStraightOn: own.isStraightOn ?? false, plan: clock!.seconds, escapes: shots.map(({ shot }) => shot.seconds), isEnd: own.to === undefined, isKept: own.says !== undefined, climbsOut: own.climbsOutOf !== undefined && !isStill() });

  /** Nothing of an escape is left in the picture. */
  function putAway() {
    const done = shots;
    clear();
    clears = () => {
      carry(undefined);
      for (const { load } of done) if (load) load.carried = undefined;
      page.prop(undefined);
    };
    escape = undefined;
    // While a cut is taken, the picture before it has still to be drawn, to be copied: a cart went from under the mouse in it.
    if (!isTaking) clear();
  }
  let clears: (() => void) | undefined;
  let isTaking = false;
  function clear() {
    clears?.();
    clears = undefined;
  }

  function goOn() {
    if (isGoneOn) return;
    isGoneOn = true;
    cast = undefined;
    carry(undefined);
    putAway();
    [doing, facing, arms] = [{}, undefined, undefined];
    page.goOn();
  }

  function stop() {
    carry(undefined);
    putAway();
    if (collar) page.guard(undefined);
    [collar, before, tower, stake] = [undefined, undefined, undefined, undefined];
    [shots, isHeldAtEnd, index, cast, isLetGo] = [[], false, 0, undefined, false];
    phrase = { nth: -1, since: 0, lasts: 0, drawn: 0 };
    [isToAnswer, isHurried, answered, chose, meant, heldFor, inking, shownFor, waited] = [false, false, undefined, undefined, undefined, 0, 0, 0, 0];
    planView.hide();
    if (!says.hidden) hush();
    skipWords.hidden = true;
    body.classList.remove('in-change', 'heist-ended', 'heist-stopped', 'change-opens');
    [change, timeline, part, closing, opening, cut, start, stand, arms, grip, doing, facing, own] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, {}, undefined, undefined];
    holding = { out: 0, up: 0, away: 0 };
    begins = undefined;
  }

  function finish() {
    if (!change || isHeldAtEnd) return;
    if (change.to === undefined) {
      // The plan stays, as far as they got, until the table is under it; or, blown, the picture that has stopped.
      if (change.isStopped) reach('stopped');
      else if (part !== 'plan') { time = timeline!.startOf(timeline!.pieces.length - 1); index = timeline!.pieces.length - 1; reach('plan'); }
      if (!change.isStopped) drawPlan('plan', 1, clock!.seconds);
      isHeldAtEnd = true;
      body.classList.add('heist-ended');
      skipWords.hidden = true;
      page.over(true);
      return;
    }
    goOn();
    // Hurried on before they were out.
    if (begins && change.to && here && Math.hypot(here.x - begins.x, here.y - begins.y, here.z - begins.z) > 0.01) page.become(change.to, begins);
    const from: FollowView | undefined = change.isFlown && !change.isStraightOn ? { ...over(NEARER), distance: 10, isFirstPerson: false } : undefined;
    stop();
    left = from;
    page.over(false);
  }

  /** Where to stand to take a thing: as near as the arms want, where nothing is in the way there or on the way there. */
  function standBy(level: Level, player: Player, { at }: ThingToTake): { x: number; z: number; yaw: number } {
    const isFree = (x: number, z: number) => level.nearest(x, z, player.y + 0.2, player.y + 0.6, BODY) === undefined;
    const isOpen = (x: number, z: number) => {
      const steps = Math.ceil(Math.hypot(x - player.x, z - player.z) / 0.08);
      for (let i = 1; i <= steps; i++) if (!isFree(mix(player.x, x, i / steps), mix(player.z, z, i / steps))) return false;
      return true;
    };
    const sees = (x: number, z: number) => {
      const from = player.y + metres(0.85);
      const [dx, dy, dz] = [at.x - x, at.y + metres(0.1) - from, at.z - z];
      const long = Math.hypot(dx, dy, dz);
      return (level.cast?.(x, from, z, dx / long, dy / long, dz / long, long)?.distance ?? long) > long - metres(0.1);
    };
    let best = { x: player.x, z: player.z };
    let least = (own ? Math.abs(Math.hypot(player.x - at.x, player.z - at.z) - REACHES[change!.from]) * 6 + 0.8 : Math.hypot(player.x - at.x, player.z - at.z) * 2) + (sees(player.x, player.z) ? 0 : 0.6);
    for (const far of own ? [1, 0.88, 1.15, 0.75, 1.3].map((k) => REACHES[change!.from] * k) : ARMS) {
      for (let i = 0; i < 24; i++) {
        const round = (i / 24) * 2 * Math.PI;
        const [x, z] = [at.x + Math.sin(round) * far, at.z + Math.cos(round) * far];
        // Not over the back of a chair, though the arms would reach.
        const worse = (own ? Math.abs(far - REACHES[change!.from]) * 6 + 0.8 : far * 2) + Math.hypot(x - player.x, z - player.z) * 0.35 + (sees(x, z) ? 0 : 0.6);
        if (worse < least && isOpen(x, z)) [best, least] = [{ x, z }, worse];
      }
    }
    return { ...best, yaw: Math.atan2(best.x - at.x, best.z - at.z) };
  }

  /** How far it bends to a thing that is further off than its arms are long. */
  const leaning = ({ at }: ThingToTake) => (stand ? Math.min(0.7, Math.max(0, Math.hypot(stand.x - at.x, stand.z - at.z) - ARMS[1]) * 3) : 0);

  /** A friend comes out of their cell to whoever let them out, and they greet each other. */
  function meet(walk: Walk, { who, from, to, stands, words }: Freed, t: number, seconds: number) {
    const back = ease(within(GREETING.back, t));
    const [x, z] = [mix(start!.player.x, stands.x, back), mix(start!.player.z, stands.z, back)];
    walk.advance(seconds, STAND_STILL, (player) => ({ ...player, x, z, vx: seconds > 0 ? (x - player.x) / seconds : 0, vz: seconds > 0 ? (z - player.z) / seconds : 0, standing: true }));
    facing = start!.facing + wrap(stands.yaw - start!.facing) * ease(within([0, 0.7], t));
    const comes = within(GREETING.comes, t);
    const at = { ...to, x: mix(from.x, to.x, comes), z: mix(from.z, to.z, comes) };
    const [vx, vz] = seconds > 0 && cast ? [(at.x - cast.at.x) / seconds, (at.z - cast.at.z) / seconds] : [0, 0];
    // Both begin a hug in the same picture. To a bow, the other only looks on.
    const isMeeting = t >= GREETING.greets;
    const [play, other] = [GREETS[who], change!.from];
    const greeting = (one: CrewName, beside: CrewName): Doing => ({ feels: 'delighted', ...(isMeeting && (play === 'hug' || one === who) ? { play, beside: tallerBy(one, beside) } : {}) });
    doing = greeting(other, who);
    cast = { who, at, vx, vz, doing: greeting(who, other) };
    if (isMeeting) say(words, who);
  }

  /** The scene's end, acted. */
  function act(walk: Walk, seconds: number) {
    if (!change || !start || !timeline) return;
    if (change.friend) return meet(walk, change.friend, (time / timeline.pieces[index].seconds) * FREED, seconds);
    const pace = timeline.pieces[index].seconds / (change.thing ? (own ? OWN.all : TAKING.all) : 2.1);
    const t = time / pace;
    const { thing } = change;
    if (!thing || !stand) {
      // Nothing to take: a look round, as whoever has got where they were going.
      walk.advance(seconds, STAND_STILL, (player) => ({ ...player, vx: 0, vz: 0, crouching: false }));
      [doing, facing] = [change.isKept ? { isCarrying: true, feels: 'delighted' } : t < LOOKS || !page.can('wave on') ? { play: 'look', feels: 'sly' } : { play: 'wave on', feels: 'sly' }, start.facing];
      return;
    }
    const steps = own ? OWN.steps : Math.min(LONGEST, Math.max(0.35, Math.hypot(stand.x - start.player.x, stand.z - start.player.z) / STEPS));
    const k = Math.min(1, t / steps);
    const smooth = k * k * (3 - 2 * k);
    const [x, z] = [mix(start.player.x, stand.x, smooth), mix(start.player.z, stand.z, smooth)];
    walk.advance(seconds, STAND_STILL, (player) => ({ ...player, x, z, vx: seconds > 0 ? (x - player.x) / seconds : 0, vz: seconds > 0 ? (z - player.z) / seconds : 0, standing: true }));
    facing = start.facing + wrap(stand.yaw - start.facing) * ease(t / steps);
    if (own) {
      const since = t - steps;
      const [isTaking, isAway] = [since >= 0 && since < OWN.held, since >= OWN.held && !change.isKept];
      doing = isTaking ? { play: 'take', tableAt: own.table, feels: since > 0.9 ? 'delighted' : 'sly' } : isAway ? { play: 'put away', feels: 'sly' } : { feels: 'sly', ...(since >= OWN.held && { isCarrying: true }) };
      if (since < OWN.taken) return carry({ ...thing.at, turn: thing.turn ?? 0, size: 1 });
      if (isAway && since >= OWN.held + OWN.gone) return carry(undefined);
      // Between the paws, from where it was beside them as they closed on it.
      const paws = page.paws();
      grip ??= { x: thing.at.x - paws.x, y: thing.at.y - paws.y, z: thing.at.z - paws.z };
      const [up, away] = [ease((since - OWN.taken) / 0.5), isAway ? ease((since - OWN.held) / OWN.gone) : 0];
      const far = AHEAD[change.from] * (1 - away);
      return carry({
        x: paws.x + mix(grip.x, -Math.sin(facing) * far, up), y: paws.y + mix(grip.y, -metres(0.03), up), z: paws.z + mix(grip.z, -Math.cos(facing) * far, up),
        turn: (thing.turn ?? 0) + Math.max(0, since - 1) * 0.8, size: 1 - away * 0.85,
      });
    }
    arms ??= page.reach({ ...start.player, x: stand.x, z: stand.z }, stand.yaw, { ...thing.at, y: thing.at.y + metres(0.05) }, leaning(thing));
    holding = { out: ease(within(TAKING.reaches, t)), up: ease(within(TAKING.lifts, t)), away: change.isKept ? 0 : ease(within(TAKING.away, t)) };
    doing = { feels: t > TAKING.lifts[0] ? 'delighted' : 'sly' };
    const { up, away } = holding;
    if (t < TAKING.lifts[0]) return carry({ ...thing.at, turn: thing.turn ?? 0, size: 1 });
    // The crown goes on the head, and stays there.
    if (isWorn(thing.kind) && t > TAKING.lifts[1]) {
      const [paws, head] = [page.paws(), page.head()];
      const on = ease(within(TAKING.crowns, t));
      const way = { x: -Math.sin(facing) * metres(0.06), z: -Math.cos(facing) * metres(0.06) };
      holding.away = 0;
      holding.on = on;
      return carry({ x: mix(paws.x + way.x, head.x, on), y: mix(paws.y, head.y, on) + metres(0.12) * Math.sin(Math.PI * on), z: mix(paws.z + way.z, head.z, on), turn: facing, size: mix(1, WORN, on) });
    }
    if (away >= 1) return carry(undefined);
    // Where it is beside the paws as they close on it, and then between them and a little ahead.
    const paws = page.paws();
    grip ??= { x: thing.at.x - paws.x, y: thing.at.y - paws.y, z: thing.at.z - paws.z };
    const ahead = AHEAD[change.from] - away * metres(0.3);
    carry({
      x: paws.x + mix(grip.x, -Math.sin(facing) * ahead, up), y: paws.y + mix(grip.y, change.from === 'dachshund' ? metres(0.05) : -metres(0.04), up), z: paws.z + mix(grip.z, -Math.cos(facing) * ahead, up),
      turn: (thing.turn ?? 0) + Math.max(0, t - TAKING.lifts[1]) * 0.8, size: 1 - away * 0.9,
    });
  }

  /** Puts the crown on the head of whoever gets away with it. */
  let wear: (() => void) | undefined;
  /** One of them getting away, at so many seconds of it. */
  function getAway(walk: Walk, t: number, seconds: number) {
    if (!escape || !timeline) return;
    const { body: at, doing: does, load, prop } = escape.at(t);
    const next = escape.at(t + 0.05).body;
    walk.advance(seconds, STAND_STILL, (player) => ({ ...player, x: at.x, y: at.y, z: at.z, yaw: at.yaw, vx: at.rides ? 0 : (next.x - at.x) / 0.05, vz: at.rides ? 0 : (next.z - at.z) / 0.05, crouching: at.crouching ?? false, vy: at.vy, standing: at.standing }));
    // It is where the shot has it, whole ticks or not.
    [doing, facing] = [does, at.yaw];
    page.prop(escape.prop, prop);
    const own = shots[timeline.pieces[index].which].load;
    if (!own) return;
    if (isWorn(own.kind)) wear = () => { own.carried = { ...page.head(), size: WORN }; };
    else if (load === 'paws') {
      const paws = page.paws();
      const far = AHEAD[escape.who];
      own.carried = { x: paws.x - Math.sin(at.yaw) * far, y: paws.y, z: paws.z - Math.cos(at.yaw) * far, turn: at.yaw, size: 1 };
    } else own.carried = { x: load.x, y: load.y, z: load.z, turn: load.yaw, size: 1 };
  }

  /** Where whoever is in a chest begins, once they are out of it: in it until then. */
  let begins: Player | undefined;
  /** Out of the chest, seen from where the picture has begun: it was worked out for where they are to stand. */
  function comeOut(walk: Walk, chest: ChestAt, share: number, seconds: number) {
    const to = begins ??= walk.player;
    const at = climbOut(chest, to, share);
    facing = at?.facing;
    doing = at ? { feels: at.standing ? 'sly' : 'delighted' } : {};
    walk.advance(seconds, STAND_STILL, () => (at ? { ...to, x: at.x, y: at.y, z: at.z, vx: 0, vz: 0, vy: at.vy, standing: at.standing, crouching: at.crouching } : to));
  }

  /** The end of a plan that is blown: he has them, and at the height of it the picture stops. */
  function stopping(walk: Walk, now: { part: Part; share: number; seconds: number; index: number }, seconds: number) {
    if (now.index !== index) { index = now.index; reach(now.part); }
    if (part === 'stopped') return say(now.share * now.seconds > SILENT ? change!.words[0] : '', 'fox');
    const { player, guard } = collar!.at(time);
    walk.advance(seconds, STAND_STILL, () => player);
    [doing, facing] = [{ feels: 'afraid' }, player.yaw];
    page.guard(guard);
  }

  /** Straight over the place of whoever is next, so high that so much of the castle is in sight, or nearer by a share. */
  function over(nearer: number): View {
    const [u, v] = change!.progress.next?.at ?? change!.progress.pawns.find(({ who }) => who === change!.from)?.at ?? [0, 0];
    return { x: (u + v) * Math.SQRT1_2, z: -(v - u) * Math.SQRT1_2, y: (planView.tall / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) * (1 - nearer), yaw: -EIGHTH, pitch: -Math.PI / 2 };
  }

  /** The plan, at a share of its part; and `at` a time of its own. */
  function drawPlan(now: Part, share: number, at = part === 'plan' ? planTime() : 0) {
    if (now === 'above') return planView.drawOver(over(share * NEARER), 1 - ease(share / 0.8));
    const steps = change!.board.steps.length;
    // As it was drawn it stays, though the voice takes longer over it than was thought.
    if (phrase.nth >= 0) phrase = { ...phrase, drawn: Math.max(phrase.drawn, Math.min(1, (time - phrase.since) / Math.max(phrase.lasts, 1e-3))) };
    const inked: Inked = now === 'down' ? { ...clock!.drawn(Infinity), on: 1, step: steps - 1, share: 1, table: 1 - within([0.55, 1], share), ...(chose && { chosen: { way: chose, share: 1 } }) }
      : { ...clock!.drawn(at), step: phrase.nth, share: phrase.drawn, table: 1, ...(isToAnswer && answered && { chosen: { way: answered, share: Math.min(1, inking / INKING) } }) };
    planView.draw(now === 'down' ? share : 0, inked, time);
  }

  /** The last of the plan, at which an offer waits. */
  const asksAt = () => { const i = timeline!.pieces.findIndex((one) => one.part === 'plan'); return timeline!.startOf(i) + timeline!.pieces[i].seconds - 1e-3; };

  /** Where a thing taken is held in sight until a press: the end of the closing shot that shows it. */
  const heldAt = () => { const i = timeline!.pieces.findIndex((one) => one.part === 'closing'); return timeline!.startOf(i) + timeline!.pieces[i].seconds - 1e-3; };
  const isHolding = () => change?.holds === true && change.thing !== undefined && !isLetGo && timeline !== undefined && timeline.pieces.some((one) => one.part === 'closing');

  /** At once to the next: the end of a change between scenes, or the next of those who are getting away. */
  function skip() {
    if (!change || !timeline || isHeldAtEnd) return;
    // Held in sight: it cannot be hurried before it is in the paws, and a press then lets it go on, from the end of the shot that holds it.
    if (isHolding()) {
      if (time >= heldAt() - 1e-6) [isLetGo, skipWords.textContent] = [true, SKIP];
      return;
    }
    // It only hurries the drawing of the two ways on, and never chooses.
    if (isToAnswer) { [time, isHurried] = [Math.max(time, asksAt()), true]; return; }
    if (change.isStopped && part === 'caught') return;
    const isShot = change.to === undefined && index < timeline.pieces.length - 1;
    if (isShot) time = Math.max(time, timeline.startOf(index + 1));
    else finish();
  }
  const drawnPage = phonePage();
  /** The offer can be answered: both ways are on the plan, and nobody is still pressing to hurry them. */
  const isReady = () => isToAnswer && !answered && part === 'plan' && canAnswer({ heldFor, shownFor, isHurried });
  /** A press while the plan is told: on to what is to come, and then from phrase to phrase; whether there was any more of it. */
  function toTheNext(): boolean {
    if (!change?.phrases?.length || !timeline || part !== 'plan' || isToAnswer) return false;
    if (!isTelling()) { clock!.hurries(planTime()); timeline = timed(change); return true; }
    if (phrase.nth >= change.phrases.length - 1) return false;
    phrase = { ...phrase, lasts: 0 };
    return true;
  }
  const press = (event?: PointerEvent) => {
    if (!change || time <= TOO_SOON || isReady()) return;
    // On a button that can be read already, it is that one that is meant, as soon as it can be had.
    if (isToAnswer && event) meant = wayMeant(document.elementFromPoint?.(event.clientX, event.clientY)) ?? meant;
    if (!toTheNext()) skip();
  };
  window.addEventListener('pointerdown', press);
  // On the way itself, or its words: by a press that begins and ends there, as on a button.
  window.addEventListener('click', (event) => {
    if (!isReady() || (event.target as Element | null)?.closest?.('button')) return;
    const { x, y } = drawnPage.placeOf(event);
    answered = planView.wayAt(x - canvas.offsetLeft, y - canvas.offsetTop);
  });
  window.addEventListener('keydown', ({ repeat }) => { if (!repeat) press(); });

  function reach(next: Part) {
    const shown = part;
    part = next;
    if (!change) return;
    if (next === 'escape') {
      const { shot } = shots[timeline!.pieces[index].which];
      putAway();
      [doing, facing, arms] = [{}, undefined, undefined];
      const { body: at } = shot.at(0);
      // Nor is the next of them in this one's place before that.
      const comes = () => page.become(shot.who, at);
      if (isTaking) { const before = clears; clears = () => { before?.(); comes(); }; } else comes();
      escape = shot;
    }
    if (next === 'plan') {
      planView.show(change.progress, change.board, change.asks);
      // A pointer that is locked to the castle has nothing to press with.
      if (change.asks && document.pointerLockElement) document.exitPointerLock();
      if (change.to === undefined) putAway();
      else goOn();
    }
    if (next === 'stopped' && shown !== next) {
      skipWords.hidden = true;
      body.classList.add('heist-stopped');
      page.stops();
    }
    if (next === 'opening') goOn();
    if (next === 'opening' && change.tellsTheWay) { hush(); body.classList.add('change-opens'); page.opens(); }
    if (next === 'opening' || next === 'bells') planView.hide();
    if (next === 'bells') page.strikes();
    if (shown && next !== shown) skipWords.hidden = isToAnswer || change.isStopped === true;
  }

  return {
    get isPlaying() { return change !== undefined; },
    get isStopped() { return change !== undefined && part === 'stopped'; },
    get part() { return part; },
    posed() { wear?.(); wear = undefined; },
    get time() { return time; },
    get over() { return left; },
    get doing() { return doing; },
    get facing() { return facing; },
    get cast() { return cast; },
    pose(own) {
      if (part !== 'closing' || !arms || holding.out <= 0) return undefined;
      const { out, up, away, on = 0 } = holding;
      const both = own.arms.map((arm, i) => mixLimb(mixLimb(mixLimb(arm, arms![i], out), HELD[i], up), AWAY[i], away)).map((arm) => (on > 0 ? mixLimb(arm, on < 0.99 ? CROWNING : { swing: 0.1, spread: 0.12, bend: 0.3 }, ease(on)) : arm));
      // Down at what they take, and at what they have.
      const bent = change?.thing ? leaning(change.thing) * out * (1 - up) : 0;
      return { arms: [both[0], both[1]], ...(bent > 0.01 && { lean: own.lean + bent }), head: { pitch: mix(own.head.pitch, -0.3, out) * (1 - up * 0.45), yaw: 0, roll: 0.14 * up * (1 - away) } };
    },
    begin(next, from, player, faced) {
      const level = page.level();
      if (!level) return;
      const isAfterAnswer = followsAnswer;
      stop();
      [change, time, isGoneOn, isToAnswer, followsAnswer] = [next, 0, false, next.asks !== undefined, isAfterAnswer && next.isSeen === true && !next.progress.caught?.isNew];
      clock = createPlanClock({ told: toldIn(next.progress), rubs: rubsFor(next.progress), isOffer: next.isOffer ?? false, isAnswered: followsAnswer, isBend: next.isBend ?? false, isEnd: next.to === undefined, pace: paceOf({ isLate: next.isLate, before: next.before ?? 0, isEnd: next.to === undefined, isOffer: next.isOffer ?? false }) });
      if (next.phrases) clock.staysTill(clock.begins + next.phrases.reduce((sum, _, nth) => sum + readIn(next, nth), 0));
      const table = next.thing ? (next.thing.at.y - player.y) / metres(1) : 0;
      own = next.thing && !isWorn(next.thing.kind) && table >= TABLES[0] && table <= TABLES[1] && page.can('take') && page.can('put away') ? { table } : undefined;
      shots = shotsOf(next);
      timeline = timed(next);
      start = { player, facing: faced };
      stand = next.thing && standBy(level, player, next.thing);
      const at = { x: stand?.x ?? player.x, y: player.y, z: stand?.z ?? player.z };
      closing = next.friend ? shotOfTwo(level, { who: next.from, at: next.friend.stands, facing: next.friend.stands.yaw }, { who: next.friend.who, at: next.friend.to, facing: next.friend.to.yaw }, next.friend.side, next.friend.from) : closingShot(level, from, { who: next.from, at, facing: stand?.yaw ?? faced }, next.thing?.at, next.thing && isWorn(next.thing.kind) ? [TAKING.lifts[1] / TAKING.all, TAKING.crowns[1] / TAKING.all] : undefined);
      body.classList.add('in-change');
      if (next.isStopped) collar = byTheCollar(level, next.from, player);
      // Straight on to the plan from the middle of a scene, or to whoever is next: the picture as it is has still to be copied.
      if (next.isBend || next.isStraightOn) [before, index] = [from, -1];
      else reach(timeline.pieces[0].part);
    },
    advance(seconds, walk) {
      clear();
      if (!change || !timeline) return;
      if (isHeldAtEnd) return;
      if (isToAnswer && answered && inking < INKING) {
        // The one that was pressed is inked by the paw, and the other rubbed out.
        inking += seconds;
        if (!says.hidden) hush();
        if (inking < INKING) return drawPlan('plan', 1);
      }
      if (isToAnswer && answered) {
        chose = answered;
        const goesOn = page.answer(answered);
        [isToAnswer, answered] = [false, undefined];
        if (!goesOn) {
          stop();
          followsAnswer = true;
          return;
        }
        time = Math.max(time, asksAt() + 1e-3);
      }
      time += seconds;
      if (isHolding() && time >= heldAt()) {
        time = heldAt();
        skipWords.textContent = GO_ON;
        skipWords.hidden = false;
      }
      if (isToAnswer) {
        time = Math.min(time, asksAt());
        if (part === 'plan' && time >= asksAt() - 1e-6) heldFor += seconds;
        if (part === 'plan' && planView.areBothShown) shownFor += seconds;
        planView.readyFor(isReady());
        if (meant && isReady()) answered = meant;
      }
      // The plan stays while what is to be played next is still being placed, as it does for Fox's words, but not for long.
      const planEnds = part === 'plan' ? timeline.startOf(index) + timeline.pieces[index].seconds : Infinity;
      if (time >= planEnds && waited < PLACING_WAIT && page.isPlacing?.()) {
        waited += time - Math.max(planEnds, time - seconds);
        time = planEnds - 1e-3;
      }
      const now = timeline.at(time);
      if (!now) return finish();
      if (change.isStopped) return stopping(walk(), now, seconds);
      here = walk().player;
      if (now.index !== index) {
        // The picture is copied before it goes: over to the plan, from one who is away to the next, and from the castle's
        // roofs to whoever is under them.
        if (now.part === 'plan') cut = { kind: change.kind, name: '', side: change.side };
        else if (now.part === 'escape') cut = { kind: change.isLate ? 'straight' : AWAYS[now.which % AWAYS.length], name: '', side: now.which % 2 ? 'left' : 'right' };
        else if (now.part === 'stake') cut = { kind: 'straight', name: '', side: change.side };
        // Up the bell tower, and from there straight to whoever is on the way to it.
        else if (now.part === 'bells') cut = { kind: change.kind, name: '', side: change.side };
        else if (now.part === 'opening' && part === 'bells') cut = { kind: 'straight', name: change.to ? labelOf(change.to) : '', side: change.side };
        else if (now.part === 'opening') cut = { kind: change.kind, name: change.isOffer || !change.to ? '' : labelOf(change.to), side: change.side };
        else {
          index = now.index;
          reach(now.part);
        }
      }
      if (index < 0) return;
      if (part === 'closing') act(walk(), seconds);
      // Said as it is in the paws.
      if (part === 'closing' && (change.isTake || change.thing)) say(now.share > SAID_AT ? change.words[0] : '');
      else if (part === 'closing' && change.says) say(change.says);
      else if (part === 'escape') getAway(walk(), (time - timeline.startOf(index)) / (timeline.pieces[index].seconds / escape!.seconds), seconds);
      else if (part === 'opening' && change.climbsOutOf && opening && !isStill()) comeOut(walk(), change.climbsOutOf, now.share, seconds);
      // Whoever is next finds their feet while nobody sees.
      else walk().advance(seconds, STAND_STILL);
      if (part === 'escape') say(shots[timeline.pieces[index].which].words, escape?.who);
      const share = index === now.index ? now.share : 1;
      if (part === 'plan' && !chose) { if (isTelling()) tellOn(change); else say(change.words[0]); }
      if (part === 'plan' || part === 'down' || part === 'above') drawPlan(part, share);
      if (part === 'bells') say(change.phrases ? '' : change.words[1]);
      if (part === 'stake') say(change.stake!.words);
      if (part === 'opening' && !change.tellsTheWay) say((now.share < 0.5 || change.isStraightOn) && !change.isOffer && !change.phrases ? change.words[1] : '');
    },
    takeCut() {
      const asked = cut;
      if (!asked || !timeline) return undefined;
      cut = undefined;
      const now = timeline.at(time);
      index = now?.index ?? timeline.pieces.length - 1;
      isTaking = true;
      reach(now?.part ?? timeline.pieces[index].part);
      isTaking = false;
      return asked;
    },
    view(own) {
      if (change && before && index < 0) return { ...own, ...before, distance: 10, isFirstPerson: false };
      if (!change || !timeline || !part) return own;
      const share = isHeldAtEnd ? 1 : Math.min(1, (time - timeline.startOf(index)) / timeline.pieces[index].seconds);
      const from = (view: View, distance = 10): FollowView => ({ ...own, ...view, distance, isFirstPerson: false });
      if (part === 'caught' || part === 'stopped') return collar ? from(collar.shot(part === 'caught' && !isStill() ? share : 1)) : own;
      if (part === 'closing') return closing ? from(closing(isStill() ? 1 : share)) : own;
      if (part === 'escape') return escape ? from(escape.camera(share * escape.seconds)) : own;
      if (part === 'plan' || part === 'down') return from(over(0));
      if (part === 'above') return from(over(share * NEARER));
      const level = page.level()!;
      if (part === 'stake') return from((stake ??= shotOfThing(level, stakeSeen(change.stake!), 1, change.stake!.isPrize))(isStill() ? 0.5 : share));
      if (part === 'bells') return from((tower ??= downTheTower(level, change.tower!))(isStill() ? 1 : share));
      if (!here) return own;
      opening ??= openingShot(level, { who: change.to ?? change.from, at: here, facing: here.yaw }, own, change.climbsOutOf && !isStill() ? comesOutOf(change.climbsOutOf) : undefined);
      const view = opening(isStill() ? 1 : share);
      return from(view, own.isFirstPerson && share > 0.93 ? 0 : 10);
    },
    light(seen, own) {
      if (part === 'bells' || part === 'stake') return { ...own, x: seen.x, y: seen.y, z: seen.z };
      if (part !== 'closing' && part !== 'opening' && part !== 'escape' && !collar) return own;
      const [dx, dy, dz] = [seen.x - own.x, seen.y - own.y, seen.z - own.z];
      const far = Math.max(1e-3, Math.hypot(dx, dy, dz));
      const level = page.level();
      // As the picture comes in on what is in the paws, it stays as far off as it was, and over their head: any lower it is
      // among what stands on the table, near which it is turned down (`clearOf` in castlePage.ts).
      const isTaking = part === 'closing' && change?.thing !== undefined;
      const out = (isTaking && level ? clearTo(level, own, Math.atan2(-dx, -dz), Math.asin(dy / far), metres(1.3)) : Math.min(far * 0.7, metres(1.3))) / far;
      return { x: own.x + dx * out, y: own.y + Math.max(dy * out + metres(0.15), isTaking ? metres(0.22) : -Infinity), z: own.z + dz * out, yaw: Math.atan2(dx, dz), pitch: 0 };
    },
    skip,
    get isAsking() { return isReady(); },
    answer(way) { if (isReady()) answered = way; },
    tell(words, who, seconds, isAloud = true) {
      says.textContent = words;
      says.hidden = false;
      if (isAloud) globalThis.dispatchEvent?.(new CustomEvent<Says>('heist-says', { detail: { words, to: who, hold() {} } }));
      setTimeout(() => { if (change || says.hidden || says.textContent !== words) return; if (isAloud) hush(); else says.hidden = true; }, seconds * 1000);
    },
    stop,
    seek(to) { time = Math.max(time, to); },
  };
}
