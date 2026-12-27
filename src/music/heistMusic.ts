// The heist's music in the castle: it watches the heist from outside and says what the band should play, and the *Music*
// switch and volume in the cog, kept on the device. Without a heist there is none. The castle calls `follow` each
// picture; other parts of the heist call `cue` for a short sound (the names are in game/cues.ts).
import type { Plan } from '../heist/plan';
import { behind, type Clock } from '../heist/clock';
import { cuesFor, type CueName, type Cues } from './game/cues';
import { performHeist } from './game/scenes';
import { scoreFor, type Moment, type Score } from './game/score';
import { CREW, GAME_MUSIC, type Crew } from './game/tunes';
import type { Performance } from './perform';
import { createMusicPlayer, type MusicPlayer } from './player';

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

export interface HeistMusic {
  /** Once a picture, with the animal the player is seen as. */
  follow(heist: HeistToHear, animal: string): void;
  /** A short sound, in time with the music and in tune with it. Nothing, if there is no music. */
  cue(name: CueName): void;
  set(change: Partial<MusicSettings>): void;
  readonly settings: MusicSettings;
  /** For the browser checks: which performance is heard, by its theme's section. */
  readonly heard: string | undefined;
}

export function createHeistMusic(store: Store, player: MusicPlayer = createMusicPlayer({ onSilent: 'quiet' })): HeistMusic {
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
  player.onChange = (state) => { if (state === 'stopped') isOver = true; };

  function hush() {
    if (player.isPlaying) player.stop();
    [score, isOver] = [undefined, false];
  }

  return {
    get settings() { return settings; },
    get heard() {
      const at = player.position();
      return at && score?.performances[at.which]?.theme.sections[0].name;
    },
    set(change) {
      settings = { ...settings, ...change };
      saveMusic(store, settings);
      player.setVolume(settings.volume);
      if (!settings.isOn) hush();
    },
    cue(name) {
      if (cues && player.isPlaying) player.cue((step) => cues!.at(name, step));
    },
    follow(heist, animal) {
      const now = settings.isOn ? momentOf(heist) : undefined;
      if (!now) return hush();
      const { clock, plan } = heist;
      // Started again: the band may play again too.
      if (clock.state === 'waiting' || clock.state === 'running') isOver = false;
      const next = animal in CREW ? (animal as Crew) : 'fox';
      if (player.isAwake && !isOver) {
        if (!score || !player.isPlaying) {
          who = next;
          cues ??= cuesFor(CASTLE_MUSIC, seed);
          score = scoreFor(played(who), now.moment, now.behind, cues.all);
          player.play(score);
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

/**
 * Wakes the player at every tap or key, for as long as it is wanted: the first lets sound out, and a later one brings it
 * back after a call or an alarm has taken it. A browser counts a lift, a click or a key as the player's own doing, and
 * not the first touch.
 */
export function wakeOnTouch(player: MusicPlayer, isWanted: () => boolean, page: EventTarget = window): void {
  for (const kind of ['pointerup', 'touchend', 'click', 'keydown']) page.addEventListener(kind, () => { if (isWanted()) player.wake(); }, { capture: true, passive: true });
}
