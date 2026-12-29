# The crew

Ed, 2026-12-27: "Can you set a builder to make models for a cute mouse, a cute bat, and a cute dachshund?" They are the first of the crew after the fox ([FOX.md](FOX.md)), and only looks: whoever the player plays as, the body that collides, its speed, its reach and its eye's height are the same.

`crew.html` shows them side by side, turning, in any of its poses, or as dark shapes. In the castle, *Play as* in the cog changes the player's animal at once, and the device keeps it. The fox is the default.

## Who they are

| | Fox | Mouse | Bat | Dachshund |
|---|---|---|---|---|
| Stands (ears) | 1.88 m | 1.20 m | 1.67 m | 1.31 m |
| Known by | a blue-black hood edged in gold with his ears through it, a half smile under half-shut lids, a teal scarf and sash, a long split coat, a sword; a brush of a tail | a deep dark brown hood and a long cloak, one brow up, flasks across her chest, a lantern at her belt, keys on her tail | a lanky youth with a fruit bat's head and great sleepy amber eyes; a fringe that falls out from under his plum hood, a ruff of his own fur, a coil of rope across him, a wine-red sash with a hook, baggy trousers and hi-tops a size too big; wings on his back that hang like a cloak | black and tan, level tan brows, ears that hang beside her face, a torn red scarf, dark oxblood leather, bandaged forearms, a great buckle; long body on very short legs |
| Clothes | five outfits each, from rags to banded mail: see *Outfits* | as the fox | as the fox | as the fox |
| Standing, it | looks about; admires its paw | wrings its paws; shoots up on its toes to listen; counts its keys | has a hand on his hip; turns one ear; stretches, arms, wings and all | rocks on its heels; lets its nose lead it round; takes out the plan, holds it further and further off, nods and puts it back |
| A stride, walking | 0.92 m | 0.52 m | 0.90 m | 0.72 m |
| Triangles, in the leather | 6,802 (the plain fox 2,075) | 6,285 (the plain mouse about 2,800) | 8,111 (the plain bat about 2,750) | 5,657 (the plain dachshund about 2,950) |

The mouse, the bat and the dachshund have bigger heads for their size than the fox. None of them has a crossbow, so with the prototypes' one raised they point with a paw.

## The parts

| File | What it is |
|---|---|
| `src/crew/crew.ts` | The list. A new animal is a file of its own and a line here. |
| `src/crew/animal.ts` | What an animal is (`Animal`): bones, parts, colours, habits, how it reaches what it holds; and shapes they share (eyes, a mask, stripes, a bending tail). |
| `src/crew/fox.ts`, `mouse.ts`, `bat.ts`, `dachshund.ts` | One animal each. |
| `src/crew/figure.ts` | Draws any of them (Three.js): one skinned mesh, so one draw, and a soft shadow, a second. `createPlayerFigure` is the player's, which can `become` another. |
| `src/crew/motion.ts`, `acts.ts` | The motion and the poses all four share, as plain numbers ([FOX.md](FOX.md), *How it moves*). |
| `src/crew/playAs.ts` | *Play as* in the cog. The name is kept in `src/player/settings.ts` as `playAs`. |
| `src/crew/showing.ts`, `crewPage.ts` | The page's poses, and the page. |

## An animal from a model file

All four are in `src/crew/storybook/`: `fox.glb` (540 KB), `mouse.glb` (526 KB), `bat.glb` (559 KB) and `dachshund.glb` (477 KB), made by the scripts in [art/storybook](../art/storybook/README.md). Each is one skinned mesh of 5,700 to 8,100 triangles on 30 to 45 bones of its own, with 45 to 54 clips of its own, 41 of them under the same names, and nine shapes of the face. The fox stands 1.70 m to the top of its head and 1.88 m to its ears, as the plain fox did, so that its paws reach what the game asks: a wall 0.25 m before it, a ceiling 1.85 m up and a rope from 1.65 m up. The mouse, 1.23 m and 1.37 m, reaches them all the same: on a wall it clings 0.45 m higher than its own feet would have it, and under a ceiling and on a rope the whole of it is where they are. The bat, 1.53 m to his hood and 1.67 m, hangs from a ceiling by his feet, his knees drawn up as he waits there.

| File in `src/crew/storybook/` | What it is |
|---|---|
| `readModel.ts` | Reads the file, and samples and mixes clips, as plain numbers. |
| `performer.ts` | The **performer**: which clips play and how much of each, the face, where it looks, and what trails (tail, ears, cape, scarf). Plain numbers. |
| `modelFigure.ts` | Draws it (Three.js), with the same `Figure` as the others have. |
| `source.ts` | Fetches the file once. Until it is here, or if it cannot be had, the plain fox is drawn. The service worker keeps it with the rest of the site. |
| `together.ts` | What two of them need to know of each other for a hug, and where the bars of a cell are for their paws. |
| `ofGuards.ts` | What guards make it feel. |
| `storybook.ts` | The animals: each is its plain one's line, with a `model`, its clips and its **temper**. |

- **Clips are heaped.** Each state (ground, jump, fall, wall, ceiling, rope, a played clip) is laid over the last by a weight that grows by degrees, and only what is wholly covered is dropped, so anything may cut into anything. Each clip's turns are written on the side nearer to standing, so a blend never changes its way round in the middle.
- **Paces go with the ground:** walk, run, creep, climb and the rest are played by how far it goes, not by the clock, so feet and paws stay put.
- **Each its own:** a clip is made for one animal, and so is how it covers ground. The mouse's creep is a scurry of four quick steps and a stop on tiptoe to listen; the game takes it along at one pace, so its body runs ahead of its place and is caught up with, by up to 0.2 m each way, and its feet stay where they are put. Its **temper** (`performer.ts`) says what it feels as it creeps, aims, throws and looks about, how quickly its head turns, and how soon it is restless.
- **The bat's wings are on his back,** so his arms are free (Ed chose it from sketches, 2026-12-28, #165): each has an upper arm, a forearm and five long fingers with a skin between them. Folded they hang behind him like a cloak, and it is only bones that turn between that and a wing. He glides when he falls, to look at: how he moves in the game is the same as the others. He is built to the fox's measures, so what any of them does (climbing, ropes, carrying, taking) is the fox's clips played on his bones, and `bat_moves.py` has only what is his own.
- **The bat's hood comes down at the tavern's table.** It is made twice, on his head (the bone `hood`) and on his shoulders (`cowl`), and whichever is not wanted is folded away to nothing, as the crossbow is.
- **The bat's hi-tops** (Ed, 2026-12-28: "And hitops!") are shoes of this world, canvas and leather, with nobody's badge on them, and one lace undone. The first pair is odd, with his claws out through a toe; the last is dark leather with a gold edge. To hang by his feet he has them off, tied round his neck (the bone `pair`).
- **The dachshund goes on all fours** to run, to hide, to creep, to jump and to land, and on two to stand and to walk. `isOnFours` in its temper says so. What it carries is then in its mouth, at a place its file names, and it gets up on two to aim or to throw, even crouched, so it then shows above what it hid behind. It is on all fours or off them, never between: it goes down at 2.45 m/s, and gets up when it has stopped, or been slower than that for a third of a second. Only the drawing changes: the body that collides stands or crouches as the others' do.
- **Footsteps are heard as they are seen.** `export.py` writes down when each foot comes down in a clip (`lands`), front paws too for one that goes on them, and the performer counts them for the sounds.
- **The clips are written as plain numbers** in the file (`export.py`, `readModel.ts`), and not as glTF's own animations, whose words were two fifths of it. So another program that opens the file sees the animal, its bones and its faces, and no clips. A turn is written as three numbers, and the fourth, the largest, is worked out from them (`inThree`), which makes the turns a quarter smaller; files with all four are read too.
- **What hangs and what trails** is said in the file: keys hang straight down from the tail whatever it does, and tail, ears, cape and hood follow springs.
- **Asking for more** (`Doing` in `acts.ts`): `feels` asks for a feeling (`alert`, `sly`, `afraid`, `delighted`, `straining`, `neutral`), `play` for a clip by name, such as `sit`, whose seat is 0.46 m high unless `seat` says how high it is (0 on the floor), and `took`, for one picture, says that it has taken something, as the heist's page does. Without them the face acts by itself: it blinks, its eyes go where it looks and its head after them, it strains on a climb, is afraid in a long fall or when chased, pricks up at a guard within 14 m that suspects something, is sly when it creeps, aims or has thrown, and delighted when it picks something up.
- **Flying** (`flies` in `Doing`): the whole body leans to its left and lifts its nose, about its middle and not its feet, whatever clip it plays; with the bat's *glide* and *fly* in its first scene ([minigames/glide.md](minigames/glide.md)). A plain figure does not lean.
- **Poses from elsewhere** still work: any joints given in place of the motion's own are put on the model's bones.

### Faces

All four have flat painted shapes for a face, with no line round them (Ed, 2026-12-28: "Without the line is better"), and a dark cloth each of their own ("Each in their own dark colours"). At rest the fox is amused, with one brow up, the mouse sceptical, the dachshund game for it, her brows level, and the bat half asleep and missing nothing. Brows go down in a V only in straining. The eyes (`eyes` in `art/storybook/painted.py`) are neither hard nor flat (Ed: "The eyes look a bit hard and flat"): the lid is heavy in its middle and nothing at its ends, the white is a ball in shade under it, the iris is dark above and lit below, and one soft light stays nearly where it is as the eye turns. They look to their left as they stand, so there is little further to go that way (`eyesLeft` in `performer.ts`): *look left* in their files is how they look to their right, turned about.

**The bat's fringe is always there** (Ed, 2026-12-28: "Good but give him his hair all the time, not just when his hood is down."): it is part of his head (`locks` in `painted.py`), in every outfit and pose, over his brow and down to the corner of one eye, but never over his eyes. What he is comes from Ed's choice of the sketches: "The shadow, but with the rope across his body, and looks more like the climber when standing.".

### Outfits

The crew's clothes get better as the campaign's castles are won (Ed, 2026-12-27, #161, #165): "They should all start with rags, go through increasing levels of light armour, ending with banded mail… They should all look like cool thief assassins, not too cartoony." There are five: **rags**, **patched**, **leather**, **hard leather** and **banded mail**. **Leather**, the third, is drawn after the pictures Ed gave for each of them. It is in each animal's own file, and is what they wear wherever no castle says otherwise. Each other one is a file in `src/crew/storybook/outfits/`, such as `fox1.glb`: the same bones and faces in other clothes, and no clips, for it takes those from the animal's own file.

- **Each leans to a kind of rogue:** Fox a swashbuckler, Mouse potions and traps, Bat an assassin, Dog a brawler. The stuffs come first, worn leather, undyed linen and dull iron; each one's colour is a scarf or a sash, then a trim, and in the end cut stones.
- **`wearOutfit(1)`** in `crew.ts` has all four wear it, wherever they are drawn from then on. Whoever is drawn already stays as they are, so it is called before.
- **It is fetched only when it is worn**, 170 to 450 kB an animal. If it cannot be had, the animal comes in its leathers.
- **Made by** `art/storybook/`: `rogue.py` is the kit of clothes (bands, wraps, plates, painted chain, buckles, flasks, stones), `fox_rogue.py` and the rest are each one's wardrobe, and `faces.py` their heads and hoods.
- **The bat's last outfit** has a pleated linen ruff in place of his fur one (Ed: "I like the ruff for his fancy outfit").
- **To see one:** `crew.html#outfit=1`.

### Movements for the scenes

Played with `doing.play`. One that does not go round stays at its end for as long as it is asked for. An animal without the clip goes on as if it were not asked.

| `play` | Who | Seconds | What it does |
|---|---|---|---|
| `take` | all | 1.9 | Both paws to a thing on a table, up with it, and a look at it. `doing.tableAt` is how high it stands, 0.6 to 0.9 m over the feet, or 0.75 at first. For a high table the mouse jumps, and hangs over the edge. |
| `put away` | all | 0.9 | From where `take` ends: under the cape (fox), up its sleeve (mouse), behind his back, under his wings (bat), into a pocket (dachshund). |
| `wave on` | all | 1.5 | Waves on whoever is to its left. |
| `out over the sill` | fox | 2.6 | On to a sill, down outside by its paws, a last look in over the edge, and gone. |
| `on to the sill` | fox | 1.4 | From hanging by its paws to crouched on the sill. |
| `fly` | bat | 0.62 | One wingbeat, going round. |
| `glide` | bat | 3.2 | Wings held out, going round. `doing.banks`, from -1 (right) to 1 (left), lowers that wing and turns its head there. It leaves the lean of the body to whoever flies it. |
| `out of the hole` | dachshund | 2.9 | A cap, a look each way, paws, a haul, a shake, and up on two feet. |
| `behind bars` | all | 4, going round | Paws round two bars of a cell and its nose out between them; a look each way along the passage; a sigh. The dachshund's nose is too long for that, and lies along them. |
| `waves through` | all | 1.8 | From there and back to there: its left arm out between the bars, waving. |
| `hug` | all | 2.2 | Two steps, a hug, and back to where it stood. `doing.beside` is how much taller the other is: the taller stoops, and the shorter goes up on its toes. |
| `held by the scruff` | all | 2.4, going round | Curled up like a kitten, turning a little, with a kick now and then that does no good. |
| `bonk` | all | 0.95 | Up with it over the head on tiptoe, a step or a leap in, down on the helmet, and back. `doing.strikesAt` is how high the helmet is, 1.2 to 1.75 m; those who can't reach leap. |
| `look up for it` | all | 2, going round | Both paws held out and its nose up, from one foot to the other. |
| `caught it` | all | 1 | From there: up to meet it, down with it, and it is held before its chest. |
| `missed it` | all | 1.3 | From there: a start back, a look down at where it fell, and the paws come down. |
| `fly laden`, `glide laden` | bat | 0.72, 3.2, going round | As `fly` and `glide`, with something in its feet, straight under it. `doing.banks` works on `glide laden`. |
| `let go` | bat | 0.7 | From `glide laden` to `glide`: a look down, the feet open, and it bobs up without the weight. |
| `bow` | bat | 1.8 | A low one, a wing swept out, with one eye up to see how it was taken. |
| `astride` | bat | 14, going round | On the chair at the tavern's table, turned back to front. The tavern alone plays it. |
| `at a lock` | mouse | 3, going round | Up on the door by its feet, both paws at the lock, an ear to the wood. |
| `it gives` | mouse | 1.4 | From there: a jump down, and a look round to see who else heard. |
| `push`, `pull` | dachshund | 0.16, 0.18, going round | Its chest to a crate, and its teeth in the top edge of one. Each time through is half a metre, so two make a square of a metre at 3.1 and 2.8 m/s. |
| `lean on it` | dachshund | 1.3, going round | As `push`, and it won't budge. |
| `proud` | dachshund | 2.5 | Dusts its coat, chest out, nose up, tail going. |

- **When the paws have the thing** is in the clip's `marks`, in seconds: `take` is `taken` at 0.55, `put away` is `gone` at 0.42, `let go` is `gone` at 0.22, `caught it` is `caught` at 0.15 `missed it` is `fell` at 0.15, and `bonk` is `lands` at 0.34. Between the two it is where `pawsAt()` says.
- **How far off to stand:** `take` puts the paws 0.53 m before the fox, 0.39 m before the mouse, 0.53 m before the bat and the dachshund, within 5 cm at any height.
- **What is in its feet** hangs from `feetAt()` on the figure: a place under the soles, between the two, made for things some 0.25 m across.
- **Where to stand, for the newer ones:** facing it square on, in metres from its place.
  - `behind bars` and `waves through`: the bars' middle is 0.40 m ahead (`BARS_AHEAD`), and it is before the middle of a gap between two bars. The middle of a cell's door is one.
  - `hug`: the two places are 1 m apart (`HUG_APART`), facing each other, and both begin in the same picture. `tallerBy(one, other)` gives `beside`.
  - `held by the scruff`: put its place where `heldAt(house, animal, isLeading)` says (`src/guards/storybook/holds.ts`), from the guard's place, facing as he does. Its place is where the lowest of it is, so set free it falls from there.
  - `bonk`: the middle of the helmet is 1 m ahead (`BONKS_FROM`), at `HELMETS[house]`. What it swings goes on `attach('grip')`, where +y is up out of the fist: `clubShape('Loaf')` or `clubShape('Candlestick')`, in `src/props/playThings.ts`.
  - `at a lock`: the lock's front is 0.39 m ahead, and its middle 1.02 m up.
  - `push`, `lean on it`, `pull`: the crate's near face is 0.59 m ahead, and its top 0.82 m up.
- **Some move the body away from its place**, which is in the file as `isAway`, at the clip's beginning or its end: `out over the sill` ends away, and the other two begin so. There it is cut to or from, with no blend, so its place can be changed in the same picture.
  - `out over the sill`: the sill is 0.35 to 0.7 m before it and 0.9 m up. For another height, stand the fox so much higher or lower.
  - `on to the sill`: the fox's place is on the sill, 0.25 m in from its outer edge, facing in.
  - `out of the hole`: the hole's middle is 0.6 m behind it, and it needs to be 0.6 m wide.

To give another animal a model: make its file as in the art folder's README, and add its line to `storybook/storybook.ts` and `crew.ts`. Its body plan can be its own; the performer asks only for the clips by name.

## One skeleton, many animals

This is how the plain figures are moved: the plain fox, mouse, bat and dachshund (`PLAIN_CREW` in `crew.ts`).


Every animal has the fox's bones by name, at its own places, and may add its own (the mouse's snout and three more lengths of tail, the bat's wings). A pose is made once, for the fox's proportions, and each animal takes it as follows:

- **Legs.** The hips go up and down in the pose by the share its legs are of the fox's, so crouched feet stay on the floor. `habits.stride` shortens the stride, so short legs go quickly and the feet do not slide.
- **Habits** (`habits.own`) change the pose of standing, walking and falling, before any act of the paws is blended in.
- **Reach** (`reach`). Their arms are shorter and their heads bigger than the fox's, so its poses would leave their paws short of a wall, a ceiling or the rope. As much as it holds on (`pose.grip`), an animal is moved up or back, and its arms stretch up to twice their length, as a cartoon's do, and go out round its head.
- **Drive** (`drive`) comes last, for its own bones, or another way with a shared one: the dachshund's ears hang and swing out; the mouse's fold back under a ceiling.

**The plain bat** folds each wing in three panels round its body, hinged like a screen. They swing as it walks, and open and beat when its arms go out in a fall. Under a ceiling it turns over and hangs by its feet, wings about it, stepping along; the others hang by their paws.

## Adding an animal

1. Copy the nearest animal's file in `src/crew/`, and give it its own `name`, `label`, `bones`, `colours` and `parts`.
2. Add its line to `CREW` in `crew.ts`. The page, *Play as* and the tests take it from there.
3. Add its numbers, worked out by hand, to `KNOWN` in `test/crewFigure.test.ts` and `test/crewMotion.test.ts`. Set `reach` until `test/crewActs.test.ts` passes.
4. Look at it on `crew.html` from behind as a dark shape: that is how the player sees it.

## Checks

- `test/foxUnchanged.test.ts`: the fox's corners, colours, bones and twelve acts beside a record made from `main` before the crew. Only a meant change to the fox makes the record again (`RECORD_FOX=1`).
- `test/crewMotion.test.ts`, `test/crewActs.test.ts`, `test/crewFigure.test.ts`: the fox's tests on every animal, one to a test, and besides: arms on the wall, paws at the ceiling (the bat's feet), on the rope and out before the body, feet on the floor at every pace, under 3,000 triangles, and each one's own habits.
- `test/storybook.test.ts`: the file's size, triangles, draws and loops; every clip played by some state; feet that don't slide or sink; paws on the wall, ceiling and rope; no bone that jumps through a day of everything cutting into everything, at 60 and at 480 pictures a second; the ledge; the dachshund up on two and down on four, with what it carries; the movements for the scenes: both paws about the thing at three heights, no jump from each to the next, and where the sill, the hole and the wings are; poses from elsewhere; blinks, feelings and guards; what is drawn before the file comes or if it never does; and `[timed]`, under 0.5 ms a picture.
- `node test/browser/crewFilm.ts`: film strips of anything on `crew.html`, for judging by eye. It asserts nothing.
- `node test/browser/iphone.ts - views`: *Play as* in the cog, at once and kept after a reload.

## Not done

- The shape `speak`, a mouth open to talk, is in every file, and nothing asks for it yet.
- The game says that something was thrown as it leaves, so nobody can draw an arm back first.

- Ears, wings and muzzles stick out of the body that collides, as the fox's tail does, so they can pass into a wall beside it. The mouse's ears are 0.8 m across, the body 0.5 m.
- The camera, and the light in the paw, are where they are for the fox, so the smaller animals stand lower in the view.
