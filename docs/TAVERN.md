# The tavern

The game's opening scene (#94): "The four meet in a smoky corner of a tavern to plan their heist; they sit round a table with the blueprint on it. This is the opening scene; you can adjust settings and start the heist, which then cuts to their entrances." (Ed, 2026-12-27.) With the heist on, the castle's page opens at the table; `tavern.html` shows the scene by itself. The code is `src/tavern/`, and the room is made by the scripts in `art/tavern/`.

## A tavern for each castle

Each castle of the campaign has a nicer tavern near it than the last (Ed, 2026-12-27, #161: "Each castle has a nicer and nicer tavern nearby where the heist is planned."). In all of them the plan, the table's size, the seats, the window and the camera are where `places.json` has them, so everything below works in each. The room, what is on the table and the light are its own.

**Nobody is in them but the crew** (Ed, 2026-12-27, #219: "Please remove the background characters in the taverns."): no guest, landlord or animal, nor a part of one, a shadow or a voice near by. What is in a room is things. A painted portrait, a carved owl or a cooked fish may stay; whatever could be taken for a live person may not.

- **`tables.ts`** says whose table it is: `tableAt('mousehold')` gives the tavern, who sits there, the friend whom that heist sets free, and what they wear. Who goes and who is freed comes from the campaign's own list (`src/campaign/castles.ts`, [CAMPAIGN.md](CAMPAIGN.md)); the tavern and the outfit are said in `tables.ts` ([CREW.md](CREW.md), *Outfits*). Any other castle has the smoky corner, with all four.
- **Empty places.** Whoever is not in a table's `crew` is not drawn, looked at or spoken to, and does not wait outside in the flight; their seat stands empty. The freed friend sits down with the others at home, after a win only, which the campaign's verdict decides (`isWon` in `src/campaign/onCastlePage.ts`), and is not there yet if the castle is tried again.
- **`taverns.ts`** has a line for each tavern: how strong its lights burn, and what it looks like in words.
- **Fetched only when wanted.** The corner is kept with the site. The others, and the outfits, are fetched when they are first asked for, and open with no connection from then on ([OFFLINE.md](OFFLINE.md)). `fetchTable(table)` in `files.ts` brings them to the device beforehand.

| Castle | Tavern | Who sits there | Outfit | kB |
|---|---|---|---|---|
| Mousehold | `barn`: a leaking barn, with an empty stall; a candle in a turnip | Fox; Mouse after a win | 1 | 495 |
| Belfry Crag | `corner`: the smoky corner, a roadside alehouse here | Fox and Mouse; Bat after a win | 2 | 475 |
| Houndsmoor | `shepherds`: whitewash and a good fire, wool on everything, and an empty chair with a fleece over it | Fox, Mouse and Bat; Dog after a win, in the basket that waits | 3 | 444 |
| Goosemere | `harbour`: a fishermen's inn over the water, with a red curtain across it, an anchor on the plan and an empty lobster pot | all four | 3 | 412 |
| Bearbridge | `inn`: a coaching inn, with a good fire, socks over it, and somebody's coat over a trunk | all four | 4 | 457 |
| Owlscar | `lodge`: logs, furs and snow, a carved owl in the clock, skis on the wall and a pile of logs | all four | 4 | 421 |
| Foxhall | `hotel`: a grand hotel's velvet snug, with a chandelier, a duke who is a duck, a smaller portrait with the curtain drawn over it (the end of a fox's tail shows, and nobody mentions it), and the bill, which hangs from the table and goes on along the floor to the door | all four | 5 | 419 |
| any other | `corner`: the smoky corner | all four | 3 | 475 |

To add one: its script in `art/tavern/taverns/`, its line in `taverns.ts`, its castle's in `tables.ts`, and its pictures, as below.

## The opening of a heist

1. **At the table.** The castle is made behind the scene, and its plan is drawn on the sheet as soon as it is known. What can be chosen stands beside the thing it belongs to: the **hour and weather** by the window, the **castle** by its plan (*Another castle*, *Choose a castle*), **how hard** by the dice, and the **controls and music** in the corner, which open the cog's own panel. A heist is at night unless something else is asked for.
2. ***Let's go*, and the briefing.** The narrator, Fox ([NARRATOR.md](NARRATOR.md)), opens it as Ed has it (2026-12-28, [#408](https://github.com/edsaperia/castle/issues/408): "a quick job, in and out. This is [castle]. First up, a jewelled bracelet, hidden in the master bedroom. Second, [etc]"):
   - **What sort of job it is**, with the castle's name: one of two or three ways that each castle of the campaign has (`jobs` in `castles.ts`), by the seed. It needs only the floor plan, so it covers some of the wait. A castle with no name has where it stands (*"Tonight, this castle, up on its crag."*). Of a castle that has been won already, another try is the story told again, and he says that in its place, in three ways that go with any castle's name (Ed, 2026-12-29, [#161](https://github.com/edsaperia/castle/issues/161): "I think it's fine to be a retelling"): *"Mousehold. Now, that one’s worth telling twice."* (`everyRetelling`). All that follows is the same, and its friend is locked up again.
   - **What there is to take, as film.** The picture cuts from the table to each thing where it stands in this castle, the shallowest first and what the heist is about last, and Fox counts them off (`src/heist/scenes/lootWords.ts`): *"First up, a jug made from pure silver, in the kitchen."*, *"Second, …"*, *"And the crown, at the very top."* Each is named by what makes it worth stealing: what it is made of, or whose it is (Ed, the same day: "A jug made from pure silver", "a ruby necklace belonging to the duke's daughter"), never in a number, and with a dry word for one thing in a heist at the most. Whose they are is a few people of each castle's own ([#410](https://github.com/edsaperia/castle/issues/410)). **A set** is counted, just before the prize, with three of its pieces seen one after another: *"Then six candlesticks made from solid gold, spread throughout the sixth floor."* In Foxhall it comes first of all, straight after *"This is the big one"*, as in Ed's own line (`opensWithSet` in `castles.ts`). **Whoever is locked up** is in their place among it, at the bars of their own cell, with no glow: *"First, we check in on an old friend. They have our mouse in the dungeon, and we need her: she does the locks."*, with what each is for (`NEEDED`: the locks, flying where nobody walks, breaking through walls; #161, for the first fresh players took the mouse for somebody only to be freed), or further in, *"Second, an old friend. …"*. All of it if that is five or fewer; or else what is deepest in of each round, the friend and the prize. Each castle's own things of #410 have their lines here already. **Each thing is in plain sight** (`lootShots.ts`): two strangers had been told of a silver frog and a fan of pearl and never saw them ([#462](https://github.com/edsaperia/castle/pull/462)), for the frog was 42 dots across on a phone, and the fan was seen from its edge. So the camera stands as far off as has the thing fill about a fifth of the picture's height, 0.5 to 1.3 m, with a longer lens where it cannot come so near; on its broad side; and where nothing that stands about it hides it, by the real shapes of the dishes, candles and books (`furnishingsNear` in `castleView.ts`), or else a little higher, looking in over them. After that, the side with the most of the room behind it is the better. In 14 castles, two things of 54 had not been in sight at all, and none is hidden now; `test/browser/lootFilm.ts` holds it to that. The great prize and whoever is locked up are seen from as far as ever, but for a prize as tall as Bearbridge's honey pot, which is seen from as far off as has the whole of it in the picture (`farForPrize`; a stranger saw its top cut off, [#408](https://github.com/edsaperia/castle/issues/408)). Each shot moves in a way of its own, less where the room is tight: along it, in on it, up over it, along the other way; and out from the crown. **Foxhall's crown** hangs behind the chair of a sleeping cousin, so its shot is composed for that alone (`shotOfHung`): from beside the chair, with the crown in the middle and him behind it, his cheek on the table, drawing back. They are found one in each picture, while the crew talk. A line stays 2.5 to 3.1 s, or until Fox has said it, and goes on by itself: five things take some 15 s. A press goes on to the next, as *Press for the next* says under each, and *Skip* leaves the whole briefing. Whoever has asked for less motion has each picture still.
   - **Fox by himself**, as at Mousehold, has nobody to brief, and thinks aloud (Ed, 2026-12-29, [#161](https://github.com/edsaperia/castle/issues/161)): first a word to himself, one of three by the seed (*"Okay, foxy. Time to pay a visit to an old friend."*, `OPENS_ALONE`), and what sort of job it is (*"Mousehold is like an open book."*); whom he goes for (*"They have our mouse in the dungeon. I can’t do locks. She can."*); what he may take besides, one sentence over the film, a part of it for each thing (*"And while I’m there, maybe I can swipe some goodies: a thimble, pure silver,"* / *"And a teapot made from solid gold."*); the great prize; and how he gets in (*"In by an open window, high up."*). Nothing is counted off, and no rooms are told but the prize's. It is so wherever he is the only one of the crew (`isFoxAlone`).
   - **Until the castle's furniture is in it** nothing of it is shown, and they talk on: the lines below come first, by themselves, and the film as soon as its rooms have been drawn once behind the table. With nothing else left to say but the time there is, they wait 6 s (*Nearly ready…*), and then it is told at the table.
   - **Then the plan** (`briefing.ts`): each of the crew in the order they first have something to do, and last what ends the time there is, and never how many minutes, which confused new players beside the clock (#161): the castle's own reason (*"They're all at the ball, until midnight."*), or *"If the time runs out, the plan is blown."*. The others are spoken of, not to, and only Fox says *I*. Each has their way in and what they are for (*"Bat flies in, high up. For Dog, then the crown."*), with no rooms, for those have just been told; whoever takes nothing has instead the first thing they do for another (*"Mouse unbars a door, so that Bat can come through."*), and whoever is locked up has no line of their own way in. Whoever is spoken of looks up at the viewer, with their name under them and the camera on them, and the others turn to them. A press goes on.

   `node test/browser/lootFilm.ts` checks the film, and the shot before an offer ([heist/scenes.md](heist/scenes.md)).
3. **Down to the plan** (2.6 s). The camera goes down until it is straight over the sheet, and the candle goes out, so that only the plan's lines are left, glowing. They lie just where the real castle's walls are from above, for the two pictures are of one size. So a castle under 52 m across is drawn small on its sheet (`onSheet` in `planSheet.ts`), or the flight would begin in among its towers.
4. **The flight** (11 s, one shot): the lines fade from the castle as the camera backs off, goes round it, passes the other three where they wait (the mouse in a chest on a cart at the gate, the bat on the battlements, the dachshund digging at the foot of the wall, each with a lantern), and closes in on the fox, high on the wall. A wall high up in the castle has others before it, so then the camera comes over the roofs and down in front of it (`over` in `flight.ts`). All of the 38 castles of the seeds 1 to 40 with a window to climb to have a flight; where every way is barred the picture cuts. For a climb to a window it ends over the fox, looking straight down the wall past it for a second, and then swings round to where the climb is seen from (`thenLookDown`); in 3 of the 38 there is no way in from above, and it ends without that look. Ways that would whip the picture round are passed over. *Press to skip* goes straight there. Whoever has asked their device for less motion gets a cut.
5. **The wall.** The fox is part of the way up a tall wall, a paw out for the next hold, and the player has it from there, up to an open window, by the minigame of the climb ([heist/games.md](heist/games.md)). It drops into the room behind, the camera comes in after it, and the clock starts. In a castle with no such window it climbs over the battlements, from a ledge. In a castle with no wall for that, it is a plain climb: the player has the fox part of the way up. The camera is straight out from the wall, with the top in sight, and the words by the stick are *Push up to climb*. Nobody falls. At the top the heist's clock starts, and they walk. It is always the fox on the wall. In a castle with no room for the fox's first beat, somebody else's is first: the fox is left at the top, and the change to them at their own way in is by the plan, as between any two scenes ([heist/scenes.md](heist/scenes.md)). The clock starts as they set out.

**Home.** Once each of the crew has been seen to get away, the finished plan is held on the picture and they are back at the table under it ([heist/scenes.md](heist/scenes.md), *Getting away*). Whatever was carried out is on the plan, and they are glad. If nothing was, the plan is bare, the candle burns low, their ears are down, and nobody meets another's eye. Beside them is how it went: what came of it, what was carried out with its worth and the worth of it all, what each of the crew did, and each beat, how long it took and how long it had. *Again* is the same heist from the wall; *Plan another* sits them down to a new castle.

**Home from a plan that was blown** ([heist/scenes.md](heist/scenes.md), *When it goes wrong*) nobody has been anywhere: they are still over the plan, the candle lower. Nobody speaks; somebody coughs, 1.1 s in; and at 2.6 s Fox takes a new sheet, which slides over the old one, and says *"So. Instead…"*. Beside them is where that plan ran out of time, and that nothing is lost; and *What did we do instead?*, which is another castle, or *Tell that one again*, which is the same. Both say so in small under it: two fresh players had the joke at once, but could not tell what the button would do, nor what had ended it, nor what became of the loot. **Trying again after a blown plan begins inside** (`goInside`, #161): *Let's go* has Fox say one line, *"Again, then. We start where the climb ends, and go on from there."* (`AGAIN`), and the fox is at the top of the climb with the clock about to run: no briefing, no flight and no climb. *The whole plan*, beside *Let's go*, has the briefing told whole for whoever asks. *Tell that one again* after a blown plan begins inside too; *Again* after one that was won begins on the wall, as ever. Two fresh players said two minutes of a briefing and a climb they had seen, before each try, would have had them stop.

**In the campaign** ([CAMPAIGN.md](CAMPAIGN.md)) the castle, its sky and how hard it is are the map's, so by the plan is only the way back to the map, and at home the stars come first, with *On to* the next castle, *Once more* or *Try again: another castle*, and *Back to the map*. A plan that was blown shows no stars, and has *What did we do instead?* and *Back to the map*.

*Start again*, and *New castle* with the heist on, begin on the wall. `?tavern=no` in the address leaves all of it out and starts on the road, for the browser checks that want that.

| File | What it is |
|---|---|
| `opening.ts` | All of that in order; the castle's page tells it what is made, and lets it have the picture, the camera and the paws |
| `menu.ts`, `menu.css` | The words at the table and their cards |
| `briefing.ts` | The narrator's lines and how a heist went, as plain text from the plan |
| `narration.ts`, `narration.css` | Shows those: a line at a time, and the times at the end |
| `loot.ts` | What was taken, on the table: the castle's own shapes in the tavern's light, fitted round the crown by their sizes |
| `flight.ts` | The way round the castle, as plain numbers, tried against the castle's own stone. Twelve ways are tried, the lowest and closest first |
| `foothold.ts` | For a castle with no wall for the minigame: finds a stretch of outside wall that can be climbed to the top, away from the gate, and climbs it |
| `waiting.ts` | The other three, placed where the flight sees them well |
| `skyline.ts` | The castle in the window: the outline of the one on the plan |
| `src/heist/hardness.ts` | *Easy*, *Usual* and *Hard*: how much time each beat has, and how far behind blows the plan |

**The climb:** `look` in `opening.ts` asks the heist for its climb (`heist.openingClimb`), ends the flight where that begins (`climbStart`), and lays the minigame out as the flight begins (`climb.lay`), so that its holds are there to be flown to. It stands still until the fox has landed (`climb.go`).

**The music** is the band's own ([MUSIC.md](MUSIC.md), *The opening*): `opening.ts` tells `heistMusic.opening` that the tavern is shown, that the candle is out, that the flight begins and how long it lasts, and that the fox is on the wall, or that a press got it there early. Each change of stage is also told to the window as a `castle opening` event.

## What is seen

A corner of a tavern at night, by the light of one candle, a fire out of the picture to the right, and the moon. Through the window is the plan's own castle on its hill. All four begin bent over the plan, and then look about, at each other or at whoever speaks. The fox leans in from its chair with a paw on the plan, the mouse is up on a cask to see over the table, the bat sits astride a chair turned round with his arms along its back (`chair.ts`; Ed, 2026-12-28: "maybe with the chair backwards leaning on the chair back?"), and the dachshund has a stool, and nods off now and then. An empty stool stands on the viewer's side. The plan on the table is a real castle's, drawn in line by line. Nobody smokes: the smoke is the fire's.

## How the picture is made

**The room is painted beforehand, one light at a time.** `room.py` has it modelled in Blender and renders it three times, with only the candle, only the fire and only the moon, with all the light that comes back off the walls. The page lays these pictures over plain shapes, from the place they were rendered from, and adds them up. So:

- each light flickers by itself, and the candle can be blown out;
- the camera can move a little, and near things move against far ones;
- how much of the room is seen goes by the picture's shape (`seenUp` in `tavern.ts`): 4.6 m across, to the things that stand at its ends, on a phone held either way. Upright in a browser its page is only 1.7 times as wide as high, for the browser's bars take from its length, so there the camera shows more above and below;
- a phone looks up three pictures for each pixel, and works out no light.

There are two layers, for nothing must be missing behind the crew or the table: the `room`, and the `front` (the table, what is on it, and the empty stool).

**The crew are the game's own figures, drawn live** (`src/crew/`), lit by the same three lights in their own shader. Their shadows by the candle are live too: how far each is from the candle is drawn into a small picture as a fish's eye would see it from there, and the walls look it up. Their shadows by the fire are in the pictures.

**The finish** brings the light into a painting's range, and brushes over all of it together: each pixel takes the most even of the four quarters round it.

| File | What it is |
|---|---|
| `places.json`, `places.ts` | Where the camera, the table, the candle, the seats and the rest are, in metres; the scripts read the same file |
| `taverns.ts`, `tables.ts` | Each tavern's light, and which castle has which, with whom |
| `files.ts` | Where each tavern's files are, and fetching them beforehand |
| `lights.ts` | How strong each light is, second by second |
| `room.ts` | The pictures laid on the shapes, and the look-up of the crew's shadows |
| `crewAtTable.ts` | How each of the four sits, where its paws are and what it looks at: plain numbers |
| `crew.ts` | The four drawn, lit, turning their heads, and their shadows |
| `skyline.ts` | The castle in the window |
| `planSheet.ts` | The plan: a castle's blueprint drawn on the sheet. `src/castle/blueprintView.ts` holds the pen, and it is in pencil (`drawnByHand.ts`; Ed, 2026-12-28: "Aren't these lines meant to look hand-drawn?"): the same strokes here, on the way down into the castle, and on the plan between scenes |
| `smoke.ts` | The candle's flame and halo, and four sheets of smoke that drift through the light |
| `finish.ts` | The brush over the whole picture |
| `tavern.ts` | All of it together, with the camera: what a page uses |
| `tavernPage.ts`, `tavern.css` | The page |
| `pictures/` | A folder for each tavern, made by the scripts; not to be edited |

## Its sound

The theme as a band in the corner plays it, the fire, and a murmur from the next room, from the first tap: [MUSIC.md](MUSIC.md), *The opening*, which also has the calls for the candle and the flight.

## Making the pictures again

The scripts are `room.py` (the camera, the lights and the pictures), `kit.py` (what any tavern is made of, with the plan and the candle) and one for each tavern in `taverns/`. A tavern's script may change or add lamps (`lights`), and a thing marked `lit by` is seen only by that light, as a lantern's flame is.

Run them after a change to any of these, or to where anything is in `places.json`, or to the crew's looks (for the fire's shadows of them). It takes some six minutes a tavern on four cores, and `--quality 87` was used for the harbour, the lodge and the hotel. For a castle of the campaign, `castle=mousehold` at the end of the second line has only those who sit there throw a shadow.

```
python -m venv blender && blender/bin/pip install bpy numpy opencv-python-headless Pillow OpenEXR   # Python 3.13
node art/tavern/crew.ts /tmp/crew.obj                                   # the crew as they sit
blender/bin/python art/tavern/room.py /tmp/tavern --tavern corner --wide 2200 --front-wide 4000 --samples 20 --crew /tmp/crew.obj
blender/bin/python art/tavern/paint.py /tmp/tavern --tavern corner
```

The table from straight above and aslant, for the plan between two scenes ([heist/scenes.md](heist/scenes.md)), are made by themselves, each in a folder of its own: `room.py /tmp/above --above --wide 2000 --samples 48` and `room.py /tmp/slant --slant --wide 2000 --samples 48`, some ten minutes each, then `paint.py` on each. The pawns, the paws, the key and the string on it are `pieces.py /tmp/pieces --samples 40 --out src/heist/scenes/pictures`, four minutes, from the crew's model files: again after a change to their looks.

If a tavern comes to much more than 500 kB, `--quality 87` on `paint.py` takes a fifth off its pictures, as for the harbour, the lodge and the hotel.

To try things out, `--wide 900 --samples 16` takes under a minute. `test/tavern.test.ts` fails when the pictures were made with the camera somewhere else.

`paint.py` finds brush strokes that follow the forms (an anisotropic Kuwahara filter), from all three lights together, so that each has the same strokes. It writes each light's picture as WebP, as cube roots, since most of it is dark, and the shapes, without Blender's bevels and bumps, as whole numbers.

## Other animals at the table

The seats ask only for what any animal in `src/crew/` can do: the shared pose, the bones `head`, `hips`, `handL` and `handR`. The arms are worked out by trying, so that the paws rest where they should whatever the arms' length. New models of the plain kind take the seats without a change here; run the scripts again for the fire's shadows. One from a model file, as the storybook ones are, is fetched with the room's pictures and keeps its own shading, painted cloth and face (`faceOf` in `crewAtTable.ts`: a little sly over the plan, alert when it is spoken to, delighted or afraid at the end). It sits nearer the edge of its chair, for its arms are shorter. The bat hangs by its own clip, *hang*, wrapped in its wings, and turns only its head. If its file cannot be had, its plain figure sits there. The bat is the one who sits by a clip of his own, *astride*, which his chair goes with: he lifts a finger over the plan, tips the chair up on two legs, and yawns, once each in 14 s.

## What it takes

- **To fetch:** about 500 kB of pictures and shapes for each tavern, and 27 kB of code (11 kB packed) besides Three.js.
- **To draw:** 60,000 triangles in 15 draws, of which the crew are four fifths, for they are drawn twice, once for their shadows. Posing them takes a tenth of a millisecond on a computer. At most 30 pictures a second on its own page, at up to 1.75 pixels to a point, or 1.5 on a phone.
- **To keep:** 65 MB of graphics memory on a phone, and 95 MB on a computer, counted from what the page asks for. Beside it a phone holds 22 MB of the castle while that is made, and 117 MB once it is drawn, so 182 MB just before the flight. All of the table's goes back as the plan's lines fade. At the end of a heist it is the most: the castle's has grown to 143 MB, and the table's 65 MB come back beside it.
- It has not been tried on a real phone.

## Checks

- `test/tavern.test.ts`: each tavern's pictures were made from where things are; the four are on their seats, the plain ones and the storybook ones, with their paws on the table and the fox's on the plan, the bat astride his chair, and nobody in anybody; where they look, planning, spoken to and home with nothing; the fox's face; the loot, each thing apart and on the sheet; the flicker; the size of it all; and a table with empty places.
- `test/tavernBriefing.test.ts`: the narrator's lines for a plan written by hand and for a real castle's heist, and how a heist is said to have gone.
- `node test/browser/tavern.ts [folder]`: the built page at a phone's size both ways up and a computer's, each view, the candle out, no errors, and what a picture takes.
- `test/tavernOpening.test.ts`: the sheet and the castle from above are of one size; the flight never jumps, goes round the outside and through no stone, and there is none where every way is barred; the wall can be climbed, and nobody falls off it; how hard; the outline in the window.
- `node test/browser/tavernStart.ts [folder] [seed] [castle]`: the whole of it by touch: the table, the briefing, the flight, the wall, a heist won and home, *Again*, a heist blown and home, *What did we do instead?*; and the graphics memory held on the way.

## The page's address

`?seed=12`, and a recipe, as the castle's page has. `castle=mousehold` is the table for that castle, here and on the castle's page; here, `at=barn`, `crew=fox,mouse` and `outfit=1` change it. For pictures: `still=20` stops the time at 20 s, `drawn` has the plan done, `view=plan`, `over the plan` (straight down on it, till it fills the picture: the way out to the castle), `fox`, `mouse`, `bat` or `dachshund` moves the camera, `speaker=mouse` has the narrator speak to it, `back=Crown,Book` has them home with those (`back=` with nothing), and `candle=out`.
