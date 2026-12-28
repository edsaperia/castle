// The stick of one who walks into a minigame that aims, or that is played on the picture itself: the push that brought them
// there is not meant for the bow, which it would tilt up to the ceiling, nor for choosing a piece as the arrow keys do, for
// which a phone was told of keys that it has not got (#415). It counts once it has been let go, or pushed clearly another way.

interface Push { readonly right: number; readonly up: number }

/** Pushed less than this, the stick is let go. */
const LET_GO = 0.3;
/** Pushed this far round from the way it was, in radians, it is meant anew: 40°. */
const ANOTHER_WAY = 0.7;
const NONE: Push = { right: 0, up: 0 };

/** Asked at every tick from the first, it gives what the stick is to do. */
export function createStickAfresh(): (push: Push) => Push {
  let before: Push | undefined;
  let isFresh = false;
  return (push) => {
    if (isFresh) return push;
    before ??= push;
    const turned = Math.atan2(before.right * push.up - before.up * push.right, before.right * push.right + before.up * push.up);
    isFresh = Math.hypot(push.right, push.up) < LET_GO || Math.abs(turned) > ANOTHER_WAY;
    return isFresh ? push : NONE;
  };
}
