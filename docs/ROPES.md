# Ropes

A rope that somebody leaves in a castle is one thing, whoever left it and whoever comes to it ([#269](https://github.com/edsaperia/castle/issues/269)). It stays as it was left until the castle begins anew.

- **The data** (`src/ropes/ropes.ts`): `castle.ropes` holds them all. A rope has two ends, the higher first, and each is held by a hook or by nothing. `leave` puts one there, `take` takes it up again, and `version` counts the changes. A heist that begins again clears them.
- **What it is good for** follows from how it lies (`lieOf`): one that **hangs** is a way up and down; tight and **level**, it is for walking along; tight and it **slopes**, for sliding down. One longer than 16 m across, Bat's longest, is never level, however gently it falls: nobody walks or balances along it, and it is for riding down, as the long shot's is (#276).
- **Getting on it:** one that goes up a wall says where one `stands` at its top and at its foot. `ropeAt` finds the rope that can be got on from a place.
- **Climbing it** (`src/ropes/climbing.ts`), for any of the crew: up the wall, over the edge and on to the top, or back down. `onRope` begins, and `goOnRope` is one tick of it. Mouse and Bat are quicker than Fox, and Dog is slow (`UP`). It asks nothing of the castle's stone, because whoever left the rope went that way.
- **Drawn** by the castle's `ropes` feature, wherever they are.

## Pulled tight across a drop

Ed, 2026-12-27: "I think fox uses the tightrope by the way, and bat sets it up."

- **Where one can go** (`src/ropes/stringing.ts`): `ropeAcross(level, stand, near, way, reach)` looks along a level way from an edge for the first thing 4.5 to 16 m off whose top it can lie on. The air along it must be clear for a body to go through, most of it must be over a drop of 3 m or more, and there must be a floor to stand on at the far end. It comes back `level` or `slopes`. `reach` asks for another: the long shot's is 35 m to 70 m, goes down from us all the way, is clear under it for whoever hangs from it, and is tied 1.9 m up a post at its far end, where it is checked to.
- **For whoever goes along it:** `alongRope(level, rope, from)` gives the line from the end nearest them to the other, how far down it is under the middle, and the floor they come to. Those are the same four that a stretch of Fox's balance is made of (`from`, `to`, `drop`, `lands`).
- **Bat strings one** in his kit, with *Rope across* where there is a place for it. The stick turns him, and a dashed line shows where it would lie. Hold and let go to throw. Then hold to pull it tight, and let go once it is: too soon and it goes slack, too long and the hook comes off.

**Fox goes along it** by balancing ([MINIGAMES.md](MINIGAMES.md), *The beam and the ledge*): `alongStrung` in `src/minigames/balance/place.ts` makes its stretch from the rope, and `bend` says where somebody is on it, for it to be drawn giving under them.

**Who leaves one now:** Bat, in his kit (`?bat`), by going down it or by pulling one across; and Fox, with the long shot. **Who climbs one now:** Bat, and Fox, Mouse and Dog after him.

## Sliding down

Coordinator, 2026-12-28, on #276: the long shot's ride down "is the zip line that Ed asked for as a getaway for some heists, so make it as a rope's own … for any of the four and from any sloping rope".

- **Down one that slopes** (`src/ropes/sliding.ts`), for any of the crew: from where one stands at its top, hanging from it by the paws 0.9 m in from the end, the whole body under it; down it as the slope pulls and the air holds back, some 50 km/h at most down a slope of one in three; slowing with the paws as late as will bring one to the end at 2.5 m a second; and off onto where one stands at its foot. `startSliding` begins (none for a rope that does not slope), and `slide` is one tick of it. It gives under the paws, 0.4 m at its middle (`pawsAt`), and `bend` tells the drawing so. A rope ridden down is checked clear for that much more under it (`ropeAcross`).
- **One after another:** `rideDown(rope, who)` sets each off once the one before is 6 m down it, and never less than 1.4 s after: each goes the same way as the one before, later, so nobody comes onto anybody.
- **Who slides one now:** Bat, in his kit, down one he has pulled tight that slopes (*Rope down* at its top); and Fox, Mouse and Dog down the long shot's, after a hit ([LONG_SHOT.md](LONG_SHOT.md)).

**Not there yet:** a heist whose plan leaves a rope and later has somebody climb it; somebody the player walks as climbing one outside the kit; walking along a level one in a heist; and sliding down the long shot's as a heist's way out.
