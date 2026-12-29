# Peek

Ed, 2026-12-29 ([#612](https://github.com/edsaperia/castle/issues/612)): "A "peek" action might make sense in some contexts."

An eye comes up at an edge ([DEEDS.md](DEEDS.md)). Held, the camera leans out round it, and one sees who is there; let go, one is back. **It is only the picture that goes:** whoever peeks stands where they stood, as hidden as before, and cannot walk meanwhile. It costs only time.

**It is offered only where leaning shows somebody** whom one sees neither from there nor in the picture, so the eye itself says that somebody is there. It never shows the way, nor a thing to take. On a computer it is Q.

| Where | Who is there to be seen |
|---|---|
| Past the guards ([minigames/evade.md](minigames/evade.md)): at the doorway's edge as the scene begins, and from every place to hide | the guards, while none of them is roused |
| On a heist's walk, round any corner, past a doorway's edge, or out over the rail of a gallery or a landing | whoever is asleep; the guard on a landing; and the guards of the scene that this walk has yet to come to, on their round already |
| Before a mousehole that somebody lives in, for Mouse | whoever lives there: she stoops to it for as long as it is held |

A latched door left ajar is a peek by itself ([heist/latched.md](heist/latched.md)).

- **How it is found** (`leanTo`, `src/player/peek.ts`): for one who has stood still for 0.25 s, the head is tried 105, 75 and 45 cm out, sixteen ways round, wherever there is room for it and nothing between. The first place that sees somebody well, within 16 m and not behind one's back, is taken: best where 1.3 m to a side of them is clear too, for a guard walks on.
- **Held,** it looks after them as they go, and leans after them where it can.
- **The button** is 80 cm under their eyes at the edge that they lean round, so that the thumb is not on whoever is looked at. It stays where it came up, and for 2 s after there is nobody any more, and goes with a step away.
- **Into a mousehole where nobody lives** Mouse looks by herself, as ever: that is her answer. Without a heist she does so at every one.
- **How often:** in fourteen heists of the campaign, two seeds of each castle, every walk past a guard had a place for it somewhere on its way, and one walk in ten or so had one at somebody asleep.
- **Checks:** `test/peek.test.ts`; `node test/browser/peek.ts` past a guard, and `- walk` on a walk.

Not made: an eye from inside the walls ([WALLS.md](WALLS.md)), which is that minigame's own.
