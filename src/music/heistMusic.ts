// The heist's music in the castle: it watches the heist from outside and says what the band should play, and the *Music*
// switch and volume in the cog, kept on the device. Without a heist there is none. The castle calls `follow` each
// picture; other parts of the heist call `cue` for a short sound (the names are in game/cues.ts).
import type { Plan } from '../heist/plan';
import { behind, type Clock } from '../heist/clock';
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

export interface MusicSettings {
  readonly isOn: boolean;
  /** From 0 to 1. */
  readonly volume: number;
}
export const DEFAULT_MUSIC: MusicSettings = { isOn: true, volume: 0.7 };
const KEY = 'castle music';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Whatever is kept, or was once, gives settings that work. */
export function readMusic(store: Store): MusicSettings {
  let kept: { isOn?: unknown; volume?: unknown } = {};
  try {
    kept = Object(JSON.parse(store.getItem(KEY) ?? '{}'));
  } catch { /* A private window may keep nothing, and what is kept may be anything. */ }
  const { isOn, volume } = kept;
  return { isOn: isOn !== false, volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULT_MUSIC.volume };
}

export function saveMusic(store: Store, settings: MusicSettings): void {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch { /* It holds for this visit. */ }
}

/** What the music needs to know of the heist (src/heist/play.ts). */
export interface HeistToHear {
  readonly isOn: boolean;
  readonly plan: Plan | undefined;
  readonly clock: Clock;
  /** The room the player is in, if any. */
  readonly room: string | undefined;
}

/** Where the heist has got to, for the music; nothing while there is no plan. */
export function momentOf({ isOn, plan, clock, room }: HeistToHear): { readonly moment: Moment; readonly behind: number } | undefined {
  if (!isOn || !plan?.beats.length) return undefined;
  const late = behind(plan, clock);
  if (clock.state === 'waiting') return { moment: 'road', behind: 0 };
  if (clock.state === 'done') return { moment: 'done', behind: late };
  const last = plan.beats.length - 1;
  const isAtCrown = clock.state === 'running' && clock.beat === last && plan.beats[last].where.room === room;
  return { moment: isAtCrown ? 'crown room' : 'in play', behind: late };
}

/** The music before a heist, told by whoever shows the tavern and the flight. */
export interface OpeningMusic {
  /**
   * The tavern is shown: a small band in the corner, the fire and a few voices, for as long as it lasts. All of it is made
   * at once, and heard from the first tap. `flight` is how long the flight will be, in seconds, if that is known.
   */
  tavern(known?: { readonly flight?: number }): void;
  /** The candle is blown out: the band stops dead, and the fire goes on. */
  candleOut(): void;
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
  set(change: Partial<MusicSettings>): void;
  readonly settings: MusicSettings;
  /** For the browser checks: which performance is heard, by its theme's section. */
  readonly heard: string | undefined;
}

/** `air` is the tavern's fire and voices; `clock` gives the time in seconds. */
export function createHeistMusic(store: Store, player: MusicPlayer = createMusicPlayer({ onSilent: 'quiet' }), air?: TavernAir, clock = () => performance.now() / 1000): HeistMusic {
  let settings = readMusic(store);
  let score: Score | undefined;
  let cues: Cues | undefined;
  let who: Crew = 'fox';
  /** The band has played its last bar, and waits for a new start. */
  let isOver = false;
  let beat = 0;
  const seed = 1;
  const performances = new Map<Crew, readonly Performance[]>();
  const played = (own: Crew) => performances.get(own) ?? performances.set(own, performHeist(CASTLE_MUSIC, seed, own)).get(own)!;
  player.setVolume(settings.volume);
  air?.setVolume(settings.volume);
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
    air?.begin();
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
      playTavern();
    },
    candleOut() {
      if (opening) opening.at = 'dark';
      player.stop();
      if (settings.isOn) air?.puff();
    },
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
    set(change) {
      settings = { ...settings, ...change };
      saveMusic(store, settings);
      player.setVolume(settings.volume);
      air?.setVolume(settings.volume);
      if (!settings.isOn) {
        air?.end(0.3);
        hush();
      } else if (change.isOn) playTavern();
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
        if (clock.beat > beat && clock.state === 'running') this.cue(plan!.beats[clock.beat - 1].item ? 'taken' : 'beat done');
      }
      beat = clock.beat;
    },
  };
}

/** The *Music* switch and volume, in the cog. */
export function setUpMusicControls(area: HTMLElement, music: HeistMusic): void {
  const [tick, slider, says] = [area.querySelector<HTMLInputElement>('#music-on')!, area.querySelector<HTMLInputElement>('#music-volume')!, area.querySelector('output')!];
  const show = () => {
    const { isOn, volume } = music.settings;
    tick.checked = isOn;
    slider.disabled = !isOn;
    slider.valueAsNumber = Math.round(volume * 100);
    says.textContent = isOn ? `${Math.round(volume * 100)}%` : 'off';
  };
  tick.addEventListener('change', () => {
    music.set({ isOn: tick.checked });
    show();
    // The keys walk again.
    tick.blur();
  });
  slider.addEventListener('input', () => {
    music.set({ volume: slider.valueAsNumber / 100 });
    show();
  });
  slider.addEventListener('change', () => slider.blur());
  show();
}
