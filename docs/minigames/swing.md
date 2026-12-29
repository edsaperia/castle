# The swing (`src/minigames/swing/`)

One of [the minigames](../MINIGAMES.md).

Bat's fourth, and rough like *One swoop* (#222). He goes along his own way through the castle, down rooms and through arches, from chandelier to beam to rope, and comes down by the **bell rope** at the end, that much further on.

- **Hold, let go, spin** (`swing.ts`): the button is beside the thing itself ([DEEDS.md](../DEEDS.md)), the next one as he flies to it, and stays under the thumb for as long as he hangs there. A press anywhere on the right half is one on it. Held, he hangs on and swings, and works each swing up by himself. Let go, he flies on and turns over and over until the button is held again, which reaches out for the next thing. So the later he catches it, the more he turns.
- **The way ahead** is shown in dots, from his middle to where his paws would be: green, with the next ring, when letting go now brings him to it. The next ring is green too when he can take hold, and amber just before it is out of reach.
- **The flow:** each thing let go of on its first swing, and each whole turn, is one more in the row, and is worth as much as the row is long. A swing back breaks it, and so does a miss.
- **He never falls:** missed, his wings bring him to the nearer thing. Doing nothing, he sets off after 20 s, hangs for 14 s, and then goes on by himself.
- **Where** (`course.ts`): a level stretch of his way of at least 10 m, with 0.85 m between his feet and the floor and a ceiling to hang things from; not over a stair, nor from the sky. Each thing is put where the one before has a moment to let go in that carries him there, worked out by flying it: 0.4 s long in round 1, 0.18 s in round 5. In a heist it begins in a room on the beat's way and follows that (`src/heist/games/swing.ts`).
- **Seen from** behind him (`onPage.ts`): for each half metre the place is chosen from which he, from top to toe, and the next thing are in sight. A bow, here and in *One swoop*, is seen from where nothing stands between (`src/minigames/bowSeat.ts`).
- **Rough:** the things are plain shapes, its sounds are the others', and nobody hears the bell.
