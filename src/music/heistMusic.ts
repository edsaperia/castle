// The heist's music in the castle: it watches the heist from outside and says what the band should play, and keeps the
// *Music* switch and volume of the cog on the device. Without a heist there is none. The castle calls `follow` each
// picture; other parts of the heist call `cue` for a short sound (the names are in game/cues.ts).
import type { Plan } from '../heist/plan';
import { behind, type Clock } from '../heist/clock';
import { HEIST } from '../heist/measures';
import { readSound, saveSound, type SoundSettings, type Store } from '../sounds/soundSwitch';
import type { TavernAir } from '../sounds/tavernAir';
import { cuesFor, type CueName, type Cues } from './game/cues';
import { FLIGHT_SECONDS, openingScore, performOpening, type OpeningScore } from './game/opening';
import { performHeist, SCENES } from './game/scenes';
import { scoreFor, type Moment, type Score } from './game/score';
import { CREW, GAME_MUSIC, type Crew } from './game/tunes';
import type { Performance } from './perform';
import { BEGINS_AFTER, createMusicPlayer, type MusicPlayer } from './player';

/** What the castle plays: *On Soft Paws* (Ed, 2026-12-27, for now). */
export const CASTLE_MUSIC = GAME_MUSIC[0];

const KEY = 'castle music';

/** What the music needs to know of the heist (src/heist/play.ts). */
export interface HeistToHear {
  readonly isOn: boolean;
  readonly plan: Plan | undefined;
  readonly clock: Clock;
  /** The room the player is in, if any. */
  readonly room: string | undefined;
  /** Seconds left on the countdown, if there is one: the levels follow it in place of how far behind. */
  readonly left?: number;
  /** The seconds that the scene being played was given as it began. */
  readonly given?: number;
  /** Whether the countdown is running now. */
  readonly isCounting?: boolean;
  /** Whether the plan is blown: then the chase goes on, through the guard's hand on the collar, until the picture stops. */
  readonly isBlown?: boolean;
}

/** The last so many seconds of the countdown have a knock each, after the warning at ten. */
const LAST_SECONDS = 9;

/** The knock as the countdown comes to a new whole second, `before` being what was left the picture before. */
export function knockAt(before: number, left: number): 'last seconds' | 'last three' | undefined {
  const second = Math.ceil(left);
  if (left >= before || left <= 0 || second > LAST_SECONDS || second === Math.ceil(before)) return undefined;
  return second > 3 ? 'last seconds' : 'last three';
}

/** The countdown as it sounds: from this many seconds left the music slips, and from this many it is nearly blown. */
export const SLIPS = 45;
export const NEARLY = 20;
/** With so much more in hand than the scene was given, it swaggers. */
export const AHEAD = 45;

/**
 * How late the countdown makes the music think it is, on the scale of `tensionAt`. A scene begins with all it was given and
 * what was in hand: that is *On plan*, however many minutes it is, and so it stays till the last of them runs down.
 */
export function lateBy(left: number, given: number): number {
  if (left > given + AHEAD) return -HEIST.inHand;
  if (left > SLIPS) return 0;
  // From the edge of *Slipping*, by that of *Nearly blown*, to *Blown* at none.
  const [slips, nearly, blown] = [HEIST.inHand / 6, HEIST.inHand / 2, HEIST.inHand];
  return left > NEARLY ? slips + ((SLIPS - left) / (SLIPS - NEARLY)) * (nearly - slips) : nearly + ((NEARLY - left) / NEARLY) * (blown - nearly);
}

/** Where the heist has got to, for the music; nothing while there is no plan. */
export function momentOf({ isOn, plan, clock, room, left, given, isBlown }: HeistToHear): { readonly moment: Moment; readonly behind: number } | undefined {
  if (!isOn || !plan?.beats.length) return undefined;
  const late = left === undefined ? behind(plan, clock) : lateBy(left, given ?? 0);
  if (clock.state === 'waiting') return { moment: 'road', behind: 0 };
  // Blown, it is over in a few seconds, by the collar: the chase goes on till the picture stops dead, and it is no finale.
  if (clock.state === 'done' && isBlown) return { moment: 'in play', behind: Math.max(late, HEIST.inHand) };
  if (clock.state === 'done') return { moment: 'done', behind: late };
  const last = plan.beats.length - 1;
  const isAtCrown = clock.state === 'running' && clock.beat === last && plan.beats[last].where.room === room;
  return { moment: isAtCrown ? 'crown room' : 'in play', behind: late };
}

/**
 * What is heard as a beat is done, `next` being the one after it. A thing taken is always told of. Otherwise a cut to
 * another of the crew says by itself that the beat is done, with a sound of its own (`heist-cut`), and two at once are a
 * muddle: a wipe runs up the very strings that *beat done* is plucked on.
 */
export function cueAfter({ beats }: Pick<Plan, 'beats'>, next: number): 'taken' | 'beat done' | undefined {
  const [done, then] = [beats[next - 1], beats[next]];
  if (done.item) return 'taken';
  return then && then.who !== done.who ? undefined : 'beat done';
}

/** What is left of the music under the narrator's voice: 9 decibels less. */
export const UNDER_A_VOICE = 0.35;

/** The music before a heist, told by whoever shows the tavern and the flight. */
export interface OpeningMusic {
  /**
   * The tavern is shown: a small band in the corner, the fire and a few voices, for as long as it lasts. All of it is made
   * at once, and heard from the first tap. `flight` is how long the flight will be, in seconds, if that is known.
   */
  tavern(known?: { readonly flight?: number }): void;
  /** The candle is blown out: the band stops dead, and the fire goes on. */
  candleOut(): void;
  /** Somebody at the table coughs. */
  cough(): void;
  /** The flight begins, and the fox will be on the wall in so many seconds, on the last hit. */
  flight(seconds?: number): void;
  /** The fox is on the wall, or the flight was cut short, and then straight to the hit. The heist's music takes over. */
  landed(): void;
  /** The tavern is left, with no heist. */
  end(): void;
  /** Whether it is going on, and so whether a tap should let sound out. */
  readonly isOn: boolean;
}

export interface HeistMusic {
  readonly opening: OpeningMusic;
  /** Once a picture, with the animal the player is seen as. */
  follow(heist: HeistToHear, animal: string): void;
  /** A short sound, in time with the music and in tune with it. Nothing, if there is no music. */
  cue(name: CueName): void;
  /** The picture has stopped, and the band with it, in the middle of a bar. */
  stopDead(): void;
  /** Goes down under the narrator's voice, and up again after it. */
  duck(isDown: boolean): void;
  set(change: Partial<SoundSettings>): void;
  readonly settings: SoundSettings;
  /** For the browser checks: which performance is heard, by its theme's section. */
  readonly heard: string | undefined;
}

/** `air` is the tavern's fire and voices, which have the *Sounds* switch, not this one; `clock` gives the time in seconds. */
export function createHeistMusic(store: Store, player: MusicPlayer = createMusicPlayer({ onSilent: 'quiet' }), air?: TavernAir, clock = () => performance.now() / 1000): HeistMusic {
  let settings = readSound(store, KEY);
  let isDucked = false;
  const volume = () => settings.volume * (isDucked ? UNDER_A_VOICE : 1);
  let score: Score | undefined;
  let cues: Cues | undefined;
  let who: Crew = 'fox';
  /** The band has played its last bar, and waits for a new start. */
  let isOver = false;
  let beat = 0;
  /** What was left on the countdown in the picture before. */
  let left = Infinity;
  const seed = 1;
  const performances = new Map<Crew, readonly Performance[]>();
  const played = (own: Crew) => performances.get(own) ?? performances.set(own, performHeist(CASTLE_MUSIC, seed, own)).get(own)!;
  player.setVolume(volume());
  player.onChange = (state) => { if (state === 'stopped') isOver = true; };

  /** The opening, while it lasts: what is shown, and how long the flight is and when it began. */
  let opening: { at: 'tavern' | 'dark' | 'flight'; score: OpeningScore; seconds: number; began: number } | undefined;
  /** The opening is over, and its music goes on until the heist can say what comes next. */
  let isHandingOver = false;
  let handed: OpeningScore | undefined;
  const openWith = (seconds: number) => openingScore(performOpening(CASTLE_MUSIC, seed, seconds - BEGINS_AFTER));

  /** Plays the tavern, if it is shown and sound is let out. */
  function playTavern() {
    if (opening?.at !== 'tavern' || !settings.isOn) return;
    player.setPlace('corner');
    if (player.isAwake) player.play(opening.score);
    else player.prepare(opening.score);
  }
  player.onAwake = playTavern;

  const before: OpeningMusic = {
    get isOn() { return opening !== undefined; },
    tavern({ flight = FLIGHT_SECONDS } = {}) {
      hush();
      opening = { at: 'tavern', score: openWith(flight), seconds: flight, began: 0 };
      air?.begin();
      playTavern();
    },
    candleOut() {
      if (opening) opening.at = 'dark';
      player.stop();
      air?.puff();
    },
    cough: () => air?.cough(),
    flight(seconds = opening?.seconds ?? FLIGHT_SECONDS) {
      if (!opening || opening.seconds !== seconds) opening = { at: 'flight', score: openWith(seconds), seconds, began: 0 };
      opening.at = 'flight';
      opening.began = clock();
      opening.score.from = 'flight';
      air?.end(2);
      if (!settings.isOn || !player.isAwake) return;
      player.setPlace('corner');
      player.play(opening.score);
      // Out of its corner, over the first bar, as everybody runs up the scale.
      player.setPlace('here', 1.6);
    },
    landed() {
      if (!opening) return;
      const { score: own, seconds, began, at } = opening;
      const isEarly = at !== 'flight' || clock() - began < seconds - 0.4;
      opening = undefined;
      air?.end(0.5);
      player.setPlace('here', isEarly ? 0 : 0.1);
      if (!settings.isOn || !player.isAwake) return;
      if (isEarly) {
        own.from = 'landing';
        player.play(own);
      }
      [isHandingOver, isOver, handed] = [true, false, own];
    },
    end() {
      opening = undefined;
      air?.end(1);
      hush();
      player.setPlace('here');
    },
  };

  function hush() {
    if (player.isPlaying) player.stop();
    [score, isOver, isHandingOver] = [undefined, false, false];
  }

  return {
    opening: before,
    get settings() { return settings; },
    get heard() {
      const at = player.position();
      return at && (score ?? opening?.score ?? handed)?.performances[at.which]?.theme.sections[0].name;
    },
    stopDead() {
      if (player.isPlaying) player.stop();
      isOver = true;
    },
    duck(isDown) {
      if (isDown === isDucked) return;
      isDucked = isDown;
      // Down as the voice begins, and back up without a jump.
      player.setVolume(volume(), isDown ? 0.08 : 0.35);
    },
    set(change) {
      settings = { ...settings, ...change };
      saveSound(store, KEY, settings);
      player.setVolume(volume());
      if (!settings.isOn) hush();
      else if (change.isOn) playTavern();
    },
    cue(name) {
      if (cues && player.isPlaying) player.cue((step) => cues!.at(name, step));
    },
    follow(heist, animal) {
      // Until the opening is over, it says what is played.
      if (opening) return;
      const now = settings.isOn ? momentOf(heist) : undefined;
      if (!now) return settings.isOn && isHandingOver && heist.isOn ? undefined : hush();
      const { clock, plan } = heist;
      // Started again: the band may play again too.
      if (clock.state === 'waiting' || clock.state === 'running') isOver = false;
      const next = animal in CREW ? (animal as Crew) : 'fox';
      if (player.isAwake && !isOver) {
        if (!score || !player.isPlaying) {
          who = next;
          cues ??= cuesFor(CASTLE_MUSIC, seed);
          score = scoreFor(played(who), now.moment, now.behind, cues.all);
          // From the opening's last bars straight on to the road, with no gap.
          if (isHandingOver && player.isPlaying) player.turnTo(score, { which: SCENES.road, bar: -1 });
          else player.play(score);
          isHandingOver = false;
        } else if (next !== who) {
          who = next;
          score.recast(played(who));
          player.turnTo(score);
        }
        score.now(now.moment, now.behind);
        // The end has music of its own.
        if (clock.beat > beat && clock.state === 'running') {
          const cue = cueAfter(plan!, clock.beat);
          if (cue) this.cue(cue);
        }
        const knock = heist.isCounting && heist.left !== undefined ? knockAt(left, heist.left) : undefined;
        if (knock) this.cue(knock);
      }
      beat = clock.beat;
      left = heist.left ?? Infinity;
    },
  };
}
