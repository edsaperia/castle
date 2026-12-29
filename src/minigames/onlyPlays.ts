// Whether a scene only plays just now, and asks nothing of whoever watches it: then the stick, the buttons and the hint to
// look round are put away (`minigame-plays` in minigames.css), and are there again as soon as there is something to do.
import type { Playing } from './minigame';

/** One with no button only plays, unless it is steered with the stick, played on the picture, or has its buttons at its things; and so does any that is done. */
export const onlyPlays = ({ button, isSteered, walksToo, isByTouch, isByDeeds, isDone }: Pick<Playing, 'button' | 'isSteered' | 'walksToo' | 'isByTouch' | 'isByDeeds' | 'isDone'>): boolean =>
  isDone === true || (button === '' && !isSteered && !walksToo && !isByTouch && !isByDeeds);
