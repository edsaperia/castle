// What Fox says as each minigame begins and as it is over (#161): before, what is to be done and what for; after, what
// came of it, with how well as a second half at most. Short enough for a breath, and with no numbers, for each is recorded.
import { describe, expect, it } from 'vitest';
import type { MinigameResult } from '../src/minigames/frame';
import { ROPE_WORDS } from '../src/heist/games/balance';
import { INTROS as BALANCE, resultWords as afterBalance } from '../src/minigames/balance/words';
import { resultWords as afterBank } from '../src/minigames/bank/words';
import { resultWords as afterBarge } from '../src/minigames/barge/words';
import { INTRO as BOX, resultWords as afterBox } from '../src/minigames/box/words';
import { INTRO as COGS } from '../src/minigames/cogs/words';
import { HINT as ECHO_HINT, INTRO as ECHO, resultWords as afterEcho } from '../src/minigames/echo/words';
import { INTRO as FIT } from '../src/minigames/fit/words';
import { INTRO as LONG_SHOT } from '../src/minigames/longshot/words';
import { INTRO as PIPES } from '../src/minigames/pipes/words';
import { resultWords as afterPush } from '../src/minigames/push/words';
import { INTRO as ROOFS } from '../src/minigames/roofs/words';
import { HINT as SWING_HINT, INTRO as SWING, resultWords as afterSwing } from '../src/minigames/swing/words';
import { resultWords as afterTopple } from '../src/minigames/topple/words';
import { INTRO as TRAP } from '../src/minigames/trap/words';

const result = (grade: MinigameResult['grade'], mistakes = 0, clean = 0): MinigameResult & { isHelped?: boolean } => ({ quality: 1, grade, seconds: 9, par: 9, noises: 0, mistakes, clean });
const breath = (line: string) => line.split(' ').length <= 25 && !/\d/.test(line);

describe('what Fox says as a minigame begins: what is to be done, and what for', () => {
  const befores = {
    box: [BOX, 'A puzzle box: somebody didn’t trust locks. What’s in it comes with us.'],
    echo: [ECHO, 'The way on is in the dark. One cry shows what is ahead.'],
    swing: [SWING, 'Not a paw on this floor: the bat swings across, to the way on.'],
    roofs: [ROOFS, 'All of the roof is the bat’s. Nothing to fetch tonight: try it all.'],
    trap: [TRAP, 'Half this floor is a trap. Our mouse finds the safe stones, to the lever that opens our way.'],
    fit: [FIT, 'A lock, between us and the way on. That’s what our mouse is for.'],
    pipes: [PIPES, 'Our mouse turns off the fountain, and the one who minds it goes to look.'],
    cogs: [COGS, 'This has stopped, and we need it going. Our mouse starts it.'],
    longshot: [LONG_SHOT, 'One bolt, with our rope behind it: the way home, over the river.'],
    rope: [BALANCE.rope, 'And there’s our rope: along it, over their heads.'],
    ledge: [BALANCE.ledge, 'A barred door. An open window. Round by the ledge, then.'],
    beam: [BALANCE.beam, 'Not by the stairs, not this time: over the hall, by the beam.'],
  } as const;
  it.each(Object.entries(befores))('%s', (_, [line, said]) => {
    expect(line).toBe(said);
    expect(breath(line), line).toBe(true);
  });
  it('says no hour, and of nobody that they sleep: half the castles are robbed by day, and in some they are out', () => {
    for (const line of [...Object.values(BALANCE), ROPE_WORDS]) expect(line).not.toMatch(/night|evening|morning|noon|sleep/i);
  });
  it('keeps the old words as the hint while the bat waits to set off', () => {
    expect([ECHO_HINT, SWING_HINT]).toEqual(['One cry shows what is ahead. Then it is dark.', 'Hold, and he leaps.']);
  });
});

describe('what Fox says as a minigame is over: what came of it first, and how well after it at most', () => {
  const echoRun = (brushes: number, closes: number, cries: number) => ({ course: { things: [{ verse: 0 }, { verse: 3 }] }, brushes, closes, cries, style: 2 }) as never;
  const swingRun = (misses: number, joined: number) => ({ course: { things: [{}, {}, {}] }, turns: 2, misses, joined, style: 3 }) as never;
  const afters: Record<string, [string, string]> = {
    'balance, clean': [afterBalance(result('well', 0, 1), true), 'Across, and never a paw wrong, by a whisker.'],
    'balance, short of the far side': [afterBalance(result('badly', 2), false), 'On the belly, then. It gets us there.'],
    'bank': [afterBank(result('well', 0, 0), 0), 'All down, and not a bolt wasted.'],
    'box, in as few as there are': [afterBox(result('well'), 5, 5), 'Open, and what was in it is ours, in as few slides as there are.'],
    'box, with hints': [afterBox(result('slowly', 2), 9, 5), 'Open, with a hint or two, and what was in it is ours.'],
    'echo, one cry each time': [afterEcho(echoRun(0, 0, 4)), 'Through the dark, by one cry each time.'],
    'echo, a brush': [afterEcho(echoRun(1, 0, 9)), 'Through the dark, with a brush or two.'],
    'swing, in one line': [afterSwing(swingRun(0, 2)), 'Across, and never touched the floor, all in one line.'],
    'swing, flaps': [afterSwing(swingRun(2, 0)), 'Across, with a flap or two.'],
    'push': [afterPush(result('well'), { moves: 8, puzzle: { best: 8 } } as never), 'The way is clear, in the fewest pushes there are.'],
    'barge': [afterBarge(result('slowly'), { charges: 5, laid: { best: [1, 2] } } as never), 'The barricade is down, in the end.'],
    'topple': [afterTopple(result('well'), { rams: 1, most: 6 } as never), 'The barricade is down, with one ram.'],
  };
  it.each(Object.entries(afters))('%s', (_, [line, said]) => {
    expect(line).toBe(said);
    expect(breath(line), line).toBe(true);
  });
});
