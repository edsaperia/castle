// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two).
import { putTogether, trainIn } from '../castle/machines/clockTrain';
import { pipesIn, turnBack } from '../castle/machines/pipeWall';
import { openAgain } from '../machines/live';
import { buildNavGraph, clearJoins } from '../guards/navigation';
import { toldOf, wantsOf } from '../castle/shutPush';
import { isOnRoute, SHUT_SAID } from './play/shut';
import { metres } from '../scale';
import { SHUT_WORDS } from './shutWords';
import type { PrototypeMode } from '../prototypes/mode';
import { playStage } from '../play/stage';
import { kindOf } from './beats';
import { atTheGate, startClock, tick } from './clock';
import { runDown, startCountdown } from './countdown';
import { createHeistHud } from './hud';
import { chestBy } from './chestBy';
import { holeFor, HOLE_SAYS } from './holeWords';
import { heistInPlay, setHeistInPlay } from './live';
import { startsOf } from './fromAnswer';
import { triedOn, type Tried } from './tried';
import { RIDE_NAME } from './ride';
import { beginsAt } from './watches';
import { takeDown } from '../castle/ownLeaves';
import { standForHeist } from './liftLink';
import { resetFloorLevers } from '../castle/floorLevers';
import { isPrizes, type Table } from '../minigames/paw/place';
import { keysHeld, LINK_KINDS } from './play/links';
import { isInReach } from './inReach';
import { createCaught } from './play/caught';
import { createLeaving } from './play/leaving';
import { createSaid } from './play/said';
import { meetsGuard } from './stairGuard';
import { isBeforePrize } from './beforePrize';
import { onwardSeconds } from './lockedUp';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { planningShare } from './measures';
import { called } from './places';
import { cue, guideOn, sideFrom } from './guide';
import { CUT_CHOICES, CUT_NAMES, cutFromAddress, type CutChoice } from './cuts';
import type { CrewName } from './ask';
import { WINGS } from './friend';
import type { PlanRoute } from './plan';
import { crewDeeds, endingHeadline, endOf, isRoundEnd, offerTaken, outAct, offerWay, roundOf } from './rounds';
import { createScramble } from './blown';
import { createOfferChoice } from './offering';
import { guided, meanwhile, offered } from './spoken';
import { createSlips } from './slips';
import { NOTHING_LOST } from './scenes/wentWrong';
import { the } from './crewNames';
import { createWhere } from './play/where';
import { createAsleep } from './play/asleep';
import { ARRIVED, createPrize } from './play/prize';
import { createJail } from './play/jail';
import { createMachines } from './play/machines';
import { createStandings } from './play/standing';
import { createBegins } from './play/begins';
import { createCounting } from './play/counting';
import { createGoToTried } from './play/goToTried';
import { createMaking } from './play/making';
import { createBetween } from './play/between';
import { heistNow, type HeistMinigames, type Spot } from './play/now';
import type { HeistPlay } from './play/heistPlay';

/** Within this of the end of one of an offer's ways (a gate, a window, the place further in), in grid units, one is at it: 2 m. */
const OUT_REACH = 1;

/** For the playtests (test/browser/heistPlaytest.ts): `?slack=600` puts that many seconds on the countdown to begin with. */
const SLACK = Number(new URLSearchParams(globalThis.location?.search ?? '').get('slack')) || undefined;

const LOOKING = { 'not yet': 'Looking for a place to try it.', 'no place': 'This castle has no place for it. Another is on its way.', nowhere: 'No place for it was found. Try another castle.' } as const;

/** A line of theirs is on the screen for so many seconds, or so many for each of its words if it is a long one: to be read as one walks. */
const [LINE_SHOWN, A_WORD] = [3, 0.42];
export const secondsToRead = (words: string): number => Math.max(LINE_SHOWN, words.split(' ').length * A_WORD);

/**
 * `mode` is the heist's own switch, which this puts in the cog's panel `panel`, before `before`. `again` puts the player
 * back at the start, as the cog's *Start again* does. `playAs` makes the player one of the crew, at a spot in the drawing's
 * coordinates if there is one; with nobody named, the one they chose for themselves. `minigames` plays the beats that are
 * minigames.
 */
export function createHeistPlay(mode: PrototypeMode, panel: HTMLElement, before: Element | null, again: () => void, playAs: (who?: CrewName, spot?: Spot) => void, hardness: HardnessChoice, minigames: HeistMinigames, page: HTMLElement = document.body, tried: Tried = triedOn(globalThis.location?.search ?? '')): HeistPlay {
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
  /** What the heist has now (play/now.ts). */
  const heist = heistNow();
  /** Who stands where, and which way they face (`play/where.ts`). */
  const { placeOf, whereEach, roomOf, spotAt, wayFrom, faceTheWay, hasSetOut, stepAside, isAt, isOnTheWay, goOnAs, gather, toTheStart } = createWhere(heist, { playAs, hardness });
  /** What stands in the castle to be played with, what it shuts, and what the links have there (`play/standing.ts`). */
  const { dark, linksNow, showInPlay, standThings, comeUp, shutThings, waysFor } = createStandings(heist, { roomOf });

  heist.choice = cutFromAddress(globalThis.location?.search ?? '') ?? (CUT_CHOICES.find((one) => one === store?.getItem('castle heist cuts')) ?? 'moment');
  const cuts = document.createElement('label');
  cuts.className = 'heist-cuts';
  cuts.innerHTML = `Cuts <select id="heist-cuts">${CUT_CHOICES.map((one) => `<option value="${one}">${one === 'moment' ? 'by the moment' : CUT_NAMES[one]}</option>`).join('')}</select> <button type="button" id="heist-try-cut">Try a cut</button>`;
  panel.insertBefore(cuts, before);
  const chooser = cuts.querySelector('select')!;
  chooser.value = heist.choice;
  chooser.addEventListener('change', () => {
    heist.choice = chooser.value as CutChoice;
    store?.setItem('castle heist cuts', heist.choice);
    chooser.blur();
  });
  const answering = createOfferChoice(panel, before, store, globalThis.location?.search ?? '');
  cuts.querySelector('button')!.addEventListener('click', (event) => {
    (event.currentTarget as HTMLElement).blur();
    tryCut();
  });

  /** The beats done whose minigame was never met, or was gone round. */
  const missed = new Set<number>();
  const slips = createSlips();
  const scramble = createScramble();
  const speak = (who: CrewName, words: string, isUrgent = false) => { [heist.lines, heist.lineLeft] = isUrgent ? [[{ who, words }], 0] : [[...heist.lines, { who, words }], heist.lineLeft]; };
  /** The great prize passed by, and walked out; and all that is taken (`play/prize.ts`). */
  const { passThePrize, isWellIn, walkItOut, jingle, held, loadOf, takeSet, carries, jingled } = createPrize(heist, { speak, placeOf });
  /** Whoever is asleep by the way (`play/asleep.ts`). */
  const { asleepAgain, settleHouse, nodOff, pastSleepers } = createAsleep(heist, { speak });
  const hud = createHeistHud(page, () => heist.names, () => {
    again();
    reset();
  });
  /** From a castle to its plan, with its minigames placed as it goes on (`play/making.ts`). */
  const { seekPlan, placeMore } = createMaking(heist, { hud, tried, hasSetOut, reset, hardness, standThings, minigames, showInPlay });
  /** The castle's machines on the way: the dinner's lift, the levers, the bridge, the lift with a guard by it (`play/machines.ts`). */
  const { levers, ridden, machinesAgain, isToGoUp, placeToGoUp, goUp, tendBridge, throwLever, standOnStairs } = createMachines(heist, { minigames, hud });
  /** Whoever is behind bars, and springing them (`play/jail.ts`). */
  const { whispered, emptyCells, sprung, lookOut, doorFrom, placeToSpring, isPicking, springs, behindBars, atTheirBars } = createJail(heist, { speak, minigames, hud });

  function reset(isAgain = true) {
    heist.attempt++;
    if ((heist.game && !heist.game.isOver) || heist.flown === 'flying') minigames.stop();
    heist.flown = 'not yet';
    [heist.game, heist.owed, heist.isOver] = [undefined, 0, false];
    // Nobody has been anywhere in this go of it.
    heist.beenIn = { beat: -1, rooms: new Set() };
    missed.clear();
    heist.hasBrewed = false;
    slips.clear();
    [heist.hasSeenPrize, heist.cameFrom, heist.isCurtainTold, heist.isSunTold, heist.batFor] = [false, undefined, false, false, 0];
    asleepAgain();
    scramble.stop();
    heist.tolls = 0;
    forgetCapture();
    [heist.seekingRide, heist.filmingRide] = [undefined, undefined];
    heist.clock = startClock();
    [heist.countdown, heist.isCounting] = [startCountdown(SLACK ?? HARDNESS[hardness.now].inHand), false];
    heist.plan = heist.made && paced(heist.made, hardness.times);
    heist.guiding = undefined;
    heist.arrived = undefined;
    [heist.cut, heist.changing, heist.offer, heist.leaving, heist.away, heist.hasOffered, heist.changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    heist.jingling = undefined;
    heist.castle?.dungeon?.reset();
    heist.castle?.snuffed.clear();
    settleHouse();
    if (heist.castle) {
      openAgain(heist.castle.dressed);
      const train = trainIn(heist.castle.dressed.machines);
      if (train) putTogether(train);
      const pipes = pipesIn(heist.castle.dressed.machines);
      if (pipes) turnBack(pipes);
      if (heist.plan) standForHeist(heist.plan, heist.castle.dressed);
    }
    heist.castle?.ropes.clear();
    heist.ropeLeft = undefined;
    emptyCells();
    [heist.metOnStairs, heist.stairTime] = [undefined, 0];
    if (heist.castle?.dungeon) for (const { friend } of heist.plan?.beats ?? []) if (friend) heist.prisoners.set(friend.who, friend.cell);
    heist.things = (heist.plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, turn: item.turn, isTaken: false }] : []));
    const hers = heist.plan?.beats.find(({ who }) => who === 'mouse')?.route.path ?? [];
    heist.chest = heist.castle && heist.graph && chestBy(heist.castle.level, heist.plan?.starts?.find(({ who }) => who === 'mouse'), hers.slice(0, 12).map((id) => ({ x: heist.graph!.x[id], z: -heist.graph!.y[id] })));
    // And a set's pieces, each on its piece of furniture (sets.ts).
    const set = heist.plan?.set;
    if (set) heist.things.push(...set.pieces.map(({ at, turn }) => ({ kind: set.kind, at, turn, isTaken: false })));
    // The links: their doors shut and barred again, their keys on their nails, their windows shut and their rooms lit.
    for (const kind of LINK_KINDS) kind.begin?.(heist, linksNow());
    machinesAgain();
    heist.castle?.greatDoors.again();
    heist.castle?.strongroom?.put(false);
    resetFloorLevers();
    // Those of the castle's own are drawn as they move, and not twice.
    takeDown('heist', heist.castle?.dressed, heist.doors.flatMap(({ door: { leaves = [] } }) => leaves.map(({ piece }) => piece)));
    showInPlay();
    standThings();
    toTheStart(isAgain);
  }

  /** The most that is taken on from scene to scene; for a playtest that was given more to begin with, all of it. */
  const keptNow = () => (SLACK ? Infinity : HARDNESS[hardness.now].kept);

  /** Being caught, led off, come for and sprung (`play/caught.ts`). */
  const { lookForRescue, forgetCapture, setPhase, captureView, lockUp, ledAway, goOnWith, comeUpBehind } = createCaught(heist, { hardness, minigames, hud, slips, ridden, whispered, whereEach, wayFrom, spotAt, placeOf, linksNow });
  /** How a minigame begins and ends, and the bat's flight in (`play/begins.ts`). */
  const { isGameToCome, playAt, beginGame, flyIn, isToFly } = createBegins(heist, { minigames, hud, lookForRescue, speak, missed, slips, ledAway, lockUp, tried, isAt, stepAside, spotAt, playAs });
  /** From one of the crew to the next: the changes on the plan, and the cuts (`play/between.ts`). */
  const { tryCut, goHome, changeWith, goOn, changed, beginCut, cutPhase } = createBetween(heist, { mode, slips, placeOf, hardness, loadOf, held, sprung, gather, missed, answering, wayFrom, faceTheWay, isToGoUp, goOnAs, comeUpBehind, playAs, stepAside, isOnTheWay, minigames, isToFly, flyIn });

  function start() {
    if ((heist.game && !heist.game.isOver) || heist.flown === 'flying') minigames.stop();
    [heist.game, heist.flown, heist.flight, heist.seekingFlight] = [undefined, 'not yet', undefined, undefined];
    if (heist.playing) playAs();
    forgetCapture();
    emptyCells();
    [heist.seeking, heist.openingClimb] = [undefined, undefined];
    [heist.cut, heist.changing, heist.offer, heist.leaving, heist.away, heist.hasOffered, heist.changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    heist.jingling = undefined;
    heist.gone = 'not yet';
    [heist.seekingRide, heist.graph, heist.clearing, heist.placing, heist.made, heist.plan, heist.names, heist.playing, heist.starts] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, []];
    for (const kind of LINK_KINDS) kind.clear?.(heist, linksNow());
    machinesAgain();
    takeDown('heist', undefined);
    setHeistInPlay(undefined);
    standThings();
    hud.hide();
    // A castle that was not built round a heist has none: with the switch just turned on, the page is making one that is.
    if (!heist.castle?.plan.critical || !mode.isOn()) return;
    heist.graph = buildNavGraph(heist.castle.dressed.storeys);
    heist.clearing = clearJoins(heist.graph, heist.castle.level);
    heist.openingClimb = 'looking';
    // The player is in the castle before the plan is ready, which takes a phone a moment.
    heist.starts = startsOf(heist.castle.dressed, heist.graph);
    toTheStart();
  }

  mode.listen((on) => {
    toggle.checked = on;
    start();
  });
  // Chosen at the table, where the plan may be ready already: its times are of the hardness it is played at.
  hardness.listen(() => { if (heist.made && heist.clock.state === 'waiting') heist.plan = paced(heist.made, hardness.times); });

  /** The offer after a round, leaving, and the end (`play/leaving.ts`). */
  const { offerAfter, leave, goDeeper, getAway, ranOut, ending, isRiding, scrambleOn, placeRide } = createLeaving(heist, { minigames, tried, scramble, held, sprung, keptNow, placeOf, whereEach, roomOf });
  /** What `?try=` goes to (`play/goToTried.ts`). */
  const { goToTried } = createGoToTried(heist, { tried, spotAt, playAs, standThings, flyIn, levers, leave });
  /** The countdown, as it runs (`play/counting.ts`). */
  const { count, showCountdown, noise } = createCounting(heist, { comeUp, keptNow, isRiding, minigames, setPhase, scramble, leave, hud });
  /** What is said in a picture of play, and when (`play/said.ts`). */
  const { tell } = createSaid(heist, { hud, showCountdown, doorFrom, isGameToCome, isToGoUp, waysFor, linksNow, ending });

  const play: HeistPlay = {
    get isOn() { return mode.isOn(); },
    get plan() { return heist.plan; },
    get graph() { return heist.graph; },
    get attempt() { return heist.attempt; },
    tellAtHome(more) { heist.toldToo = more; },
    noise,
    get clock() { return heist.clock; },
    get countdown() { return heist.countdown; },
    get isCounting() { return heist.isCounting; },
    get left() { return heist.countdown.left; },
    get given() { return heist.countdown.added?.seconds ?? 0; },
    get names() { return heist.names; },
    // As the castle draws them: what it was never told of is not there for a check either.
    get doors() { return (heist.castle && heistInPlay(heist.castle.dressed)?.doors) ?? []; },
    get keys() { return heist.keys; },
    get keysHeld() { return keysHeld(heist); },
    get windows() { return heist.windows; },
    get dark() { return dark; },
    get keyLine() { return heist.keyLineNow; },
    get playing() { return heist.playing; },
    get taken() { return held(); },
    get things() { return heist.things; },
    get room() { return heist.here; },
    get stage() { return heist.guiding?.words; },
    get toSay() { return heist.toSay; },
    get guiding() { return heist.guiding; },
    get player() { return heist.seen; },
    get isPrizeOnStand() { return playStage.prizeOnStand?.visible; },
    get cut() { return heist.cut; },
    get isCutting() { return heist.cut !== undefined || (heist.changing !== undefined && !heist.changing.end?.isOver); },
    get isChanging() { return heist.changing !== undefined; },
    changeWith,
    goOn,
    changed,
    get asleep() { return heist.asleep; },
    get isPlacing() { return heist.placing !== undefined && heist.changing !== undefined && heist.changing.beat + 1 < 2 && !heist.plan?.beats[heist.changing.beat + 1]?.game; },
    get onLanding() { return !heist.leaving ? heist.plan?.beats[heist.clock.beat]?.onStairs?.watch.guards[0].posts[0] : undefined; },
    get capture() { return captureView(); },
    get isNobodyNear() { return heist.isNobodyNear; },
    set isNobodyNear(next) { heist.isNobodyNear = next; },
    get offer() { return heist.offer?.words; },
    opens() { if (heist.changing) heist.changing.isOpening = true; },
    answer(way) {
      if (!heist.offer || !heist.changing?.isOffer || !heist.seen) return true;
      const { beat, player } = heist.changing;
      if (way === 'out') {
        leave(false);
        // Nobody has any way left to go: they get away from where they are.
        if (heist.clock.state !== 'done') return faceTheWay();
        getAway(beat, player);
        return false;
      }
      goDeeper();
      const next = heist.plan!.beats[heist.clock.beat].who;
      if (!heist.hasOffered) {
        gather(heist.clock.beat, player);
        return faceTheWay();
      }
      heist.hasOffered = false;
      heist.changing = { beat, player, isOn: false, isSeen: true, isFlown: next === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' };
      return false;
    },
    get isLeaving() { return heist.leaving !== undefined; },
    get isCarryingOut() { return heist.jingling && !heist.leaving && (heist.clock.state === 'running' ? !heist.changing : heist.changing?.end && !heist.changing.end.isOver) ? heist.jingling.thing.kind : undefined; },
    carries,
    jingled,
    get isBlown() { return heist.leaving?.isBlown === true; },
    get scramble() { return heist.clock.state === 'running' && !heist.changing ? scramble.left : undefined; },
    get tolls() { return heist.tolls; },
    isBeforePrize: (player) => heist.clock.state === 'running' && !heist.leaving && !!heist.castle && isBeforePrize(heist.plan?.beats[heist.clock.beat], player, heist.castle.level),
    get end() {
      if (!heist.plan || heist.clock.state !== 'done') return undefined;
      const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
      const kind = !heist.leaving ? 'prize' : heist.leaving.isBlown ? 'blown' : 'left early';
      return endOf(heist.plan, heist.clock.took.length, held(), kind, heist.leaving?.round ?? rounds, heist.leaving?.blownOn);
    },
    get story() {
      const words = ending();
      if (!heist.plan || words === undefined) return undefined;
      const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
      const headline = endingHeadline(held(), heist.leaving?.isBlown ?? false, heist.leaving?.round ?? rounds, rounds, sprung());
      return { ending: words, headline, ...(heist.plan.friend ? { freed: sprung() !== undefined } : {}), ...(heist.leaving?.isBlown && { isBlown: true }), carried: held(), deeds: heist.leaving?.isBlown ? [ranOut(), NOTHING_LOST] : [...crewDeeds(heist.plan, heist.clock.took.length, held(), heist.leaving?.blownOn), ...heist.toldToo()], left: heist.countdown.left };
    },
    get offerWays() {
      if (!heist.offer || !heist.graph) return undefined;
      const { x, y: north, height, floor } = heist.graph;
      const endOfWay = ({ path }: PlanRoute) => { const end = path.at(-1)!; return { x: x[end], y: Number.isNaN(height[end]) ? (floor[end] - 1) * 2 : height[end], z: -north[end] }; };
      return { out: heist.offer.byOut, deeper: heist.offer.byDeeper, outAt: endOfWay(heist.offer.out), deeperAt: endOfWay(heist.offer.deeper) };
    },
    get isLastLooking() { return heist.changing?.end !== undefined && !heist.changing.end.isOver; },
    beginCut,
    cutPhase,
    tryCut,
    others() {
      // Bat is not seen inside before he has flown in: at his window, he would be waiting for himself.
      return [...heist.spots].filter(([who]) => who !== heist.playing && !heist.away.has(who) && !(who === 'bat' && heist.flight && heist.flown === 'not yet')).map(([who, at]) => {
        const cell = heist.prisoners.get(who);
        if (cell === undefined) return { who, at: (!heist.game?.isOver && heist.game?.aside?.get(who)) || at };
        // With Mouse at the lock they step back from it, and look on.
        return isPicking() ? { who, at: heist.castle!.dungeon!.cells[cell].captive, doing: { feels: 'delighted' as const } } : { who, at, doing: behindBars(who) };
      });
    },
    get atBars() { return atTheirBars(); },
    pushedAt(way, from) {
      if (!heist.plan || !heist.graph) return;
      const beat = !heist.leaving && heist.clock.state === 'running' ? heist.plan.beats[heist.clock.beat] : undefined;
      // The door that somebody is sprung from is on the way, though the route ends before it; with the keys had it is about to open.
      const cell = beat?.friend && heist.castle?.dungeon?.cells[beat.friend.cell].door;
      const isTheirs = cell !== undefined && Math.hypot(way.at[0] - cell.x, way.at[1] + cell.z) < metres(0.8);
      if (isTheirs && heist.castle!.dungeon!.keys.isTaken) return;
      heist.shutSaid = { words: SHUT_WORDS[toldOf(wantsOf(way, from), !way.isNoWay && (!beat || isTheirs || isOnRoute(heist.graph, beat.route.path, way)), heist.playing)], left: SHUT_SAID, way };
    },
    beginsInside() { heist.isShort = true; },
    isHoleTheWay: (spot) => heist.plan !== undefined && holeFor(heist.plan, heist.clock.beat, spot) === 'now',
    triesHole(spot) {
      const is = heist.plan && !heist.changing && !heist.offer ? holeFor(heist.plan, heist.clock.beat, spot) : 'now';
      if (is !== 'now') speak('mouse', HOLE_SAYS[is], true);
    },
    takeLine() {
      if (heist.lineLeft > 0) return undefined;
      const said = heist.lines.shift();
      if (said) heist.lineLeft = secondsToRead(said.words);
      return said;
    },
    open(next) {
      [heist.castle, heist.isShort] = [next, false];
      start();
    },
    spotOf: (who) => heist.spots.get(who),
    get openingClimb() { return heist.openingClimb; },
    arrive(who, { x, y, z, yaw }, late = 0) {
      [heist.owed, heist.isOver] = [late, heist.playing === who];
      if (!heist.plan?.beats.length || !heist.playing) return true;
      const isPlayed = heist.playing === who;
      heist.spots.set(who, { x, y, z, yaw });
      // In at the window, and turned to the first way out, which may be beside it.
      if (isPlayed && heist.plan.beats[0].who === who && heist.clock.state === 'waiting') playAs(who, { x, y, z, yaw: wayFrom(who, 0) });
      if (isPlayed) return true;
      [heist.playing, heist.met] = [who, new Set([who])];
      return false;
    },
    advance(seconds, player, before, looksAside = 0, isSpare = false) {
      heist.seen = player;
      heist.looksAside = looksAside;
      heist.tolls = 0;
      heist.lineLeft = Math.max(0, heist.lineLeft - seconds);
      heist.toSay = before ? { words: before, step: before } : undefined;
      const now = performance.now();
      // Until the plan is made, nothing of it can be played.
      const share = planningShare(now - heist.drawnAt, isSpare || !heist.plan, Math.max(0, now - heist.drawnAt - heist.spent));
      heist.drawnAt = now;
      if (!mode.isOn() || !heist.castle?.plan.critical) return;
      if (seekPlan(player, before, now, share)) return;
      if (!heist.plan) return;
      tendBridge();
      for (const kind of LINK_KINDS) kind.swing?.(linksNow(), seconds);
      placeMore(share);
      shutThings();
      standOnStairs(seconds);
      placeRide(share);
      heist.isCounting = false;
      // To the beat with the minigame that the address asks for, once it is placed; nobody sets out before.
      if (tried.wants && !heist.placing && heist.gone === 'not yet') goToTried(tried.wants);
      if (tried.wants && heist.gone !== 'there') return hud.show(undefined, heist.clock, undefined, LOOKING[heist.gone]);
      if (!heist.changing && !heist.cut && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat]?.who === heist.playing) slips.walk(heist.clock.beat, player);
      // Between two scenes: the clock and the guide wait for the change.
      if (heist.changing) {
        if (!heist.changing.isOn) heist.changing.player = player;
        const beat = heist.plan.beats[heist.clock.beat];
        if (heist.changing.isOpening && beat && heist.clock.state === 'running') {
          const floor = Math.floor(player.y / 2 + 0.2) + 1;
          const act = kindOf(beat.kind).act(heist.names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
          heist.guiding = guideOn({ graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks, cameIn: heist.cameIn }, heist.guiding, heist.clock.beat, beat.route, act, { room: roomOf(player), floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y }, seconds).state;
          heist.toSay = guided(heist.guiding, heist.guiding.words, player.y);
          hud.show(heist.plan, heist.clock, { words: heist.guiding.words, mood: heist.guiding.mood });
          return showCountdown();
        }
        hud.show(heist.plan, heist.clock, undefined, heist.changing.end?.isOver ? undefined : '', heist.changing.end?.isOver ? ending() : undefined);
        showCountdown();
        return;
      }
      // A minigame inside a scene: the countdown runs on through it.
      if (heist.game && !heist.game.isOver) {
        if (heist.seekingRescue) {
          const until = performance.now() + share;
          let sought = heist.seekingRescue.next();
          while (!sought.done && performance.now() < until) sought = heist.seekingRescue.next();
          if (sought.done) heist.seekingRescue = undefined;
        }
        // While the picture cuts to whoever comes, it waits.
        // The scramble begins with the picture after the one it is blown in.
        const wasBlown = heist.leaving?.isBlown;
        // And while what a scene has done is only looked at.
        const { playing: inPlay } = minigames;
        if (!heist.cut && !(inPlay?.isSettled && !inPlay.result)) count(seconds);
        if (wasBlown && heist.clock.state === 'running') scrambleOn(seconds, player);
        showCountdown();
        return;
      }
      goHome(player);
      // And through the bat's flight in, once the cut to it is over; but nobody is blown in the air: a second is kept to land with.
      if (heist.flown === 'flying') {
        if (heist.clock.state === 'running' && !minigames.isHeld) count(Math.min(seconds, Math.max(0, heist.countdown.left - 1)));
        showCountdown();
        return;
      }
      showCountdown();
      // The bat goes first, with nobody to cut from.
      if (isToFly() && !heist.cut && before === undefined && heist.clock.state === 'waiting') return flyIn(false);
      // A cut waits for the page to copy the picture, then plays: the clock and the guide wait for it too.
      if (heist.cut) {
        const isBack = heist.cut.to === heist.taken?.caught && heist.playing !== undefined;
        if (!heist.cut.isTry && !isBack && heist.clock.state !== 'done') heist.toSay = meanwhile(heist.cut.to);
        hud.show(heist.plan, heist.clock, heist.clock.state === 'running' && !heist.cut.isTry ? { words: isBack ? (heist.cut.to === 'fox' ? 'Back to me…' : `Back to ${the(heist.cut.to)}…`) : `Meanwhile, ${the(heist.cut.to)}…`, mood: 'go', arrived: heist.arrived?.words } : heist.guiding && { words: heist.guiding.words, mood: heist.guiding.mood }, heist.clock.state === 'waiting' && !heist.cut.isTry ? `Meanwhile, ${the(heist.cut.to)}…` : before, ending());
        return;
      }
      // The offer stands: the clock waits, and the player walks one way or the other.
      if (heist.offer) {
        const room = heist.here = roomOf(player);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const spot = { room, floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y };
        const guide = { graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks };
        const isAtEnd = ({ path }: PlanRoute) => Math.hypot(heist.graph!.x[path.at(-1)!] - player.x, heist.graph!.y[path.at(-1)!] + player.z) <= OUT_REACH;
        const end = heist.offer.out.path.at(-1)!;
        const wayAt = sideFrom(heist.offer.byOut?.from ?? { x: spot.x, y: spot.y, facing: spot.yaw }, { x: heist.graph!.x[end], y: heist.graph!.y[end] });
        heist.offer.byOut = guideOn(guide, heist.offer.byOut, -1, heist.offer.out, outAct(heist.offer.outBy, wayAt, isAtEnd(heist.offer.out)), spot, seconds).state;
        heist.offer.byDeeper = guideOn(guide, heist.offer.byDeeper, -2, heist.offer.deeper, 'on', spot, seconds).state;
        const isOutside = room === undefined && !heist.castle.dressed.storeys.isInside(heist.castle.dressed.storeys.cellAt(player.x, -player.z));
        const taken = offerTaken({ ...heist.offer.byOut, isAtEnd: isAtEnd(heist.offer.out), isOutside }, { ...heist.offer.byDeeper, isAtEnd: isAtEnd(heist.offer.deeper) });
        if (taken === 'out') {
          leave(false, isOutside ? end : undefined);
          // Nobody has any way left to go: they get away from where they are.
          if (heist.clock.state === 'done') return getAway(Math.max(0, heist.clock.beat - 1), player);
        }
        else if (taken === 'deeper') goDeeper();
        else {
          const way = offerWay(heist.offer.byOut, heist.offer.byDeeper, heist.offer.outBy, heist.offer.deeperTo);
          heist.toSay = offered(way, heist.offer.byOut.still);
          hud.show(heist.plan, heist.clock, { words: heist.offer.words, mood: 'go', arrived: heist.arrived?.words, pieces: heist.arrived?.pieces, offer: { ...heist.offer.view, way } });
          return;
        }
      }
      // Whoever got in first is not whose beat is first.
      const first = heist.plan.beats[0]?.who;
      if (heist.clock.state === 'waiting' && before === undefined && heist.playing && first && first !== heist.playing) {
        // By the plan, as between any two scenes: no beat is done yet.
        heist.changing = { beat: -1, player, isOn: false, isFlown: first === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' };
        return;
      }
      const room = heist.here = roomOf(player);
      if (heist.beenIn.beat !== heist.clock.beat) heist.beenIn = { beat: heist.clock.beat, rooms: new Set() };
      if (room) heist.beenIn.rooms.add(room);
      if (heist.prisoners.size && before === undefined) lookOut(player, seconds);
      // The clock starts at the gate, on the first step into the castle's own rooms; or for one who starts inside, as they set out.
      if (heist.clock.state === 'waiting' && before === undefined && (heist.playing ? hasSetOut(player) || heist.isOver : room !== undefined)) {
        heist.clock = { ...atTheGate(heist.clock), elapsed: heist.owed };
        // What the climb took beyond its par comes off the time in hand.
        heist.countdown = runDown(heist.countdown, heist.owed);
      }
      if (heist.clock.state === 'running') {
        passThePrize(player);
        // Not in the dungeon, where there is no height to come down from, and somebody whispers.
        if (heist.playing === 'bat' && !minigames?.isPlaying && (!heist.castle?.dungeon || heist.here !== heist.castle.dungeon.room)) {
          const before = heist.batFor;
          heist.batFor += seconds;
          if (before < WINGS.after && heist.batFor >= WINGS.after) speak('bat', WINGS.says);
        }
        // Blown, all of them are up, and Fox says nothing of each.
        jingle(player, seconds);
        if (!heist.leaving?.isBlown) pastSleepers(player, room, seconds);
      }
      const isRidden = heist.game?.beat === heist.clock.beat && heist.plan.beats[heist.clock.beat]?.game?.name === RIDE_NAME;
      if (heist.leaving?.isBlown && heist.clock.state === 'running' && scrambleOn(seconds, player, isRidden)) return;
      const [beatBefore, wasRunning] = [heist.clock.beat, heist.clock.state === 'running'];
      if (heist.clock.state === 'running') {
        const beat = heist.plan.beats[heist.clock.beat];
        // The guard on the stairs is met besides whatever else the beat has, which may still come.
        if (heist.game?.isMeeting && heist.game.isOver && (heist.taken ? heist.taken.phase !== 'led off' && heist.taken.phase !== 'locked up' : !heist.rescue)) heist.game = undefined;
        if (beat.onStairs && heist.metOnStairs !== heist.clock.beat && meetsGuard(beat.onStairs, heist.castle.dressed, room, player)) {
          heist.metOnStairs = heist.clock.beat;
          beginGame({ name: 'evade', ...beat.onStairs }, true);
          if (!heist.game!.isOver) return;
        }
        if (beat.game && heist.game?.beat !== heist.clock.beat && beginsAt(beat.game, room, player)) {
          beginGame(beat.game);
          if (!heist.game!.isOver) return;
        }
        for (const kind of LINK_KINDS) kind.toBegin?.(heist, seconds);
        // At the links: a scene begun at one is all of the picture; else what is done to them by coming up to them.
        for (const scene of LINK_KINDS.flatMap((kind) => kind.scenes?.(heist, player) ?? [])) if (playAt(scene)) return;
        for (const kind of LINK_KINDS) kind.play?.(linksNow(), player, seconds);
        if (throwLever(player)) return;
        if (goUp(player)) return;
        // Whoever is locked up is let out by going up to their keys, and then to their door.
        const isFree = springs(beat, player, seconds);
        if (isFree === undefined) return;
        if (isFree && beat.isBackup && heist.taken) {
          goOnWith(onwardSeconds(heist.onward), heist.plan.beats[heist.clock.beat + 1].route.length);
          setPhase(heist.taken, 'sprung');
        }
        // A thing is taken by walking up to it.
        const thing = beat.item && heist.things.find(({ at }) => at === beat.item!.at);
        // The crown is lifted off its hook in the steady paw, and is in Fox's paws as that is over.
        const isLifted = beat.game?.name === 'paw' && isPrizes(beat.game.laid as Table | undefined) && heist.game?.beat === heist.clock.beat && heist.game.isOver;
        if (thing && !thing.isTaken && (isLifted || isInReach(player, thing.at, heist.castle.level))) {
          thing.isTaken = true;
          // It is seen to be taken as a beat ends. Where there is more to do in the same one, now.
          if (beat.dinner?.rides) {
            // There still, until paws are on it.
            thing.carried = { ...thing.at, turn: thing.turn ?? 0, size: 1 };
            heist.changing = { beat: heist.clock.beat, player, isOn: false, isTake: true };
            return;
          }
        }
        takeSet(player);
        // The countdown, not the running total, blows the plan.
        // A beat in which a link's key comes to somebody is done only once it has.
        const handed = LINK_KINDS.map((kind) => kind.handed?.(heist)).find((one) => one !== undefined);
        // Out with the great prize, not in its doorway, but once they are well in.
        const isInDoorway = heist.jingling !== undefined && beat.kind === 'out' && !isWellIn(player, room === beat.where.room, seconds);
        const isDone = !isToGoUp() && !isInDoorway && kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false, opened: LINK_KINDS.some((kind) => kind.isOpened?.(heist)), handed, isGameOver: heist.game?.beat === heist.clock.beat && heist.game.isOver && !heist.game.isMeeting, isFree }) && (beat.hand === undefined || (handed ?? 0) >= beat.hand);
        if (isDone) walkItOut(thing, player, room);
        heist.clock = tick(heist.plan, heist.clock, seconds, isDone, Infinity);
        // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
        for (const kind of LINK_KINDS) kind.ticked?.(linksNow());
        nodOff(room);
        // Not in the picture a beat ends in: the next scene's time is added once the player is in it, where they see it added.
        if (heist.clock.beat === beatBefore) count(seconds);
      }
      heist.arrived = heist.arrived && heist.arrived.left > seconds ? { ...heist.arrived, left: heist.arrived.left - seconds } : undefined;
      // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
      if (wasRunning && (heist.clock.beat !== beatBefore || heist.clock.state === 'done')) {
        // A door that was to be unbarred in it is open, however they got on: whoever it was for would be stuck before it.
        for (const kind of LINK_KINDS) kind.ended?.(heist, beatBefore);
        if (heist.plan.beats[beatBefore].game && heist.game?.beat !== beatBefore) {
          missed.add(beatBefore);
          slips.note(beatBefore, 'passed');
        }
        // A beat done: its place said for a moment, the bigger moment.
        const place = heist.names!.get(heist.plan.beats[beatBefore].where.room);
        // But the beat that the plan was blown on was not done.
        // Nor is halfway a place to have come to: the way goes on.
        if (heist.leaving?.blownOn === beatBefore || heist.plan.beats[beatBefore].isHalfway) heist.arrived = undefined;
        else {
          heist.arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
          cue('arrived');
        }
        // The end of the heist: each of them getting away, whoever has the great prize last, but for those already seen to.
        if (heist.clock.state === 'done' && heist.playing) {
          return getAway(beatBefore, player);
        }
        // The end of a round, and another after it: the offer to leave or go deeper.
        if (heist.clock.state === 'running' && !heist.leaving && isRoundEnd(heist.plan, beatBefore)) heist.offer = offerAfter(beatBefore, player);
        if (heist.offer) {
          heist.changing = { beat: beatBefore, player, isOn: false, isOffer: true };
          return;
        }
      }
      // Taken, and straight on: what one came for is seen to be taken, though nobody else is next.
      const got = wasRunning && heist.clock.state === 'running' && heist.clock.beat > beatBefore && !heist.offer && heist.plan.beats[heist.clock.beat]?.who === heist.playing ? heist.plan.beats[beatBefore].item : undefined;
      if (got && heist.things.some((one) => one.at === got.at && one.isTaken)) {
        heist.changing = { beat: beatBefore, player, isOn: false, isTake: true };
        return;
      }
      // The next beat is somebody else's: the player goes on as them, the place just reached still said.
      const next = heist.plan.beats[heist.clock.beat]?.who;
      if (heist.playing && next && next !== heist.playing && heist.clock.state === 'running') {
        goHome();
        // Not the beat before this picture: at an offer the clock went on some pictures ago, and that scene's end was seen then.
        heist.changing = { beat: heist.clock.beat - 1, player, isOn: false, isSeen: heist.hasOffered, isFlown: next === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' && !heist.leaving };
        heist.hasOffered = false;
        heist.arrived = undefined;
        return;
      }
      tell(player, room, seconds, before);
    },
    reset: () => reset(),
    endOf(i) {
      const beat = heist.plan?.beats[i];
      if (!beat || !heist.graph) return undefined;
      const end = beat.route.path.at(-1)!;
      const atJail = placeToSpring(beat);
      if (atJail) return atJail;
      // Mouse goes on from the landing to the clock that she sets going.
      // And Fox to behind the cousin, from where the crown is lifted off its hook.
      if ((beat.kind === 'mend' || isPrizes(beat.game?.laid as Table | undefined)) && beat.game?.from) return beat.game.from;
      const y = Number.isNaN(heist.graph.height[end]) ? (heist.graph.floor[end] - 1) * 2 : heist.graph.height[end];
      // With what she came for in her paws, Mouse goes on to the dinner's lift, and up with it.
      const atWaiter = i === heist.clock.beat ? placeToGoUp(y) : undefined;
      if (atWaiter) return atWaiter;
      const stand = beat.item?.stand;
      // At a link: a door to unbar, a window to open, or where a link's key is to be had next (play/links.ts).
      const atLink = LINK_KINDS.map((kind) => kind.endOf?.(heist, beat, i, y)).find((one) => one !== undefined);
      if (atLink) return atLink;
      return stand ? { x: stand.x, y, z: -stand.y } : { x: heist.graph.x[end], y, z: -heist.graph.y[end] };
    },
  };
  // What the heist takes of each picture is kept, for the share of the next while nothing can be played (measures.ts).
  const { advance } = play;
  play.advance = (...asked) => {
    const began = performance.now();
    try {
      advance.apply(play, asked);
    } finally {
      heist.spent = performance.now() - began;
    }
  };
  return play;
}
