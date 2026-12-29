// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two). Its parts are in `play/`, each with its own state; here is the
// order that they go in, in each picture (`advance`), and how a heist begins and begins again (`start`, `reset`).
import { byHimself, isFoxAlone, toldBy } from './alone';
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
import { atTheGate, startClock } from './clock';
import { runDown, startCountdown } from './countdown';
import { createHeistHud } from './hud';
import { chestBy } from './chestBy';
import { holeFor, HOLE_SAYS } from './holeWords';
import { heistInPlay, setHeistInPlay } from './live';
import { startsOf } from './fromAnswer';
import { triedOn, type Tried } from './tried';
import { RIDE_NAME } from './ride';
import { takeDown } from '../castle/ownLeaves';
import { standForHeist } from './liftLink';
import { resetFloorLevers } from '../castle/floorLevers';
import { isPrizes, type Table } from '../minigames/paw/place';
import { keysHeld, LINK_KINDS } from './play/links';
import { createGliding } from './play/gliding';
import type { EvadeRun } from '../minigames/evade/evade';
import { createLatched } from './play/latched';
import { LATCHED_WORDS } from './latchedWords';
import { createCaught } from './play/caught';
import { createLeaving } from './play/leaving';
import { createSaid } from './play/said';
import { isBeforePrize } from './beforePrize';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { planningShare } from './measures';
import type { CrewName } from './ask';
import type { PlanRoute } from './plan';
import { createScramble } from './blown';
import { createSlips } from './slips';
import { createWhere } from './play/where';
import { createAsleep } from './play/asleep';
import { createPrize } from './play/prize';
import { createJail } from './play/jail';
import { createMachines } from './play/machines';
import { createStandings } from './play/standing';
import { createBegins } from './play/begins';
import { createCounting } from './play/counting';
import { createGoToTried } from './play/goToTried';
import { createMaking } from './play/making';
import { createBetween } from './play/between';
import { createTold } from './telling/live';
import { createBeatPlay } from './play/beat';
import { createStory } from './play/story';
import { createSwitches } from './play/switches';
import { heistNow, type HeistMinigames, type Spot } from './play/now';
import type { Deeds } from '../deeds/deed';
import type { HeistPlay } from './play/heistPlay';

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
 * minigames, and `deeds` has the buttons of what can be done on a walk.
 */
export function createHeistPlay(mode: PrototypeMode, panel: HTMLElement, before: Element | null, again: () => void, playAs: (who?: CrewName, spot?: Spot) => void, hardness: HardnessChoice, minigames: HeistMinigames, deeds: Deeds, page: HTMLElement = document.body, tried: Tried = triedOn(globalThis.location?.search ?? '')): HeistPlay {
  /** What the heist has now (play/now.ts). */
  const heist = heistNow();
  heist.deeds = deeds;
  const { toggle, answering } = createSwitches(heist, mode, panel, before, () => tryCut());
  /** Who stands where, and which way they face (`play/where.ts`). */
  const { placeOf, whereEach, roomOf, spotAt, wayFrom, faceTheWay, hasSetOut, stepAside, isAt, isOnTheWay, goOnAs, gather, toTheStart } = createWhere(heist, { playAs, hardness });
  /** What stands in the castle to be played with, what it shuts, and what the links have there (`play/standing.ts`). */
  const { dark, linksNow, showInPlay, standThings, comeUp, shutThings, waysFor } = createStandings(heist, { roomOf });

  /** The beats done whose minigame was never met, or was gone round. */
  const missed = new Set<number>();
  const slips = createSlips();
  /** What is told of a scene before it is played (`telling/`). */
  const told = createTold(heist, missed);
  /** What of it is still to be said as they walk: none of it over the plan, of the next. */
  let asTheyWalk: readonly string[] = [];
  const scramble = createScramble();
  const speak = (who: CrewName, words: string, isUrgent = false) => { [heist.lines, heist.lineLeft] = isUrgent ? [[{ who, words }], 0] : [[...heist.lines, { who, words }], heist.lineLeft]; };
  /** The great prize passed by, and walked out; and all that is taken (`play/prize.ts`). */
  const { passThePrize, isWellIn, walkItOut, jingle, held, loadOf, takeSet, carries, jingled } = createPrize(heist, { speak, placeOf });
  /** Whoever is asleep by the way (`play/asleep.ts`). */
  const { asleepAgain, settleHouse, nodOff, pastSleepers } = createAsleep(heist, { speak });
  /** As it is told just now: by Fox to himself, till whoever is locked up here is out (alone.ts). */
  const tells = (line: string): string => (heist.plan && isFoxAlone(heist.plan.crew) && sprung() === undefined ? byHimself(line) : line);
  const hud = createHeistHud(page, () => heist.names, () => {
    again();
    reset();
  }, tells);
  /** From a castle to its plan, with its minigames placed as it goes on (`play/making.ts`). */
  const { seekPlan, placeMore } = createMaking(heist, { hud, tried, hasSetOut, reset, hardness, standThings, minigames, showInPlay });
  /** The castle's machines on the way: the dinner's lift, the levers, the bridge, the lift with a guard by it (`play/machines.ts`). */
  const { levers, ridden, machinesAgain, leverLeft, placeToThrow, isToGoUp, placeToGoUp, goUp, tendBridge, throwLever, standOnStairs } = createMachines(heist, { minigames, hud });
  /** Whoever is behind bars, and springing them (`play/jail.ts`). */
  const { whispered, emptyCells, sprung, lookOut, doorFrom, placeToSpring, isPicking, springs, behindBars, atTheirBars } = createJail(heist, { speak, minigames, hud });

  /** The doors that are only shut (`play/latched.ts`). */
  const latched = createLatched(heist, { noise: () => noise(), show: () => { heist.latched = latched.all; showLatched(); showInPlay(); } });
  /** Those of them that are not wholly open are drawn as they move; the rest are the castle's own again. */
  const showLatched = () => takeDown('latched', heist.castle?.dressed, latched.all.flatMap(({ door, share }) => (share < 1 ? door.leaves.map(({ piece }) => piece) : [])));
  /** Bat's ways down on his wings (`play/gliding.ts`). */
  const gliding = createGliding(heist, { speak, playAs });

  function reset(isAgain = true) {
    heist.attempt++;
    asTheyWalk = [];
    if ((heist.game && !heist.game.isOver) || heist.flown === 'flying') minigames.stop();
    heist.flown = 'not yet';
    [heist.game, heist.owed, heist.isOver] = [undefined, 0, false];
    // Nobody has been anywhere in this go of it.
    heist.beenIn = { beat: -1, rooms: new Set() };
    missed.clear();
    heist.hasBrewed = false;
    slips.clear();
    [heist.hasSeenPrize, heist.cameFrom, heist.isCurtainTold, heist.isSunTold, heist.isWingsTold] = [false, undefined, false, false, false];
    gliding.again();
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
    latched.again();
    heist.latched = latched.all;
    showLatched();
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
  const { tryCut, goHome, changeWith, goOn, changed, beginCut, cutPhase } = createBetween(heist, { mode, slips, placeOf, hardness, loadOf, held, sprung, gather, missed, answering, wayFrom, faceTheWay, isToGoUp, leverLeft, goOnAs, comeUpBehind, playAs, stepAside, isOnTheWay, minigames, isToFly, flyIn, before: told.before, board: told.board });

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
    latched.again();
    heist.latched = latched.all;
    takeDown('latched', undefined);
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
  const { offerAfter, standsAtOffer, answer, leave, getAway, ranOut, ending, isRiding, scrambleOn, placeRide } = createLeaving(heist, { hud, minigames, tried, scramble, held, sprung, keptNow, placeOf, whereEach, roomOf, faceTheWay });
  /** What a heist came to, once it is over (`play/story.ts`). */
  const { endNow, storyNow } = createStory(heist, { held, ending, sprung, ranOut });
  /** What `?try=` goes to (`play/goToTried.ts`). */
  const { goToTried } = createGoToTried(heist, { tried, spotAt, playAs, standThings, flyIn, levers, leave });
  /** The countdown, as it runs (`play/counting.ts`). */
  const { count, showCountdown, noise } = createCounting(heist, { comeUp, keptNow, isRiding, minigames, setPhase, scramble, leave, hud });
  /** A beat as it is played, and what comes of its end (`play/beat.ts`). */
  const { playBeat, endBeat } = createBeatPlay(heist, { beginGame: (...asked) => { latched.asOpen(() => beginGame(...asked)); latched.rouse((at, carries) => (minigames.playing as { run?: Partial<Pick<EvadeRun, 'noise'>> } | undefined)?.run?.noise?.(at, carries)); }, isShutBefore: latched.isBefore, playAt, linksNow, throwLever, goUp, springs, goOnWith, setPhase, takeSet, isWellIn, isToGoUp, leverLeft, walkItOut, nodOff, count, missed, slips, getAway, offerAfter, goHome, wantsThePlan: told.wantsThePlan });
  /** What is said in a picture of play, and when (`play/said.ts`). */
  const { tell, tellChange, tellCut } = createSaid(heist, { roomOf, hud, showCountdown, doorFrom, isGameToCome, isToGoUp, leverLeft, waysFor, linksNow, latchedSays: latched.says, ending, isGliding: () => gliding.isFlying });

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
    get latched() { return latched.all; },
    shutNow: latched.shutNow,
    asOpen: latched.asOpen,
    isAtDoor: latched.isAt,
    guardsAhead: latched.guardsAhead,
    peeks: latched.peeks,
    heardOfDoors: latched.heard,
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
    get toSay() { return heist.toSay && { ...heist.toSay, words: tells(heist.toSay.words), ...(heist.toSay.brief !== undefined && { brief: tells(heist.toSay.brief) }) }; },
    tells,
    get guiding() { return heist.guiding; },
    get player() { return heist.seen; },
    get isPrizeOnStand() { return playStage.prizeOnStand?.visible; },
    get cut() { return heist.cut; },
    get isCutting() { return heist.cut !== undefined || (heist.changing !== undefined && !heist.changing.end?.isOver); },
    get isChanging() { return heist.changing !== undefined; },
    changeWith() { const change = changeWith(); return change && toldBy(change, tells); },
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
    answer,
    get isLeaving() { return heist.leaving !== undefined; },
    get isCarryingOut() { return heist.jingling && !heist.leaving && (heist.clock.state === 'running' ? !heist.changing : heist.changing?.end && !heist.changing.end.isOver) ? heist.jingling.thing.kind : undefined; },
    carries,
    get isGliding() { return gliding.isFlying; },
    glides: gliding.wish,
    isAtEdge: gliding.isAtEdge,
    jingled,
    get isBlown() { return heist.leaving?.isBlown === true; },
    get scramble() { return heist.clock.state === 'running' && !heist.changing ? scramble.left : undefined; },
    get tolls() { return heist.tolls; },
    isBeforePrize: (player) => heist.clock.state === 'running' && !heist.leaving && !!heist.castle && isBeforePrize(heist.plan?.beats[heist.clock.beat], player, heist.castle.level),
    get end() { return endNow(); },
    get story() { return storyNow(); },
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
      if (latched.isOne(way)) return void (heist.shutSaid = { words: LATCHED_WORDS.pushed, left: SHUT_SAID, way });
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
      if (heist.changing) asTheyWalk = [];
      if (heist.lineLeft > 0) return undefined;
      const [next, ...rest] = heist.lines.length ? [] : asTheyWalk;
      if (next !== undefined) asTheyWalk = rest;
      const said = heist.lines.shift() ?? (next === undefined ? undefined : { who: 'fox' as const, words: next });
      if (said) heist.lineLeft = secondsToRead(said.words);
      return said && { ...said, words: tells(said.words) };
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
      latched.swing(player, seconds);
      latched.asOpen(() => placeMore(share));
      shutThings();
      standOnStairs(seconds);
      latched.asOpen(() => placeRide(share));
      heist.isCounting = false;
      // To the beat with the minigame that the address asks for, once it is placed; nobody sets out before.
      if (tried.wants && !heist.placing && heist.gone === 'not yet') goToTried(tried.wants);
      if (tried.wants && heist.gone !== 'there') return hud.show(undefined, heist.clock, undefined, LOOKING[heist.gone]);
      if (!heist.changing && !heist.cut && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat]?.who === heist.playing) slips.walk(heist.clock.beat, player);
      // Between two scenes: the clock and the guide wait for the change.
      if (heist.changing) {
        if (!heist.changing.isOn) heist.changing.player = player;
        return tellChange(player, seconds);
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
      if (heist.cut) return tellCut(before);
      // The offer stands: the clock waits, and the player walks one way or the other.
      if (heist.offer && standsAtOffer(player, seconds)) return;
      // Whoever got in first is not whose beat is first.
      const first = heist.plan.beats[0]?.who;
      if (heist.clock.state === 'waiting' && before === undefined && heist.playing && first && (first !== heist.playing || (heist.isOver && !told.hasBegun))) {
        // By the plan, as between any two scenes: no beat is done yet. Where it is still the same one, in at the window that we saw them come to, it is told at once.
        heist.changing = { beat: -1, player, isOn: false, isSeen: first === heist.playing, isFlown: first === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' };
        return;
      }
      gliding.advance(player, seconds);
      const room = heist.here = gliding.roomFor(player, roomOf(player));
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
        // Blown, all of them are up, and Fox says nothing of each.
        jingle(player, seconds);
        if (!heist.leaving?.isBlown) pastSleepers(player, room, seconds);
      }
      const isRidden = heist.game?.beat === heist.clock.beat && heist.plan.beats[heist.clock.beat]?.game?.name === RIDE_NAME;
      if (heist.leaving?.isBlown && heist.clock.state === 'running' && scrambleOn(seconds, player, isRidden)) return;
      const [beatBefore, wasRunning] = [heist.clock.beat, heist.clock.state === 'running'];
      if (heist.clock.state === 'running' && playBeat(player, room, seconds)) return;
      heist.arrived = heist.arrived && heist.arrived.left > seconds ? { ...heist.arrived, left: heist.arrived.left - seconds } : undefined;
      if (endBeat(beatBefore, wasRunning, player)) return;
      if (before === undefined) asTheyWalk = [...asTheyWalk, ...told.asTheyWalk()];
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
      // Before that, to the lever that sends it up.
      const atWaiter = i === heist.clock.beat ? placeToThrow(y) ?? placeToGoUp(y) : undefined;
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
