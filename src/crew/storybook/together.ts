// What two of the storybook crew need to know of each other to do something together, in metres. Their movements are made to
// these by `art/storybook/friends.py`.

/** How high each one's shoulders are over its feet. */
const SHOULDERS: Readonly<Record<string, number>> = { fox: 1.07, dachshund: 0.86, bat: 0.66, mouse: 0.59 };

/** For `doing.beside`: how much taller `other` is than `one`, each by its animal's name. */
export const tallerBy = (one: string, other: string): number => (SHOULDERS[other] ?? 0.8) - (SHOULDERS[one] ?? 0.8);

/** How far apart their places are for a `hug`, each facing the other. */
export const HUG_APART = 1;

/** With `behind bars` and `waves through`: how far the middle of the bars is before its place, which is before a gap between two of them. */
export const BARS_AHEAD = 0.4;
