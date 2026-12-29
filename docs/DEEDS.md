# The deeds, and their buttons

Ed, 2026-12-29 ([issue #612](https://github.com/edsaperia/castle/issues/612)): "when you get near the object the "take" button pops into existence and you press it where it appears. This frees the ui from clutter, allows us to have a lot more verbs, and make "automatic" actions feel more deliberate."

A **deed** is something that can be done here and now. A walk or a minigame only **offers** it, as plain data; one part of the page draws its button, places it and hears the thumb (`src/deeds/`).

| File | What it is |
|---|---|
| `deed.ts` | The data: what a deed is, and what one is told was done of it. Read this first |
| `board.ts` | The logic, with no browser: which are there, whose press it is, what a gesture has come to |
| `inPicture.ts`, `settle.ts` | Where a place is in the picture; and where the buttons stand so that nothing is covered |
| `onPage.ts` | Thumbs, the mouse and the keys told to the board; what else is on the page (`KEPT_CLEAR`), measured |
| `view.ts`, `deeds.css` | The drawing, and nothing else |

## Offering one

In every picture in which it can be done, and it is told what was done since the last:

```ts
const { isDone } = heist.deeds.offer({
  id: 'take the goblet',             // the same from picture to picture
  at: { x, y, z }, isBeside: true,   // at the goblet, beside it, for it is to be seen
  word: 'Take', gesture: { kind: 'press' },
  far: distance / reach,             // up to 1 it comes up, and up to SLACK it stays
  key: PAWS_KEY,                     // E, on a computer
});
if (isDone) take(goblet);
```

What is no longer offered goes. A walk's are made in `src/heist/walkDeeds.ts`. **A minigame** gives its list as `Playing.deeds`, and its `tick` is told of each by its id in `asked.deeds`:

```ts
get deeds() { return holds.map((hold) => ({ id: hold.name, at: hold.at, word: 'Up', gesture: { kind: 'press' } as const, far: hold.far })); },
tick(seconds, { deeds }) { for (const hold of holds) if (deeds?.get(hold.name)?.isPressed) spring(hold); }
```

With any there, the round button in the corner is put away. Say something in `button` all the same, for a scene with none only plays (`onlyPlays.ts`), and give no `meter` where a rim shows it. A minigame that offers none is just as it was: one round button in the corner, and a tap anywhere on the right half.

- **`isByDeeds`:** it has no button but those at its things. `button` is `''`, and while nothing can be pressed the stick stays.
- **`keepsButton`:** its button stays in the corner besides, for one who leaps with it all the while (over the roofs).
- **One alone at its thing** has a press anywhere on the right half, and Space, as the round button had (`src/minigames/anywhere.ts`), but not where one walks.
- **A player that is a script** presses with `pressed(deeds, id)` (`src/minigames/pressed.ts`), and only what is there.

- **Offer it a little past its reach** (`far` up to `SLACK`, 1.2), and do it when it is pressed there too, or it flickers at the edge.
- **Offer it for as long as it is held,** if letting go matters, and through a cut from a walk into its scene, with the same `id`: the thumb keeps it. The bar does so.
- **What was pressed is told once.** `isHeld`, `share` and `thumb` are told for as long as they are so.

| Where (`at`) | |
|---|---|
| a place in the castle | It goes with its thing, which may move |
| `'right thumb'`, `'left thumb'` | It stays in that corner, for eyes that are needed elsewhere. `isAnywhere`: a press anywhere on that half is one on it |

| Gesture | What is told | For |
|---|---|---|
| `press` | `isPressed`, `isDone` at once | take, blow out, a hold on a wall |
| `hold` | `isHeld`, `heldFor`, `isLetGo`; with `seconds`, `share` and `isDone` | a bar, a wind-up, a breath, *Peek* |
| `drag` to a place or a way | `share` along its line, `isDone` at the end, `isTap` for a shove; `from` keeps it where it was left | a lever, a shutter, a bolt, a door left ajar |
| `steer` | `thumb`: where it is, and how far it has gone | aiming, a ring drawn along a wire |
| `rapid` | `share`, which sinks between presses, and `isDone` | a heave at what is stuck |
| `timed`, in so many seconds | `early`: how long before its moment it was pressed, or after it, below 0 | a drop, a clean spring |

**A word, or a shape** where the deed is a direction: an `arrow` (left, right, up, down, or the way that a place is in the picture), a `bent arrow` for turning, an `eye` for *Peek*. A word is one, or two short ones: 68 px across is all there is.

**The rim is the meter.** `ring` says how full: it `fills` as something gets done, in gold, and `runs out` as something is used up, red at the last. The rim is of brass, and where there is a meter it is a dark groove that it fills ([LEATHER.md](LEATHER.md)). Without it, a hold with `seconds` and rapid presses fill their own.

Each case of the review in #612, groups B to E, is written out as data in `test/deeds.test.ts`.

## What the part does by itself

- **It comes up once its thing is in reach and in view,** and never shows the way. Out of the picture, out of reach or behind stone it goes: stone at the thing itself does not count, up to 70 cm before it, for a key is on a wall and a goblet over a table's edge; nor does an open door's leaf, which the camera sees through. What is just before one's paws and below the picture has its button at the foot of the page.
- **One size at every distance,** 68 px. It eases in and out.
- **Once pressed, it belongs to that thumb** until it is let go, wherever the view turns.
- **A press on it is heard by nothing else.** Beside a lone one, within 96 px, a tap counts; beside several, within 62 px, it is the nearest's. A thumb that lands there and moves 10 px is a swipe to look, and no press. One that stays for 0.15 s has hold of a `hold`, and the look lets go. `rapid` and `timed` ones count at once.
- **Apart from one another,** and clear of the stick, the cog, the countdown and every box of words. It makes way little by little, and goes with its thing at once.
- **On a computer** it shows its key and can be clicked. With the mouse caught, a click is a press on the one nearest the middle. Of two with one key, the nearer has it. A `drag` goes along by itself while its key is down.
- **The page drawn sideways** on an upright phone needs nothing of whoever offers.

## The deeds of a heist's walks

| Deed | Where | Gesture |
|---|---|---|
| *Take* | loot, a set's piece, a key on its nail, the jail's keys on their board | press |
| *Unlock* | a door with the key to it in hand, a link's or a cell's | press |
| *Pull* | a machine's lever | dragged over; then they hang on it, as ever |
| *Open* | a window from inside | its shutters dragged aside |
| *Open* | a door that is only shut ([heist/latched.md](heist/latched.md)), at its handle | dragged the way it swings, slowly or not; let go half way, it stays so; a tap is a shove. The rim is how much quiet is left in it, where somebody would hear |
| *Peek*, an eye ([PEEK.md](PEEK.md)) | at an edge that somebody is behind; at a mousehole, for Mouse | held |
| *Lift* | a door's bar | held, on the walk and in its scene; the rim is how far up it is |
| *Glide* | over the edge that Bat goes over ([WAYS.md](WAYS.md)); and under the thumb while he is in the air | press; held in the air |
| *Jump* | on what there is to get over or on to | press; for Bat, held is his wings |
| *Crouch*, *Stand* | under the right thumb | press |

- **None can be failed,** and none is done before its button is pressed. Only the clock and the guards hurry anybody.
- **Paw to paw** a key still goes by itself, as a scene ([heist/links.md](heist/links.md)). So does Mouse in at her own door and into the dinner's lift, and so does every minigame begin.
- ***Jump*** (`src/player/jumpTo.ts`, `src/page/walkDeeds.ts`): what is ahead is felt for, and where it may be worth a jump, both the jump and the walk are gone by the movement itself. It comes up where the jump ends higher or further on. On the ways of a castle that is about one place in 140. Not while something else can be done.
- ***Crouch*:** with a guard on this floor within 9 m and in sight, or within 4 m; while the great prize jingles; and for as long as one is crouched.
- **On a computer** Space jumps and C crouches anywhere, as ever: they take no room.
- **Free walking** and the minigames keep both in the corner.

## The deeds of the minigames

| Minigame | Deeds |
|---|---|
| bonk | *Bonk*, beside his helmet, once he is in reach from behind |
| push | an arrow out of a crate and one into it; into a sack only; held, it goes on |
| topple | a bent arrow turns what is before her; a straight one, held, winds her up and rams |
| drop | *Let go*, on whom it is for, timed |
| snatch | *Swoop*, on the keys and then on the lock, timed |
| sweep | an arrow at each dark strip: left, right, two ahead, across |
| swing | *Hold*, on the next thing, and *Let go* for as long as he hangs there |
| over the roofs, over and across | *Rope down*, *Rope across*, *Leave it*, *Fox up*, *Go in*, each at its thing; small in the corner while that is out of the picture |

## In the browser checks

`pressDeeds(page)` (`test/helpers/pressDeeds.ts`), before the page is opened, has whoever is played turn to what can be done and press its button where it is drawn. `castleChecks.deeds()` gives what is offered. `node test/browser/deeds.ts` plays them with real touches.
