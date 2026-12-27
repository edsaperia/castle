// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two).
import type { OpenCastle } from '../castle/createCastle';
import { isRoom } from '../castle/storeys';
import { buildNavGraph, clearJoins, type NavGraph } from '../guards/navigation';
import { type Player } from '../player/movement';
import type { PrototypeMode } from '../prototypes/mode';
import { playStage } from '../play/stage';
import { kindOf } from './beats';
import { atTheGate, startClock, tick, type Clock } from './clock';
import { beginScene, loseTime, runDown, sceneSeconds, startCountdown, warningBetween, type Countdown } from './countdown';
import { createHeistHud } from './hud';
import { setHeistInPlay, type DoorInPlay, type KeyInPlay, type ThingToTake } from './live';
import { planFromAnswer, startsOf } from './fromAnswer';
import { beginsAt, placeScenes } from './watches';
import { evading } from '../minigames/evade/onPage';
import { DOOR_LINES, KEY_LINES, LINK_KEY, withDarkLink, withLinks } from './links';
import { findBatFlight, startsFlown, withFlight, type BatFlight } from './batFlight';
import { gliding } from '../minigames/glide/onPage';
import { findOpeningClimb, OPENING_ROUND, startsOver, type OpeningClimb } from './openingClimb';
import type { MinigamePlay } from '../minigames/play';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { HEIST, planningShare } from './measures';
import { called, clearOf, marksOf, nameRooms, type Mark, type NamedRoom } from './places';
import { bearing, guideOn, type Cue, type Guiding } from './guide';
import { chooseCut, CUT_CHOICES, CUT_KINDS, CUT_NAMES, cutFromAddress, HURRIED, wipeFrom, type CutChoice, type CutKind } from './cuts';
import type { CutPhase } from './cutView';
import type { Doing } from '../crew/acts';
import type { CrewName } from './ask';
import { atTheBars, comingOut, letOut, WHISPERS, type Freed } from './friend';
import type { Beat, Plan, PlanRoute, Start } from './plan';
import { crewDeeds, endingHeadline, endingWords, endOf, type HeistEnd, furtherIn, inHandWords, isRoundEnd, leavingBeats, nextRoundThings, offerHeld, offerNext, offerTaken, offerWay, offerWords, roundOf, springerOf, worth } from './rounds';
import type { OfferView } from './hud';
import type { ToSay } from '../narrator/turns';
import { guided, meanwhile, offered } from './spoken';
import { routeTo } from './route';
import type { ThingKind } from '../play/carry';
import type { Change } from './scenes/scenes';
import { onSheet, progressOf } from './scenes/progress';
import { goalOf } from './scenes/goals';
import { CROWNED, NAMES } from './crewNames';
import { awayWords, doneWords, homeWords, OVER_THE_WALL } from './scenes/words';
import type { Blueprint } from '../castle/blueprint';

export interface HeistPlay {
  readonly isOn: boolean;
  /** A castle that can be walked in now. */
  open(castle: OpenCastle): void;
  /** Lets time pass, with the player where they are. While `before` is given, it is what is said, and the clock waits: they are still on their way in. */
  advance(seconds: number, player: Player, before?: string): void;
  /** Where one of the crew starts, inside, or has been left since. */
  spotOf(who: CrewName): Spot | undefined;
  /** The climb that the heist opens with, once it has been looked for: undefined for a castle with none. */
  readonly openingClimb: OpeningClimb | 'looking' | undefined;
  /** One of the crew, whom the player has been so far, has got in, and is here, `late` seconds behind already. Whether the player goes on as them: else the picture cuts to whoever's beat is first. */
  arrive(who: CrewName, at: Player, late?: number): boolean;
  /** The plan from the start, the clock waiting at the gate, every thing back where it was. */
  reset(): void;
  /** For the browser checks: the plan and the clock, and where a beat's way ends, in the drawing's coordinates. */
  readonly plan: Plan | undefined;
  /** The castle's ways, which the plan's own are on. */
  readonly graph: NavGraph | undefined;
  /** Counts the goings at it: one more whenever everything is put back. */
  readonly attempt: number;
  /** Something was heard: the crew keep still until it is quiet again, which costs time. */
  noise(): void;
  /** Something else that home tells, after what each of the crew did. */
  tellAtHome(more: () => readonly string[]): void;
  readonly clock: Clock;
  /** The countdown: seconds left, and the last addition. At zero the plan is blown. */
  readonly countdown: Countdown;
  /** Whether the countdown is running now: only while the player plays, and never once the plan is blown. */
  readonly isCounting: boolean;
  /** Seconds left, for the music, and those that the scene being played was given. */
  readonly left: number;
  readonly given: number;
  /** What each of the castle's rooms is called, once there is a plan. */
  readonly names: ReadonlyMap<string, NamedRoom> | undefined;
  /** What has been taken so far. */
  readonly taken: readonly ThingKind[];
  /** The links' doors (links.ts), and how far each is open, for the checks. */
  readonly doors: readonly DoorInPlay[];
  /** The links' keys (links.ts), and how many hands each has reached, for the checks. */
  readonly keys: readonly KeyInPlay[];
  /** The rooms the links have left dark so far (links.ts), for the checks. */
  readonly dark: ReadonlySet<string>;
  /** The line about a link's key said in place of the way's in the last picture, and who is played, for the checks. */
  readonly keyLine: string | undefined;
  readonly playing: CrewName | undefined;
  /** The room the player is in, if any. */
  readonly room: string | undefined;
  /** The line the player is given now. */
  readonly stage: string | undefined;
  /** What the narrator has to say now, if anything. */
  readonly toSay: ToSay | undefined;
  /** Where the guide has the player, for the checks. */
  readonly guiding: Guiding | undefined;
  /** For the browser checks: whether the castle's own crown is drawn on its stand. */
  readonly isCrownOnStand: boolean | undefined;
  /** Where the player was at the last picture. */
  readonly player: Player | undefined;
  /** For the browser checks: where a player stands to end a beat; where there are keys to fetch first, by them until they are taken; and for a beat in which a link's key comes to somebody, where it is to be had next. */
  endOf(beat: number): { x: number; y: number; z: number } | undefined;
  /** A cut to another of the crew, waiting for the page to copy its picture, or playing: what kind, and to whom. */
  readonly cut: Cut | undefined;
  /** A scene is done and the next is somebody else's: the change to it, for the page to play (scenes/scenes.ts), and until then the clock waits. `extent` is the blueprint's. */
  changeWith(extent: Blueprint['extent']): Change | undefined;
  /** A change waits to be played, or is. */
  readonly isChanging: boolean;
  /** The player becomes the next of the crew, facing the way they are to go; and the change is over. */
  goOn(): void;
  changed(): void;
  /** Once the heist is over, whether the others are still being looked at, one after another. */
  readonly isLastLooking: boolean;
  /** While a cut waits or plays, the controls are let go and the clock waits. */
  readonly isCutting: boolean;
  /** The page has copied the last picture: the player becomes the next of the crew, where they are. */
  beginCut(): void;
  /** The page's word of how far the cut has got. */
  cutPhase(phase: CutPhase): void;
  /** For comparing the transitions: plays one at once, without changing who is played. */
  tryCut(): void;
  /** The crew who are not being played, where each is: waiting at their way in, or where their last beat left them. */
  others(): { who: CrewName; at: Spot; /** What they do besides standing there. */ doing?: Doing }[];
  /** At the bars of somebody who sees the player, by their face: for a light to see them by. */
  readonly atBars: { x: number; y: number; z: number } | undefined;
  /** Something one of the crew has to say now, once: a whisper through the bars. */
  takeLine(): { words: string; who: CrewName } | undefined;
  /** After a round, the offer to leave or go deeper, while it stands: what it says. */
  readonly offer: string | undefined;
  /** The offer's two ways from where it was made, room by room, for the checks: once the guide is on each. */
  readonly offerWays: { out?: Guiding; deeper?: Guiding; outAt: { x: number; y: number; z: number }; deeperAt: { x: number; y: number; z: number } } | undefined;
  /** Leaving, after an offer taken or a plan blown. */
  readonly isLeaving: boolean;
  /** Once it is over, for home: what it came to, what was carried out, and what each of the crew did. */
  readonly story: { ending: string; headline: string; carried: readonly ThingKind[]; deeds: readonly string[]; left: number; /** Whether whoever was locked up here is out. Undefined where nobody was. */ freed?: boolean } | undefined;
  /** Once it is over, for the escapes: which end it was, and how each of the crew got out, from where, with what. */
  readonly end: HeistEnd | undefined;
}

/** A cut, as the page needs it: the kind, whom it cuts to and from, and for a wipe the side the next picture comes from. */
export interface Cut { kind: CutKind; to: CrewName; from: CrewName | undefined; side: 'left' | 'right'; isPlaying: boolean; isTry: boolean }

/** Within this of the end of one of an offer's ways (a gate, a window, the place further in), in grid units, one is at it: 2 m. */
const OUT_REACH = 1;
/** A link's door is opened by coming within this of it, in grid units (1.2 m), and swings open in so many seconds. */
const [DOOR_REACH, DOOR_OPENS] = [0.6, 0.8];
/** How near a link's key, or one of the crew, the player comes to take it or hand it on; and how near to be told to. */
const [KEY_REACH, KEY_TOLD] = [LINK_KEY.reach, 4];

/** For the playtests (test/browser/heistPlaytest.ts): `?slack=600` puts that many seconds on the countdown to begin with. */
const SLACK = Number(new URLSearchParams(globalThis.location?.search ?? '').get('slack')) || undefined;

/** Somebody behind bars sees so far, 12 m, and past their own door; and waves for so long, in every so many seconds. */
const [SEES, THROUGH] = [6, 0.7];
const WAVES = { for: 1.8, every: 4.6 } as const;

/** How long a beat's place is said done, in seconds. */
const ARRIVED = 2;

/**
 * Tells the page's sounds (#103) of a moment worth one: `heist-cue` on the window, its detail the cue: 'right' for a step
 * done, 'wrong' for a wrong turn, 'arrived' for a beat's place reached.
 */
const cue = (kind: Cue) => globalThis.dispatchEvent?.(new CustomEvent('heist-cue', { detail: kind }));

/**
 * Tells the page's sounds of a cut: `heist-cut` on the window, its detail the kind (wipe, iris or straight), who from and
 * to, and the phase: 'start', 'switch' (the moment the picture changes: the drum's beat for a straight cut) or 'end'.
 */
const cutCue = ({ kind, from, to }: Cut, phase: CutPhase) => globalThis.dispatchEvent?.(new CustomEvent('heist-cut', { detail: { kind, from, to, phase } }));

/** Where somebody stands, in the drawing's coordinates, and which way they face. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/** So far from where they start, 0.6 m, the player is on the way, and the clock starts. */
const SET_OUT = 0.3;

/** Each picture gives at least so long, in milliseconds, to looking for the bat's way down, which the plan waits for. */
const SEEKING_SHARE = 9;

/**
 * `mode` is the heist's own switch, which this puts in the cog's panel `panel`, before `before`. `again` puts the player
 * back at the start, as the cog's *Start again* does. `playAs` makes the player one of the crew, at a spot in the drawing's
 * coordinates if there is one; with nobody named, the one they chose for themselves. `minigames` plays the beats that are
 * minigames.
 */
export function createHeistPlay(mode: PrototypeMode, panel: HTMLElement, before: Element | null, again: () => void, playAs: (who?: CrewName, spot?: Spot) => void, hardness: HardnessChoice, minigames: Pick<MinigamePlay, 'begin' | 'stop' | 'hold' | 'isHeld'>, page: HTMLElement = document.body): HeistPlay {
  const label = document.createElement('label');
  label.className = 'tick';
  label.innerHTML = '<input id="heist-switch" type="checkbox" /> Heist';
  panel.insertBefore(label, before);
  const toggle = label.querySelector('input')!;
  toggle.checked = mode.isOn();
  toggle.addEventListener('change', () => {
    toggle.blur();
    mode.set(toggle.checked);
  });
  // Which transitions to see, to compare them: by the moment, or always one; and one to try at once.
  const store = (() => { try { return localStorage; } catch { return undefined; } })();
  let choice: CutChoice = cutFromAddress(globalThis.location?.search ?? '') ?? (CUT_CHOICES.find((one) => one === store?.getItem('castle heist cuts')) ?? 'moment');
  const cuts = document.createElement('label');
  cuts.className = 'heist-cuts';
  cuts.innerHTML = `Cuts <select id="heist-cuts">${CUT_CHOICES.map((one) => `<option value="${one}">${one === 'moment' ? 'by the moment' : CUT_NAMES[one]}</option>`).join('')}</select> <button type="button" id="heist-try-cut">Try a cut</button>`;
  panel.insertBefore(cuts, before);
  const chooser = cuts.querySelector('select')!;
  chooser.value = choice;
  chooser.addEventListener('change', () => {
    choice = chooser.value as CutChoice;
    store?.setItem('castle heist cuts', choice);
    chooser.blur();
  });
  cuts.querySelector('button')!.addEventListener('click', (event) => {
    (event.currentTarget as HTMLElement).blur();
    tryCut();
  });

  let castle: OpenCastle | undefined;
  let graph: NavGraph | undefined;
  let attempt = 0;
  let toldToo: () => readonly string[] = () => [];
  let clearing: ((ms: number) => boolean) | undefined;
  /** The search for the climb it opens with, while it goes on, and what it found. */
  let seeking: ReturnType<typeof findOpeningClimb> | undefined;
  /** When the last picture was drawn. */
  let drawnAt = performance.now();
  let openingClimb: OpeningClimb | 'looking' | undefined;
  /** The same for the bat's flight in; what became of it since the heist began. */
  let seekingFlight: ReturnType<typeof findBatFlight> | undefined;
  let flight: BatFlight | undefined;
  let flown: 'not yet' | 'flying' | 'done' = 'not yet';
  /** Seconds that the way in cost, on the clock from its start. */
  let owed = 0;
  /** The player has come over the top as the one who goes first: the clock starts there. */
  let isOver = false;
  /** The minigames being placed in the plan, once it is told. */
  let placing: ReturnType<typeof placeScenes> | undefined;
  /** As it was made, and as it is played, by how hard it is to be. */
  let made: Plan | undefined;
  let plan: Plan | undefined;
  let names: ReadonlyMap<string, NamedRoom> | undefined;
  let marks: ReadonlyMap<string, readonly Mark[]> | undefined;
  let clock = startClock();
  let countdown = startCountdown(0);
  /** Whether the countdown ran in the last picture. */
  let isCounting = false;
  let things: ThingToTake[] = [];
  /** The links' doors, and how far each is open. */
  let doors: DoorInPlay[] = [];
  /** The links' keys, and how many hands each has reached. */
  let keys: KeyInPlay[] = [];
  /** The rooms the links have left dark so far: their lamps shot out. */
  const dark = new Set<string>();
  /** The line about a link's key said in place of the way's, in the last picture, if any. */
  let keyLineNow: string | undefined;
  let guiding: Guiding | undefined;
  /** The place of the beat just done, said for a moment as the next begins. */
  let arrived: { words: string; left: number } | undefined;
  /** For a castle built round its heist: where each of the crew starts, where each is now, and whose beat it is. */
  let starts: Start[] = [];
  let spots = new Map<CrewName, Spot>();
  let playing: CrewName | undefined;
  let seen: Player | undefined;
  let toSay: ToSay | undefined;
  let here: string | undefined;
  /** The beat whose minigame has begun, and whether it is over. */
  let game: { beat: number; isOver: boolean } | undefined;
  /** The cut waiting or playing; who has been met; after the crown, the others still to be seen, and how long till the next. */
  let cut: Cut | undefined;
  /** The scene done, by its beat, and whether the next of the crew is played already. */
  let changing: { beat: number; player: Player; isOn: boolean; /** Its thing has been seen to be taken already. */ isSeen?: boolean; /** The offer, made on the plan: then the same one goes on. */ isOffer?: boolean; /** The next is the bat's first, which begins in the sky: a cut takes it there from over the castle. */ isFlown?: boolean; /** The end of the heist: then who is still to be seen getting away, and whether that has been shown. */ end?: { who: CrewName[]; isOver: boolean } } | undefined;
  /** An offer has just been taken, to go deeper. */
  let hasOffered = false;
  /** How many changes there have been since the start. */
  let changes = 0;
  /** Who is out of the castle, and so is not drawn in it. */
  let away = new Set<CrewName>();
  /** Who is locked up, in which of the dungeon's cells. */
  let prisoners = new Map<CrewName, number>();
  /** The one who has just been let out, until that is seen; what is still to be said; who has seen the player; and for how long there has been waving. */
  let freed: Freed | undefined;
  let line: { words: string; who: CrewName } | undefined;
  let seenBy = new Set<CrewName>();
  const whispered = new Set<CrewName>();
  let waved = 0;
  let met = new Set<CrewName>();
  /**
   * After a round, the offer (rounds.ts): its words, and the guide along each way, out and deeper. Then, once taken or
   * blown, leaving: after which round, whether blown, and what was left further in.
   */
  let offer: { words: string; view: Omit<OfferView, 'way'>; out: PlanRoute; outBy: string; deeper: PlanRoute; deeperTo: string; byOut?: Guiding; byDeeper?: Guiding } | undefined;
  let leaving: { round: number; rounds: number; isBlown: boolean; left: ThingKind[]; blownOn?: number } | undefined;
  const hud = createHeistHud(page, () => names, () => {
    again();
    reset();
  });

  function reset(isAgain = true) {
    attempt++;
    if ((game && !game.isOver) || flown === 'flying') minigames.stop();
    flown = 'not yet';
    [game, owed, isOver] = [undefined, 0, false];
    clock = startClock();
    [countdown, isCounting] = [startCountdown(SLACK ?? HARDNESS[hardness.now].inHand), false];
    plan = made && paced(made, HARDNESS[hardness.now].times);
    guiding = undefined;
    arrived = undefined;
    [cut, changing, offer, leaving, away, hasOffered, changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    castle?.dungeon?.reset();
    [prisoners, freed, line, seenBy, waved] = [new Map(), undefined, undefined, new Set(), 0];
    whispered.clear();
    if (castle?.dungeon) for (const { friend } of plan?.beats ?? []) if (friend) prisoners.set(friend.who, friend.cell);
    things = (plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, turn: item.turn, isTaken: false }] : []));
    // The links' doors: shut and barred again, and solid (the castle's shut ways) until they are wholly open.
    for (const { door } of doors) castle?.shut.delete(door);
    doors = (plan?.doors ?? []).map((door) => ({ door, share: 0 }));
    for (const { door } of doors) castle?.shut.add(door);
    keys = (plan?.keys ?? []).map((key) => ({ key, handed: 0 }));
    dark.clear();
    if (castle && plan) setHeistInPlay({ dressed: castle.dressed, things, signs: plan.signs ?? [], doors, keys, dark });
    toTheStart(isAgain);
  }

  /** Everybody at their way in, and the player as the first of them; or where they have got to, if they are already. */
  function toTheStart(isAgain = true) {
    spots = new Map(starts.map(({ who, at, yaw }) => [who, { ...at, yaw }]));
    for (const [who, cell] of prisoners) spots.set(who, atTheBars(castle!.dungeon!, cell, castle!.level));
    const first = plan?.beats[0]?.who ?? starts[0]?.who;
    if (!isAgain && first === playing) return;
    playing = first;
    met = new Set(playing ? [playing] : []);
    if (playing) playAs(playing, spots.get(playing));
  }

  /**
   * A cut to `to`, once the player stands (never in the air, on a rope or on a wall): its kind by the moment, or as asked.
   * The page then copies the picture and begins it.
   */
  function cutTo(to: CrewName, player: Player, kind?: CutKind) {
    if (!player.standing || !plan) return;
    const at = spots.get(to);
    const beat = plan.beats[clock.beat];
    // The side the next of the crew sets off to, by the first steps of their way as they face.
    const step = beat && beat.who === to && graph ? beat.route.path[Math.min(3, beat.route.path.length - 1)] : undefined;
    const side = at && step !== undefined && graph ? wipeFrom(bearing({ x: at.x, y: -at.z }, at.yaw, { x: graph.x[step], y: graph.y[step] })) : 'right';
    // Leaving, the cuts are quick.
    const chosen = choice !== 'moment' ? choice : kind ?? (leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !met.has(to), left: countdown.left, isSudden: plan.beats[clock.beat - 1]?.kind === 'pick up' }));
    cut = { kind: chosen, to, from: playing, side, isPlaying: false, isTry: false };
  }

  /** Whoever was locked up here, once they are out. */
  const sprung = (): CrewName | undefined => (plan?.friend && castle?.dungeon && !prisoners.has(plan.friend) ? plan.friend : undefined);

  /** Those behind bars who see the player come: they wave, and the first time, whisper. */
  function lookOut(player: Player, seconds: number) {
    waved += seconds;
    for (const [who] of prisoners) {
      const at = spots.get(who);
      if (!at) continue;
      const [dx, dy, dz] = [player.x - at.x, player.y - at.y, player.z - at.z];
      const far = Math.hypot(dx, dz);
      if (Math.abs(dy) > 1.5 || far > SEES || far < 0.01) { seenBy.delete(who); continue; }
      // Between the bars, over the door's own solid.
      const [ux, uz] = [dx / far, dz / far];
      const past = Math.min(far, THROUGH);
      const isHidden = far > past && castle!.level.cast?.(at.x + ux * past, at.y + 0.6, at.z + uz * past, ux, 0, uz, far - past) !== undefined;
      if (isHidden) { seenBy.delete(who); continue; }
      if (!seenBy.has(who)) waved = 0;
      seenBy.add(who);
      if (!whispered.has(who)) line = { who, words: WHISPERS[who] };
      whispered.add(who);
    }
  }

  /** Holding on to the bars, until the door begins to go; and to whoever they see, waving through them. */
  function behindBars(who: CrewName): Doing {
    if (castle!.dungeon!.cells[prisoners.get(who)!].door.share > 0) return { feels: 'delighted' };
    if (!seenBy.has(who)) return { play: 'behind bars' };
    return { feels: 'delighted', play: waved % WAVES.every < WAVES.for ? 'waves through' : 'behind bars' };
  }

  /** The things picked up so far. */
  const held = (): ThingKind[] => things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind);

  /** The best of what one of the crew has taken. */
  function loadOf(who: CrewName): ThingToTake | undefined {
    const own = (plan?.beats ?? []).flatMap((beat) => (beat.who === who && beat.item ? things.filter((one) => one.isTaken && one.at === beat.item!.at) : []));
    return own.sort((a, b) => worth([b.kind]) - worth([a.kind]))[0];
  }

  /** The place of the graph nearest the player, in their room. */
  function placeOf(player: { x: number; y: number; z: number }): number | undefined {
    if (!graph) return undefined;
    const floor = Math.floor(player.y / 2 + 0.2) + 1;
    let best: number | undefined;
    for (let id = 0; id < graph.x.length; id++) {
      if (graph.kind[id] !== 'cell' || graph.floor[id] !== floor || !graph.next[id].length) continue;
      if (best === undefined || Math.hypot(graph.x[id] - player.x, graph.y[id] + player.z) < Math.hypot(graph.x[best] - player.x, graph.y[best] + player.z)) best = id;
    }
    return best;
  }

  /**
   * After the last beat of a round, `done`: the offer to the crew as a whole, made by the one played, by walking (Ed): their
   * way out, or the way towards the next round's first place. Undefined if either cannot be walked.
   */
  function offerAfter(done: number, player: Player): typeof offer {
    if (!plan || !graph || !playing) return undefined;
    const round = roundOf(plan.beats[done]);
    // Whoever was sprung goes out with the one who let them out.
    const own = playing === plan.friend ? springerOf(plan) : playing;
    const way = (plan.waysOut ?? []).filter((one) => one.who === own && one.round <= round).at(-1);
    const from = placeOf(player);
    const next = plan.beats[done + 1];
    const deeper = from !== undefined && next ? routeTo(graph, from, [next.route.path.at(-1)!]) : undefined;
    const out = from !== undefined && way ? routeTo(graph, from, [way.route.path.at(-1)!]) : undefined;
    if (!out || !deeper) return undefined;
    // Each way named by where it goes, for the two may start through the same door.
    const outBy = way!.by === 'gate' ? 'by the gate' : way!.by === 'over the wall' ? 'over the wall' : 'the way you came';
    const place = names?.get(next.where.room);
    const [now, further, inHand] = [held(), nextRoundThings(plan, done), countdown.left];
    const view = { held: offerHeld(now, sprung()), next: offerNext(further), time: inHandWords(inHand) };
    return { words: offerWords(now, further, inHand, sprung()), view, out, outBy, deeper, deeperTo: place ? called(place) : 'the next room' };
  }

  /** The place of the graph each of the crew stands nearest: the one played as they are, the rest where they were left. */
  function whereEach(): Map<CrewName, number> {
    const each = new Map<CrewName, number>();
    for (const [who, at] of spots) {
      const place = who === playing ? seen && placeOf(seen) : placeOf(at);
      if (place !== undefined) each.set(who, place);
    }
    if (playing && seen && !each.has(playing)) { const place = placeOf(seen); if (place !== undefined) each.set(playing, place); }
    return each;
  }

  /** Leaving: the beats from here are each of the crew getting out, after this round; blown, as a scramble. */
  function leave(isBlown: boolean) {
    if (!plan || !graph || !names) return;
    // Getting out, nobody is kept behind a door that was never opened: the crew unbar what is in their way.
    for (const one of doors) {
      one.share = 1;
      castle?.shut.delete(one.door);
    }
    // Taken, the clock has moved on to the next round's first beat; blown, it is on the beat that was being played.
    const done = isBlown ? Math.min(clock.beat, plan.beats.length - 1) : Math.max(0, clock.beat - 1);
    const round = roundOf(plan.beats[done]);
    leaving = { round, rounds: new Set(plan.beats.map(roundOf)).size, isBlown, left: furtherIn(plan, clock.beat - 1).filter((kind) => !held().includes(kind)) };
    const outs = leavingBeats(plan, round, playing, { graph, storeys: castle!.dressed.storeys, names, marks }, plan.beats[done]?.hour ?? HEIST.firstHour, whereEach());
    // Blown part way through a beat, that beat is over, as long as it took: what came before still counts against the plan.
    if (isBlown && clock.elapsed > 0 && clock.beat < plan.beats.length) leaving.blownOn = clock.beat;
    if (isBlown && clock.elapsed > 0 && clock.beat < plan.beats.length) clock = { ...clock, beat: clock.beat + 1, took: [...clock.took, clock.elapsed], elapsed: 0 };
    plan = { ...plan, beats: [...plan.beats.slice(0, clock.beat), ...outs] };
    // Everyone still at their way out (blown before anyone has gone far) is out at once.
    if (!outs.length) clock = { ...clock, state: 'done' };
    else if (isBlown) clock = { ...clock, state: 'running', elapsed: 0 };
    [offer, guiding] = [undefined, undefined];
  }

  /** The end of the heist, after a beat: each who is still inside is seen to get away. */
  function getAway(beat: number, player: Player) {
    if (!playing) return;
    const others = [...spots.keys()].filter((who) => who !== playing && !away.has(who) && !prisoners.has(who));
    changing = { beat, player, isOn: false, end: { who: leaving ? [playing, ...others] : [...others, playing], isOver: false } };
    arrived = undefined;
  }

  /** At the end, what was got away with and what was left. */
  function ending(): string | undefined {
    if (!plan || clock.state !== 'done') return undefined;
    const rounds = leaving?.rounds ?? new Set(plan.beats.map(roundOf)).size;
    return endingWords(held(), leaving?.left ?? [], leaving?.isBlown ?? false, leaving?.round ?? rounds, rounds, sprung());
  }

  /**
   * The countdown, in a picture of play: a scene just begun adds its time, then the time passes. At zero the plan is blown,
   * and the scramble out begins; leaving already, the leaving becomes the scramble. Once blown, it stops.
   */
  function count(seconds: number) {
    if (!plan || clock.state !== 'running' || leaving?.isBlown) return;
    const before = countdown.scenes.length;
    countdown = beginScene(countdown, plan, clock.beat);
    // For the music: the moment of each addition, and what is left then.
    if (countdown.scenes.length > before) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: countdown.added!.seconds, left: countdown.left } }));
    const was = countdown.left;
    countdown = runDown(countdown, seconds);
    isCounting = true;
    // The warnings, for the music and the sounds: half a minute left, and ten seconds.
    const warning = warningBetween(was, countdown.left);
    if (warning) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, left: countdown.left } }));
    if (countdown.left > 0) return;
    if (game && !game.isOver) {
      minigames.stop();
      game = undefined;
    }
    if (leaving) leaving.isBlown = true;
    else leave(true);
  }

  /** The countdown on the screen: while the clock runs, but not at the offer, which says it itself, nor once it is out. */
  function showCountdown() {
    const isShown = clock.state === 'running' && !offer && !leaving?.isBlown;
    hud.countdown(isShown ? { left: countdown.left, added: countdown.added, lost: countdown.lost } : undefined);
  }

  /**
   * A link's door opens for whoever comes up to it from the side it is barred on: the bar lifted off, and the door
   * swung open over a moment, and open from then on. From the other side it stays shut.
   */
  function openDoors(player: Player, seconds: number) {
    for (const one of doors) {
      const { at: [x, y, z], out } = one.door;
      if (one.share > 0) continue;
      const [dx, dy] = [player.x - x, -player.z - y];
      // A locked one opens from either side, but only for whoever has its key, and in their own scene.
      const key = one.door.lock === 'key' ? keyOf(one) : undefined;
      const isOnItsSide = key ? key.handed === key.key.hands.length && key.key.hands.at(-1)!.who === playing : dx * out[0] + dy * out[1] > 0;
      if (isOnItsSide && Math.hypot(dx, dy) <= DOOR_REACH && Math.abs(player.y - z) < 1.2) {
        one.share = Math.min(1, seconds / DOOR_OPENS);
        // A slow picture may open it wholly at once.
        if (one.share === 1) castle?.shut.delete(one.door);
        cue('right');
      }
    }
  }

  /** The key of a locked door. */
  const keyOf = (one: DoorInPlay) => keys.find(({ key }) => plan?.doors?.[key.door] === one.door);

  /**
   * A link's key is taken by walking up to its nail, and handed on as two of its hands meet: in the scene it comes to the
   * next of them, whichever of the two is played walks up to the other, where they were left.
   */
  function handKeys(player: Player) {
    const near = (at: { x: number; y: number; z: number } | undefined, high = at?.y ?? 0) => at !== undefined && Math.hypot(at.x - player.x, at.z - player.z) <= KEY_REACH && Math.abs(high - player.y) < 1.2;
    for (const one of keys) {
      const { hands, at } = one.key;
      const next = hands[one.handed];
      if (!next || clock.beat < next.beat) continue;
      if (one.handed === 0 ? playing === next.who && near(at, at.y - LINK_KEY.high) : (playing === hands[one.handed - 1].who && near(spots.get(next.who))) || (playing === next.who && near(spots.get(hands[one.handed - 1].who)))) {
        one.handed++;
        cue('right');
      }
    }
  }

  /** What to do with a link's key, said in place of the way's own line while it is near: "Take the key.", "Give Dog the key.", "Unlock the door." */
  function keyLine(player: Player, room: string | undefined): string | undefined {
    const isNear = (at: { x: number; z: number } | undefined) => at !== undefined && Math.hypot(at.x - player.x, at.z - player.z) <= KEY_TOLD;
    for (const one of keys) {
      const { hands } = one.key;
      const next = hands[one.handed];
      if (!next) {
        const door = plan?.doors?.[one.key.door];
        const isShut = doors.some((own) => own.door === door && own.share === 0);
        if (door && isShut && playing === hands.at(-1)!.who && clock.beat === door.for && isNear({ x: door.at[0], z: -door.at[1] })) return KEY_LINES.open;
        continue;
      }
      if (clock.beat !== next.beat && !(one.handed === 0 && clock.beat >= next.beat)) continue;
      // In its room: not through its wall from the next.
      if (one.handed === 0 && playing === next.who && room === one.key.room) return KEY_LINES.near;
      if (one.handed > 0 && playing === next.who && isNear(spots.get(hands[one.handed - 1].who))) return KEY_LINES.near;
      if (one.handed > 0 && playing === hands[one.handed - 1].who && isNear(spots.get(next.who))) return KEY_LINES.give(next.who);
    }
    return undefined;
  }

  /** A door once begun swings on open in every picture, through a change too, for the scene often ends as it is opened. */
  function swingDoors(seconds: number) {
    for (const one of doors) {
      if (one.share <= 0 || one.share >= 1) continue;
      one.share = Math.min(1, one.share + seconds / DOOR_OPENS);
      if (one.share === 1) castle?.shut.delete(one.door);
    }
  }

  function tryCut() {
    if (!playing || cut || !mode.isOn()) return;
    cut = { kind: choice === 'moment' ? CUT_KINDS[Math.floor(Math.random() * CUT_KINDS.length)] : choice, to: playing, from: playing, side: 'right', isPlaying: false, isTry: true };
  }

  /** Whether the player has gone from where the one they play started. */
  function hasSetOut({ x, z }: Player): boolean {
    const from = playing && spots.get(playing);
    return from !== undefined && Math.hypot(x - from.x, z - from.z) > SET_OUT;
  }

  /** The next beat is somebody else's: the one before stays where they are, and the player goes on as the other. */
  function goOnAs(who: CrewName, { x, y, z, yaw }: Player) {
    if (playing) spots.set(playing, { x, y, z, yaw });
    playing = who;
    playAs(who, spots.get(who));
  }

  /** The way one of the crew is to go from where they are, as a yaw: along the first few steps of a beat's way. */
  function wayFrom(who: CrewName, beat: number): number {
    const at = spots.get(who);
    const path = plan?.beats[beat]?.route.path;
    if (!at || !path || !graph) return at?.yaw ?? 0;
    const step = path.find((id) => Math.hypot(graph!.x[id] - at.x, graph!.y[id] + at.z) > 0.6) ?? path.at(-1)!;
    return Math.atan2(at.x - graph.x[step], at.z + graph.y[step]);
  }

  /** Minigames are placed while the heist goes on, for it takes a phone a while; a beat already begun is left as it is. */
  function placeMore(share: number) {
    if (!placing || !plan) return;
    const until = performance.now() + share;
    let now = placing.next();
    while (!now.done && performance.now() < until) now = placing.next();
    if (!now.done) return;
    placing = undefined;
    // With its shots placed, a room whose lamps one shoots out for another to cross (links.ts).
    made = graph && castle ? withDarkLink(now.value, graph, castle.dressed.lamps) : now.value;
    const { beats } = paced(made, HARDNESS[hardness.now].times);
    const isBegun = (i: number) => clock.state !== 'waiting' && i <= clock.beat;
    const darks = made.darks?.filter(({ by }) => !isBegun(by));
    const [scene] = countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(plan, scene);
    // Leaving, the beats still to come are the ways out, which have no minigames.
    plan = { ...plan, beats: plan.beats.map((beat, i) => (isBegun(i) || beat.kind === 'out' ? beat : beats[i])), ...(darks?.length ? { darks } : {}) };
    // A scene that has had its time already is given that of a minigame placed in it since.
    if (scene !== undefined) countdown = { ...countdown, left: countdown.left + sceneSeconds(plan, scene) - given };
  }

  /** The beat's minigame, begun as the player comes into its room. The clock stands meanwhile, and then goes on by what it took. */
  function beginGame(asked: NonNullable<Beat['game']>): void {
    const own: { beat: number; isOver: boolean } = { beat: clock.beat, isOver: false };
    game = own;
    const isBegun = minigames.begin(asked.watch ? (own) => evading(own, asked.watch!) : asked.name, asked.round, asked.seed, ({ seconds, noises, lost = 0 }) => {
      own.isOver = true;
      clock = { ...clock, elapsed: clock.elapsed + seconds + noises * HEIST.hush };
      // The countdown ran while it was played: only the noises, and what was lost at one go, are taken off it now.
      countdown = runDown(countdown, noises * HEIST.hush + lost);
      // The player may stand elsewhere in the room now.
      guiding = undefined;
    }, asked.room);
    if (isBegun) hud.hide();
    else own.isOver = true;
  }

  /** The bat's first scene begins in the sky. Until a cut to it is over it is held still, as it will begin. */
  function flyIn(isHeld: boolean) {
    const { glide, node } = flight!;
    flown = 'flying';
    hud.hide();
    minigames.hold(() => gliding(glide), ({ seconds, noises }) => {
      flown = 'done';
      const took = seconds + noises * HEIST.hush;
      if (clock.state === 'waiting') [owed, isOver] = [owed + took, true];
      else {
        clock = { ...clock, elapsed: clock.elapsed + took };
        // The countdown ran while the bat flew: only the noises are taken off it now.
        countdown = runDown(countdown, noises * HEIST.hush);
      }
      // What was said before the flight is long past.
      [guiding, arrived] = [undefined, undefined];
      // Too far to walk from there: a cut, to where the plan has the bat.
      if (node === undefined) playAs('bat', spots.get('bat'));
    }, true);
    minigames.isHeld = isHeld;
  }
  /** Not once they are leaving: then the bat is on its way out, wherever it is. */
  const isToFly = () => flight !== undefined && flown === 'not yet' && playing === 'bat' && !leaving;

  function start() {
    if ((game && !game.isOver) || flown === 'flying') minigames.stop();
    [game, flown, flight, seekingFlight] = [undefined, 'not yet', undefined, undefined];
    if (playing) playAs();
    [seeking, openingClimb] = [undefined, undefined];
    [cut, changing, offer, leaving, away, hasOffered, changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    [graph, clearing, placing, made, plan, names, playing, starts] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, []];
    for (const { door } of doors) castle?.shut.delete(door);
    [doors, keys] = [[], []];
    dark.clear();
    setHeistInPlay(undefined);
    hud.hide();
    // A castle that was not built round a heist has none: with the switch just turned on, the page is making one that is.
    if (!castle?.plan.critical || !mode.isOn()) return;
    graph = buildNavGraph(castle.dressed.storeys);
    clearing = clearJoins(graph, castle.level);
    openingClimb = 'looking';
    // The player is in the castle before the plan is ready, which takes a phone a moment.
    starts = startsOf(castle.dressed, graph);
    toTheStart();
  }

  mode.listen((on) => {
    toggle.checked = on;
    start();
  });
  // Chosen at the table, where the plan may be ready already: its times are of the hardness it is played at.
  hardness.listen(() => { if (made && clock.state === 'waiting') plan = paced(made, HARDNESS[hardness.now].times); });

  /** The room the player is in, if any. */
  const roomOf = ({ x, y, z }: Player) => {
    const { storeys } = castle!.dressed;
    const here = storeys.under(x, y, z);
    return isRoom(here) ? here.id : undefined;
  };

  return {
    get isOn() { return mode.isOn(); },
    get plan() { return plan; },
    get graph() { return graph; },
    get attempt() { return attempt; },
    tellAtHome(more) { toldToo = more; },
    noise() {
      if (clock.state !== 'running') return;
      clock = { ...clock, elapsed: clock.elapsed + HEIST.hush };
      // Once the plan is blown there is no countdown to take it off.
      if (!isCounting) return;
      const was = countdown.left;
      countdown = loseTime(countdown, HEIST.hush);
      const warning = warningBetween(was, countdown.left);
      if (warning) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, left: countdown.left } }));
    },
    get clock() { return clock; },
    get countdown() { return countdown; },
    get isCounting() { return isCounting; },
    get left() { return countdown.left; },
    get given() { return countdown.added?.seconds ?? 0; },
    get names() { return names; },
    get doors() { return doors; },
    get keys() { return keys; },
    get dark() { return dark; },
    get keyLine() { return keyLineNow; },
    get playing() { return playing; },
    get taken() { return things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind); },
    get room() { return here; },
    get stage() { return guiding?.words; },
    get toSay() { return toSay; },
    get guiding() { return guiding; },
    get player() { return seen; },
    get isCrownOnStand() { return playStage.crownOnStand?.visible; },
    get cut() { return cut; },
    get isCutting() { return cut !== undefined || (changing !== undefined && !changing.end?.isOver); },
    get isChanging() { return changing !== undefined; },
    changeWith(extent) {
      if (!changing || changing.isOn || changing.end?.isOver || !plan || !playing || !graph || !names || !changing.player.standing) return undefined;
      const { beat, end, player } = changing;
      /** Where each of them is: the one played as they are, and the rest where they were left. */
      const standsAt = (who: CrewName) => (who === playing ? player : spots.get(who));
      const isBlown = leaving?.isBlown ?? false;
      if (end) {
        const { item } = plan.beats[beat];
        const how = leaving ? (isBlown ? 'blown' : 'left') : 'crown';
        // The plan as it was before they turned back, with what they never got to.
        const beats = [...plan.beats, ...(made?.beats.slice(plan.beats.filter(({ kind }) => kind !== 'out').length) ?? [])];
        return {
          from: playing, side: 'right', isLate: isBlown, kind: choice !== 'moment' ? choice : 'iris',
          thing: leaving ? undefined : item && things.find((one) => one.at === item.at),
          escapes: end.who.map((who) => ({ who, load: loadOf(who), words: awayWords(who, isBlown) })),
          progress: progressOf({ ...plan, beats }, plan.beats.length, graph, standsAt, extent, { blownOn: leaving?.blownOn }),
          words: [how === 'crown' ? CROWNED : endingHeadline(held(), isBlown, leaving?.round ?? 1, leaving?.rounds ?? 1, sprung()), homeWords(how, held().length + (sprung() ? 1 : 0))],
        };
      }
      if (changing.isOffer && offer) {
        const { item } = plan.beats[beat];
        const line = ({ path }: PlanRoute) => path.map((id) => onSheet(graph!.x[id], graph!.y[id]));
        // Nobody is next yet: the same one goes on, one way or the other.
        const { next: _, ...far } = progressOf(plan, beat + 1, graph, standsAt, extent, undefined, { isSeen: changing.isSeen });
        return {
          from: playing, to: playing, side: 'right', isLate: false, kind: choice !== 'moment' ? choice : 'wipe', isOffer: true,
          thing: item && things.find((one) => one.at === item.at), friend: freed,
          progress: { ...far, offer: { who: playing, out: line(offer.out), deeper: line(offer.deeper) } },
          words: [doneWords(plan, beat, names), offer.words],
        };
      }
      const to = plan.beats[beat + 1].who;
      const item = plan.beats[beat]?.item;
      const at = spots.get(to);
      return {
        from: playing, to, side: at ? wipeFrom(wayFrom(to, beat + 1) - at.yaw) : 'right', isLate: countdown.left < HURRIED, before: changes,
        // Leaving, straight on to the next who is still inside.
        kind: choice !== 'moment' ? choice : leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !met.has(to), left: countdown.left, isSudden: false }),
        isSeen: changing.isSeen, isFlown: changing.isFlown,
        thing: leaving || changing.isSeen ? undefined : item && things.find((one) => one.at === item.at),
        ...(!leaving && !changing.isSeen && freed ? { friend: freed } : {}),
        // Whoever has walked out is seen to be away.
        ...(leaving && { escapes: [{ who: playing, load: loadOf(playing), words: awayWords(playing, isBlown) }] }),
        progress: progressOf(plan, beat + 1, graph, standsAt, extent, undefined, { isSeen: changing.isSeen }),
        words: [beat < 0 ? OVER_THE_WALL : doneWords(plan, beat, names), goalOf(plan, beat + 1, names).words],
      };
    },
    goOn() {
      // Seen to come out, they are where that has left them.
      if (freed) spots.set(freed.who, freed.to);
      if (freed && castle?.dungeon) castle.dungeon.things.isGone = true;
      if (!changing || changing.isOn || !plan || !seen) return;
      changing.isOn = true;
      if (changing.isOffer || changing.isFlown) return;
      const { who } = plan.beats[changing.beat + 1];
      const at = spots.get(who);
      if (at) spots.set(who, { ...at, yaw: wayFrom(who, changing.beat + 1) });
      if (leaving && playing) away.add(playing);
      goOnAs(who, seen);
      met.add(who);
      guiding = undefined;
    },
    changed() {
      if (changing?.end) {
        for (const who of changing.end.who) away.add(who);
        changing.end.isOver = true;
      } else {
        freed = undefined;
        if (!changing?.isOffer) changes++;
        const wasFlown = changing?.isFlown;
        changing = undefined;
        if (wasFlown && seen) cutTo('bat', { ...seen, standing: true });
      }
    },
    get offer() { return offer?.words; },
    get isLeaving() { return leaving !== undefined; },
    get end() {
      if (!plan || clock.state !== 'done') return undefined;
      const rounds = leaving?.rounds ?? new Set(plan.beats.map(roundOf)).size;
      const kind = !leaving ? 'crown' : leaving.isBlown ? 'blown' : 'left early';
      return endOf(plan, clock.took.length, held(), kind, leaving?.round ?? rounds, leaving?.blownOn);
    },
    get story() {
      const words = ending();
      if (!plan || words === undefined) return undefined;
      const rounds = leaving?.rounds ?? new Set(plan.beats.map(roundOf)).size;
      const headline = endingHeadline(held(), leaving?.isBlown ?? false, leaving?.round ?? rounds, rounds, sprung());
      return { ending: words, headline, ...(plan.friend ? { freed: sprung() !== undefined } : {}), carried: held(), deeds: [...crewDeeds(plan, clock.took.length, held(), leaving?.blownOn), ...toldToo()], left: countdown.left };
    },
    get offerWays() {
      if (!offer || !graph) return undefined;
      const { x, y: north, height, floor } = graph;
      const endOfWay = ({ path }: PlanRoute) => { const end = path.at(-1)!; return { x: x[end], y: Number.isNaN(height[end]) ? (floor[end] - 1) * 2 : height[end], z: -north[end] }; };
      return { out: offer.byOut, deeper: offer.byDeeper, outAt: endOfWay(offer.out), deeperAt: endOfWay(offer.deeper) };
    },
    get isLastLooking() { return changing?.end !== undefined && !changing.end.isOver; },
    beginCut() {
      if (!cut || cut.isPlaying) return;
      cut.isPlaying = true;
      cutCue(cut, 'start');
      if (!cut.isTry && seen) {
        goOnAs(cut.to, seen);
        met.add(cut.to);
        guiding = undefined;
        if (isToFly() && clock.state !== 'done') flyIn(true);
      }
    },
    cutPhase(phase) {
      if (!cut) return;
      cutCue(cut, phase);
      if (phase === 'end') {
        if (flown === 'flying') minigames.isHeld = false;
        cut = undefined;
      }
    },
    tryCut,
    others() {
      return [...spots].filter(([who]) => who !== playing && !away.has(who)).map(([who, at]) => ({ who, at, ...(prisoners.has(who) ? { doing: behindBars(who) } : {}) }));
    },
    get atBars() {
      const [who] = seenBy;
      const cell = who && prisoners.get(who);
      if (cell === undefined) return undefined;
      const { door } = castle!.dungeon!.cells[cell];
      return { x: door.x - Math.sin(door.yaw) * 0.03, y: door.y + 0.62, z: door.z - Math.cos(door.yaw) * 0.03 };
    },
    takeLine() {
      const said = line;
      line = undefined;
      return said;
    },
    open(next) {
      castle = next;
      start();
    },
    spotOf: (who) => spots.get(who),
    get openingClimb() { return openingClimb; },
    arrive(who, { x, y, z, yaw }, late = 0) {
      [owed, isOver] = [late, playing === who];
      if (!plan?.beats.length || !playing || playing === who) return true;
      spots.set(who, { x, y, z, yaw });
      [playing, met] = [who, new Set([who])];
      return false;
    },
    advance(seconds, player, before) {
      seen = player;
      toSay = before ? { words: before, step: before } : undefined;
      const now = performance.now();
      const share = planningShare(now - drawnAt);
      drawnAt = now;
      if (!mode.isOn() || !castle?.plan.critical) return;
      if ((clearing || seeking || seekingFlight) && graph) {
        if (clearing?.(share)) {
          clearing = undefined;
          seeking = findOpeningClimb(castle, graph, startsOf(castle.dressed, graph).find(({ who }) => who === 'fox'), OPENING_ROUND, castle.plan.seed);
        } else if (seeking) {
          let sought = seeking.next();
          while (!sought.done && performance.now() < now + share) sought = seeking.next();
          if (!sought.done) return hud.show(undefined, clock, [], undefined, before);
          const { value } = sought;
          [seeking, openingClimb] = [undefined, value];
          seekingFlight = findBatFlight(castle, graph, startsOf(castle.dressed, graph).find(({ who }) => who === 'bat'), castle.plan.seed);
        } else if (seekingFlight) {
          let sought = seekingFlight.next();
          while (!sought.done && performance.now() < now + Math.max(SEEKING_SHARE, share)) sought = seekingFlight.next();
          if (!sought.done) return hud.show(undefined, clock, [], undefined, before);
          [seekingFlight, flight] = [undefined, sought.value];
          let own = startsOf(castle.dressed, graph);
          if (openingClimb && openingClimb !== 'looking') own = startsOver(own, openingClimb, graph);
          if (flight) own = startsFlown(own, flight, graph);
          made = planFromAnswer(castle.dressed, graph, castle.level, own)?.plan;
          if (made && flight) made = withFlight(made, flight);
          names = nameRooms(castle.dressed);
          marks = marksOf(castle.dressed, made?.signs);
          // The plan's parts linked: a door one of the crew opens for another (links.ts).
          if (made) made = withLinks(made, { graph, storeys: castle.dressed.storeys, names, marks }, clearOf(castle.dressed));
          placing = made && placeScenes(made, castle.dressed, castle.level, names, graph);
          // The castle has been cleared since the starts were found, so that a spot in the furniture has given way to
          // another. Whoever has set out meanwhile is left where they are.
          const isOnTheWay = before === undefined && hasSetOut(player);
          starts = made?.starts ?? [];
          reset(!isOnTheWay);
        }
        hud.show(undefined, clock, [], undefined, before);
        return;
      }
      if (!plan) return;
      swingDoors(seconds);
      placeMore(share);
      isCounting = false;
      // Between two scenes: the clock and the guide wait for the change.
      if (changing) {
        if (!changing.isOn) changing.player = player;
        hud.show(plan, clock, held(), undefined, changing.end?.isOver ? undefined : '', changing.end?.isOver ? ending() : undefined);
        showCountdown();
        return;
      }
      // A minigame inside a scene: the countdown runs on through it.
      if (game && !game.isOver) {
        count(seconds);
        showCountdown();
        return;
      }
      // And through the bat's flight in, once the cut to it is over; but nobody is blown in the air: a second is kept to land with.
      if (flown === 'flying') {
        if (clock.state === 'running' && !minigames.isHeld) count(Math.min(seconds, Math.max(0, countdown.left - 1)));
        showCountdown();
        return;
      }
      showCountdown();
      // The bat goes first, with nobody to cut from.
      if (isToFly() && !cut && before === undefined && clock.state === 'waiting') return flyIn(false);
      // A cut waits for the page to copy the picture, then plays: the clock and the guide wait for it too.
      if (cut) {
        if (!cut.isTry && clock.state !== 'done') toSay = meanwhile(cut.to);
        hud.show(plan, clock, held(), clock.state === 'running' && !cut.isTry ? { words: `Meanwhile, ${NAMES[cut.to]}…`, mood: 'go', arrived: arrived?.words } : guiding && { words: guiding.words, mood: guiding.mood }, clock.state === 'waiting' && !cut.isTry ? `Meanwhile, ${NAMES[cut.to]}…` : before, ending());
        return;
      }
      // The offer stands: the clock waits, and the player walks one way or the other.
      if (offer) {
        const room = here = roomOf(player);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const spot = { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y };
        const guide = { graph: graph!, storeys: castle.dressed.storeys, names: names!, marks };
        offer.byOut = guideOn(guide, offer.byOut, -1, offer.out, 'and away', spot, seconds).state;
        offer.byDeeper = guideOn(guide, offer.byDeeper, -2, offer.deeper, 'on', spot, seconds).state;
        const isAtEnd = ({ path }: PlanRoute) => Math.hypot(graph!.x[path.at(-1)!] - player.x, graph!.y[path.at(-1)!] + player.z) <= OUT_REACH;
        const taken = offerTaken({ ...offer.byOut, isAtEnd: isAtEnd(offer.out) }, { ...offer.byDeeper, isAtEnd: isAtEnd(offer.deeper) });
        if (taken === 'out') {
          leave(false);
          // Nobody has any way left to go: they get away from where they are.
          if (clock.state === 'done') return getAway(Math.max(0, clock.beat - 1), player);
        }
        else if (taken === 'deeper') [offer, guiding, hasOffered] = [undefined, undefined, true];
        else {
          const way = offerWay(offer.byOut, offer.byDeeper, offer.outBy, offer.deeperTo);
          toSay = offered(way, offer.byOut.still);
          hud.show(plan, clock, held(), { words: offer.words, mood: 'go', arrived: arrived?.words, offer: { ...offer.view, way } });
          return;
        }
      }
      // Whoever got in first is not whose beat is first.
      const first = plan.beats[0]?.who;
      if (clock.state === 'waiting' && before === undefined && playing && first && first !== playing) {
        // By the plan, as between any two scenes: no beat is done yet.
        changing = { beat: -1, player, isOn: false, isFlown: first === 'bat' && flight !== undefined && flown === 'not yet' };
        return;
      }
      const room = here = roomOf(player);
      if (prisoners.size && before === undefined) lookOut(player, seconds);
      // The clock starts at the gate, on the first step into the castle's own rooms; or for one who starts inside, as they set out.
      if (clock.state === 'waiting' && before === undefined && (playing ? hasSetOut(player) || isOver : room !== undefined)) {
        clock = { ...atTheGate(clock), elapsed: owed };
        // What the climb took beyond its par comes off the time in hand.
        countdown = runDown(countdown, owed);
      }
      const [beatBefore, wasRunning] = [clock.beat, clock.state === 'running'];
      if (clock.state === 'running') {
        const beat = plan.beats[clock.beat];
        if (beat.game && game?.beat !== clock.beat && beginsAt(beat.game, room, player)) {
          beginGame(beat.game);
          if (!game!.isOver) return;
        }
        // Whoever is locked up is let out by going up to their keys, and then to their door.
        let isFree = false;
        const { dungeon } = castle;
        if (beat.friend && dungeon) {
          const hadKeys = dungeon.keys.isTaken;
          isFree = letOut(dungeon, beat.friend, player, seconds);
          if (dungeon.keys.isTaken && !hadKeys) cue('right');
          if (isFree) {
            freed = comingOut(dungeon, beat.friend, castle.level);
            prisoners.delete(beat.friend.who);
          }
        }
        handKeys(player);
        openDoors(player, seconds);
        // A thing is taken by walking up to it.
        const thing = beat.item && things.find(({ at }) => at === beat.item!.at);
        if (thing && !thing.isTaken && Math.hypot(thing.at.x - player.x, thing.at.z - player.z) <= HEIST.reach && Math.abs(thing.at.y - player.y) < 1.2) thing.isTaken = true;
        // The countdown, not the running total, blows the plan.
        // A beat in which a link's key comes to somebody is done only once it has.
        const handed = keys.find(({ key }) => key.hands.some(({ beat: own }) => own === clock.beat))?.handed;
        const isDone = kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false, opened: doors.some(({ door, share }) => door.by === clock.beat && share > 0), handed, isFree }) && (beat.hand === undefined || (handed ?? 0) >= beat.hand);
        clock = tick(plan, clock, seconds, isDone, Infinity);
        // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
        for (const { room, by } of plan.darks ?? []) if (clock.beat > by) dark.add(room);
        // Not in the picture a beat ends in: the next scene's time is added once the player is in it, where they see it added.
        if (clock.beat === beatBefore) count(seconds);
      }
      arrived = arrived && arrived.left > seconds ? { ...arrived, left: arrived.left - seconds } : undefined;
      // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
      if (wasRunning && (clock.beat !== beatBefore || clock.state === 'done')) {
        // A beat done: its place said for a moment, the bigger moment.
        const place = names!.get(plan.beats[beatBefore].where.room);
        arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
        cue('arrived');
        // The end of the heist: each of them getting away, whoever has the crown last, but for those already seen to.
        if (clock.state === 'done' && playing) {
          return getAway(beatBefore, player);
        }
        // The end of a round, and another after it: the offer to leave or go deeper.
        if (clock.state === 'running' && !leaving && isRoundEnd(plan, beatBefore)) offer = offerAfter(beatBefore, player);
        if (offer) {
          changing = { beat: beatBefore, player, isOn: false, isOffer: true };
          return;
        }
      }
      // The next beat is somebody else's: the player goes on as them, the place just reached still said.
      const next = plan.beats[clock.beat]?.who;
      if (playing && next && next !== playing && clock.state === 'running') {
        // Not the beat before this picture: at an offer the clock went on some pictures ago, and that scene's end was seen then.
        changing = { beat: clock.beat - 1, player, isOn: false, isSeen: hasOffered, isFlown: next === 'bat' && flight !== undefined && flown === 'not yet' && !leaving };
        hasOffered = false;
        arrived = undefined;
        return;
      }
      // Before they set out, the first line, as the player stands and faces there: told anew each picture, for nothing is done yet.
      let setting: Guiding | undefined;
      if (clock.state === 'running' || (clock.state === 'waiting' && playing && before === undefined)) {
        const beat = plan.beats[clock.beat];
        const act = kindOf(beat.kind).act(names!.get(beat.where.room)!, beat.item, beat.friend, castle.dungeon?.keys.isTaken);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const told = guideOn({ graph: graph!, storeys: castle.dressed.storeys, names: names!, marks }, clock.state === 'running' ? guiding : undefined, clock.beat, beat.route, act, { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds);
        if (clock.state === 'running') guiding = told.state;
        else setting = told.state;
        // A beat's place reached ends a walk at once: its own cue is the beat's.
        if (clock.state === 'running') for (const one of told.cues) if (one !== 'arrived') cue(one);
      }
      showCountdown();
      // Blown, the way out is a scramble, and said so.
      // In the room of a door to unbar, the line is that and no more: the door is there to be seen.
      const isAtDoor = clock.state === 'running' && plan.beats[clock.beat]?.kind === 'unbar' && room === plan.beats[clock.beat].where.room;
      const keyWords = clock.state === 'running' && !leaving ? keyLine(player, room) : undefined;
      keyLineNow = keyWords;
      const words = guiding && (keyWords ?? (isAtDoor ? DOOR_LINES.near : leaving?.isBlown && clock.state === 'running' ? `Blown! ${guiding.words}` : guiding.words));
      const shown = setting ?? (clock.state === 'running' ? guiding : undefined);
      // Aloud, that it is blown is said once, with the first step of the way out.
      const isFirstOut = guiding?.at === 0 && leaving?.isBlown && clock.beat === (leaving.blownOn ?? clock.beat - 1) + 1;
      // Near a link's door or key, its own line is said in place of the way's (links.ts).
      const linkLine = keyWords ?? (isAtDoor ? DOOR_LINES.near : undefined);
      if (shown) toSay = guided(shown, isFirstOut ? words! : linkLine ?? shown.words, player.y);
      hud.show(plan, clock, held(), (setting && { words: setting.words, mood: setting.mood }) ?? (guiding && { words: words!, mood: guiding.mood, ticked: guiding.ticked?.words, arrived: arrived?.words, floors: clock.state === 'running' ? plan.beats[clock.beat].where.floor - (Math.floor(player.y / 2 + 0.2) + 1) : 0 }), before, ending());
    },
    reset: () => reset(),
    endOf(i) {
      const beat = plan?.beats[i];
      if (!beat || !graph) return undefined;
      const end = beat.route.path.at(-1)!;
      // Somebody is let out by the keys, and then at their door.
      const [dungeon, { friend }] = [castle?.dungeon, beat];
      if (friend && dungeon) {
        const [{ x, z, yaw }, far] = dungeon.keys.isTaken ? [dungeon.cells[friend.cell].door, 0.6] : [dungeon.keys, 0.4];
        return { x: x - Math.sin(yaw) * far, y: dungeon.cells[friend.cell].door.y, z: z - Math.cos(yaw) * far };
      }
      const y = Number.isNaN(graph.height[end]) ? (graph.floor[end] - 1) * 2 : graph.height[end];
      const stand = beat.item?.stand;
      // A door to unbar is reached on its barred side, close enough to lift the bar.
      const door = beat.kind === 'unbar' ? doors.find(({ door: own }) => own.by === i)?.door : undefined;
      if (door) return { x: door.at[0] + door.out[0] * DOOR_REACH * 0.6, y, z: -(door.at[1] + door.out[1] * DOOR_REACH * 0.6) };
      // Where a link's key is to be had next in this beat: under its nail, or where the one who has it, or the one it goes
      // to, was left. Once it has come to them, the beat's own end.
      const one = beat.hand !== undefined ? keys.find(({ key: own }) => own.hands.some(({ beat: at }) => at === i)) : undefined;
      if (one && one.handed < beat.hand!) {
        const { hands, at, facing } = one.key;
        if (one.handed === 0) return { x: at.x + facing[0] * 0.5, y: at.y - LINK_KEY.high, z: at.z - facing[1] * 0.5 };
        const [holder, next] = [hands[one.handed - 1].who, hands[one.handed].who];
        const spot = spots.get(beat.who === next ? holder : next);
        if (spot) return { x: spot.x, y: spot.y, z: spot.z };
      }
      return stand ? { x: stand.x, y, z: -stand.y } : { x: graph.x[end], y, z: -graph.y[end] };
    },
  };
}
