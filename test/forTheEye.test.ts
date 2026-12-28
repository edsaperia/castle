// The guide's line for one who walks (src/heist/spoken.ts): a few words of it on the screen, and all of it for one who stops.
import { describe, expect, it } from 'vitest';
import { forTheEye } from '../src/heist/spoken';

describe('the line for the eye of one on the move', () => {
  // Each is a line that two strangers were given, and what is left of it.
  it.each([
    ['Just here ahead: the spiral stair, down one floor, to the first floor, then along the wall.', 'The spiral stair straight ahead.'],
    ['Just here ahead on your right: the arch, into another corridor with a torch.', 'The arch on your right.'],
    ['Just here ahead: the door, onto a wall-walk. Then just inside, on your right, into a corridor with a torch.', 'The door straight ahead.'],
    ['The arch ahead on your left, past the door, onto the bridge.', 'The arch ahead on your left.'],
    ['The stair on your left: up one floor, to the ground floor.', 'The stair on your left.'],
    ['Down a spiral stair: one floor, to the first floor. The steps begin on your left, and wind down to the right.', 'Down one floor. The steps begin on your left.'],
    ['Keep going down, round to the right: one floor, to the ground floor.', 'Keep going down.'],
    ['Nearly there: off at the next landing, on the second floor, by the door on your right as you come to it.', 'Off at the next landing: the door on your right.'],
    ['Off here, on the first floor. Just here on your left: the door, into a room with a tall bookcase.', 'Off here. The door on your left.'],
    ['Turn left and go to the end, then left: the door by the green shield, into the dungeon.', 'Turn left and go to the end.'],
    ['Not that way. Back through the arch you came in by, into a corridor with the long rug.', 'Not that way. Back through the arch you came in by.'],
    ['Straight on to the end, then left: the door, into a great hall. Look for the long tables.', 'Straight on to the end.'],
  ])('%s', (whole, short) => expect(forTheEye(whole)).toBe(short));

  it('keeps the shield that tells one arch from another, and what is behind them', () => {
    expect(forTheEye('Just here ahead on your left: the arch by the gold shield, into a corridor with a torch.')).toBe('The arch by the gold shield on your left.');
    expect(forTheEye('Turn round: the door behind you, into the guard room.')).toBe('Turn round: the door behind you, into the guard room.');
  });
  it('leaves what is to be done alone, once they are there', () => {
    for (const words of ['The dungeon: you have the keys. Now Mouse’s door, on your right.', 'The kitchen: take the silver jug from the work table.', 'The chapel: look for the altar.']) expect(forTheEye(words)).toBe(words);
  });
});
