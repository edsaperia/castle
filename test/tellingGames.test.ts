// What is said of a minigame as it begins (src/page/telling.ts): its own first words, and nothing where it has none.
import { afterEach, expect, it, vi } from 'vitest';
import { createTelling, type TellingTools } from '../src/page/telling';

afterEach(() => { vi.unstubAllGlobals(); });

it('begins a minigame with its own first words, and one with none in silence: a key handed over is no guard to pass (#429)', () => {
  vi.stubGlobal('addEventListener', () => {});
  const said: string[] = [];
  const minigames: { isPlaying: boolean; playing: unknown } = { isPlaying: true, playing: undefined };
  const telling = createTelling({ heistPlay: { isOn: true, tells: (line: string) => line }, opening: { hasPlayer: false }, narrator: { begin: (line: string) => said.push(line) }, minigames, animal: () => 'fox' } as unknown as TellingTools);
  for (const playing of [{ intro: 'There’s a lock.' }, { intro: 'On the page.', told: 'Aloud.' }, { says: { task: 'So the key goes to our mouse.' } }]) {
    minigames.playing = playing;
    telling.ofGame(true);
    telling.ofGame(true);
  }
  expect(said).toEqual(['There’s a lock.', 'Aloud.']);
});
