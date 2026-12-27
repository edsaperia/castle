// How sensitive the controls are, as the player has set them on this device.

export interface ControlSettings {
  /** How far a swipe or the mouse turns the head: 1 is as it comes. */
  look: number;
  /** How soon the move stick is at a full push: at 2, half as far. The paces themselves never change. */
  move: number;
  /** Whether a swipe up looks down. */
  isUpInverted: boolean;
  /** Whether the player sees from the fox's eyes or from behind it. */
  view: ViewKind;
  /** Which of the crew the player is seen as: a name in src/crew/crew.ts, where any other is the fox. */
  playAs: string;
}

export type ViewKind = 'first' | 'third';
export const VIEWS: readonly ViewKind[] = ['first', 'third'];

export const DEFAULT_SETTINGS: Readonly<ControlSettings> = { look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' };
/** What the sliders can be set to. A stick less sensitive than this would not fit in its corner. */
export const LIMITS = { look: [0.25, 3], move: [0.7, 2] } as const;

const KEY = 'castle controls';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Whatever is kept, or was once, gives settings that work. */
export function readSettings(store: Store): ControlSettings {
  let kept: unknown;
  try {
    kept = JSON.parse(store.getItem(KEY) ?? '{}');
  } catch {
    // A private window may keep nothing, and what is kept may be anything.
  }
  const { look, move, isUpInverted, view, playAs } = (typeof kept === 'object' && kept ? kept : {}) as Record<string, unknown>;
  const within = (value: unknown, name: keyof typeof LIMITS) =>
    (typeof value === 'number' && Number.isFinite(value) ? Math.min(LIMITS[name][1], Math.max(LIMITS[name][0], value)) : DEFAULT_SETTINGS[name]);
  return {
    look: within(look, 'look'), move: within(move, 'move'), isUpInverted: isUpInverted === true,
    view: VIEWS.includes(view as ViewKind) ? (view as ViewKind) : DEFAULT_SETTINGS.view,
    playAs: typeof playAs === 'string' ? playAs : DEFAULT_SETTINGS.playAs,
  };
}

export function saveSettings(store: Store, settings: ControlSettings): void {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch {
    // They hold for this visit.
  }
}

/** The browser's own store, which some refuse even to name. */
export const deviceStore: Store = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};
