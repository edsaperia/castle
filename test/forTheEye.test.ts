// The guide's line for one who walks (src/heist/spoken.ts): a few words of it on the screen, and all of it for one who stops.
import { describe, expect, it } from 'vitest';
import { forTheEye } from '../src/heist/spoken';

describe('the line for the eye of one on the move', () => {
  // Each is a line that two strangers were given, and what is left of it.
  it.each([
    ['The door on the left, into a corridor with a torch.', 'The door on the left.'],
    ['Just here ahead: the door, onto a wall-walk. Then just inside, on the right, into a corridor with a torch.', 'The door straight ahead.'],
    ['The arch ahead on the left, past the door, onto the bridge.', 'The arch ahead on the left.'],
    ['The door by a suit of armour, on the right, into a corridor.', 'The door by a suit of armour, on the right.'],
    ['We balance along the beam ahead on the left, into the guard room.', 'We balance along the beam ahead on the left.'],
    ['Left, and on to the end, then left: the door by the green shield, into the dungeon.', 'Left, and on to the end.'],
    ['Straight on to the end, then left and round the next corner: the door, into a great hall. The one with the long tables.', 'Straight on to the end.'],
    ['Left, then right: the arch, into a corridor.', 'Left, then right.'],
    ['That’s not the plan. Back through the same arch, into a corridor with the long rug.', 'That’s not the plan. Back through the same arch.'],
    ['The spiral stair on the left: down two floors, to the ground floor.', 'The spiral stair on the left, down two floors.'],
    ['Down a spiral stair: one floor, to the first floor. The steps begin on the left, and wind down to the right.', 'Down one floor.'],
    ['On down, round to the right: one floor, to the first floor.', 'Down one floor.'],
    ['One more floor, to the ground floor.', 'One more floor.'],
    ['The next landing is ours, on the second floor, by the door on the right as we come to it.', 'The next landing is ours.'],
    ['This is our floor, the first floor. Just here on the left: the door, into a room with a tall bookcase.', 'This is our floor. The door on the left.'],
    ['This is our floor, the first floor. The door ahead on the right, into the library. The one with the tall bookcases.', 'This is our floor. The door ahead on the right.'],
    // The lines as they hold still (guide.ts).
    ['The only other door, into a study.', 'The only other door.'],
    ['The door by a tapestry, into the best bedchamber. Then just inside, on the left, into a room with a couch.', 'The door by a tapestry.'],
    ['The second door on the left as we come in, round the corner, into a study.', 'The second door on the left as we come in, round the corner.'],
    ['The arch by the red shield, round the corner, out into a court.', 'The arch by the red shield, round the corner.'],
    ['This is our floor, the second floor. The only door, into a games room.', 'This is our floor. The only door.'],
    ['The spiral stair on the left as we come in: down one floor, to the ground floor.', 'The spiral stair on the left as we come in, down one floor.'],
    ['Not the one we tried: the other door, into a study.', 'Not the one we tried: the other door.'],
    ['We balance along the beam on the left as we come in, into the guard room.', 'We balance along the beam on the left as we come in.'],
    ['Up a spiral stair: one floor, to the first floor. The steps begin on the left as we come in, and wind up to the left.', 'Up one floor.'],
  ])('%s', (whole, short) => expect(forTheEye(whole)).toBe(short));

  it('keeps the shield that tells one arch from another, and what is behind them', () => {
    expect(forTheEye('Just here ahead on the left: the arch by the gold shield, into a corridor with a torch.')).toBe('The arch by the gold shield on the left.');
    expect(forTheEye('The door behind us, into the guard room.')).toBe('The door behind us, into the guard room.');
  });
  it('leaves what is to be done alone, once they are there', () => {
    for (const words of ['The dungeon: we have the keys. Now the mouse’s door, on the right.', 'The kitchen: the silver jug, from the work table.', 'The chapel: the crown.']) expect(forTheEye(words)).toBe(words);
  });
});
