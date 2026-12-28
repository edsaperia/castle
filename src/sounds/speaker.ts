// The one way out for a page's sound: the browser's mixer, opened by the first tap, for the music and every other sound.
// An iPhone lets nothing out before a tap, and takes it back for a call or an alarm; so every later tap wakes it again.

export interface Speaker {
  /** Lets sound out from now on. Call it from a tap. */
  wake(): void;
  /** The browser's mixer, once a tap has opened it. */
  readonly context: AudioContext | undefined;
  /** Calls back once it is open: at once, if it already is. */
  onOpen(act: (context: AudioContext) => void): void;
}

export function createSpeaker(): Speaker {
  let context: AudioContext | undefined;
  const waiting: ((context: AudioContext) => void)[] = [];
  return {
    get context() { return context; },
    onOpen(act) {
      if (context) act(context);
      else waiting.push(act);
    },
    wake() {
      if (context) {
        if (!document.hidden) void context.resume();
        return;
      }
      // `playback` is heard on an iPhone in silent mode too, where `ambient` is not: the heist is told by a voice (Ed, 2026-12-28).
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      const audio = context = new AudioContext({ latencyHint: 'playback' });
      void audio.resume();
      // All sound stops with the page, and goes on from where it was.
      document.addEventListener('visibilitychange', () => void (document.hidden ? audio.suspend() : audio.resume()));
      for (const act of waiting.splice(0)) act(audio);
    },
  };
}

/**
 * Wakes a speaker at every tap or key, for as long as it is wanted. A browser counts a lift, a click or a key as the
 * player's own doing, and not the first touch.
 */
export function wakeOnTouch(speaker: Pick<Speaker, 'wake'>, isWanted: () => boolean, page: EventTarget = window): void {
  for (const kind of ['pointerup', 'touchend', 'click', 'keydown']) page.addEventListener(kind, () => { if (isWanted()) speaker.wake(); }, { capture: true, passive: true });
}
