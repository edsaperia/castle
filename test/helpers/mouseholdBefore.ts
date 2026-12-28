// Mousehold as it was before its walks were made short and its rooms large (docs/HEIST.md, *Short walks*): the very castles
// that some tests were written for, which are about no more than one thing that those castles show.
import { castleNamed } from '../../src/campaign/castles';
import type { RecipeRequest } from '../../src/recipe/recipe';

export const MOUSEHOLD_BEFORE = { ...castleNamed('mousehold')!.recipe, shortWalks: 0, roomSizes: 'usual' } as const satisfies RecipeRequest;
