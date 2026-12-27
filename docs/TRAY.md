# Dog's tray

A minigame (`src/minigames/tray/`, `?minigame=tray&round=1..5`), from the bobsleigh ([issue #222](https://github.com/edsaperia/castle/issues/222)): down through the castle on a shield, with the loot. **Rough:** being tried in heists; nothing about it has been ruled on by Ed.

**The thumb** is that of all Dog's barging games ([BARGE.md](BARGE.md)): wind up and go. The button held winds her up, and let go she is off. The stick leans her to a side. Held on the way, her paws **dig in**: she turns sharper and goes slower, and round a bend she is wound up again, to shoot out of it when it is let go.

## The rules (`run.ts`)

- She does not stop until the end. Down a slope she gathers way, on the level she comes back to a cruise, and a bend throws her out of it.
- **Jars** are to be smashed. **Barrels** all but stop her; they stand to one side or the other with room to go by, more than a second apart, and never just off a spiral stair. Each run into barrels, and each hard knock against a wall, has one of the five pieces of **loot** off the shield.
- Round a spiral stair its wall carries her, and knocks nothing off.
- Held for ever before she sets off, she goes all the same. So it always ends.

## The course (`course.ts`)

A way over the guards' graph of the castle, made into a smooth line that keeps clear of the stone, with how much room there is to each side of it all along, all of it asked of the stone itself. Where the way is too tight for the shield anywhere, the course is the piece before it or after it that drops most. It is 45 m at least, and goes down a floor at least. It stops every few milliseconds as it is made.

By itself it goes from a high room to the gate (`place.ts`).

## The picture (`onPage.ts`)

From low behind her, on the course she has just come down and so clear of the stone, with the castle whole: walls going by are what speed looks like. On a spiral stair it is close above and behind her, inside the well. It keeps under the ceiling, and comes in until nothing is between it and her.

`?trayView=high` has the first one instead, to compare: high behind her, with the castle cut away round her (`src/castle/lid.ts`), and looking the way the course goes on the whole (`looksAlong`).

What each draws, over a ride in castles 1, 2 and 3, against a walk along the same way (thousands of triangles, half the pictures / nine in ten / the most): castle 1, 147 / 282 / 340 low, 191 / 334 / 359 high, 147 / 284 / 289 walked; castle 2, 24 / 28 / 28, 31 / 34 / 34, 21 / 29 / 29; castle 3, 79 / 252 / 300, 76 / 271 / 307, 19 / 244 / 257.

## In a heist (`src/heist/ride.ts`)

On her way in Dog hardly ever goes down, so it is on her **way out**: as the crew set off home, it is looked for on her own way, and begins as she comes into the room her course begins in, or from where she is, if she has walked on meanwhile. The heist's rounds 1, 2 and 3 have its rounds 1, 2 and 3. It costs its time, and what falls off the shield: on it is what the crew has taken, the five best of it if there is more, and what is worth least falls first. The crown she holds on to. It can be left after half a minute, and then nothing more is lost. `?heist&try=tray&seed=3` begins one at the end of a heist, from the top of the castle to the way out.

It is not on the list in `src/heist/games/`, which places games on the ways in.

## Not yet

- What is on the shield is drawn as the same five pieces, whatever the crew has taken.
- The castle's own vases and candlesticks beside the way are gone by, not knocked over.
