// A scene that only plays has no stick, no buttons and no hint on the page (src/minigames/onlyPlays.ts): which ones do, that
// nothing pressed then changes anything, and that every scene with no button has been thought of.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { hatchOf } from '../src/heist/dinner';
import { throughMouseDoor } from '../src/heist/mouseDoor';
import type { LinkDoor } from '../src/heist/plan';
import { goingUp } from '../src/heist/waiterScene';
import { startMachine } from '../src/machines/run';
import { NOTHING_ASKED, type Asked } from '../src/minigames/frame';
import type { Playing } from '../src/minigames/minigame';
import { onlyPlays } from '../src/minigames/onlyPlays';
import type { Level } from '../src/player/level';
import { dressedInHooks } from './helpers/castleInHooks';

describe('whether a scene only plays', () => {
  it('is told by its button, but for one that is steered, walked or played on the picture', () => {
    expect(onlyPlays({ button: '' })).toBe(true);
    expect(onlyPlays({ button: 'Hold' })).toBe(false);
    expect(onlyPlays({ button: '', isSteered: true })).toBe(false);
    expect(onlyPlays({ button: '', walksToo: true })).toBe(false);
    expect(onlyPlays({ button: '', isByTouch: true })).toBe(false);
    expect(onlyPlays({ button: '', isByDeeds: true })).toBe(false);
    expect(onlyPlays({ button: '', isByDeeds: true, isDone: true })).toBe(true);
    expect(onlyPlays({ button: 'Take hold', isDone: true })).toBe(true);
  });

  it('is known of every scene that can be without a button', () => {
    const files = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? files(join(folder, one.name)) : one.name.endsWith('.ts') ? [join(folder, one.name)] : []));
    const without = ['src/minigames', 'src/heist'].flatMap(files).map((file) => ({ file, text: readFileSync(file, 'utf8') }))
      .filter(({ text }) => /^\s+button: ''/m.test(text) || /^\s+get button\(\) \{.*''.*\}/m.test(text));
    expect(without.filter(({ text }) => text.includes('isSteered: true')).map(({ file }) => file).sort()).toEqual(['src/minigames/evade/onPage.ts', 'src/minigames/walls/onPage.ts']);
    // These have buttons at their things, and none in the corner (docs/DEEDS.md).
    const isByDeeds = ({ text }: { text: string }) => /^\s+isByDeeds: true/m.test(text);
    expect(without.filter(isByDeeds).map(({ file }) => file).sort()).toEqual(['src/minigames/bonk/onPage.ts', 'src/minigames/drop/onPage.ts', 'src/minigames/push/cellsOnPage.ts', 'src/minigames/push/onPage.ts', 'src/minigames/snatch/onPage.ts', 'src/minigames/sweep/onPage.ts', 'src/minigames/swing/onPage.ts', 'src/minigames/topple/onPage.ts']);
    // These only play whenever they have none. One more here is to be neither steered nor pressed then.
    expect(without.filter((one) => !one.text.includes('isSteered: true') && !isByDeeds(one)).map(({ file }) => file).sort())
      .toEqual([
        'src/heist/keyScene.ts',
        'src/heist/leverScene.ts',
        'src/heist/mouseDoor.ts',
        'src/heist/waiterScene.ts',
        'src/minigames/hoist/onPage.ts',
        'src/minigames/longshot/laid.ts',
        'src/minigames/longshot/scene.ts',
        'src/minigames/shot/brought.ts',
        'src/minigames/stopped/onPage.ts',
      ]);
  });
});

describe('nothing pressed or pushed changes a scene while it only plays', () => {
  const door: LinkDoor = { at: [0, 0, 0], out: [0, 1], half: 0.43, high: 1.56, thick: 0.12, room: 'in', other: 'out', isMouses: true, by: 0, for: 1 };
  const flat = { cast: () => undefined, surfaceBelow: (_x: number, _z: number, top: number) => top - 0.2, nearest: () => undefined } as unknown as Level;
  let hatch: NonNullable<ReturnType<typeof hatchOf>>;
  dressedInHooks(settle(castleNamed('mousehold')!.recipe, 60), 60, true, (own) => { hatch = hatchOf(own)!; });
  const SCENES: Readonly<Record<string, () => Playing>> = {
    'Mouse at her own door': () => throughMouseDoor({ door, share: 0 }, {}, { x: 0, y: 0, z: 0.8 }, 'dachshund'),
    'Mouse up with the dinner': () => goingUp(hatch, startMachine(hatch.machine), flat, { x: hatch.part.at.x, y: 0, z: hatch.part.at.z + 1 }, 3),
  };
  it.each(Object.keys(SCENES))('%s', (name) => {
    const [left, pressed] = [SCENES[name](), SCENES[name]()];
    const wild: Asked = { right: 1, up: -1, press: true, isHeld: true };
    let [only, asks] = [0, 0];
    for (let i = 0; i < 25 * 60 && !left.result; i++) {
      const isOnly = onlyPlays(left);
      if (isOnly) only++; else asks++;
      left.tick(1 / 60, NOTHING_ASKED);
      pressed.tick(1 / 60, isOnly ? wild : NOTHING_ASKED);
      expect(pressed.body).toEqual(left.body);
      expect(onlyPlays(pressed)).toBe(onlyPlays(left));
    }
    // It has both: a time to watch, and a time to do something.
    expect(Math.min(only, asks)).toBeGreaterThan(30);
  });
});
