// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two).
import type { OpenCastle } from '../castle/createCastle';
import { isRoom } from '../castle/storeys';
import { buildNavGraph, clearJoins, type NavGraph } from '../guards/navigation';
import type { Player } from '../player/movement';
import type { PrototypeMode } from '../prototypes/mode';
import { playStage } from '../play/stage';
import { kindOf } from './beats';
import { atTheGate, behind, startClock, tick, type Clock } from './clock';
import { createHeistHud } from './hud';
import { setHeistInPlay, type ThingToTake } from './live';
import { planFromAnswer, startsOf } from './fromAnswer';
import { placeGames } from './games';
import { findBatFlight, startsFlown, withFlight, type BatFlight } from './batFlight';
import { gliding } from '../minigames/glide/onPage';
import { findOpeningClimb, OPENING_ROUND, startsOver, type OpeningClimb } from './openingClimb';
import type { MinigamePlay } from '../minigames/play';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { HEIST } from './measures';
import { called, marksOf, nameRooms, type Mark, type NamedRoom } from './places';
import { bearing, guideOn, type Cue, type Guiding } from './guide';
import { chooseCut, CUT_CHOICES, CUT_KINDS, CUT_NAMES, cutFromAddress, wipeFrom, type CutChoice, type CutKind } from './cuts';
import type { CutPhase } from './cutView';
import type { CrewName } from './ask';
import type { Beat, Plan, Start } from './plan';
import type { ThingKind } from '../play/carry';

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
  readonly clock: Clock;
  /** What each of the castle's rooms is called, once there is a plan. */
  readonly names: ReadonlyMap<string, NamedRoom> | undefined;
  /** What has been taken so far. */
  readonly taken: readonly ThingKind[];
  /** The room the player is in, if any. */
  readonly room: string | undefined;
  /** The line the player is given now. */
  readonly stage: string | undefined;
  /** Where the guide has the player, for the checks. */
  readonly guiding: Guiding | undefined;
  /** For the browser checks: whether the castle's own crown is drawn on its stand. */
  readonly isCrownOnStand: boolean | undefined;
  /** Where the player was at the last picture. */
  readonly player: Player | undefined;
  endOf(beat: number): { x: number; y: number; z: number } | undefined;
  /** A cut to another of the crew, waiting for the page to copy its picture, or playing: what kind, and to whom. */
  readonly cut: Cut | undefined;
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
  others(): { who: CrewName; at: Spot }[];
}

/** A cut, as the page needs it: the kind, whom it cuts to and from, and for a wipe the side the next picture comes from. */
export interface Cut { kind: CutKind; to: CrewName; from: CrewName | undefined; side: 'left' | 'right'; isPlaying: boolean; isTry: boolean }

/** After the crown, the transitions to the others in turn: all three, as a film's ending (the coordinator, #105). */
const ENDING: readonly CutKind[] = ['iris', 'wipe', 'straight'];
/** After the crown, how long each of the others is seen before the next. */
const LAST_LOOK = 1.6;

/** For the playtests (test/browser/heistPlaytest.ts): `?slack=600` lets a plan run that far behind before it is blown. */
const SLACK = Number(new URLSearchParams(globalThis.location?.search ?? '').get('slack')) || undefined;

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

/** How long a phone's page gives each picture to clearing furniture from the graph, in milliseconds. */
const CLEARING_SHARE = 4;
/** And to looking for the bat's way down, which the plan waits for. */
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
  let clearing: ((ms: number) => boolean) | undefined;
  /** The search for the climb it opens with, while it goes on, and what it found. */
  let seeking: ReturnType<typeof findOpeningClimb> | undefined;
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
  let placing: ReturnType<typeof placeGames> | undefined;
  /** As it was made, and as it is played, by how hard it is to be. */
  let made: Plan | undefined;
  let plan: Plan | undefined;
  let names: ReadonlyMap<string, NamedRoom> | undefined;
  let marks: ReadonlyMap<string, readonly Mark[]> | undefined;
  let clock = startClock();
  let things: ThingToTake[] = [];
  let guiding: Guiding | undefined;
  /** The place of the beat just done, said for a moment as the next begins. */
  let arrived: { words: string; left: number } | undefined;
  /** For a castle built round its heist: where each of the crew starts, where each is now, and whose beat it is. */
  let starts: Start[] = [];
  let spots = new Map<CrewName, Spot>();
  let playing: CrewName | undefined;
  let seen: Player | undefined;
  let here: string | undefined;
  /** The beat whose minigame has begun, and whether it is over. */
  let game: { beat: number; isOver: boolean } | undefined;
  /** The cut waiting or playing; who has been met; after the crown, the others still to be seen, and how long till the next. */
  let cut: Cut | undefined;
  let met = new Set<CrewName>();
  let lastLooks: CrewName[] = [];
  let looking = 0;
  const hud = createHeistHud(page, () => names, () => {
    again();
    reset();
  });

  function reset(isAgain = true) {
    if ((game && !game.isOver) || flown === 'flying') minigames.stop();
    flown = 'not yet';
    [game, owed, isOver] = [undefined, 0, false];
    clock = startClock();
    plan = made && paced(made, HARDNESS[hardness.now].times);
    guiding = undefined;
    arrived = undefined;
    [cut, lastLooks, looking] = [undefined, [], 0];
    things = (plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, turn: item.turn, isTaken: false }] : []));
    if (castle && plan) setHeistInPlay({ dressed: castle.dressed, things, signs: plan.signs ?? [] });
    toTheStart(isAgain);
  }

  /** Everybody at their way in, and the player as the first of them; or where they have got to, if they are already. */
  function toTheStart(isAgain = true) {
    spots = new Map(starts.map(({ who, at, yaw }) => [who, { ...at, yaw }]));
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
    const chosen = choice !== 'moment' ? choice : kind ?? (chooseCut({ to, isFirstMeeting: !met.has(to), behind: behind(plan, clock), isSudden: plan.beats[clock.beat - 1]?.kind === 'pick up' }));
    cut = { kind: chosen, to, from: playing, side, isPlaying: false, isTry: false };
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

  /** Minigames are placed while the heist goes on, for it takes a phone a while; a beat already begun is left as it is. */
  function placeMore() {
    if (!placing || !plan) return;
    const until = performance.now() + CLEARING_SHARE;
    let now = placing.next();
    while (!now.done && performance.now() < until) now = placing.next();
    if (!now.done) return;
    placing = undefined;
    made = now.value;
    const { beats } = paced(made, HARDNESS[hardness.now].times);
    const isBegun = (i: number) => clock.state !== 'waiting' && i <= clock.beat;
    plan = { ...plan, beats: plan.beats.map((beat, i) => (isBegun(i) ? beat : beats[i])) };
  }

  /** The beat's minigame, begun as the player comes into its room. The clock stands meanwhile, and then goes on by what it took. */
  function beginGame(asked: NonNullable<Beat['game']>): void {
    const own: { beat: number; isOver: boolean } = { beat: clock.beat, isOver: false };
    game = own;
    const isBegun = minigames.begin(asked.name, asked.round, asked.seed, ({ seconds, noises }) => {
      own.isOver = true;
      clock = { ...clock, elapsed: clock.elapsed + seconds + noises * HEIST.hush };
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
      else clock = { ...clock, elapsed: clock.elapsed + took };
      // What was said before the flight is long past.
      [guiding, arrived] = [undefined, undefined];
      // Too far to walk from there: a cut, to where the plan has the bat.
      if (node === undefined) playAs('bat', spots.get('bat'));
    }, true);
    minigames.isHeld = isHeld;
  }
  const isToFly = () => flight !== undefined && flown === 'not yet' && playing === 'bat';

  function start() {
    if ((game && !game.isOver) || flown === 'flying') minigames.stop();
    [game, flown, flight, seekingFlight] = [undefined, 'not yet', undefined, undefined];
    if (playing) playAs();
    [seeking, openingClimb] = [undefined, undefined];
    [cut, lastLooks, looking] = [undefined, [], 0];
    [graph, clearing, placing, made, plan, names, playing, starts] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, []];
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
    get clock() { return clock; },
    get names() { return names; },
    get taken() { return things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind); },
    get room() { return here; },
    get stage() { return guiding?.words; },
    get guiding() { return guiding; },
    get player() { return seen; },
    get isCrownOnStand() { return playStage.crownOnStand?.visible; },
    get cut() { return cut; },
    get isCutting() { return cut !== undefined; },
    get isLastLooking() { return clock.state === 'done' && (cut !== undefined || lastLooks.length > 0); },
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
        looking = LAST_LOOK;
      }
    },
    tryCut,
    others() {
      return [...spots].filter(([who]) => who !== playing).map(([who, at]) => ({ who, at }));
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
      if (!mode.isOn() || !castle?.plan.critical) return;
      if ((clearing || seeking || seekingFlight) && graph) {
        if (clearing?.(CLEARING_SHARE)) {
          clearing = undefined;
          seeking = findOpeningClimb(castle, graph, startsOf(castle.dressed, graph).find(({ who }) => who === 'fox'), OPENING_ROUND, castle.plan.seed);
        } else if (seeking) {
          const { done, value } = seeking.next();
          if (!done) return hud.show(undefined, clock, [], undefined, before);
          [seeking, openingClimb] = [undefined, value];
          seekingFlight = findBatFlight(castle, graph, startsOf(castle.dressed, graph).find(({ who }) => who === 'bat'), castle.plan.seed);
        } else if (seekingFlight) {
          const until = performance.now() + SEEKING_SHARE;
          let now = seekingFlight.next();
          while (!now.done && performance.now() < until) now = seekingFlight.next();
          if (!now.done) return hud.show(undefined, clock, [], undefined, before);
          [seekingFlight, flight] = [undefined, now.value];
          let own = startsOf(castle.dressed, graph);
          if (openingClimb && openingClimb !== 'looking') own = startsOver(own, openingClimb, graph);
          if (flight) own = startsFlown(own, flight, graph);
          made = planFromAnswer(castle.dressed, graph, castle.level, own)?.plan;
          if (made && flight) made = withFlight(made, flight);
          names = nameRooms(castle.dressed);
          placing = made && placeGames(made, castle.dressed, castle.level, names);
          marks = marksOf(castle.dressed, made?.signs);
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
      placeMore();
      if ((game && !game.isOver) || flown === 'flying') return;
      // The bat goes first, with nobody to cut from.
      if (isToFly() && !cut && before === undefined && clock.state === 'waiting') return flyIn(false);
      // A cut waits for the page to copy the picture, then plays: the clock and the guide wait for it too.
      if (cut) {
        hud.show(plan, clock, things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind), clock.state === 'running' && !cut.isTry ? { words: `Meanwhile, the ${cut.to}…`, mood: 'go', arrived: arrived?.words } : guiding && { words: guiding.words, mood: guiding.mood }, clock.state === 'waiting' && !cut.isTry ? `Meanwhile, the ${cut.to}…` : before);
        return;
      }
      // After the crown: a last look at each of the others, where they stopped, one transition after another.
      if (clock.state === 'done' && lastLooks.length) {
        looking -= seconds;
        if (looking <= 0) cutTo(lastLooks[0], player, ENDING[(ENDING.length * 3 - lastLooks.length) % ENDING.length]);
        if (cut) lastLooks.shift();
      }
      // Whoever got in first is not whose beat is first.
      const first = plan.beats[0]?.who;
      if (clock.state === 'waiting' && before === undefined && playing && first && first !== playing) {
        cutTo(first, player);
        hud.show(plan, clock, [], undefined, `Meanwhile, the ${first}…`);
        return;
      }
      const room = here = roomOf(player);
      // The clock starts at the gate, on the first step into the castle's own rooms; or for one who starts inside, as they set out.
      if (clock.state === 'waiting' && before === undefined && (playing ? hasSetOut(player) || isOver : room !== undefined)) clock = { ...atTheGate(clock), elapsed: owed };
      const [beatBefore, wasRunning] = [clock.beat, clock.state === 'running'];
      if (clock.state === 'running') {
        const beat = plan.beats[clock.beat];
        if (beat.game && game?.beat !== clock.beat && room === beat.game.room) {
          beginGame(beat.game);
          if (!game!.isOver) return;
        }
        // A thing is taken by walking up to it.
        const thing = beat.item && things.find(({ at }) => at === beat.item!.at);
        if (thing && !thing.isTaken && Math.hypot(thing.at.x - player.x, thing.at.z - player.z) <= HEIST.reach && Math.abs(thing.at.y - player.y) < 1.2) thing.isTaken = true;
        clock = tick(plan, clock, seconds, kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false }), SLACK ?? HARDNESS[hardness.now].blownAfter);
      }
      arrived = arrived && arrived.left > seconds ? { ...arrived, left: arrived.left - seconds } : undefined;
      // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
      if (wasRunning && (clock.beat !== beatBefore || clock.state === 'done')) {
        // A beat done: its place said for a moment, the bigger moment.
        const place = names!.get(plan.beats[beatBefore].where.room);
        arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
        cue('arrived');
        // The end of the heist: then a last look at each of the others.
        if (clock.state === 'done') [lastLooks, looking] = [[...spots.keys()].filter((who) => who !== playing), ARRIVED];
      }
      // The next beat is somebody else's: the player goes on as them, the place just reached still said.
      const next = plan.beats[clock.beat]?.who;
      if (playing && next && next !== playing && clock.state === 'running') {
        cutTo(next, player);
        hud.show(plan, clock, things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind), { words: `Meanwhile, the ${next}…`, mood: 'go', arrived: arrived?.words });
        return;
      }
      // Before they set out, the first line, as the player stands and faces there: told anew each picture, for nothing is done yet.
      let setting: Guiding | undefined;
      if (clock.state === 'running' || (clock.state === 'waiting' && playing && before === undefined)) {
        const beat = plan.beats[clock.beat];
        const act = kindOf(beat.kind).act(names!.get(beat.where.room)!, beat.item);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const told = guideOn({ graph: graph!, storeys: castle.dressed.storeys, names: names!, marks }, clock.state === 'running' ? guiding : undefined, clock.beat, beat.route, act, { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds);
        if (clock.state === 'running') guiding = told.state;
        else setting = told.state;
        // A beat's place reached ends a walk at once: its own cue is the beat's.
        if (clock.state === 'running') for (const one of told.cues) if (one !== 'arrived') cue(one);
      }
      hud.show(plan, clock, things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind), (setting && { words: setting.words, mood: setting.mood }) ?? (guiding && { words: guiding.words, mood: guiding.mood, ticked: guiding.ticked?.words, arrived: arrived?.words, floors: clock.state === 'running' ? plan.beats[clock.beat].where.floor - (Math.floor(player.y / 2 + 0.2) + 1) : 0 }), before);
    },
    reset: () => reset(),
    endOf(i) {
      const beat = plan?.beats[i];
      if (!beat || !graph) return undefined;
      const end = beat.route.path.at(-1)!;
      const y = Number.isNaN(graph.height[end]) ? (graph.floor[end] - 1) * 2 : graph.height[end];
      const stand = beat.item?.stand;
      return stand ? { x: stand.x, y, z: -stand.y } : { x: graph.x[end], y, z: -graph.y[end] };
    },
  };
}
