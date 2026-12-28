# Ropes

A rope that somebody leaves in a castle is one thing, whoever left it and whoever comes to it ([#269](https://github.com/edsaperia/castle/issues/269)). It stays as it was left until the castle begins anew.

- **The data** (`src/ropes/ropes.ts`): `castle.ropes` holds them all. A rope has two ends, the higher first, and each is held by a hook or by nothing. `leave` puts one there, `take` takes it up again, and `version` counts the changes. A heist that begins again clears them.
- **What it is good for** follows from how it lies (`lieOf`): one that **hangs** is a way up and down; tight and **level**, it is for walking along; tight and it **slopes**, for sliding down.
- **Getting on it:** one that goes up a wall says where one `stands` at its top and at its foot. `ropeAt` finds the rope that can be got on from a place.
- **Climbing it** (`src/ropes/climbing.ts`), for any of the crew: up the wall, over the edge and on to the top, or back down. `onRope` begins, and `goOnRope` is one tick of it. Mouse and Bat are quicker than Fox, and Dog is slow (`UP`). It asks nothing of the castle's stone, because whoever left the rope went that way.
- **Drawn** by the castle's `ropes` feature, wherever they are.

**Who leaves one now:** Bat, in his kit (`?bat`), by going down it. **Who climbs one now:** Bat, and Fox, Mouse and Dog after him.

**Not there yet:** a heist whose plan leaves a rope and later has somebody climb it; somebody the player walks as climbing one outside the kit; and walking along a level one or sliding down a sloping one, which only `lieOf` knows of.
