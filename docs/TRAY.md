# Dog's tray

A minigame (`src/minigames/tray/`, `?minigame=tray&round=1..5`), from the bobsleigh ([issue #222](https://github.com/edsaperia/castle/issues/222)): down through the castle on a shield, with the loot. **Rough:** being tried in heists; nothing about it has been ruled on by Ed.

**The thumb** is that of all Dog's barging games ([BARGE.md](BARGE.md)): wind up and go. The button held winds her up, and let go she is off. The stick leans her to a side. Held on the way, her paws **dig in**: she turns sharper and goes slower, and round a bend she is wound up again, to shoot out of it when it is let go.

## The rules (`run.ts`)

- She does not stop until the end. Down a slope she gathers way, on the level she comes back to a cruise, and a bend throws her out of it.
- **Jars** are to be smashed. **Barrels** all but stop her. Each run into barrels, and each hard knock against a wall, has one of the five pieces of **loot** off the shield.
- Round a spiral stair its wall carries her, and knocks nothing off.
- Held for ever before she sets off, she goes all the same. So it always ends.

## The course (`course.ts`)

A way over the guards' graph of the castle, made into a smooth line that keeps clear of the stone, with how much room there is to each side of it all along, all of it asked of the stone itself. Where the way is too tight for the shield anywhere, the course is the piece before it or after it that drops most. It is 45 m at least, and goes down a floor at least. It stops every few milliseconds as it is made.

By itself it goes from a high room to the gate (`place.ts`).

## The picture (`onPage.ts`)

Seen from high behind her, with the castle cut away round her as she goes (`src/castle/lid.ts`). The camera looks the way the course goes on the whole (`looksAlong`), so that on a spiral stair she goes round in the picture, and not the picture round her.

## In a heist (`src/heist/ride.ts`)

On her way in Dog hardly ever goes down, so it is on her **way out**: as the crew set off home, it is looked for on her own way, and begins as she comes into the room her course begins in, or from where she is, if she has walked on meanwhile. The heist's rounds 1, 2 and 3 have its rounds 1, 2 and 3. It is rough like the others: it costs its time and nothing else, and can be left after half a minute. `?heist&try=tray&seed=3` begins one at the end of a heist, from the top of the castle to the way out.

It is not on the list in `src/heist/games/`, which places games on the ways in.

## Not yet

- What falls off is not lost to the heist, and the loot on the shield is not the heist's own.
- The castle's own vases and candlesticks beside the way are gone by, not knocked over.
