// How a minigame begins in a heist, in play, and what the heist has of it as it ends: the beat's own, a scene at a link, and
// the bat's way in through the sky or over the roofs.
import { wheelingIn, WHEEL_NAME, type LaidWheel } from '../../minigames/wheel/onPage';
import { isFountainOff } from '../../castle/machines/pipeWall';
import { runDown } from '../countdown';
import type { Tried } from '../tried';
import { RIDE_NAME, fallen } from '../ride';
import { broughtBy } from '../../minigames/shot/brought';
import { evading } from '../../minigames/evade/onPage';
import { TO_HIS_CUP } from '../draughtWords';
import type { LinkScene } from './links';
import { isDinnerUp } from '../dinner';
import { machinesInPlay } from '../../machines/live';
import type { GuardBody } from '../../guards/guards';
import { isByRope } from '../batRope';
import { gliding } from '../../minigames/glide/onPage';
import { overRoofs } from '../../minigames/roofs/overPage';
import { HEIST } from '../measures';
import type { CrewName } from '../ask';
import type { Beat } from '../plan';
import { TOO_LOUD, type Slips } from '../slips';
import type { HeistMinigames, HeistNow, Spot } from './now';
import type { HeistHud } from '../hud';
import type { Caught } from './caught';
import type { Where } from './where';

/** Nothing is said to be done without a sound so soon after a crash, in seconds. */
const STILL_LOUD = 8;

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface BeginsTools extends Pick<Caught, 'lookForRescue' | 'ledAway' | 'lockUp'>, Pick<Where, 'isAt' | 'stepAside' | 'spotAt'> {
  minigames: HeistMinigames;
  hud: HeistHud;
  speak(who: CrewName, words: string, isUrgent?: boolean): void;
  /** The beats done whose minigame was never met, or was gone round. */
  missed: Set<number>;
  slips: Slips;
  tried: Tried;
  playAs(who?: CrewName, spot?: Spot): void;
}

export function createBegins(heist: HeistNow, { minigames, hud, lookForRescue, speak, missed, slips, ledAway, lockUp, tried, isAt, stepAside, spotAt, playAs }: BeginsTools) {
  /** Whether a beat's minigame is still to be met: not once it is over, nor once they are in its room by some other way, but for one that begins at a place in it. */
  const isGameToCome = ({ game: own }: Beat, room: string | undefined) => own !== undefined && heist.game?.beat !== heist.clock.beat && (own.from !== undefined || room !== own.room);

  /** A scene begun at a link (play/links.ts): the beat's clock stands while it is played, and goes on by what it took. */
  function playAt({ make, notBegun, isAside }: LinkScene): boolean {
    const before = heist.game;
    const own = { beat: isAside ? -1 : heist.clock.beat, isOver: false };
    heist.game = own;
    const isBegun = minigames.begin(make, 1, heist.plan!.seed, ({ seconds }) => {
      own.isOver = true;
      if (isAside) heist.game = before;
      else heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else {
      own.isOver = true;
      if (isAside) heist.game = before;
      notBegun?.();
    }
    return isBegun;
  }

  /** The beat's minigame, begun as the player comes into its room. The clock stands meanwhile, and then goes on by what it took. */
  function beginGame(asked: NonNullable<Beat['game']>, isMeeting = false): void {
    const own: NonNullable<HeistNow['game']> = { beat: heist.clock.beat, isOver: false, isMeeting };
    heist.game = own;
    heist.asleep = [];
    const who = heist.playing;
    // With his dinner before him, or his fountain dry, he has his back to them; and with what Mouse brewed in his cup he is soon asleep.
    const watch = asked.fed && heist.castle && (asked.fed.cup ? heist.hasBrewed : asked.fed.fountain ? isFountainOff(heist.castle.dressed) : isDinnerUp(machinesInPlay(heist.castle.dressed))) ? asked.fed : asked.watch;
    // Past the guards, and at the wheel, where a crash brings one to look.
    if ((asked.watch || asked.name === WHEEL_NAME) && who) lookForRescue(who, asked.round, asked.seed);
    const canCome = () => heist.rescue !== undefined || heist.locked !== undefined;
    const isLoud = heist.countdown.lost !== undefined && heist.countdown.lost.ago < STILL_LOUD;
    let lastSeen: () => readonly GuardBody[] = () => [];
    const isBegun = minigames.begin(watch ? (castle) => { const scene = evading(castle, watch, who && { who, canCome, isLoud }); lastSeen = () => scene.others; return scene; } : asked.name === 'shot' && who && who !== 'fox' ? (castle) => broughtBy(castle, asked.round, asked.seed, asked.room, who)! : asked.name === WHEEL_NAME && who ? (castle) => wheelingIn(castle, asked.laid as LaidWheel, { who, canCome })! : asked.name, asked.round, asked.seed, ({ seconds, noises: heard, mistakes, lost: slipped = 0, isTaken, isMissed = false, isLeft }) => {
      own.isOver = true;
      // Whoever stepped aside for it stays there: back where they were, they might stand in the one who has played.
      for (const [who, at] of own.aside ?? []) heist.spots.set(who, at);
      // Past one who is by what they came for, he is there still as they take it.
      if (watch?.prize && !isTaken) heist.asleep = lastSeen();
      // And one who drank what was in his cup sleeps on where he dropped.
      else if (watch?.cup) heist.asleep = lastSeen().filter(({ state }) => state === 'stunned');
      if (asked.name === 'brew' && !isMissed && !isLeft) {
        heist.hasBrewed = true;
        if (heist.plan?.beats[own.beat]?.draught) speak('mouse', TO_HIS_CUP);
      }
      // However it went, the way on is open; but what the beat's own is played with is still to be played.
      if (!isMeeting) heist.standing.get(own.beat)?.open();
      // A clock left as it stood drives nothing, whatever the plan had it do.
      if ((isMissed || (isLeft && heist.plan?.beats[own.beat]?.kind === 'mend')) && !isMeeting) missed.add(own.beat);
      if (isMissed || (asked.watch && mistakes > 0 && !isTaken) || heard >= TOO_LOUD) slips.note(own.beat, asked.watch && mistakes > 0 && !isTaken ? 'seen' : isMissed ? 'missed' : 'loud');
      // One that is being tried costs its time, and nothing else.
      const [noises, lost] = asked.isRough ? [0, 0] : [heard, slipped];
      // What fell off the shield is lost: the least of it first, as it lay there.
      if (asked.name === RIDE_NAME) for (const kind of fallen(asked, mistakes)) { const thing = heist.things.find((one) => one.kind === kind && one.isTaken && !one.isLost); if (thing) thing.isLost = true; }
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds + noises * HEIST.hush };
      // The countdown ran while it was played: only the noises, and what was lost at one go, are taken off it now.
      heist.countdown = runDown(heist.countdown, noises * HEIST.hush + lost);
      // The directions begin again from wherever in the room the player stands now.
      heist.guiding = undefined;
      if (isTaken && heist.rescue) ledAway(heist.rescue);
      else if (isTaken && heist.locked) lockUp(heist.locked);
      else [heist.seekingRescue, heist.rescue, heist.locked] = [undefined, undefined, undefined];
    }, asked.room, asked);
    if (asked.isRough) tried.count(asked.name);
    const body = isBegun ? minigames.playing?.body : undefined;
    if (body) own.aside = new Map([...heist.spots].flatMap(([who, at]) => (who !== heist.playing && !heist.prisoners.has(who) && isAt(at, body) ? [[who, stepAside(at, body)] as const] : [])));
    if (isBegun) hud.hide();
    else own.isOver = true;
  }

  /** The bat's first scene begins in the sky, or on the roofs. Until a cut to it is over it is held still, as it will begin. */
  function flyIn(isHeld: boolean) {
    const own = heist.flight!;
    const { node } = own;
    heist.flown = 'flying';
    heist.asleep = [];
    hud.hide();
    minigames.hold(({ level, ropes }) => (isByRope(own) ? overRoofs(level, own.over, ropes) : gliding(own.glide)), ({ seconds, noises }) => {
      heist.flown = 'done';
      const took = seconds + noises * HEIST.hush;
      if (heist.clock.state === 'waiting') [heist.owed, heist.isOver] = [heist.owed + took, true];
      else {
        heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + took };
        // The countdown ran while the bat flew: only the noises are taken off it now.
        heist.countdown = runDown(heist.countdown, noises * HEIST.hush);
      }
      // What was said before the flight is long past.
      [heist.guiding, heist.arrived] = [undefined, undefined];
      // Too far to walk from there, or back the way that somebody has just come: a cut, to where the plan has the bat.
      const { route: { path: [first, second] }, isCut } = heist.plan?.beats[heist.clock.beat] ?? { route: { path: [] } };
      if (isCut && first !== undefined) heist.spots.set('bat', spotAt(first, second ?? first, true));
      if (node === undefined || isCut) playAs('bat', heist.spots.get('bat'));
    }, true);
    minigames.isHeld = isHeld;
  }

  /** Not once they are leaving: then the bat is on its way out, wherever it is. */
  const isToFly = () => heist.flight !== undefined && heist.flown === 'not yet' && heist.playing === 'bat' && !heist.leaving;

  return { isGameToCome, playAt, beginGame, flyIn, isToFly };
}

export type Begins = ReturnType<typeof createBegins>;
