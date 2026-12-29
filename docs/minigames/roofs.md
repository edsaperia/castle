# Over the roofs (`src/minigames/roofs/`)

One of [the minigames](../MINIGAMES.md).

Bat's kit, to find its feel ([#269](https://github.com/edsaperia/castle/issues/269)): no task, no clock, and nothing to win. `?bat` in the castle's address sets him down on a roof, with a seed (`?bat&seed=8`) or a campaign's castle (`?bat&castle=belfry-crag`) if one is wanted. It is in no heist yet.

- **Two thumbs.** The stick is where he goes, and one button is always the next thing. It says what that is (`Kit.next`): *Leap*, *Along* (a wall), *Up* (it), *Hook*, *Wings*, and *Let go* while it is held. A swipe turns the view, which goes back behind him 0.9 s after.
- **He never has to stop.** What is no higher than 1.2 m he vaults with no press. A wall met in the air is taken while the button is held; a swing that meets a wall goes on up it or along it.
- **The hook** is thrown at the best thing over him within 18 m, looked for eight times a second in seven directions (`findHold`): something overhead, by the prototype hook's own aim (`src/play/grapple.ts`), or else the top of a wall. A ring shows where it would hold. The rope is a pendulum, and the stick drives it.
- **What else can be done stands at its own thing** ([DEEDS.md](../DEEDS.md), `atThings.ts`): *Rope down* at the edge, *Rope across* at the place across, *Leave it* beside him while he strings one, *Fox up* at the top of the rope. Where that is out of the picture, which he turns as he likes, it is a small round button by the right thumb, and so is *Back up*, which is nowhere. The leap stays in the corner, with a press anywhere on the right half, and a press only a little beside a thing is the leap's and not that thing's.
- **Nothing hurts him.** Falling fast near the ground, his wings catch him.
- ***Rope down*** is offered wherever a drop is just before him, over a battlement too: down while the button is held, and the rope stays hanging. At its foot the button is *Up*, for as long as it is held, and the stick turns him round on it. ***Fox up***, then *Mouse up* and *Dog up*, has another of the crew come up it after him (`comers.ts`). ***Rope across*** is offered where one could be pulled tight over a drop, for somebody else ([ROPES.md](../ROPES.md), *Pulled tight across a drop*). At the top of one that slopes, his own or another's, *Rope down* slides him down it, hanging by his paws, to its far end ([ROPES.md](../ROPES.md), *Sliding down*). ***Back up*** is offered when he stands 6 m or more under where he began.

Every number is in `measures.ts`. `kit.ts` is plain rules over a `Level`; `view.ts` draws the rope he has out, the hook and the ring. The ropes he leaves are the castle's ([ROPES.md](../ROPES.md)).
