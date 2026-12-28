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
- **Bat strings one** in his kit, with *Rope across* where there is a place for it. The stick turns him, and a dashed line shows where it would lie. Hold to whirl the hook, and let go of it as it reaches across. Then hold to pull it tight, and let go once it is: too soon and it goes slack, too long and the hook comes off.

**Fox goes along it** by balancing ([MINIGAMES.md](MINIGAMES.md), *The beam and the ledge*): `alongStrung` in `src/minigames/balance/place.ts` makes its stretch from the rope, and `bend` says where somebody is on it, for it to be drawn giving under them.

## In a heist

*He goes over the roofs, and leaves the way behind him.* Bat's first scene leaves a rope, and Fox's later way goes by it. To try them: `?heist&castle=bearbridge&seed=5&try=over` over a bridge and `?heist&try=over&seed=3` from window to window, and Fox's halves with `try=balance`.

Bat has one rope, so a heist has one of these, the bridge first:

- **Over a high bridge that is let down for the night** ([WAYS.md](WAYS.md), *Bat's rope over a let-down bridge*). Fox walks the rope, throws the lever on the far side, and the bridge comes up for everybody. Bat comes to the gap itself, by his wings or by dropping from right over it, and lands at the end where he throws.
- **From window to window,** as follows.

1. **The castle has a place for it** (`chooseRopeway`, `src/castle/ropeway.ts`), chosen as it is dressed, as Fox's ledges are: from a window of one room to a window of another on the same floor, 5 to 15 m apart, with air under it all the way. It is the one that saves Fox most of a walk, and at least 12 m and an eighth of it. The castle opens both windows and keeps banners, buttresses, furniture and door leaves away from them, and has it as a passage of the kind `balanced`, called *our rope* ([WAYS.md](WAYS.md)).
2. **Bat's way in** (`src/heist/batRope.ts`) is then *Over and across* (`src/minigames/roofs/over.ts`, `overPage.ts`) in place of his flight. He begins on a roof, for either of them, 14 to 46 m from one of the windows, and goes there by his kit, any way he likes; a ring shows where. It is laid only where leap and wings alone have been flown there beforehand, with every press at each of five times (`pilot.ts`), so that it hangs on no lucky one. He throws no hook on the way: his one rope is for the far end. On the sill he throws to the other window and pulls the rope tight, seen from a place where both windows are in the picture. If he is too low there is *Back up*, and after 45 s *Go in*.
3. **The plan** (`byRope`, `src/heist/fromAnswer.ts`) sends Fox by it if that is much the shorter way, after a beat of Bat's. Bat's beat has a link of the kind `rope` for Fox's. If nobody's way would go by it, Bat flies in as ever.
4. **Fox's walk** (`withWindowRope`, `src/heist/games/balance.ts`) is the balance on that rope, from the moment that he comes up to the window.

**How many heists have Bat's scene** (2026-12-28, with the crossings as they are in each castle): of seeds 1 to 28 five, four of them over a bridge; and of seeds 1 to 12, Owlscar 8 (six over a bridge; of its seeds 1 to 32, 20), Foxhall 6 (three), Bearbridge 4 (two) and Goosemere none. Of 18 heists with a bridge let down, 15 have a way over the roofs to it. In the others he flies in, and the rope is there from the end of his scene. To find it takes 0.2 to 0.8 s beside the flight's own search, and up to 3.2 s where there is none, a few milliseconds at a time but for the plan, which is made twice more, at some 0.1 to 0.2 s each.

**Who leaves one now:** Bat, in his kit (`?bat`), by going down it or by pulling one across; and Fox, with the long shot. **Who climbs one now:** Bat, and Fox, Mouse and Dog after him.

## Sliding down

Coordinator, 2026-12-28, on #276: the long shot's ride down "is the zip line that Ed asked for as a getaway for some heists, so make it as a rope's own … for any of the four and from any sloping rope".

- **Down one that slopes** (`src/ropes/sliding.ts`), for any of the crew: from where one stands at its top, hanging from it by the paws 0.9 m in from the end, the whole body under it; down it as the slope pulls and the air holds back, some 50 km/h at most down a slope of one in three; slowing with the paws as late as will bring one to the end at 2.5 m a second; and off onto where one stands at its foot. `startSliding` begins (none for a rope that does not slope), and `slide` is one tick of it. It gives under the paws, 0.4 m at its middle (`pawsAt`), and `bend` tells the drawing so. A rope ridden down is checked clear for that much more under it (`ropeAcross`).
- **One after another:** `rideDown(rope, who)` sets each off once the one before is 6 m down it, and never less than 1.4 s after: each goes the same way as the one before, later, so nobody comes onto anybody. Down, each but the last steps aside from the foot (`standsAside`), by turns to its left and right, a little further on for each, and the last stays at the foot. Given the castle's ground, the place is one no more than 0.3 m higher or lower than the foot, turned round it if need be, never back towards the rope, and else the foot itself: nobody steps off a bank.
- **Who slides one now:** Bat, in his kit, down one he has pulled tight that slopes (*Rope down* at its top); and Fox, Mouse and Dog down the long shot's after a hit, in its scene and as a heist's way out ([LONG_SHOT.md](LONG_SHOT.md), *In a heist*).

**Which place is meant** is seen before he sets out: the scene opens close by it and goes back along his own way through the air to behind his shoulder, in 3.4 s, or at once when anything is pressed (`lookBack.ts`). A high bridge that is let down has a lantern burning on each of its posts, as one marks a gap, and none that is up has (`src/props/drawbridge.ts`).

**The button has two names on the way:** *Leap* while he is on his feet or at a wall, *Wings* while he is in the air, held or not, for a stranger could not learn the kit's six as walls went by. Held from the leap on, his wings open by themselves as he begins to fall, and until they have carried him once a line says so. Once he is 3 m under the place *Back up* takes him to the roof and shows the place again, once, and after 30 s *To the lamps*, or *To the window*, puts him there.

**Either half of a bridge will do** (`Over.either`, `sideAt`): lamps burn on both, and a stranger who had come down at the gap, as he was told, was on the half that did not count and was not told so. He goes on from where the plan has him.

**Aiming:** from the first the dashes show where he points, on the ring or not, and the ring is always there. He turns a third as fast close to it, and never further from it than 40 degrees (`KIT.sent`). A swipe turns him too. A stranger spent a quarter of the scene looking for the one direction in which anything showed.

**The throw can miss.** Held, he whirls the hook, and its reach swells to the far side and sinks back, over and over in 1.8 s; the dashes show how far, and touch the ring only while it would catch, and the ring at the end is green while it would catch, for about half a second, and it catches for a quarter more, for a thumb is slow. Let go of too short, it drops into the gap and he draws it in and throws again: it costs time, and never the heist (`whirled`, `KIT.whirl`).

**The lever beside him** is why there is a rope at all, and it is said, for a stranger's first thought was to pull it: *Bat's too light for the lever. So he brought a rope.* Fox's own is jammed, and the one that works is on the far side.

**On the plan at the table** it is drawn as he strung it, from the end that he threw from to the other, and is there still when it is Fox's turn (`till`, `ropeTight`).

**Not there yet:** a heist whose plan leaves a hanging rope and later has somebody climb it; and somebody the player walks as climbing one outside the kit.
