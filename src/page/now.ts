// What there is on the castle's page now, for its parts in other files: the castle once it is made, whoever walks in it, the
// drawing, and how whoever is played moves. `castlePage.ts` has them.
import type { CastleView } from '../castle/castleView';
import type { OpenCastle } from '../castle/createCastle';
import type { Motion } from '../crew/motion';
import type { Walk } from '../player/walk';

export interface PageNow {
  readonly castle: OpenCastle | undefined;
  readonly walk: Walk | undefined;
  readonly view: CastleView | undefined;
  readonly motion: Motion | undefined;
}
